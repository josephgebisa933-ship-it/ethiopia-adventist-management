import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { HiOutlineArrowLeft, HiExclamationTriangle, HiCheckCircle } from 'react-icons/hi2';
import * as authApi from '../../api/authApi.js';
import '../../styles/auth.css';

export default function ForgotPassword() {
  const [email,    setEmail]    = useState('');
  const [loading,  setLoading]  = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [sent,     setSent]     = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!email.trim()) {
      setErrorMsg('Please enter your email address.');
      return;
    }
    setLoading(true);
    try {
      await authApi.forgotPassword(email.trim().toLowerCase());
      setSent(true);
    } catch {
      setErrorMsg('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-panel-brand">
        <div className="auth-brand-logo">A</div>
        <div className="auth-brand-title">Password Reset</div>
        <div className="auth-brand-sub">
          Enter your registered email address and follow the instructions to reset your password.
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

          <h1 className="auth-heading">Forgot your password?</h1>
          <p className="auth-subheading">
            Enter your registered email and an administrator will assist with the reset process.
          </p>

          {!sent ? (
            <>
              {errorMsg && (
                <div className="auth-field-error" style={{ marginBottom: '1rem', fontSize: '0.85rem' }}>
                  <HiExclamationTriangle size={16} /> {errorMsg}
                </div>
              )}
              <form onSubmit={handleSubmit} noValidate>
                <div className="auth-form-group">
                  <label htmlFor="email" className="auth-label">Email address</label>
                  <input
                    id="email"
                    type="email"
                    className="auth-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    autoFocus
                    disabled={loading}
                  />
                </div>
                <button type="submit" className="auth-submit" disabled={loading}>
                  {loading ? 'Submitting…' : 'Request reset'}
                </button>
              </form>
            </>
          ) : (
            <div
              style={{
                textAlign: 'center',
                padding: '1.5rem 0',
                color: 'var(--color-success)',
              }}
            >
              <HiCheckCircle size={48} style={{ margin: '0 auto 1rem' }} />
              <h3 style={{ fontWeight: 700, marginBottom: '0.5rem' }}>Request submitted</h3>
              <p style={{ fontSize: '0.87rem', color: 'var(--color-muted)' }}>
                If the email address is registered, a reset link has been generated.
                Contact your system administrator if you do not receive it.
              </p>
            </div>
          )}

          <Link to="/login" className="auth-link">
            <HiOutlineArrowLeft style={{ display: 'inline', marginRight: 4 }} />
            Back to login
          </Link>
        </div>
      </div>
    </div>
  );
}
