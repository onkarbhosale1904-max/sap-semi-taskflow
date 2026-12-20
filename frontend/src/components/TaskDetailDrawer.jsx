import React, { useEffect, useState } from 'react';
import { X, Paperclip, Send, CheckCircle, XCircle, RefreshCw } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from './StatusBadge';
import PriorityBadge from './PriorityBadge';

export default function TaskDetailDrawer({ taskId, employees, onClose, onUpdated }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [comment, setComment] = useState('');
  const [reviewRemarks, setReviewRemarks] = useState('');
  const [reassignId, setReassignId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const res = await apiRequest(`/tasks/${taskId}`);
      setData(res);
      setReassignId(res.task.assigned_to);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => { load(); }, [taskId]);

  const updateStatus = async (nextStatus) => {
    setBusy(true); setError('');
    try {
      await apiRequest(`/tasks/${taskId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus })
      });
      await load();
      onUpdated();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  const handleReview = async (decision) => {
    setBusy(true); setError('');
    try {
      await apiRequest(`/tasks/${taskId}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision, remarks: reviewRemarks })
      });
      setReviewRemarks('');
      await load();
      onUpdated();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  const handleReassign = async () => {
    setBusy(true); setError('');
    try {
      await apiRequest(`/tasks/${taskId}/reassign`, {
        method: 'PATCH',
        body: JSON.stringify({ assigned_to: Number(reassignId), reason: 'Supervisor/Admin reassignment' })
      });
      await load();
      onUpdated();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  const handleComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setBusy(true);
    try {
      await apiRequest(`/tasks/${taskId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ comment })
      });
      setComment('');
      await load();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    setBusy(true);
    try {
      await apiRequest(`/tasks/${taskId}/attachments`, { method: 'POST', body: fd });
      await load();
      onUpdated();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); e.target.value = ''; }
  };

  if (!data) {
    return (
      <div className="drawer-overlay" onClick={onClose}>
        <div className="drawer" onClick={(e) => e.stopPropagation()}>Loading task details...</div>
      </div>
    );
  }

  const { task, comments, attachments, activity } = data;
  const isSupervisorOrAdmin = ['Admin', 'Supervisor'].includes(user.role);

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="card-header">
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 700 }}>{task.task_code} · {task.department_name}</div>
            <h3 className="card-title" style={{ marginTop: 2 }}>{task.title}</h3>
          </div>
          <button className="btn btn-sm" onClick={onClose}><X size={16} /></button>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
          <StatusBadge status={task.status} isOverdue={task.is_overdue} />
          <PriorityBadge priority={task.priority} />
          {task.recurrence_type !== 'None' && <span className="badge badge-progress">{task.recurrence_type} Recurring</span>}
        </div>

        {error && <div style={{ color: '#dc2626', marginBottom: 10, fontWeight: 600 }}>{error}</div>}
        {task.rejection_remarks && (
          <div style={{ background: '#fee2e2', color: '#991b1b', padding: 10, borderRadius: 8, marginBottom: 12, fontSize: 13 }}>
            <strong>Supervisor Rejection Remarks:</strong> {task.rejection_remarks}
          </div>
        )}

        <p style={{ color: 'var(--text-secondary)', marginBottom: 14 }}>{task.description || 'No description provided.'}</p>

        <div className="card" style={{ padding: 12, fontSize: 12.5 }}>
          <div className="form-row">
            <div><strong>Assigned To:</strong> {task.assigned_name}</div>
            <div><strong>Supervisor:</strong> {task.supervisor_name}</div>
            <div><strong>Start Date:</strong> {task.start_date ? new Date(task.start_date).toLocaleDateString() : '-'}</div>
            <div><strong>Due Date:</strong> {new Date(task.due_date).toLocaleString()}</div>
          </div>
        </div>

        {/* Status Actions */}
        {task.status !== 'Completed' && (
          <div className="card" style={{ padding: 12 }}>
            <div className="form-label">Update Workflow Status</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {task.status !== 'In Progress' && <button disabled={busy} className="btn btn-sm btn-primary" onClick={() => updateStatus('In Progress')}>Start / In Progress</button>}
              {task.status !== 'On Hold' && <button disabled={busy} className="btn btn-sm" onClick={() => updateStatus('On Hold')}>Put On Hold</button>}
              {task.status !== 'Submitted for Verification' && (
                <button disabled={busy} className="btn btn-sm btn-success" onClick={() => updateStatus('Submitted for Verification')}>
                  Submit for Verification
                </button>
              )}
            </div>
          </div>
        )}

        {/* Supervisor / Admin Review Box */}
        {isSupervisorOrAdmin && task.status === 'Submitted for Verification' && (
          <div className="card" style={{ padding: 12, borderColor: '#6d28d9' }}>
            <div className="form-label">Supervisor Verification</div>
            <textarea
              className="textarea"
              rows={2}
              placeholder="Add approval note or mandatory rejection remarks..."
              value={reviewRemarks}
              onChange={(e) => setReviewRemarks(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button disabled={busy} className="btn btn-sm btn-success" onClick={() => handleReview('approve')}>
                <CheckCircle size={14} /> Approve & Complete
              </button>
              <button disabled={busy} className="btn btn-sm btn-danger" onClick={() => handleReview('reject')}>
                <XCircle size={14} /> Reject (Return to In Progress)
              </button>
            </div>
          </div>
        )}

        {/* Reassign (Admin / Supervisor) */}
        {isSupervisorOrAdmin && employees?.length > 0 && task.status !== 'Completed' && (
          <div className="card" style={{ padding: 12 }}>
            <div className="form-label">Reassign Task</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <select className="select" value={reassignId} onChange={(e) => setReassignId(e.target.value)}>
                {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name} ({e.employee_code})</option>)}
              </select>
              <button disabled={busy} className="btn btn-sm" onClick={handleReassign}><RefreshCw size={14} /> Reassign</button>
            </div>
          </div>
        )}

        {/* Attachments */}
        <div className="card" style={{ padding: 12 }}>
          <div className="card-header" style={{ marginBottom: 8 }}>
            <span className="form-label" style={{ margin: 0 }}>Attachments ({attachments.length})</span>
            <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
              <Paperclip size={14} /> Upload File
              <input type="file" style={{ display: 'none' }} onChange={handleUpload} />
            </label>
          </div>
          {attachments.length === 0 ? (
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>No images or documents uploaded yet.</div>
          ) : (
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {attachments.map((a) => (
                <li key={a.id} style={{ fontSize: 12.5 }}>
                  <a href={`/uploads/${a.stored_name}`} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)', fontWeight: 600 }}>
                    {a.original_name}
                  </a>{' '}
                  <span style={{ color: 'var(--text-muted)' }}>({Math.round(a.file_size / 1024)} KB · {a.uploader_name})</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Comments */}
        <div className="card" style={{ padding: 12 }}>
          <div className="form-label">Comments & Progress Updates ({comments.length})</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
            {comments.map((c) => (
              <div key={c.id} style={{ padding: 8, borderRadius: 6, background: c.is_rejection ? '#fee2e2' : 'var(--bg-subtle)', fontSize: 12.5 }}>
                <strong>{c.author_name}</strong> <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>({c.author_role} · {new Date(c.created_at).toLocaleString()})</span>
                <div style={{ marginTop: 3 }}>{c.comment}</div>
              </div>
            ))}
          </div>
          <form onSubmit={handleComment} style={{ display: 'flex', gap: 8 }}>
            <input className="input" placeholder="Write progress update or instruction..." value={comment} onChange={(e) => setComment(e.target.value)} />
            <button disabled={busy} className="btn btn-primary btn-sm" type="submit"><Send size={14} /></button>
          </form>
        </div>

        {/* Activity Timeline */}
        <div className="card" style={{ padding: 12 }}>
          <div className="form-label">Activity Timeline</div>
          <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
            {activity.map((act) => (
              <li key={act.id} style={{ borderLeft: '2px solid var(--accent)', paddingLeft: 8 }}>
                <strong>{act.action}</strong> {act.new_value ? `→ ${act.new_value}` : ''}
                {act.details ? ` — ${act.details}` : ''}
                <div style={{ color: 'var(--text-muted)', fontSize: 11 }}>{act.actor_name || 'System'} · {new Date(act.created_at).toLocaleString()}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
