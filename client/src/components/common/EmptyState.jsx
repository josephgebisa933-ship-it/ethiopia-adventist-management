import React from 'react';
import { HiOutlineInboxArrowDown } from 'react-icons/hi2';

export default function EmptyState({ title = 'No records found', description, action }) {
  return (
    <div className="empty-state">
      <HiOutlineInboxArrowDown size={48} />
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action && <div style={{ marginTop: '1rem' }}>{action}</div>}
    </div>
  );
}
