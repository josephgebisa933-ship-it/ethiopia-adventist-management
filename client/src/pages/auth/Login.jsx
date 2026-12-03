import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { HiOutlineEye, HiOutlineEyeSlash, HiExclamationTriangle } from 'react-icons/hi2';
import { useAuth } from '../../context/AuthContext.jsx';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import '../../styles/auth.css';

export default function Login() {
  const { login, isAuthenticated, mustChangePass } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();
  const from      = location.state?.from?.pathname || '/dashboard';

  const [email,       setEmail]       = useState('');
  const [password,    setPassword]    = useState('');
  const [showPass,    setShowPass]    = useState(false);
  const [loading,     setLoading]     = useState(false);
  const [errorMsg,    setErrorMsg]    = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  // Already logged in → redirect
  useEffect(() => {
    if (isAuthenticated) {
      navigate(from, { replace: true });
    }
  }, [isAuthenticated]);

  const validate = () => {
    const errs = {};
    if (!email.trim())   errs.email    = 'Email is required.';
    else if (!/\S+@\S+\.\S+/.test(email)) errs.email = 'Enter a valid email.';
    if (!password)       errs.password = 'Password is required.';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!validate()) return;

    setLoading(true);
    try {
      const user = await login(email.trim().toLowerCase(), password);
      if (user?.must_change_password) {
        navigate('/change-password', { replace: true });
      } else {
        navigate(from, { replace: true });
      }
    } catch (err) {
      const msg = err?.response?.data?.message || 'Login failed. Please try again.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      {/* ── Brand panel ── */}
      <div className="auth-panel-brand">
        <div className="auth-brand-logo">A</div>
        <div className="auth-brand-title">AMMS Ethiopia</div>
        <div className="auth-brand-sub">
          Adventist Ministry Management System<br />
          Secure church administration for all organizational levels.
        </div>
        <div className="auth-brand-org">
          Eastern Ethiopia Union Mission<br />
          Western Ethiopia Union Mission
        </div>
      </div>

      {/* ── Form panel ── */}
      <div className="auth-panel-form">
        <div className="auth-card">
          <div className="auth-mobile-brand">
            <div className="auth-mobile-logo">A</div>
            <div>
              <strong style={{ color: 'var(--color-primary)', fontSize: '0.95rem' }}>AMMS Ethiopia</strong><br />
              <small style={{ color: 'var(--color-muted)', fontSize: '0.75rem' }}>Ministry Management System</small>
            </div>
          </div>

          <h1 className="auth-heading">Welcome back</h1>
          <p className="auth-subheading">Sign in to your authorized account</p>

          {errorMsg && (
            <div style={{ marginBottom: '1rem' }}>
              <AlertMessage type="error" message={errorMsg} onDismiss={() => setErrorMsg('')} />
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            {/* Email */}
            <div className="auth-form-group">
              <label htmlFor="email" className="auth-label">Email address</label>
              <input
                id="email"
                type="email"
                className={`auth-input ${fieldErrors.email ? 'has-error' : ''}`}
                value={email}
                onChange={(e) => { setEmail(e.target.value); setFieldErrors((p) => ({ ...p, email: '' })); }}
                placeholder="you@example.com"
                autoComplete="email"
                autoFocus
                disabled={loading}
              />
              {fieldErrors.email && (
                <div className="auth-field-error">
                  <HiExclamationTriangle size={13} /> {fieldErrors.email}
                </div>
              )}
            </div>

            {/* Password */}
            <div className="auth-form-group">
              <label htmlFor="password" className="auth-label">Password</label>
              <div className="password-wrap">
                <input
                  id="password"
                  type={showPass ? 'text' : 'password'}
                  className={`auth-input ${fieldErrors.password ? 'has-error' : ''}`}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setFieldErrors((p) => ({ ...p, password: '' })); }}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  disabled={loading}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPass((s) => !s)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                >
                  {showPass ? <HiOutlineEyeSlash size={18} /> : <HiOutlineEye size={18} />}
                </button>
              </div>
              {fieldErrors.password && (
                <div className="auth-field-error">
                  <HiExclamationTriangle size={13} /> {fieldErrors.password}
                </div>
              )}
            </div>

            {/* Forgot password link */}
            <div style={{ textAlign: 'right', marginBottom: '1rem', marginTop: '-0.3rem' }}>
              <Link to="/forgot-password" className="auth-link" style={{ display: 'inline', marginTop: 0 }}>
                Forgot password?
              </Link>
            </div>

            <button type="submit" className="auth-submit" disabled={loading}>
              {loading ? (
                <>
                  <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
                  Signing in…
                </>
              ) : 'Sign in'}
            </button>
          </form>

          <p style={{ textAlign: 'center', marginTop: '2rem', fontSize: '0.78rem', color: 'var(--color-muted)' }}>
            Adventist Ministry Management System — Ethiopia<br />
            Authorized users only. Unauthorized access is prohibited.
          </p>
        </div>
      </div>
    </div>
  );
}
