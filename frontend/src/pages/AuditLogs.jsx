import React, { useEffect, useState } from 'react';
import { apiRequest } from '../services/api';

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  useEffect(() => {
    apiRequest('/audit').then((r) => setLogs(r.logs || [])).catch(() => {});
  }, []);

  return (
    <div>
      <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 16 }}>System Audit Logs</h2>
      <div className="card">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Timestamp</th><th>User</th><th>Action</th><th>Entity</th><th>Entity ID</th><th>IP Address</th></tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td>{new Date(l.created_at).toLocaleString()}</td>
                  <td>{l.user_name ? `${l.user_name} (${l.employee_code})` : 'System'}</td>
                  <td><strong>{l.action}</strong></td>
                  <td>{l.entity_type}</td>
                  <td>{l.entity_id || '-'}</td>
                  <td>{l.ip_address || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
