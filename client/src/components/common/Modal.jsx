/**
 * Modal — generic slide-in modal panel.
 * Props: open, title, onClose, size ('sm'|'md'|'lg'), children
 */
import React, { useEffect } from 'react';
import { HiXMark } from 'react-icons/hi2';

export default function Modal({ open, title, onClose, size = 'md', children }) {
  useEffect(() => {
    if (open) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  if (!open) return null;

  const widths = { sm: '460px', md: '600px', lg: '800px' };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-panel"
        style={{ maxWidth: widths[size] || widths.md }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-header">
          <h2 className="modal-title">{title}</h2>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <HiXMark size={20} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>

      <style>{`
        .modal-overlay { position:fixed; inset:0; background:rgba(0,0,0,.45); z-index:500; display:flex; align-items:flex-start; justify-content:center; padding:2rem 1rem; overflow-y:auto; }
        .modal-panel { background:#fff; border-radius:var(--radius-xl); width:100%; box-shadow:var(--shadow-lg); animation:slideUp .22s ease; }
        @keyframes slideUp { from{transform:translateY(16px);opacity:0} to{transform:translateY(0);opacity:1} }
        .modal-header { display:flex; align-items:center; justify-content:space-between; padding:1.25rem 1.5rem; border-bottom:1px solid var(--color-border); }
        .modal-title { font-size:1.05rem; font-weight:700; color:var(--color-primary); margin:0; }
        .modal-close { background:none; border:none; cursor:pointer; color:var(--color-muted); display:flex; padding:4px; border-radius:var(--radius-sm); }
        .modal-close:hover { background:var(--color-surface-hover); color:var(--color-text); }
        .modal-body { padding:1.5rem; }
      `}</style>
    </div>
  );
}
