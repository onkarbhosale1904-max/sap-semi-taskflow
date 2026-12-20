import React, { useEffect, useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { apiRequest } from '../services/api';

export default function Reports() {
  const [period, setPeriod] = useState('monthly');
  const [departmentId, setDepartmentId] = useState('');
  const [status, setStatus] = useState('');
  const [departments, setDepartments] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiRequest('/departments').then((r) => setDepartments(r.departments || [])).catch(() => {});
  }, []);

  const downloadReport = async (type) => {
    setBusy(true);
    try {
      const qs = new URLSearchParams({ period });
      if (departmentId) qs.set('department_id', departmentId);
      if (status) qs.set('status', status);

      const blob = await apiRequest(`/reports/export/${type}?${qs.toString()}`, { responseType: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TaskFlow_${period}_Report.${type === 'excel' ? 'xlsx' : 'pdf'}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 16 }}>Reports & Data Export</h2>
      <div className="card">
        <div className="card-title" style={{ marginBottom: 12 }}>Generate Daily, Weekly, or Monthly Operations Report</div>
        <div className="filter-bar">
          <select className="select" value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="daily">Daily Report (Last 24h)</option>
            <option value="weekly">Weekly Report (Last 7 Days)</option>
            <option value="monthly">Monthly Report (Last 30 Days)</option>
            <option value="all">Complete Task History</option>
          </select>
          <select className="select" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
            <option value="">All Departments</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All Statuses</option>
            <option>Pending</option><option>In Progress</option><option>On Hold</option>
            <option>Submitted for Verification</option><option>Completed</option>
          </select>
        </div>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <button disabled={busy} className="btn btn-success" onClick={() => downloadReport('excel')}>
            <FileSpreadsheet size={16} /> Export to Excel (.xlsx)
          </button>
          <button disabled={busy} className="btn btn-primary" onClick={() => downloadReport('pdf')}>
            <FileText size={16} /> Export to PDF (.pdf)
          </button>
        </div>
      </div>
    </div>
  );
}
