import React, { useEffect, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import PriorityBadge from '../components/PriorityBadge';
import TaskModal from '../components/TaskModal';
import TaskDetailDrawer from '../components/TaskDetailDrawer';

export default function Tasks() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [filters, setFilters] = useState({ search: '', status: '', priority: '', department_id: '', overdue: '' });
  const [showCreate, setShowCreate] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState(null);

  const loadTasks = async () => {
    const qs = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => { if (v) qs.set(k, v); });
    const res = await apiRequest(`/tasks?${qs.toString()}`);
    setTasks(res.tasks || []);
  };

  useEffect(() => {
    apiRequest('/departments').then((r) => setDepartments(r.departments || [])).catch(() => {});
    if (['Admin', 'Supervisor'].includes(user.role)) {
      apiRequest('/users?role=Employee').then((r) => setEmployees(r.users || [])).catch(() => {});
    }
  }, [user.role]);

  useEffect(() => { loadTasks(); }, [filters]);

  return (
    <div>
      <div className="card-header">
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 800 }}>Daily Task Register</h2>
          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Click any task row to update status, comment, upload files, or verify</div>
        </div>
        {['Admin', 'Supervisor'].includes(user.role) && (
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            <Plus size={16} /> Assign New Task
          </button>
        )}
      </div>

      <div className="card">
        <div className="filter-bar">
          <div style={{ position: 'relative', flex: '1 1 220px' }}>
            <Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-muted)' }} />
            <input
              className="input"
              style={{ paddingLeft: 32, width: '100%' }}
              placeholder="Search Task ID, title, employee..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            />
          </div>
          <select className="select" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="">All Statuses</option>
            <option>Pending</option>
            <option>In Progress</option>
            <option>On Hold</option>
            <option>Submitted for Verification</option>
            <option>Completed</option>
          </select>
          <select className="select" value={filters.priority} onChange={(e) => setFilters({ ...filters, priority: e.target.value })}>
            <option value="">All Priorities</option>
            <option>Low</option><option>Medium</option><option>High</option><option>Critical</option>
          </select>
          {user.role === 'Admin' && (
            <select className="select" value={filters.department_id} onChange={(e) => setFilters({ ...filters, department_id: e.target.value })}>
              <option value="">All Departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          )}
          <select className="select" value={filters.overdue} onChange={(e) => setFilters({ ...filters, overdue: e.target.value })}>
            <option value="">All Deadlines</option>
            <option value="true">Overdue Only</option>
          </select>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Task ID</th><th>Title</th><th>Assigned To</th><th>Department</th>
                <th>Priority</th><th>Due Date</th><th>Status</th><th>Recurrence</th>
              </tr>
            </thead>
            <tbody>
              {tasks.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>No tasks match current filters.</td></tr>
              ) : (
                tasks.map((t) => (
                  <tr key={t.id} style={{ cursor: 'pointer' }} onClick={() => setSelectedTaskId(t.id)}>
                    <td><strong>{t.task_code}</strong></td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{t.title}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {t.comment_count} comments · {t.attachment_count} files
                      </div>
                    </td>
                    <td>{t.assigned_name}</td>
                    <td>{t.department_name || '-'}</td>
                    <td><PriorityBadge priority={t.priority} /></td>
                    <td>{new Date(t.due_date).toLocaleString()}</td>
                    <td><StatusBadge status={t.status} isOverdue={t.is_overdue} /></td>
                    <td>{t.recurrence_type}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showCreate && (
        <TaskModal
          employees={employees}
          departments={departments}
          onClose={() => setShowCreate(false)}
          onCreated={loadTasks}
        />
      )}

      {selectedTaskId && (
        <TaskDetailDrawer
          taskId={selectedTaskId}
          employees={employees}
          onClose={() => setSelectedTaskId(null)}
          onUpdated={loadTasks}
        />
      )}
    </div>
  );
}
