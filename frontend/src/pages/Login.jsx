import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import sapSemiLogo from '../sap-semi-logo.png';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login'); // 'login' | 'forgot' | 'reset'
  const [email, setEmail] = useState('admin@mfgcorp.com');
  const [password, setPassword] = useState('Password@123');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    setLoading(true); setError(''); setMsg('');
    try {
      const res = await apiRequest('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) });
      setMsg(res.message);
      setMode('reset');
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setLoading(true); setError(''); setMsg('');
    try {
      const res = await apiRequest('/auth/reset-password', { method: 'POST', body: JSON.stringify({ email, token, newPassword }) });
      setMsg(res.message);
      setMode('login');
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
          <img
            src={sapSemiLogo}
            alt="SAP SEMI"
            style={{
              height: 46,
              width: 'auto',
              borderRadius: 6,
              objectFit: 'contain',
              flexShrink: 0,
            }}
          />
          <div>
            <div style={{ fontWeight: 800, fontSize: 18 }}>SAP SEMI</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>TaskFlow — Daily Task Management</div>
          </div>
        </div>

        {error && <div style={{ background: '#fee2e2', color: '#991b1b', padding: 10, borderRadius: 6, marginBottom: 12, fontSize: 13 }}>{error}</div>}
        {msg && <div style={{ background: '#dcfce7', color: '#166534', padding: 10, borderRadius: 6, marginBottom: 12, fontSize: 13 }}>{msg}</div>}

        {mode === 'login' && (
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label className="form-label">Work Email</label>
              <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input className="input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: 6 }} disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
            <div style={{ marginTop: 12, textAlign: 'right' }}>
              <button type="button" style={{ background: 'none', border: 'none', color: 'var(--accent)', cursor: 'pointer', fontSize: 12.5 }} onClick={() => setMode('forgot')}>
                Forgot password?
              </button>
            </div>
            <div style={{ marginTop: 16, padding: 10, borderRadius: 8, background: 'var(--bg-subtle)', fontSize: 12, color: 'var(--text-secondary)' }}>
              <strong>Sample Accounts (Password: Password@123):</strong>
              <div>Admin: <code>admin@mfgcorp.com</code></div>
              <div>Supervisor: <code>supervisor.prod@mfgcorp.com</code></div>
              <div>Employee: <code>employee@mfgcorp.com</code></div>
            </div>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgot}>
            <div className="form-group">
              <label className="form-label">Enter your registered email</label>
              <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loading}>Send Reset Token</button>
            <button type="button" className="btn" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} onClick={() => setMode('login')}>Back to Login</button>
          </form>
        )}

        {mode === 'reset' && (
          <form onSubmit={handleReset}>
            <div className="form-group">
              <label className="form-label">Reset Token</label>
              <input className="input" required value={token} onChange={(e) => setToken(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">New Password (min 8 chars)</label>
              <input className="input" type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </div>
            <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loading}>Reset Password</button>
          </form>
        )}
      </div>
    </div>
  );
}
