const { Pool } = require('pg');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

// Read DATABASE_URL from Render env configuration
const connectionString = process.env.DATABASE_URL;

class AuthDatabase {
    constructor() {
        if (!connectionString) {
            console.error('[AUTH-PANEL ERROR] DATABASE_URL env variable is not set!');
            process.exit(1);
        }
        this.pool = new Pool({
            connectionString,
            ssl: {
                rejectUnauthorized: false
            }
        });
        this.initialize();
    }

    async initialize() {
        // Create PostgreSQL compatible tables
        await this.pool.query(`
            CREATE TABLE IF NOT EXISTS admin (
                id SERIAL PRIMARY KEY,
                username VARCHAR(100) NOT NULL UNIQUE,
                password_hash VARCHAR(255) NOT NULL,
                api_key VARCHAR(100) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS license_keys (
                id SERIAL PRIMARY KEY,
                key_value VARCHAR(100) NOT NULL UNIQUE,
                product VARCHAR(50) NOT NULL DEFAULT 'fivem',
                duration_days INTEGER NOT NULL DEFAULT 30,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                expires_at TIMESTAMP,
                is_lifetime INTEGER DEFAULT 0,
                is_banned INTEGER DEFAULT 0,
                ban_reason TEXT,
                hwid VARCHAR(255),
                hwid_locked INTEGER DEFAULT 0,
                last_login TIMESTAMP,
                total_logins INTEGER DEFAULT 0,
                note TEXT
            );

            CREATE TABLE IF NOT EXISTS sessions (
                id SERIAL PRIMARY KEY,
                key_id INTEGER NOT NULL REFERENCES license_keys(id) ON DELETE CASCADE,
                token VARCHAR(100) NOT NULL UNIQUE,
                hwid VARCHAR(255),
                ip_address VARCHAR(100),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                expires_at TIMESTAMP,
                is_active INTEGER DEFAULT 1
            );

            CREATE TABLE IF NOT EXISTS auth_logs (
                id SERIAL PRIMARY KEY,
                key_value VARCHAR(100),
                hwid VARCHAR(255),
                ip_address VARCHAR(100),
                action VARCHAR(50) NOT NULL,
                status VARCHAR(50) NOT NULL,
                message TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS panel_sessions (
                id SERIAL PRIMARY KEY,
                admin_id INTEGER NOT NULL REFERENCES admin(id) ON DELETE CASCADE,
                token_hash VARCHAR(100) NOT NULL UNIQUE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                expires_at TIMESTAMP NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token);
            CREATE INDEX IF NOT EXISTS idx_panel_sessions_token_hash ON panel_sessions(token_hash);
            CREATE INDEX IF NOT EXISTS idx_auth_logs_created_at ON auth_logs(created_at);
        `);

        // Check and insert default admin if none exist
        const adminCheck = await this.pool.query('SELECT id FROM admin LIMIT 1');
        if (adminCheck.rows.length === 0) {
            const initialPassword = process.env.ADMIN_PASSWORD || 'sweetsenseadmin';
            const hash = bcrypt.hashSync(initialPassword, 12);
            const apiKey = crypto.randomBytes(32).toString('hex');
            await this.pool.query('INSERT INTO admin (username, password_hash, api_key) VALUES ($1, $2, $3)', ['admin', hash, apiKey]);
            console.log('[AUTH-PANEL] Default admin created. Username: admin');
            console.log('[AUTH-PANEL] Default Password:', initialPassword);
        }

        await this.cleanupExpiredSessions();
    }

    // === ADMIN ===
    async getAdmin() {
        const res = await this.pool.query('SELECT * FROM admin LIMIT 1');
        return res.rows[0];
    }

    async verifyAdmin(username, password) {
        const res = await this.pool.query('SELECT * FROM admin WHERE username = $1', [username]);
        const admin = res.rows[0];
        if (!admin) return null;
        if (!bcrypt.compareSync(password, admin.password_hash)) return null;
        return admin;
    }

    async updateAdminPassword(newPassword) {
        const hash = bcrypt.hashSync(newPassword, 12);
        await this.pool.query('UPDATE admin SET password_hash = $1', [hash]);
        await this.pool.query('DELETE FROM panel_sessions');
    }

    async regenerateApiKey() {
        const apiKey = crypto.randomBytes(32).toString('hex');
        await this.pool.query('UPDATE admin SET api_key = $1', [apiKey]);
        return apiKey;
    }

    hashPanelToken(token) {
        return crypto.createHash('sha256').update(token).digest('hex');
    }

    async createPanelSession(adminId, ttlMs = 3600000) {
        const token = crypto.randomBytes(32).toString('hex');
        const expiresAt = new Date(Date.now() + ttlMs).toISOString();
        await this.pool.query('INSERT INTO panel_sessions (admin_id, token_hash, expires_at) VALUES ($1, $2, $3)', [adminId, this.hashPanelToken(token), expiresAt]);
        return token;
    }

    async validatePanelSession(token, ttlMs = 3600000) {
        if (typeof token !== 'string' || token.length !== 64) return false;
        const res = await this.pool.query(`
            SELECT id FROM panel_sessions
            WHERE token_hash = $1 AND expires_at > NOW()
        `, [this.hashPanelToken(token)]);
        const session = res.rows[0];
        if (!session) return false;
        await this.pool.query('UPDATE panel_sessions SET expires_at = $1 WHERE id = $2', [new Date(Date.now() + ttlMs).toISOString(), session.id]);
        return true;
    }

    async revokePanelSession(token) {
        if (typeof token !== 'string') return false;
        const res = await this.pool.query('DELETE FROM panel_sessions WHERE token_hash = $1', [this.hashPanelToken(token)]);
        return res.rowCount > 0;
    }

    async cleanupExpiredSessions() {
        await this.pool.query("UPDATE sessions SET is_active = 0 WHERE expires_at <= NOW()");
        await this.pool.query("DELETE FROM panel_sessions WHERE expires_at <= NOW()");
    }

    // === LICENSE KEYS ===
    generateKey(product = 'fivem') {
        const segments = [];
        for (let i = 0; i < 4; i++) {
            segments.push(crypto.randomBytes(2).toString('hex').toUpperCase());
        }
        const prefix = product === 'spoofer' ? 'SPOOF-' : 'SS-';
        return prefix + segments.join('-');
    }

    async createKey(durationDays, note = '', count = 1, product = 'fivem') {
        const keys = [];
        const isLifetime = durationDays === 0 ? 1 : 0;
        for (let i = 0; i < count; i++) {
            const key = this.generateKey(product);
            await this.pool.query(`
                INSERT INTO license_keys (key_value, product, duration_days, is_lifetime, expires_at, note)
                VALUES ($1, $2, $3, $4, $5, $6)
            `, [key, product, durationDays, isLifetime, null, note]);
            keys.push(key);
        }
        return keys;
    }

    async getAllKeys(product = null) {
        let query = `
            SELECT *, 
                CASE 
                    WHEN is_banned = 1 THEN 'banned'
                    WHEN is_lifetime = 1 THEN 'lifetime'
                    WHEN expires_at IS NULL THEN 'unused'
                    WHEN expires_at < NOW() THEN 'expired'
                    WHEN hwid IS NOT NULL THEN 'active'
                    ELSE 'unused'
                END as status
            FROM license_keys
        `;
        if (product) {
            query += ` WHERE product = $1 ORDER BY id DESC`;
            const res = await this.pool.query(query, [product]);
            return res.rows;
        } else {
            query += ` ORDER BY id DESC`;
            const res = await this.pool.query(query);
            return res.rows;
        }
    }

    async getKeyById(id) {
        const res = await this.pool.query('SELECT * FROM license_keys WHERE id = $1', [id]);
        return res.rows[0];
    }

    async getKeyByValue(keyValue) {
        const res = await this.pool.query('SELECT * FROM license_keys WHERE key_value = $1', [keyValue]);
        return res.rows[0];
    }

    async deleteKey(id) {
        const res = await this.pool.query('DELETE FROM license_keys WHERE id = $1', [id]);
        return res.rowCount > 0;
    }

    async banKey(id, reason = '') {
        const res = await this.pool.query('UPDATE license_keys SET is_banned = 1, ban_reason = $1 WHERE id = $2', [reason, id]);
        await this.pool.query('UPDATE sessions SET is_active = 0 WHERE key_id = $1', [id]);
        return res.rowCount > 0;
    }

    async unbanKey(id) {
        const res = await this.pool.query('UPDATE license_keys SET is_banned = 0, ban_reason = NULL WHERE id = $1', [id]);
        return res.rowCount > 0;
    }

    async extendKey(id, days) {
        const key = await this.getKeyById(id);
        if (!key) return false;
        if (key.is_lifetime) return true;

        const currentExpiry = key.expires_at ? new Date(key.expires_at) : new Date();
        const newExpiry = new Date(Math.max(currentExpiry.getTime(), Date.now()) + days * 86400000);
        await this.pool.query('UPDATE license_keys SET expires_at = $1, duration_days = duration_days + $2 WHERE id = $3', [newExpiry.toISOString(), days, id]);
        return true;
    }

    async resetHwid(id) {
        const res = await this.pool.query('UPDATE license_keys SET hwid = NULL, hwid_locked = 0 WHERE id = $1', [id]);
        if (res.rowCount > 0) await this.pool.query('UPDATE sessions SET is_active = 0 WHERE key_id = $1', [id]);
        return res.rowCount > 0;
    }

    // === AUTH ===
    async authenticate(keyValue, hwid, ip, expectedProduct = null) {
        const key = await this.getKeyByValue(keyValue);

        if (!key) {
            await this.addLog(keyValue, hwid, ip, 'login', 'failed', 'Invalid key');
            return { success: false, message: 'Geçersiz lisans anahtarı.' };
        }

        if (expectedProduct && key.product && key.product !== expectedProduct) {
            await this.addLog(keyValue, hwid, ip, 'login', 'failed', `Product mismatch: expected ${expectedProduct}, got ${key.product}`);
            return { success: false, message: 'Bu lisans anahtarı bu yazılıma ait değildir.' };
        }

        if (key.is_banned) {
            await this.addLog(keyValue, hwid, ip, 'login', 'banned', `Banned: ${key.ban_reason || 'No reason'}`);
            return { success: false, message: 'Bu anahtar yasaklanmış.' };
        }

        // Süre kontrolü
        if (!key.is_lifetime && key.expires_at) {
            if (new Date(key.expires_at) < new Date()) {
                await this.addLog(keyValue, hwid, ip, 'login', 'expired', 'Key expired');
                return { success: false, message: 'Lisans süresi dolmuş.' };
            }
        }

        // HWID kontrolü
        if (key.hwid && key.hwid_locked && key.hwid !== hwid) {
            await this.addLog(keyValue, hwid, ip, 'login', 'hwid_mismatch', `Expected: ${key.hwid}, Got: ${hwid}`);
            return { success: false, message: 'HWID eşleşmiyor. Sıfırlama için panel yöneticisine başvurun.' };
        }

        // İlk giriş — HWID kilitle ve süreyi başlat
        if (!key.hwid) {
            const expiresAt = key.is_lifetime ? null : new Date(Date.now() + key.duration_days * 86400000).toISOString();
            await this.pool.query('UPDATE license_keys SET hwid = $1, hwid_locked = 1, expires_at = $2, last_login = CURRENT_TIMESTAMP, total_logins = total_logins + 1 WHERE id = $3', [hwid, expiresAt, key.id]);
        } else {
            await this.pool.query('UPDATE license_keys SET last_login = CURRENT_TIMESTAMP, total_logins = total_logins + 1 WHERE id = $1', [key.id]);
        }

        // Eski oturumları kapat
        await this.pool.query('UPDATE sessions SET is_active = 0 WHERE key_id = $1', [key.id]);

        // Yeni session token oluştur
        const token = crypto.randomBytes(32).toString('hex');
        const sessionExpiry = new Date(Date.now() + 3600000).toISOString(); // 1 saat

        await this.pool.query('INSERT INTO sessions (key_id, token, hwid, ip_address, expires_at) VALUES ($1, $2, $3, $4, $5)', [key.id, token, hwid, ip, sessionExpiry]);

        await this.addLog(keyValue, hwid, ip, 'login', 'success', 'Authenticated');

        const updatedKey = await this.getKeyById(key.id);

        return {
            success: true,
            token: token,
            product: updatedKey.product,
            expires_at: updatedKey.expires_at,
            is_lifetime: updatedKey.is_lifetime === 1,
            message: 'Giriş başarılı.'
        };
    }

    async validateSession(token) {
        const res = await this.pool.query(`
            SELECT s.*, lk.is_banned, lk.expires_at as key_expires_at, lk.is_lifetime
            FROM sessions s 
            JOIN license_keys lk ON s.key_id = lk.id 
            WHERE s.token = $1 AND s.is_active = 1
        `, [token]);
        const session = res.rows[0];

        if (!session) return { valid: false, message: 'Invalid session' };
        if (session.is_banned) return { valid: false, message: 'Key banned' };
        if (new Date(session.expires_at) < new Date()) {
            await this.pool.query('UPDATE sessions SET is_active = 0 WHERE id = $1', [session.id]);
            return { valid: false, message: 'Session expired' };
        }
        if (!session.is_lifetime && session.key_expires_at && new Date(session.key_expires_at) < new Date()) {
            return { valid: false, message: 'Key expired' };
        }

        await this.pool.query('UPDATE sessions SET expires_at = $1 WHERE id = $2', [new Date(Date.now() + 3600000).toISOString(), session.id]);
        return { valid: true };
    }

    // === LOGS ===
    async addLog(keyValue, hwid, ip, action, status, message) {
        await this.pool.query('INSERT INTO auth_logs (key_value, hwid, ip_address, action, status, message) VALUES ($1, $2, $3, $4, $5, $6)', [keyValue, hwid, ip, action, status, message]);
    }

    async getLogs(limit = 100) {
        const res = await this.pool.query('SELECT * FROM auth_logs ORDER BY id DESC LIMIT $1', [limit]);
        return res.rows;
    }

    async clearLogs() {
        await this.pool.query('DELETE FROM auth_logs');
    }

    // === STATS ===
    async getStats() {
        const totalRes = await this.pool.query('SELECT COUNT(*) as count FROM license_keys');
        const activeRes = await this.pool.query(`SELECT COUNT(*) as count FROM license_keys WHERE is_banned = 0 AND (is_lifetime = 1 OR expires_at > NOW()) AND hwid IS NOT NULL`);
        const unusedRes = await this.pool.query(`SELECT COUNT(*) as count FROM license_keys WHERE hwid IS NULL AND is_banned = 0`);
        const expiredRes = await this.pool.query(`SELECT COUNT(*) as count FROM license_keys WHERE is_lifetime = 0 AND expires_at < NOW() AND is_banned = 0`);
        const bannedRes = await this.pool.query(`SELECT COUNT(*) as count FROM license_keys WHERE is_banned = 1`);
        const activeSessionsRes = await this.pool.query(`SELECT COUNT(*) as count FROM sessions WHERE is_active = 1 AND expires_at > NOW()`);
        const todayLoginsRes = await this.pool.query(`SELECT COUNT(*) as count FROM auth_logs WHERE action = 'login' AND status = 'success' AND created_at::date = CURRENT_DATE`);

        return {
            total: parseInt(totalRes.rows[0].count),
            active: parseInt(activeRes.rows[0].count),
            unused: parseInt(unusedRes.rows[0].count),
            expired: parseInt(expiredRes.rows[0].count),
            banned: parseInt(bannedRes.rows[0].count),
            activeSessions: parseInt(activeSessionsRes.rows[0].count),
            todayLogins: parseInt(todayLoginsRes.rows[0].count)
        };
    }

    async getActiveSessions() {
        const res = await this.pool.query(`
            SELECT s.*, lk.key_value 
            FROM sessions s 
            JOIN license_keys lk ON s.key_id = lk.id 
            WHERE s.is_active = 1 AND s.expires_at > NOW()
            ORDER BY s.created_at DESC
        `);
        return res.rows;
    }

    close() {
        this.pool.end();
    }
}

module.exports = new AuthDatabase();
