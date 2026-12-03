import React from 'react';
import { HiCheckCircle, HiXCircle, HiInformationCircle, HiExclamationTriangle } from 'react-icons/hi2';

const ICONS = {
  success: HiCheckCircle,
  error:   HiXCircle,
  info:    HiInformationCircle,
  warning: HiExclamationTriangle,
};

export default function AlertMessage({ type = 'info', message, onDismiss }) {
  if (!message) return null;
  const Icon = ICONS[type] || HiInformationCircle;
  return (
    <div className={`alert-amms ${type}`} role="alert">
      <Icon size={18} style={{ flexShrink: 0 }} />
      <span style={{ flex: 1 }}>{message}</span>
      {onDismiss && (
        <button
          onClick={onDismiss}
          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, opacity: 0.6 }}
          aria-label="Dismiss"
        >
          ✕
        </button>
      )}
    </div>
  );
}
