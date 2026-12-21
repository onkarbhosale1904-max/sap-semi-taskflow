import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  ClipboardList,
  Users,
  TrendingUp,
  Settings
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import sapSemiLogo from '../sap-semi-logo.png';
import loginBg from '../login-bg.png';

const REMEMBER_KEY = 'sf_remembered_user';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(REMEMBER_KEY);
      if (saved) {
        setEmail(saved);
        setRememberMe(true);
      }
    } catch {
      setRememberMe(false);
    }
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const idValue = email.trim();
      await login(idValue, password);
      try {
        if (rememberMe) {
          localStorage.setItem(REMEMBER_KEY, idValue);
        } else {
          localStorage.removeItem(REMEMBER_KEY);
        }
      } catch {
        setRememberMe(false);
      }
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMsg('');
    try {
      const res = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() })
      });
      setMsg(res.message);
      setMode('reset');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMsg('');
    try {
      const res = await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), token, newPassword })
      });
      setMsg(res.message);
      setMode('login');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const features = [
    { icon: ClipboardList, label: 'Daily Task Tracking' },
    { icon: Users, label: 'Employee Directory' },
    { icon: TrendingUp, label: 'Live Reports' },
    { icon: Settings, label: 'Department Settings' }
  ];

  return (
    <div
      className="sf-login-page"
      style={{ backgroundImage: `url(${loginBg})` }}
    >
      <div className="sf-login-overlay" />

      <div className="sf-top-tagline">
        INNOVATION <span>•</span> PRECISION <span>•</span> EXCELLENCE
      </div>

      <div className="sf-login-shell">
        <div className="sf-login-info">
          <div className="sf-left-brand">
            <img src={sapSemiLogo} alt="SAP SEMI" className="sf-left-logo" />
            <div>
              <div className="sf-left-brand-title">SAP SEMI</div>
              <div className="sf-left-brand-sub">TaskFlow — Daily Task Management</div>
            </div>
          </div>

          <h1 className="sf-hero-title">
            Work <em>Smarter.</em><br />
            Achieve <span>More.</span>
          </h1>

          <div className="sf-hex-row">
            {features.map((item) => {
              const Icon = item.icon;
              return (
                <div className="sf-hex-border" key={item.label} title={item.label}>
                  <div className="sf-hex-inner">
                    <Icon size={21} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="sf-login-card">
          <div className="sf-card-ribbon-top" />
          <div className="sf-card-ribbon-bottom" />

          <div className="sf-card-content">
            <div className="sf-card-header">
              <img src={sapSemiLogo} alt="SAP SEMI" className="sf-card-logo" />
              <div>
                <div className="sf-card-brand">SAP SEMI</div>
                <div className="sf-card-tagline">TaskFlow — Daily Task Management</div>
              </div>
            </div>

            {mode === 'forgot' && (
              <div className="sf-mode-heading">Forgot Password</div>
            )}
            {mode === 'reset' && (
              <div className="sf-mode-heading">Reset Password</div>
            )}

            {error && <div className="sf-alert sf-alert-error">{error}</div>}
            {msg && <div className="sf-alert sf-alert-success">{msg}</div>}

            {mode === 'login' && (
              <form onSubmit={handleLogin}>
                <div className="sf-field">
                  <label className="sf-label">
                    <span className="sf-label-badge">
                      <User size={11} />
                    </span>
                    Full Name or Employee Code
                  </label>
                  <input
                    className="sf-input"
                    type="text"
                    required
                    autoComplete="username"
                    placeholder="Enter Full Name or Employee Code"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div className="sf-field">
                  <label className="sf-label">
                    <span className="sf-label-badge">
                      <Lock size={11} />
                    </span>
                    Password
                  </label>
                  <div className="sf-input-wrap">
                    <input
                      className="sf-input sf-input-pass"
                      type={showPass ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="sf-eye-btn"
                      onClick={() => setShowPass((prev) => !prev)}
                      aria-label="Toggle password visibility"
                    >
                      {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <button type="submit" className="sf-submit-btn" disabled={loading}>
                  {!loading && <LogIn size={16} />}
                  <span>{loading ? 'Signing in...' : 'Sign In'}</span>
                </button>

                <div className="sf-bottom-row">
                  <label className="sf-remember">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    <span>Remember Me</span>
                  </label>
                  <button
                    type="button"
                    className="sf-link-btn"
                    onClick={() => {
                      setError('');
                      setMsg('');
                      setMode('forgot');
                    }}
                  >
                    <Lock size={12} />
                    <span>Forgot password?</span>
                  </button>
                </div>
              </form>
            )}

            {mode === 'forgot' && (
              <form onSubmit={handleForgot}>
                <div className="sf-field">
                  <label className="sf-label">
                    <span className="sf-label-badge">
                      <User size={11} />
                    </span>
                    Employee Code or Full Name
                  </label>
                  <input
                    className="sf-input"
                    type="text"
                    required
                    placeholder="e.g. SEMIE153"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <button type="submit" className="sf-submit-btn" disabled={loading}>
                  {loading ? 'Sending...' : 'Send Reset Token'}
                </button>
                <button
                  type="button"
                  className="sf-secondary-btn"
                  onClick={() => {
                    setError('');
                    setMsg('');
                    setMode('login');
                  }}
                >
                  Back to Login
                </button>
              </form>
            )}

            {mode === 'reset' && (
              <form onSubmit={handleReset}>
                <div className="sf-field">
                  <label className="sf-label">Reset Token</label>
                  <input
                    className="sf-input"
                    required
                    placeholder="Paste reset token"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                  />
                </div>

                <div className="sf-field">
                  <label className="sf-label">New Password (min 8 chars)</label>
                  <input
                    className="sf-input"
                    type="password"
                    required
                    minLength={8}
                    placeholder="Enter new password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>

                <button type="submit" className="sf-submit-btn" disabled={loading}>
                  {loading ? 'Resetting...' : 'Reset Password'}
                </button>
                <button
                  type="button"
                  className="sf-secondary-btn"
                  onClick={() => {
                    setError('');
                    setMsg('');
                    setMode('login');
                  }}
                >
                  Back to Login
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="sf-login-spacer" />
      </div>
    </div>
  );
}
