const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { logAudit } = require('../services/auditService');

const router = express.Router();

// GET /api/users (Admin sees all; Supervisor sees team + supervisors; Employee sees own dept)
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { role, department_id, search, include_inactive } = req.query;
    const params = [];
    const where = [];

    if (include_inactive !== 'true') {
      where.push('u.is_active = TRUE');
    }
    if (req.user.role === 'Supervisor') {
      params.push(req.user.id);
      where.push(`(u.supervisor_id = $${params.length} OR u.id = $${params.length})`);
    } else if (req.user.role === 'Employee') {
      params.push(req.user.id);
      where.push(`u.id = $${params.length}`);
    }

    if (role) {
      params.push(role);
      where.push(`u.role = $${params.length}`);
    }
    if (department_id) {
      params.push(department_id);
      where.push(`u.department_id = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      where.push(`(u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR u.employee_code ILIKE $${params.length})`);
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const r = await db.query(
      `SELECT u.id, u.employee_code, u.full_name, u.email, u.phone, u.role, u.department_id,
              d.name AS department_name, u.supervisor_id, s.full_name AS supervisor_name,
              u.designation, u.is_active, u.created_at
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN users s ON s.id = u.supervisor_id
       ${whereClause}
       ORDER BY u.role ASC, u.full_name ASC`,
      params
    );
    res.json({ users: r.rows });
  } catch (err) {
    next(err);
  }
});

// POST /api/users (Admin creates employee/supervisor/admin)
router.post('/', authenticate, authorize('Admin'), async (req, res, next) => {
  try {
    const { employee_code, full_name, email, phone, password, role, department_id, supervisor_id, designation } = req.body || {};
    if (!employee_code || !full_name || !email || !role) {
      return res.status(400).json({ error: 'Employee code, full name, email, and role are required' });
    }
    const hash = await bcrypt.hash(password || 'Password@123', 10);
    const r = await db.query(
      `INSERT INTO users (employee_code, full_name, email, phone, password_hash, role, department_id, supervisor_id, designation)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING id, employee_code, full_name, email, phone, role, department_id, supervisor_id, designation, is_active`,
      [employee_code.trim(), full_name.trim(), email.trim().toLowerCase(), phone || null, hash, role, department_id || null, supervisor_id || null, designation || null]
    );
    await logAudit({ userId: req.user.id, action: 'CREATE_USER', entityType: 'user', entityId: r.rows[0].id, ipAddress: req.ip, metadata: { role, email } });
    res.status(201).json({ user: r.rows[0] });
  } catch (err) {
    next(err);
  }
});

// PUT /api/users/:id (Admin updates employee details, role, supervisor, active status)
router.put('/:id', authenticate, authorize('Admin'), async (req, res, next) => {
  try {
    const { full_name, phone, role, department_id, supervisor_id, designation, is_active } = req.body || {};
    const r = await db.query(
      `UPDATE users
       SET full_name = COALESCE($1, full_name),
           phone = COALESCE($2, phone),
           role = COALESCE($3, role),
           department_id = $4,
           supervisor_id = $5,
           designation = COALESCE($6, designation),
           is_active = COALESCE($7, is_active),
           updated_at = NOW()
       WHERE id = $8
       RETURNING id, employee_code, full_name, email, phone, role, department_id, supervisor_id, designation, is_active`,
      [full_name, phone, role, department_id || null, supervisor_id || null, designation, is_active, req.params.id]
    );
    if (r.rows.length === 0) return res.status(404).json({ error: 'User not found' });
    await logAudit({ userId: req.user.id, action: 'UPDATE_USER', entityType: 'user', entityId: req.params.id, ipAddress: req.ip, metadata: { role, is_active } });
    res.json({ user: r.rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
