import React from 'react';

export default function LoadingSpinner({ message = 'Loading…', fullPage = false }) {
  const wrap = fullPage ? { height: '100vh' } : {};
  return (
    <div className="spinner-wrap" style={wrap}>
      <div style={{ textAlign: 'center' }}>
        <div className="spinner" role="status" aria-label={message} />
        {message && (
          <p style={{ marginTop: '0.75rem', fontSize: '0.875rem', color: 'var(--color-muted)' }}>
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
