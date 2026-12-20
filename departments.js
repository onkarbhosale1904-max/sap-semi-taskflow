const express = require('express');
const db = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { logAudit } = require('../services/auditService');

const router = express.Router();

router.get('/', authenticate, async (_req, res, next) => {
  try {
    const r = await db.query(
      `SELECT d.*,
              COUNT(DISTINCT u.id) FILTER (WHERE u.is_active) ::int AS employee_count,
              COUNT(DISTINCT t.id)::int AS task_count
       FROM departments d
       LEFT JOIN users u ON u.department_id = d.id
       LEFT JOIN tasks t ON t.department_id = d.id
       GROUP BY d.id
       ORDER BY d.name ASC`
    );
    res.json({ departments: r.rows });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, authorize('Admin'), async (req, res, next) => {
  try {
    const { name, code, description } = req.body || {};
    if (!name || !code) return res.status(400).json({ error: 'Name and code are required' });
    const r = await db.query(
      `INSERT INTO departments (name, code, description) VALUES ($1, UPPER($2), $3) RETURNING *`,
      [name.trim(), code.trim(), description || '']
    );
    await logAudit({ userId: req.user.id, action: 'CREATE_DEPARTMENT', entityType: 'department', entityId: r.rows[0].id, ipAddress: req.ip });
    res.status(201).json({ department: r.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authenticate, authorize('Admin'), async (req, res, next) => {
  try {
    const { name, code, description } = req.body || {};
    const r = await db.query(
      `UPDATE departments SET name = COALESCE($1, name), code = COALESCE(UPPER($2), code), description = COALESCE($3, description)
       WHERE id = $4 RETURNING *`,
      [name, code, description, req.params.id]
    );
    if (r.rows.length === 0) return res.status(404).json({ error: 'Department not found' });
    await logAudit({ userId: req.user.id, action: 'UPDATE_DEPARTMENT', entityType: 'department', entityId: req.params.id, ipAddress: req.ip });
    res.json({ department: r.rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
