import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Keys from './pages/Keys';
import Sessions from './pages/Sessions';
import Logs from './pages/Logs';
import Settings from './pages/Settings';

function App() {
  const [token, setToken] = useState(localStorage.getItem('panel_token'));

  // Auth check
  const isAuthenticated = !!token;

  return (
    <Router>
      <Routes>
        <Route path="/login" element={
          !isAuthenticated ? <Login setToken={setToken} /> : <Navigate to="/" />
        } />
        
        <Route path="/" element={
          isAuthenticated ? <Layout setToken={setToken} /> : <Navigate to="/login" />
        }>
          <Route index element={<Dashboard />} />
          <Route path="keys" element={<Keys />} />
          <Route path="sessions" element={<Sessions />} />
          <Route path="logs" element={<Logs />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
