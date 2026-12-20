import React, { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function Employees() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    employee_code: '', full_name: '', email: '', phone: '', password: 'Password@123',
    role: 'Employee', department_id: '', supervisor_id: '', designation: ''
  });
  const [error, setError] = useState('');

  const load = async () => {
    const [uRes, dRes] = await Promise.all([
      apiRequest('/users?include_inactive=true'),
      apiRequest('/departments')
    ]);
    setUsers(uRes.users || []);
    setDepartments(dRes.departments || []);
  };

  useEffect(() => { load(); }, []);

  const supervisors = users.filter((u) => u.role === 'Supervisor' || u.role === 'Admin');

  const handleCreate = async (e) => {
    e.preventDefault(); setError('');
    try {
      await apiRequest('/users', { method: 'POST', body: JSON.stringify(form) });
      setShowAdd(false);
      setForm({ employee_code: '', full_name: '', email: '', phone: '', password: 'Password@123', role: 'Employee', department_id: '', supervisor_id: '', designation: '' });
      load();
    } catch (err) { setError(err.message); }
  };

  const toggleActive = async (emp) => {
    await apiRequest(`/users/${emp.id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...emp, is_active: !emp.is_active })
    });
    load();
  };

  return (
    <div>
      <div className="card-header">
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 800 }}>Employee Directory ({users.length})</h2>
          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Manage workforce roles, departments, and supervisor assignments</div>
        </div>
        {user.role === 'Admin' && (
          <button className="btn btn-primary" onClick={() => setShowAdd(!showAdd)}>
            <UserPlus size={16} /> Add Employee
          </button>
        )}
      </div>

      {showAdd && user.role === 'Admin' && (
        <div className="card">
          <div className="card-title" style={{ marginBottom: 12 }}>Create New Employee Account</div>
          {error && <div style={{ color: '#dc2626', marginBottom: 8 }}>{error}</div>}
          <form onSubmit={handleCreate}>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Employee Code *</label><input className="input" required placeholder="EMP-051" value={form.employee_code} onChange={(e) => setForm({ ...form, employee_code: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Full Name *</label><input className="input" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Work Email *</label><input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">WhatsApp Phone (+91...)</label><input className="input" placeholder="+9198XXXXXXXX" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Role</label>
                <select className="select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                  <option>Employee</option><option>Supervisor</option><option>Admin</option>
                </select>
              </div>
              <div className="form-group"><label className="form-label">Department</label>
                <select className="select" value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })}>
                  <option value="">Select Department</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div className="form-group"><label className="form-label">Assign Supervisor</label>
                <select className="select" value={form.supervisor_id} onChange={(e) => setForm({ ...form, supervisor_id: e.target.value })}>
                  <option value="">None</option>
                  {supervisors.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.role})</option>)}
                </select>
              </div>
              <div className="form-group"><label className="form-label">Designation</label><input className="input" placeholder="CNC Operator / QA Inspector" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} /></div>
            </div>
            <button type="submit" className="btn btn-primary">Save Employee</button>
          </form>
        </div>
      )}

      <div className="card">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Code</th><th>Name</th><th>Email / Phone</th><th>Role</th>
                <th>Department</th><th>Supervisor</th><th>Status</th>
                {user.role === 'Admin' && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><strong>{u.employee_code}</strong></td>
                  <td><div>{u.full_name}</div><div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{u.designation}</div></td>
                  <td><div>{u.email}</div><div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{u.phone || '-'}</div></td>
                  <td><span className="badge badge-progress">{u.role}</span></td>
                  <td>{u.department_name || '-'}</td>
                  <td>{u.supervisor_name || '-'}</td>
                  <td><span className={`badge ${u.is_active ? 'badge-completed' : 'badge-overdue'}`}>{u.is_active ? 'Active' : 'Inactive'}</span></td>
                  {user.role === 'Admin' && (
                    <td>
                      <button className="btn btn-sm" onClick={() => toggleActive(u)}>
                        {u.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
