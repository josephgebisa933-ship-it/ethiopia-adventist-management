/**
 * FormField — labelled input/select/textarea with error display.
 */
import React from 'react';

export default function FormField({
  label, name, type = 'text', value, onChange, error,
  required = false, placeholder = '', options, rows, disabled = false,
  hint,
}) {
  const id = `field-${name}`;
  const cls = `form-control${error ? ' is-invalid' : ''}`;

  return (
    <div className="mb-3">
      {label && (
        <label htmlFor={id} className="form-label">
          {label}{required && <span style={{ color: 'var(--color-danger)', marginLeft: 3 }}>*</span>}
        </label>
      )}

      {type === 'select' ? (
        <select id={id} name={name} className={cls} value={value} onChange={onChange} disabled={disabled}>
          <option value="">— Select {label} —</option>
          {(options || []).map((o) => (
            <option key={o.value ?? o.id} value={o.value ?? o.id}>{o.label ?? o.name}</option>
          ))}
        </select>
      ) : type === 'textarea' ? (
        <textarea id={id} name={name} className={cls} value={value}
          onChange={onChange} rows={rows || 3} placeholder={placeholder} disabled={disabled} />
      ) : (
        <input id={id} name={name} type={type} className={cls}
          value={value} onChange={onChange} placeholder={placeholder}
          required={required} disabled={disabled} />
      )}

      {hint && !error && <div className="form-text text-muted" style={{ fontSize: '.78rem' }}>{hint}</div>}
      {error && <div className="invalid-feedback" style={{ display: 'block' }}>{error}</div>}
    </div>
  );
}
