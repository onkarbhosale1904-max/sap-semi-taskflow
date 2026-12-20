import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, PieChart, Pie, Cell
} from 'recharts';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';

const PIE_COLORS = ['#64748b', '#2563eb', '#d97706', '#7c3aed', '#16a34a'];

export default function Dashboard() {
  const { user } = useAuth();
  const [period, setPeriod] = useState('monthly');
  const [departmentId, setDepartmentId] = useState('');
  const [departments, setDepartments] = useState([]);
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    apiRequest('/departments').then((r) => setDepartments(r.departments || [])).catch(() => {});
  }, []);

  useEffect(() => {
    const qs = new URLSearchParams({ period });
    if (departmentId) qs.set('department_id', departmentId);
    apiRequest(`/dashboard/summary?${qs.toString()}`).then(setSummary).catch(() => {});
  }, [period, departmentId]);

  if (!summary) return <div className="card">Loading dashboard analytics...</div>;
  const k = summary.kpis;

  const cards = [
    { label: 'Total Employees', value: k.total_employees, color: '#0f172a' },
    { label: 'Total Tasks', value: k.total_tasks, color: '#1d4ed8' },
    { label: 'Pending', value: k.pending_tasks, color: '#475569' },
    { label: 'In Progress', value: k.in_progress_tasks, color: '#2563eb' },
    { label: 'Awaiting Verification', value: k.awaiting_verification, color: '#7c3aed' },
    { label: 'Completed', value: k.completed_tasks, color: '#16a34a' },
    { label: 'Overdue', value: k.overdue_tasks, color: '#dc2626' }
  ];

  return (
    <div>
      <div className="card-header">
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 800 }}>Welcome back, {user?.full_name}</h2>
          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Real-time operational overview ({user?.role} view)</div>
        </div>
        <div className="filter-bar" style={{ marginBottom: 0 }}>
          <select className="select" value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="daily">Daily (24h)</option>
            <option value="weekly">Weekly (7d)</option>
            <option value="monthly">Monthly (30d)</option>
            <option value="all">All Time</option>
          </select>
          {user?.role === 'Admin' && (
            <select className="select" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
              <option value="">All Departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          )}
        </div>
      </div>

      <div className="kpi-grid">
        {cards.map((c) => (
          <div key={c.label} className="kpi-card">
            <div className="kpi-label">{c.label}</div>
            <div className="kpi-value" style={{ color: c.color === '#0f172a' ? 'var(--text-primary)' : c.color }}>
              {c.value}
            </div>
          </div>
        ))}
      </div>

      <div className="charts-grid">
        <div className="card">
          <div className="card-title" style={{ marginBottom: 12 }}>Department-Wise Task Performance</div>
          <div style={{ width: '100%', height: 270 }}>
            <ResponsiveContainer>
              <BarChart data={summary.departmentPerformance}>
                <XAxis dataKey="department" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="total" name="Total" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="completed" name="Completed" fill="#16a34a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="overdue" name="Overdue" fill="#dc2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-title" style={{ marginBottom: 12 }}>Task Status Distribution</div>
          <div style={{ width: '100%', height: 270 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={summary.statusDistribution} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                  {summary.statusDistribution.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {user?.role !== 'Employee' && (
        <div className="card">
          <div className="card-title" style={{ marginBottom: 12 }}>Employee-Wise Performance Leaderboard</div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Emp ID</th><th>Employee Name</th><th>Department</th>
                  <th>Assigned</th><th>Completed</th><th>Overdue</th><th>Completion Rate</th>
                </tr>
              </thead>
              <tbody>
                {summary.employeePerformance.map((ep) => (
                  <tr key={ep.id}>
                    <td><strong>{ep.employee_code}</strong></td>
                    <td>{ep.full_name}</td>
                    <td>{ep.department || '-'}</td>
                    <td>{ep.total}</td>
                    <td style={{ color: '#16a34a', fontWeight: 700 }}>{ep.completed}</td>
                    <td style={{ color: ep.overdue > 0 ? '#dc2626' : 'inherit', fontWeight: ep.overdue > 0 ? 700 : 400 }}>{ep.overdue}</td>
                    <td><strong>{ep.completion_rate}%</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
