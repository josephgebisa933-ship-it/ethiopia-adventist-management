import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import * as authApi from '../../api/authApi.js';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import '../../styles/auth.css';

export default function ChangePassword() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [currentPassword, setCurrentPassword]   = useState('');
  const [newPassword,     setNewPassword]     = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading,  setLoading]  = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [notice,   setNotice]   = useState('');

  const validate = () => {
    if (!currentPassword)    return 'Enter your current password.';
    if (newPassword.length < 8) return 'New password must be at least 8 characters.';
    if (!/[A-Z]/.test(newPassword)) return 'New password must include an uppercase letter.';
    if (!/[0-9]/.test(newPassword)) return 'New password must include a number.';
    if (!/[^A-Za-z0-9]/.test(newPassword)) return 'New password must include a special character.';
    if (newPassword !== confirmPassword) return 'Passwords do not match.';
    if (newPassword === currentPassword) return 'New password must differ from the current one.';
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const err = validate();
    if (err) { setErrorMsg(err); return; }

    setLoading(true);
    setErrorMsg('');
    try {
      await authApi.changePassword(currentPassword, newPassword, confirmPassword);
      setNotice('Password changed successfully. Logging you out…');
      setTimeout(async () => {
        await logout();
        navigate('/login', { replace: true });
      }, 2000);
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Password change failed. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="amms-card" style={{ maxWidth: 520 }}>
      <PageHeader
        title="Change Password"
        subtitle="Set a new password. You will be signed out after changing it."
      />

      {errorMsg && <div style={{ marginBottom: '1rem' }}><AlertMessage type="error" message={errorMsg} onDismiss={() => setErrorMsg('')} /></div>}
      {notice   && <div style={{ marginBottom: '1rem' }}><AlertMessage type="success" message={notice} /></div>}

      <form onSubmit={handleSubmit} noValidate>
        <div className="auth-form-group">
          <label className="auth-label">Current password</label>
          <input
            type="password"
            className="auth-input"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            disabled={loading || !!notice}
          />
        </div>

        <div className="auth-form-group">
          <label className="auth-label">New password</label>
          <input
            type="password"
            className="auth-input"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            disabled={loading || !!notice}
            placeholder="Min 8 chars, uppercase, number, special char"
          />
        </div>

        <div className="auth-form-group">
          <label className="auth-label">Confirm new password</label>
          <input
            type="password"
            className="auth-input"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={loading || !!notice}
          />
        </div>

        <button type="submit" className="auth-submit" disabled={loading || !!notice}>
          {loading ? 'Saving…' : 'Change password'}
        </button>
      </form>
    </div>
  );
}
