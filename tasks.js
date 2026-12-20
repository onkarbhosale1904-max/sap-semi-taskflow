const express = require('express');
const db = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { logAudit } = require('../services/auditService');
const { dispatchNotification, getSettings } = require('../services/notificationService');

const router = express.Router();

const BASE_TASK_SELECT = `
  SELECT t.*,
         u_emp.full_name AS assigned_name, u_emp.employee_code AS assigned_code,
         u_sup.full_name AS supervisor_name,
         d.name AS department_name,
         (SELECT COUNT(*)::int FROM task_comments tc WHERE tc.task_id = t.id) AS comment_count,
         (SELECT COUNT(*)::int FROM task_attachments ta WHERE ta.task_id = t.id) AS attachment_count
  FROM tasks t
  LEFT JOIN users u_emp ON u_emp.id = t.assigned_to
  LEFT JOIN users u_sup ON u_sup.id = t.supervisor_id
  LEFT JOIN departments d ON d.id = t.department_id
`;

// GET /api/tasks (with search & advanced filters)
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { status, priority, department_id, assigned_to, overdue, search, recurrence_type } = req.query;
    const params = [];
    const where = [];

    if (req.user.role === 'Employee') {
      params.push(req.user.id);
      where.push(`t.assigned_to = $${params.length}`);
    } else if (req.user.role === 'Supervisor') {
      params.push(req.user.id);
      where.push(`(t.supervisor_id = $${params.length} OR t.assigned_to = $${params.length})`);
    }

    if (status) { params.push(status); where.push(`t.status = $${params.length}`); }
    if (priority) { params.push(priority); where.push(`t.priority = $${params.length}`); }
    if (department_id) { params.push(department_id); where.push(`t.department_id = $${params.length}`); }
    if (assigned_to) { params.push(assigned_to); where.push(`t.assigned_to = $${params.length}`); }
    if (recurrence_type) { params.push(recurrence_type); where.push(`t.recurrence_type = $${params.length}`); }
    if (overdue === 'true') { where.push(`t.status <> 'Completed' AND t.due_date < NOW()`); }
    if (search) {
      params.push(`%${search}%`);
      where.push(`(t.task_code ILIKE $${params.length} OR t.title ILIKE $${params.length} OR t.description ILIKE $${params.length} OR u_emp.full_name ILIKE $${params.length})`);
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const r = await db.query(
      `${BASE_TASK_SELECT} ${whereClause} ORDER BY t.due_date ASC, t.id DESC`,
      params
    );
    res.json({ tasks: r.rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/tasks/:id (full detail with comments, attachments, activity timeline)
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const tRes = await db.query(`${BASE_TASK_SELECT} WHERE t.id = $1`, [req.params.id]);
    if (tRes.rows.length === 0) return res.status(404).json({ error: 'Task not found' });
    const task = tRes.rows[0];

    if (req.user.role === 'Employee' && task.assigned_to !== req.user.id) {
      return res.status(403).json({ error: 'Access denied to this task' });
    }

    const [comments, attachments, activity] = await Promise.all([
      db.query(
        `SELECT tc.*, u.full_name AS author_name, u.role AS author_role
         FROM task_comments tc JOIN users u ON u.id = tc.user_id
         WHERE tc.task_id = $1 ORDER BY tc.created_at ASC`,
        [task.id]
      ),
      db.query(
        `SELECT ta.*, u.full_name AS uploader_name
         FROM task_attachments ta JOIN users u ON u.id = ta.uploaded_by
         WHERE ta.task_id = $1 ORDER BY ta.created_at DESC`,
        [task.id]
      ),
      db.query(
        `SELECT act.*, u.full_name AS actor_name
         FROM task_activity act LEFT JOIN users u ON u.id = act.actor_id
         WHERE act.task_id = $1 ORDER BY act.created_at DESC`,
        [task.id]
      )
    ]);

    res.json({
      task,
      comments: comments.rows,
      attachments: attachments.rows,
      activity: activity.rows
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/tasks (Admin or Supervisor assigns new task)
router.post('/', authenticate, authorize('Admin', 'Supervisor'), async (req, res, next) => {
  try {
    const { title, description, assigned_to, supervisor_id, department_id, priority, start_date, due_date, recurrence_type } = req.body || {};
    if (!title || !assigned_to || !due_date) {
      return res.status(400).json({ error: 'Title, assigned employee, and due date are required' });
    }

    const empRes = await db.query('SELECT id, department_id, supervisor_id FROM users WHERE id = $1', [assigned_to]);
    if (empRes.rows.length === 0) return res.status(400).json({ error: 'Assigned employee not found' });
    const emp = empRes.rows[0];

    const finalSupId = supervisor_id || (req.user.role === 'Supervisor' ? req.user.id : emp.supervisor_id || req.user.id);
    const finalDeptId = department_id || emp.department_id;
    const recType = recurrence_type || 'None';

    const countRes = await db.query('SELECT COALESCE(MAX(id), 0)::int AS max_id FROM tasks');
    const taskCode = `TSK-${new Date().getFullYear()}-${String(countRes.rows[0].max_id + 1).padStart(4, '0')}`;

    const r = await db.query(
      `INSERT INTO tasks (
         task_code, title, description, assigned_to, supervisor_id, created_by,
         department_id, priority, status, start_date, due_date, recurrence_type, recurrence_active
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'Pending',$9,$10,$11,$12)
       RETURNING *`,
      [
        taskCode, title.trim(), description || '', assigned_to, finalSupId, req.user.id,
        finalDeptId, priority || 'Medium', start_date || new Date().toISOString().slice(0, 10),
        due_date, recType, recType !== 'None'
      ]
    );
    const task = r.rows[0];

    await db.query(
      `INSERT INTO task_activity (task_id, actor_id, action, new_value, details)
       VALUES ($1, $2, 'Task Assigned', 'Pending', $3)`,
      [task.id, req.user.id, `Assigned by ${req.user.full_name} (Priority: ${task.priority})`]
    );

    const settings = await getSettings();
    if (settings.notify_on_assign) {
      await dispatchNotification({
        userId: task.assigned_to,
        taskId: task.id,
        eventType: 'TASK_ASSIGNED',
        title: `New Task Assigned: ${task.task_code}`,
        message: `"${task.title}" (Priority: ${task.priority}) is due on ${new Date(task.due_date).toLocaleString()}.`
      });
    }

    await logAudit({ userId: req.user.id, action: 'CREATE_TASK', entityType: 'task', entityId: task.task_code, ipAddress: req.ip });
    res.status(201).json({ task });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/tasks/:id/status (Workflow enforcement)
router.patch('/:id/status', authenticate, async (req, res, next) => {
  try {
    const { status, remarks } = req.body || {};
    const tRes = await db.query('SELECT * FROM tasks WHERE id = $1', [req.params.id]);
    if (tRes.rows.length === 0) return res.status(404).json({ error: 'Task not found' });
    const task = tRes.rows[0];

    const validStatuses = ['Pending', 'In Progress', 'On Hold', 'Submitted for Verification', 'Completed'];
    if (!validStatuses.includes(status)) return res.status(400).json({ error: 'Invalid task status' });

    // Employees cannot directly set Completed; they submit for verification
    if (req.user.role === 'Employee') {
      if (task.assigned_to !== req.user.id) return res.status(403).json({ error: 'Not your assigned task' });
      if (status === 'Completed') return res.status(403).json({ error: 'Submit task for supervisor verification instead of marking Completed' });
    }

    const completionDate = status === 'Completed' ? new Date() : task.completion_date;
    const isOverdue = status === 'Completed' ? false : task.is_overdue;

    const updated = await db.query(
      `UPDATE tasks
       SET status = $1, completion_date = $2, is_overdue = $3, updated_at = NOW()
       WHERE id = $4 RETURNING *`,
      [status, completionDate, isOverdue, task.id]
    );

    await db.query(
      `INSERT INTO task_activity (task_id, actor_id, action, old_value, new_value, details)
       VALUES ($1, $2, 'Status Updated', $3, $4, $5)`,
      [task.id, req.user.id, task.status, status, remarks || '']
    );

    if (remarks && remarks.trim()) {
      await db.query(
        `INSERT INTO task_comments (task_id, user_id, comment) VALUES ($1, $2, $3)`,
        [task.id, req.user.id, remarks.trim()]
      );
    }

    const settings = await getSettings();
    if (status === 'Submitted for Verification' && settings.notify_on_submit) {
      await dispatchNotification({
        userId: task.supervisor_id,
        taskId: task.id,
        eventType: 'TASK_SUBMITTED',
        title: `Verification Requested: ${task.task_code}`,
        message: `${req.user.full_name} submitted "${task.title}" for your verification.`
      });
    } else if (settings.notify_on_status_change) {
      const targetUser = req.user.id === task.assigned_to ? task.supervisor_id : task.assigned_to;
      await dispatchNotification({
        userId: targetUser,
        taskId: task.id,
        eventType: 'STATUS_UPDATE',
        title: `Status Changed: ${task.task_code}`,
        message: `"${task.title}" changed from ${task.status} to ${status} by ${req.user.full_name}.`
      });
    }

    await logAudit({ userId: req.user.id, action: 'UPDATE_TASK_STATUS', entityType: 'task', entityId: task.task_code, ipAddress: req.ip, metadata: { from: task.status, to: status } });
    res.json({ task: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

// POST /api/tasks/:id/review (Supervisor/Admin Approve or Reject submitted task)
router.post('/:id/review', authenticate, authorize('Admin', 'Supervisor'), async (req, res, next) => {
  try {
    const { decision, remarks } = req.body || {};
    if (!['approve', 'reject'].includes(decision)) {
      return res.status(400).json({ error: 'Decision must be "approve" or "reject"' });
    }
    if (decision === 'reject' && (!remarks || !remarks.trim())) {
      return res.status(400).json({ error: 'Rejection remarks are required when rejecting a task' });
    }

    const tRes = await db.query('SELECT * FROM tasks WHERE id = $1', [req.params.id]);
    if (tRes.rows.length === 0) return res.status(404).json({ error: 'Task not found' });
    const task = tRes.rows[0];

    const newStatus = decision === 'approve' ? 'Completed' : 'In Progress';
    const completionDate = decision === 'approve' ? new Date() : null;
    const rejectionRemarks = decision === 'reject' ? remarks.trim() : null;

    const updated = await db.query(
      `UPDATE tasks
       SET status = $1, completion_date = $2, rejection_remarks = $3,
           is_overdue = CASE WHEN $1 = 'Completed' THEN FALSE ELSE is_overdue END,
           updated_at = NOW()
       WHERE id = $4 RETURNING *`,
      [newStatus, completionDate, rejectionRemarks, task.id]
    );

    await db.query(
      `INSERT INTO task_activity (task_id, actor_id, action, old_value, new_value, details)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [task.id, req.user.id, decision === 'approve' ? 'Task Approved' : 'Task Rejected', task.status, newStatus, remarks || 'Approved by supervisor']
    );

    if (remarks && remarks.trim()) {
      await db.query(
        `INSERT INTO task_comments (task_id, user_id, comment, is_rejection) VALUES ($1, $2, $3, $4)`,
        [task.id, req.user.id, remarks.trim(), decision === 'reject']
      );
    }

    const settings = await getSettings();
    if (settings.notify_on_review) {
      await dispatchNotification({
        userId: task.assigned_to,
        taskId: task.id,
        eventType: decision === 'approve' ? 'TASK_APPROVED' : 'TASK_REJECTED',
        title: `${decision === 'approve' ? 'Approved' : 'Rejected'}: ${task.task_code}`,
        message: decision === 'approve'
          ? `Your task "${task.title}" was approved and marked Completed.`
          : `Your task "${task.title}" was returned to In Progress. Remarks: ${remarks.trim()}`
      });
    }

    await logAudit({ userId: req.user.id, action: `REVIEW_${decision.toUpperCase()}`, entityType: 'task', entityId: task.task_code, ipAddress: req.ip });
    res.json({ task: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/tasks/:id/reassign (Admin or Supervisor reassigns task)
router.patch('/:id/reassign', authenticate, authorize('Admin', 'Supervisor'), async (req, res, next) => {
  try {
    const { assigned_to, reason } = req.body || {};
    if (!assigned_to) return res.status(400).json({ error: 'New assignee ID is required' });

    const tRes = await db.query('SELECT * FROM tasks WHERE id = $1', [req.params.id]);
    if (tRes.rows.length === 0) return res.status(404).json({ error: 'Task not found' });
    const task = tRes.rows[0];

    const updated = await db.query(
      `UPDATE tasks SET assigned_to = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
      [assigned_to, task.id]
    );

    await db.query(
      `INSERT INTO task_activity (task_id, actor_id, action, old_value, new_value, details)
       VALUES ($1, $2, 'Task Reassigned', $3, $4, $5)`,
      [task.id, req.user.id, String(task.assigned_to), String(assigned_to), reason || 'Reassigned']
    );

    await dispatchNotification({
      userId: assigned_to,
      taskId: task.id,
      eventType: 'TASK_ASSIGNED',
      title: `Task Reassigned to You: ${task.task_code}`,
      message: `"${task.title}" has been reassigned to you by ${req.user.full_name}.`
    });

    await logAudit({ userId: req.user.id, action: 'REASSIGN_TASK', entityType: 'task', entityId: task.task_code, ipAddress: req.ip });
    res.json({ task: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

// POST /api/tasks/:id/comments
router.post('/:id/comments', authenticate, async (req, res, next) => {
  try {
    const { comment } = req.body || {};
    if (!comment || !comment.trim()) return res.status(400).json({ error: 'Comment cannot be empty' });

    const r = await db.query(
      `INSERT INTO task_comments (task_id, user_id, comment) VALUES ($1, $2, $3) RETURNING *`,
      [req.params.id, req.user.id, comment.trim()]
    );
    await db.query(
      `INSERT INTO task_activity (task_id, actor_id, action, details) VALUES ($1, $2, 'Comment Added', $3)`,
      [req.params.id, req.user.id, comment.trim().slice(0, 120)]
    );
    res.status(201).json({ comment: { ...r.rows[0], author_name: req.user.full_name, author_role: req.user.role } });
  } catch (err) {
    next(err);
  }
});

// POST /api/tasks/:id/attachments
router.post('/:id/attachments', authenticate, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'File is required' });
    const r = await db.query(
      `INSERT INTO task_attachments (task_id, uploaded_by, original_name, stored_name, mime_type, file_size)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [req.params.id, req.user.id, req.file.originalname, req.file.filename, req.file.mimetype, req.file.size]
    );
    await db.query(
      `INSERT INTO task_activity (task_id, actor_id, action, details) VALUES ($1, $2, 'Attachment Uploaded', $3)`,
      [req.params.id, req.user.id, req.file.originalname]
    );
    res.status(201).json({ attachment: r.rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
