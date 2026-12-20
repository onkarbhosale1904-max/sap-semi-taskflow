import React from 'react';

const MAP = {
  Pending: 'badge-pending',
  'In Progress': 'badge-progress',
  'On Hold': 'badge-hold',
  'Submitted for Verification': 'badge-verify',
  Completed: 'badge-completed'
};

export default function StatusBadge({ status, isOverdue }) {
  return (
    <span style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap' }}>
      <span className={`badge ${MAP[status] || 'badge-pending'}`}>{status}</span>
      {isOverdue && status !== 'Completed' && <span className="badge badge-overdue">Overdue</span>}
    </span>
  );
}
