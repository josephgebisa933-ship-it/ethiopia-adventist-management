import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { HiOutlineEye, HiOutlineEyeSlash, HiExclamationTriangle, HiCheckCircle } from 'react-icons/hi2';
import * as authApi from '../../api/authApi.js';
import '../../styles/auth.css';

export default function ResetPassword() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') || '';

  const [newPassword,     setNewPassword]     = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass,        setShowPass]        = useState(false);
  const [loading,         setLoading]         = useState(false);
  const [errorMsg,        setErrorMsg]        = useState('');
  const [done,            setDone]            = useState(false);

  const validate = () => {
    if (!token)             return 'Invalid or missing reset token.';
    if (!newPassword)       return 'Please enter a new password.';
    if (newPassword.length < 8) return 'Password must be at least 8 characters.';
    if (!/[A-Z]/.test(newPassword)) return 'Password must include an uppercase letter.';
    if (!/[0-9]/.test(newPassword)) return 'Password must include a number.';
    if (!/[^A-Za-z0-9]/.test(newPassword)) return 'Password must include a special character.';
    if (newPassword !== confirmPassword) return 'Passwords do not match.';
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const err = validate();
    if (err) { setErrorMsg(err); return; }
    setLoading(true);
    setErrorMsg('');
    try {
      await authApi.resetPassword(token, newPassword, confirmPassword);
      setDone(true);
      setTimeout(() => navigate('/login', { replace: true }), 3000);
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Reset failed. The link may have expired.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-panel-brand">
        <div className="auth-brand-logo">A</div>
        <div className="auth-brand-title">Set New Password</div>
        <div className="auth-brand-sub">
          Choose a strong password with at least 8 characters, an uppercase letter, a number, and a special character.
        </div>
      </div>

      <div className="auth-panel-form">
        <div className="auth-card">
          <div className="auth-mobile-brand">
            <div className="auth-mobile-logo">A</div>
            <div>
              <strong style={{ color: 'var(--color-primary)', fontSize: '0.95rem' }}>AMMS Ethiopia</strong>
            </div>
          </div>

          {!done ? (
            <>
              <h1 className="auth-heading">Reset your password</h1>
              <p className="auth-subheading">Enter and confirm your new password below.</p>

              {errorMsg && (
                <div className="auth-field-error" style={{ marginBottom: '1rem', fontSize: '0.85rem' }}>
                  <HiExclamationTriangle size={16} /> {errorMsg}
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate>
                <div className="auth-form-group">
                  <label className="auth-label">New password</label>
                  <div className="password-wrap">
                    <input
                      type={showPass ? 'text' : 'password'}
                      className="auth-input"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••"
                      disabled={loading}
                    />
                    <button type="button" className="password-toggle" onClick={() => setShowPass((s) => !s)}>
                      {showPass ? <HiOutlineEyeSlash size={18} /> : <HiOutlineEye size={18} />}
                    </button>
                  </div>
                </div>

                <div className="auth-form-group">
                  <label className="auth-label">Confirm new password</label>
                  <input
                    type="password"
                    className="auth-input"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    disabled={loading}
                  />
                </div>

                <button type="submit" className="auth-submit" disabled={loading || !token}>
                  {loading ? 'Saving…' : 'Set new password'}
                </button>
              </form>
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: '1.5rem 0', color: 'var(--color-success)' }}>
              <HiCheckCircle size={48} style={{ margin: '0 auto 1rem' }} />
              <h3 style={{ fontWeight: 700, marginBottom: '0.5rem' }}>Password updated!</h3>
              <p style={{ fontSize: '0.87rem', color: 'var(--color-muted)' }}>
                Redirecting you to the login page…
              </p>
            </div>
          )}

          <Link to="/login" className="auth-link">Back to login</Link>
        </div>
      </div>
    </div>
  );
}
