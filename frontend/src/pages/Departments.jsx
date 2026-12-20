import React, { useEffect, useState } from 'react';
import { apiRequest } from '../services/api';

export default function Departments() {
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState({ name: '', code: '', description: '' });
  const [error, setError] = useState('');

  const load = () => apiRequest('/departments').then((r) => setDepartments(r.departments || []));
  useEffect(() => { load(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault(); setError('');
    try {
      await apiRequest('/departments', { method: 'POST', body: JSON.stringify(form) });
      setForm({ name: '', code: '', description: '' });
      load();
    } catch (err) { setError(err.message); }
  };

  return (
    <div>
      <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 16 }}>Departments & Teams</h2>
      <div className="card">
        <div className="card-title" style={{ marginBottom: 12 }}>Create Department</div>
        {error && <div style={{ color: '#dc2626', marginBottom: 8 }}>{error}</div>}
        <form onSubmit={handleSubmit} className="filter-bar" style={{ marginBottom: 0 }}>
          <input className="input" required placeholder="Department Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input className="input" required placeholder="Code (e.g. TOOL)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
          <input className="input" style={{ flex: 1 }} placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <button className="btn btn-primary" type="submit">Add Department</button>
        </form>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Code</th><th>Department Name</th><th>Description</th><th>Active Employees</th><th>Total Tasks</th></tr>
            </thead>
            <tbody>
              {departments.map((d) => (
                <tr key={d.id}>
                  <td><strong>{d.code}</strong></td>
                  <td>{d.name}</td>
                  <td>{d.description}</td>
                  <td>{d.employee_count}</td>
                  <td>{d.task_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
