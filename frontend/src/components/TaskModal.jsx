import React, { useState } from 'react';
import { X } from 'lucide-react';
import { apiRequest } from '../services/api';

export default function TaskModal({ employees, departments, onClose, onCreated }) {
  const [form, setForm] = useState({
    title: '',
    description: '',
    assigned_to: employees[0]?.id || '',
    department_id: '',
    priority: 'Medium',
    start_date: new Date().toISOString().slice(0, 10),
    due_date: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
    recurrence_type: 'None'
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiRequest('/tasks', {
        method: 'POST',
        body: JSON.stringify(form)
      });
      onCreated();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="card-header">
          <h3 className="card-title">Assign New Daily Task</h3>
          <button className="btn btn-sm" onClick={onClose}><X size={16} /></button>
        </div>
        {error && <div style={{ color: '#dc2626', marginBottom: 10 }}>{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Task Title *</label>
            <input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Inspect Ø70 H7 Housing Bore Concentricity" />
          </div>
          <div className="form-group">
            <label className="form-label">Detailed Description</label>
            <textarea className="textarea" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Machine number, drawing revision, acceptance criteria..." />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Assign To Employee *</label>
              <select className="select" required value={form.assigned_to} onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}>
                <option value="">Select Employee</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.full_name} ({emp.employee_code})</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Department</label>
              <select className="select" value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })}>
                <option value="">Auto (Employee Dept)</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Priority</label>
              <select className="select" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option>Low</option><option>Medium</option><option>High</option><option>Critical</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Recurrence</label>
              <select className="select" value={form.recurrence_type} onChange={(e) => setForm({ ...form, recurrence_type: e.target.value })}>
                <option value="None">One-Time Task</option>
                <option value="Daily">Daily Recurring</option>
                <option value="Weekly">Weekly Recurring</option>
                <option value="Monthly">Monthly Recurring</option>
              </select>
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Start Date</label>
              <input type="date" className="input" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Due Date & Time *</label>
              <input type="datetime-local" className="input" required value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Assigning...' : 'Assign Task'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
