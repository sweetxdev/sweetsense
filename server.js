const express = require('express');
const path = require('path');
const db = require('./database');

const app = express();
const PORT = Number.parseInt(process.env.PORT || '3000', 10);
const HOST = process.env.HOST || '127.0.0.1';
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
}
if (!LOOPBACK_HOSTS.has(HOST) && process.env.ALLOW_INSECURE_REMOTE !== '1') {
    throw new Error('Remote HTTP binding is disabled. Keep HOST on loopback and publish through an HTTPS reverse proxy.');
}

app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
    if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
    next();
});

// Restrict Admin UI and Panel APIs to Localhost only
app.use((req, res, next) => {
    // Keep client login and validation endpoints public so users can authenticate
    if (req.path === '/api/auth/login' || req.path === '/api/auth/validate') {
        return next();
    }

    // Check if the request is originating from loopback / localhost
    const ip = req.ip || req.socket.remoteAddress || '';
    const isLocal = ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1' || req.hostname === 'localhost';

    if (!isLocal) {
        console.warn(`[AUTH-PANEL] Unauthorized remote access blocked from IP: ${ip} on path: ${req.path}`);
        if (req.path.startsWith('/api/')) {
            return res.status(403).json({ error: 'Forbidden: Admin panel is restricted to localhost.' });
        }
        return res.status(403).send('Forbidden: Admin panel access is restricted to localhost.');
    }
    next();
});

app.use(express.static(path.join(__dirname, 'frontend/dist'), { index: false, maxAge: '1h' }));

function isNonEmptyString(value, maxLength) {
    return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLength;
}

function parseInteger(value, min, max) {
    const parsed = typeof value === 'number' ? value : Number(value);
    return Number.isInteger(parsed) && parsed >= min && parsed <= max ? parsed : null;
}

function parseId(value) {
    return parseInteger(value, 1, Number.MAX_SAFE_INTEGER);
}

async function panelAuth(req, res, next) {
    const isValid = await db.validatePanelSession(req.headers['x-panel-token']);
    if (!isValid) {
        return res.status(401).json({ error: 'Unauthorized' });
    }
    next();
}

const loginAttempts = new Map();
function loginRateLimit(req, res, next) {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const current = loginAttempts.get(ip);
    if (!current || now - current.startedAt >= 60000) {
        loginAttempts.set(ip, { startedAt: now, count: 1 });
        return next();
    }
    if (current.count >= 10) return res.status(429).json({ error: 'Çok fazla deneme.' });
    current.count += 1;
    next();
}

const cleanupTimer = setInterval(async () => {
    await db.cleanupExpiredSessions();
    const now = Date.now();
    for (const [ip, attempt] of loginAttempts) {
        if (now - attempt.startedAt >= 60000) loginAttempts.delete(ip);
    }
}, 60000);
cleanupTimer.unref();

app.post('/api/auth/login', loginRateLimit, async (req, res) => {
    const { key, hwid, product } = req.body || {};
    if (!isNonEmptyString(key, 128) || !isNonEmptyString(hwid, 128)) {
        return res.status(400).json({ success: false, message: 'Key ve HWID gerekli.' });
    }
    if (product != null && !['fivem', 'spoofer'].includes(product)) {
        return res.status(400).json({ success: false, message: 'Geçersiz ürün.' });
    }
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const authResult = await db.authenticate(key.trim(), hwid.trim(), ip, product || null);
    res.json(authResult);
});

app.post('/api/auth/validate', loginRateLimit, async (req, res) => {
    const { token } = req.body || {};
    if (typeof token !== 'string' || token.length !== 64) {
        return res.status(400).json({ valid: false, message: 'Token gerekli.' });
    }
    const validationResult = await db.validateSession(token);
    res.json(validationResult);
});

app.post('/api/panel/login', loginRateLimit, async (req, res) => {
    const { username, password } = req.body || {};
    if (!isNonEmptyString(username, 64) || !isNonEmptyString(password, 256)) {
        return res.status(400).json({ error: 'Kullanıcı adı ve şifre gerekli.' });
    }
    const admin = await db.verifyAdmin(username.trim(), password);
    if (!admin) return res.status(401).json({ error: 'Geçersiz kimlik bilgileri.' });
    const token = await db.createPanelSession(admin.id);
    res.json({ success: true, token, username: admin.username, apiKey: admin.api_key });
});

app.post('/api/panel/logout', panelAuth, async (req, res) => {
    await db.revokePanelSession(req.headers['x-panel-token']);
    res.json({ success: true });
});

app.get('/api/keys', panelAuth, async (req, res) => {
    const product = req.query.product || null;
    if (product && !['fivem', 'spoofer'].includes(product)) return res.status(400).json({ error: 'Geçersiz ürün.' });
    const keys = await db.getAllKeys(product);
    res.json(keys);
});

app.post('/api/keys/create', panelAuth, async (req, res) => {
    const { duration, note, count, product } = req.body || {};
    const durationDays = parseInteger(duration, 0, 3650);
    const keyCount = parseInteger(count, 1, 100);
    if (durationDays === null || keyCount === null || (note != null && typeof note !== 'string')) {
        return res.status(400).json({ error: 'Geçersiz lisans parametreleri.' });
    }
    const prod = product === 'spoofer' ? 'spoofer' : 'fivem';
    const keys = await db.createKey(durationDays, (note || '').slice(0, 500), keyCount, prod);
    res.json({ success: true, keys });
});

app.delete('/api/keys/:id', panelAuth, async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Geçersiz kayıt kimliği.' });
    const success = await db.deleteKey(id);
    res.status(success ? 200 : 404).json({ success });
});

app.put('/api/keys/:id/ban', panelAuth, async (req, res) => {
    const id = parseId(req.params.id);
    const { reason } = req.body || {};
    if (!id || (reason != null && typeof reason !== 'string')) return res.status(400).json({ error: 'Geçersiz istek.' });
    const success = await db.banKey(id, (reason || '').slice(0, 500));
    res.status(success ? 200 : 404).json({ success });
});

app.put('/api/keys/:id/unban', panelAuth, async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Geçersiz kayıt kimliği.' });
    const success = await db.unbanKey(id);
    res.status(success ? 200 : 404).json({ success });
});

app.put('/api/keys/:id/extend', panelAuth, async (req, res) => {
    const id = parseId(req.params.id);
    const days = parseInteger(req.body?.days, 1, 3650);
    if (!id || days === null) return res.status(400).json({ error: 'Geçersiz uzatma değeri.' });
    const success = await db.extendKey(id, days);
    res.status(success ? 200 : 404).json({ success });
});

app.put('/api/keys/:id/reset-hwid', panelAuth, async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Geçersiz kayıt kimliği.' });
    const success = await db.resetHwid(id);
    res.status(success ? 200 : 404).json({ success });
});

app.get('/api/stats', panelAuth, async (req, res) => {
    const stats = await db.getStats();
    res.json(stats);
});

app.get('/api/sessions', panelAuth, async (req, res) => {
    const sessions = await db.getActiveSessions();
    res.json(sessions);
});

app.get('/api/logs', panelAuth, async (req, res) => {
    const limit = parseInteger(req.query.limit ?? 100, 1, 500);
    if (limit === null) return res.status(400).json({ error: 'Geçersiz log limiti.' });
    const logs = await db.getLogs(limit);
    res.json(logs);
});

app.delete('/api/logs', panelAuth, async (req, res) => {
    await db.clearLogs();
    res.json({ success: true });
});

app.put('/api/admin/password', panelAuth, async (req, res) => {
    const { newPassword } = req.body || {};
    if (typeof newPassword !== 'string' || newPassword.length < 12 || newPassword.length > 256) {
        return res.status(400).json({ error: 'Şifre 12-256 karakter arasında olmalı.' });
    }
    await db.updateAdminPassword(newPassword);
    res.json({ success: true, reauthenticate: true });
});

app.post('/api/admin/regenerate-api-key', panelAuth, async (req, res) => {
    const apiKey = await db.regenerateApiKey();
    res.json({ success: true, apiKey });
});

app.get('/api/admin/api-key', panelAuth, async (req, res) => {
    const admin = await db.getAdmin();
    res.json({ apiKey: admin.api_key });
});

app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'frontend', 'dist', 'index.html'));
});

app.use((error, req, res, next) => {
    console.error('[AUTH-PANEL] Request error:', error.message);
    if (res.headersSent) return next(error);
    res.status(error.type === 'entity.parse.failed' ? 400 : 500).json({ error: 'İstek işlenemedi.' });
});

const server = app.listen(PORT, HOST, () => {
    console.log(`[AUTH-PANEL] http://${HOST}:${PORT}`);
});

function shutdown(signal) {
    console.log(`[AUTH-PANEL] ${signal} received, shutting down.`);
    clearInterval(cleanupTimer);
    server.close(() => {
        db.close();
        process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

module.exports = app;
