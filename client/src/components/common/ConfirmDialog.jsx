import React from 'react';

/**
 * ConfirmDialog — Modal for destructive or important actions.
 * Props: open, title, message, confirmLabel, onConfirm, onCancel, variant='danger'
 */
export default function ConfirmDialog({
  open,
  title      = 'Confirm Action',
  message    = 'Are you sure you want to proceed?',
  confirmLabel = 'Confirm',
  onConfirm,
  onCancel,
  variant    = 'danger',
  loading    = false,
}) {
  if (!open) return null;

  const btnClass = variant === 'danger'
    ? 'btn btn-danger'
    : 'btn-primary-amms';

  return (
    <div className="modal-backdrop-amms" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="modal-box-amms">
        <h2 id="confirm-title" className="modal-title-amms">{title}</h2>
        <p className="modal-msg-amms">{message}</p>
        <div className="modal-actions-amms">
          <button
            className="btn-outline-amms"
            onClick={onCancel}
            disabled={loading}
          >
            Cancel
          </button>
          <button
            className={btnClass}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? 'Processing…' : confirmLabel}
          </button>
        </div>
      </div>
      <style>{`
        .modal-backdrop-amms {
          position:fixed; inset:0; background:rgba(0,0,0,0.45);
          display:flex; align-items:center; justify-content:center; z-index:1000;
        }
        .modal-box-amms {
          background:#fff; border-radius:12px; padding:1.75rem 2rem;
          max-width:420px; width:90%; box-shadow:0 8px 32px rgba(0,0,0,0.18);
        }
        .modal-title-amms { font-size:1.1rem; font-weight:700; margin-bottom:0.75rem; color:var(--color-text); }
        .modal-msg-amms   { font-size:0.9rem; color:var(--color-text-secondary); margin-bottom:1.5rem; line-height:1.5; }
        .modal-actions-amms { display:flex; gap:0.75rem; justify-content:flex-end; }
      `}</style>
    </div>
  );
}
