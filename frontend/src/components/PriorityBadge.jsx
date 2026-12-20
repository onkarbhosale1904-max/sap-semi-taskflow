import React from 'react';

export default function PriorityBadge({ priority }) {
  const cls = `prio-${(priority || 'medium').toLowerCase()}`;
  return <span className={`badge ${cls}`}>{priority}</span>;
}
