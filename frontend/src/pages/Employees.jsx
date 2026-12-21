import React, { useEffect, useMemo, useState } from 'react';
import { UserPlus, Search, X, Eye, EyeOff, Key, Edit2, Copy, Check } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';

const emptyForm = {
  employee_code: '',
  full_name: '',
  email: '',
  phone: '',
  password: '',
  role: 'Employee',
  department_id: '',
  supervisor_id: '',
  designation: ''
};

export default function Employees() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [showCreatePass, setShowCreatePass] = useState(false);
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState(emptyForm);
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [resetTarget, setResetTarget] = useState(null);
  const [resetPassword, setResetPassword] = useState('');
  const [showResetPass, setShowResetPass] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetting, setResetting] = useState(false);

  const [savedCreds, setSavedCreds] = useState(null);
  const [copied, setCopied] = useState(false);

  const load = async () => {
    try {
      setPageError('');
      const [uRes, dRes] = await Promise.all([
        apiRequest('/users?include_inactive=true'),
        apiRequest('/departments')
      ]);
      setUsers(uRes.users || []);
      setDepartments(dRes.departments || []);
    } catch (err) {
      setPageError(err.message || 'Failed to load employees');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const activeSupervisors = useMemo(
    () => users.filter((u) => (u.role === 'Supervisor' || u.role === 'Admin') && u.is_active),
    [users]
  );

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false;
      if (deptFilter && String(u.department_id) !== String(deptFilter)) return false;
      if (statusFilter === 'active' && !u.is_active) return false;
      if (statusFilter === 'inactive' && u.is_active) return false;
      if (!q) return true;
      return [
        u.employee_code,
        u.full_name,
        u.email,
        u.phone,
        u.role,
        u.department_name,
        u.supervisor_name,
        u.designation
      ]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q));
    });
  }, [users, searchTerm, roleFilter, deptFilter, statusFilter]);

  const hasFilters = Boolean(searchTerm.trim() || roleFilter || deptFilter || statusFilter);

  const clearFilters = () => {
    setSearchTerm('');
    setRoleFilter('');
    setDeptFilter('');
    setStatusFilter('');
  };

  const openAddForm = () => {
    setEditingUser(null);
    setResetTarget(null);
    setCreateError('');
    setShowCreatePass(false);
    setShowAdd((prev) => !prev);
  };

  const openEditForm = (emp) => {
    setShowAdd(false);
    setResetTarget(null);
    setEditError('');
    setEditingUser(emp);
    setEditForm({
      employee_code: emp.employee_code || '',
      full_name: emp.full_name || '',
      email: emp.email || '',
      phone: emp.phone || '',
      role: emp.role || 'Employee',
      department_id: emp.department_id || '',
      supervisor_id: emp.supervisor_id || '',
      designation: emp.designation || '',
      is_active: emp.is_active
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openResetForm = (emp) => {
    setShowAdd(false);
    setEditingUser(null);
    setResetError('');
    setResetPassword('');
    setShowResetPass(false);
    setResetTarget(emp);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    const duplicateName = users.some(
      (u) =>
        u.is_active &&
        u.full_name &&
        u.full_name.trim().toLowerCase() === form.full_name.trim().toLowerCase()
    );
    try {
      const res = await apiRequest('/users', {
        method: 'POST',
        body: JSON.stringify(form)
      });
      const created = res.user;
      setSavedCreds({
        title: 'Employee Account Created',
        employee_code: created.employee_code,
        full_name: created.full_name,
        email: created.email || '',
        password: form.password,
        duplicateName
      });
      setCopied(false);
      setShowAdd(false);
      setForm(emptyForm);
      setShowCreatePass(false);
      await load();
    } catch (err) {
      setCreateError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditError('');
    setSavingEdit(true);
    try {
      await apiRequest(`/users/${editingUser.id}`, {
        method: 'PUT',
        body: JSON.stringify(editForm)
      });
      setEditingUser(null);
      await load();
    } catch (err) {
      setEditError(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError('');
    setResetting(true);
    try {
      await apiRequest(`/users/${resetTarget.id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword: resetPassword })
      });
      const duplicateName = users.some(
        (u) =>
          u.id !== resetTarget.id &&
          u.is_active &&
          u.full_name &&
          u.full_name.trim().toLowerCase() === resetTarget.full_name.trim().toLowerCase()
      );
      setSavedCreds({
        title: 'Password Updated',
        employee_code: resetTarget.employee_code,
        full_name: resetTarget.full_name,
        email: resetTarget.email || '',
        password: resetPassword,
        duplicateName
      });
      setCopied(false);
      setResetTarget(null);
      setResetPassword('');
      setShowResetPass(false);
    } catch (err) {
      setResetError(err.message);
    } finally {
      setResetting(false);
    }
  };

  const toggleActive = async (emp) => {
    try {
      setPageError('');
      await apiRequest(`/users/${emp.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          employee_code: emp.employee_code,
          full_name: emp.full_name,
          email: emp.email || '',
          phone: emp.phone || '',
          role: emp.role,
          department_id: emp.department_id,
          supervisor_id: emp.supervisor_id,
          designation: emp.designation || '',
          is_active: !emp.is_active
        })
      });
      await load();
    } catch (err) {
      setPageError(err.message || 'Failed to update status');
    }
  };

  const handleCopyCreds = async () => {
    if (!savedCreds) return;
    const text = `SAP SEMI Login\nFull Name: ${savedCreds.full_name}\nEmployee Code: ${savedCreds.employee_code}\nPassword: ${savedCreds.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const isAdmin = user?.role === 'Admin';

  return (
    <div>
      <div className="card-header">
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 800 }}>
            Employee Directory ({hasFilters ? `${filteredUsers.length} of ${users.length}` : users.length})
          </h2>
          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
            Manage workforce roles, departments, passwords, and supervisor assignments
          </div>
        </div>
        {isAdmin && (
          <button className="btn btn-primary" onClick={openAddForm}>
            <UserPlus size={16} /> Add Employee
          </button>
        )}
      </div>

      {pageError && (
        <div
          className="card"
          style={{
            background: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.4)',
            color: '#ef4444',
            padding: '10px 14px'
          }}
        >
          {pageError}
        </div>
      )}

      {savedCreds && (
        <div
          className="card"
          style={{
            background: 'rgba(34, 197, 94, 0.12)',
            border: '1px solid rgba(34, 197, 94, 0.4)',
            padding: '14px 16px'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
            <div style={{ fontSize: 13.5, lineHeight: 1.6 }}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>{savedCreds.title}</div>
              <div>
                <strong>Full Name:</strong> {savedCreds.full_name}  | {' '}
                <strong>Emp Code:</strong> {savedCreds.employee_code}  | {' '}
                <strong>Password:</strong> {savedCreds.password}
                {savedCreds.email ? (
                  <>
                    {' '} |  <strong>Email:</strong> {savedCreds.email}
                  </>
                ) : null}
              </div>
              {savedCreds.duplicateName && (
                <div style={{ fontSize: 12.5, marginTop: 4, color: '#d97706' }}>
                  Note: Another active account shares this name, so please login using Employee Code.
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button type="button" className="btn btn-sm" onClick={handleCopyCreds}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setSavedCreds(null)}>
                <X size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {showAdd && isAdmin && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div className="card-title">Create New Employee Account</div>
            <button type="button" className="btn btn-sm" onClick={() => setShowAdd(false)}>
              <X size={14} /> Close
            </button>
          </div>
          {createError && <div style={{ color: '#ef4444', marginBottom: 10, fontSize: 13 }}>{createError}</div>}
          <form onSubmit={handleCreate}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Employee Code *</label>
                <input
                  className="input"
                  required
                  placeholder="EMP-051"
                  value={form.employee_code}
                  onChange={(e) => setForm({ ...form, employee_code: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Full Name * (Login Name)</label>
                <input
                  className="input"
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Email (Optional / Shared allowed)</label>
                <input
                  className="input"
                  type="email"
                  placeholder="Shared or personal email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Password * (min 6 chars)</label>
                <div style={{ position: 'relative' }}>
                  <input
                    className="input"
                    type={showCreatePass ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="Enter login password"
                    style={{ paddingRight: 38 }}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCreatePass((prev) => !prev)}
                    aria-label="Toggle password visibility"
                    style={{
                      position: 'absolute',
                      right: 10,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: 'var(--text-muted)',
                      display: 'flex',
                      alignItems: 'center',
                      padding: 0
                    }}
                  >
                    {showCreatePass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">WhatsApp Phone (+91...)</label>
                <input
                  className="input"
                  placeholder="+9198XXXXXXXX"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Role</label>
                <select
                  className="select"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                >
                  <option>Employee</option>
                  <option>Supervisor</option>
                  <option>Admin</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Department</label>
                <select
                  className="select"
                  value={form.department_id}
                  onChange={(e) => setForm({ ...form, department_id: e.target.value })}
                >
                  <option value="">Select Department</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Assign Supervisor</label>
                <select
                  className="select"
                  value={form.supervisor_id}
                  onChange={(e) => setForm({ ...form, supervisor_id: e.target.value })}
                >
                  <option value="">None</option>
                  {activeSupervisors.map((s) => (
                    <option key={s.id} value={s.id}>{s.full_name} ({s.role})</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Designation</label>
                <input
                  className="input"
                  placeholder="CNC Operator / QA Inspector"
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="btn btn-primary" disabled={creating}>
                {creating ? 'Saving...' : 'Save Employee'}
              </button>
              <button type="button" className="btn" onClick={() => setShowAdd(false)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {editingUser && isAdmin && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div className="card-title">Edit Employee — {editingUser.employee_code}</div>
            <button type="button" className="btn btn-sm" onClick={() => setEditingUser(null)}>
              <X size={14} /> Close
            </button>
          </div>
          {editError && <div style={{ color: '#ef4444', marginBottom: 10, fontSize: 13 }}>{editError}</div>}
          <form onSubmit={handleEdit}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Employee Code *</label>
                <input
                  className="input"
                  required
                  value={editForm.employee_code}
                  onChange={(e) => setEditForm({ ...editForm, employee_code: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Full Name * (Login Name)</label>
                <input
                  className="input"
                  required
                  value={editForm.full_name}
                  onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Email (Optional / Shared allowed)</label>
                <input
                  className="input"
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">WhatsApp Phone (+91...)</label>
                <input
                  className="input"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Role</label>
                <select
                  className="select"
                  value={editForm.role}
                  onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                >
                  <option>Employee</option>
                  <option>Supervisor</option>
                  <option>Admin</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Department</label>
                <select
                  className="select"
                  value={editForm.department_id}
                  onChange={(e) => setEditForm({ ...editForm, department_id: e.target.value })}
                >
                  <option value="">Select Department</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Assign Supervisor</label>
                <select
                  className="select"
                  value={editForm.supervisor_id}
                  onChange={(e) => setEditForm({ ...editForm, supervisor_id: e.target.value })}
                >
                  <option value="">None</option>
                  {users
                    .filter(
                      (s) =>
                        (s.role === 'Supervisor' || s.role === 'Admin') &&
                        String(s.id) !== String(editingUser.id) &&
                        (s.is_active || String(s.id) === String(editForm.supervisor_id))
                    )
                    .map((s) => (
                      <option key={s.id} value={s.id}>{s.full_name} ({s.role})</option>
                    ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Designation</label>
                <input
                  className="input"
                  value={editForm.designation}
                  onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="btn btn-primary" disabled={savingEdit}>
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
              <button type="button" className="btn" onClick={() => setEditingUser(null)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {resetTarget && isAdmin && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div className="card-title">
              Reset Password — {resetTarget.full_name} ({resetTarget.employee_code})
            </div>
            <button type="button" className="btn btn-sm" onClick={() => setResetTarget(null)}>
              <X size={14} /> Close
            </button>
          </div>
          {resetError && <div style={{ color: '#ef4444', marginBottom: 10, fontSize: 13 }}>{resetError}</div>}
          <form onSubmit={handleResetPassword} style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div className="form-group" style={{ marginBottom: 0, minWidth: 260, flex: '1 1 260px', maxWidth: 380 }}>
              <label className="form-label">New Password * (min 6 chars)</label>
              <div style={{ position: 'relative' }}>
                <input
                  className="input"
                  type={showResetPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  placeholder="Enter new password"
                  style={{ paddingRight: 38 }}
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowResetPass((prev) => !prev)}
                  aria-label="Toggle password visibility"
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    padding: 0
                  }}
                >
                  {showResetPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={resetting}>
              {resetting ? 'Updating...' : 'Update Password'}
            </button>
            <button type="button" className="btn" onClick={() => setResetTarget(null)}>
              Cancel
            </button>
          </form>
        </div>
      )}

      <div className="card">
        <div
          style={{
            display: 'flex',
            gap: 10,
            flexWrap: 'wrap',
            alignItems: 'center',
            marginBottom: 14
          }}
        >
          <div style={{ position: 'relative', flex: '1 1 240px', minWidth: 220 }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: 11,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
                pointerEvents: 'none'
              }}
            />
            <input
              className="input"
              placeholder="Search code, name, email, phone, dept, supervisor..."
              style={{ paddingLeft: 34, paddingRight: searchTerm ? 34 : 12 }}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Clear search"
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--text-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  padding: 0
                }}
              >
                <X size={15} />
              </button>
            )}
          </div>

          <select
            className="select"
            style={{ width: 'auto', minWidth: 130 }}
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="">All Roles</option>
            <option value="Admin">Admin</option>
            <option value="Supervisor">Supervisor</option>
            <option value="Employee">Employee</option>
          </select>

          <select
            className="select"
            style={{ width: 'auto', minWidth: 170 }}
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>

          <select
            className="select"
            style={{ width: 'auto', minWidth: 120 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          {hasFilters && (
            <button type="button" className="btn btn-sm" onClick={clearFilters}>
              Clear
            </button>
          )}
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Email / Phone</th>
                <th>Role</th>
                <th>Department</th>
                <th>Supervisor</th>
                <th>Status</th>
                {isAdmin && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={isAdmin ? 8 : 7} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
                    Loading employees...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 8 : 7} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
                    No employees found matching your search.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td><strong>{u.employee_code}</strong></td>
                    <td>
                      <div>{u.full_name}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{u.designation}</div>
                    </td>
                    <td>
                      <div>{u.email || '-'}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{u.phone || '-'}</div>
                    </td>
                    <td><span className="badge badge-progress">{u.role}</span></td>
                    <td>{u.department_name || '-'}</td>
                    <td>{u.supervisor_name || '-'}</td>
                    <td>
                      <span className={`badge ${u.is_active ? 'badge-completed' : 'badge-overdue'}`}>
                        {u.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    {isAdmin && (
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button type="button" className="btn btn-sm" onClick={() => openEditForm(u)}>
                            <Edit2 size={13} /> Edit
                          </button>
                          <button type="button" className="btn btn-sm" onClick={() => openResetForm(u)}>
                            <Key size={13} /> Password
                          </button>
                          <button type="button" className="btn btn-sm" onClick={() => toggleActive(u)}>
                            {u.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
