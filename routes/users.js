const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { logAudit } = require('../services/auditService');

const router = express.Router();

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
    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      const p = params.length;
      where.push(
        `(u.full_name ILIKE $${p} OR COALESCE(u.email, '') ILIKE $${p} OR u.employee_code ILIKE $${p} OR COALESCE(u.phone, '') ILIKE $${p} OR COALESCE(u.designation, '') ILIKE $${p} OR COALESCE(d.name, '') ILIKE $${p} OR COALESCE(s.full_name, '') ILIKE $${p})`
      );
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

router.post('/', authenticate, authorize('Admin'), async (req, res, next) => {
  try {
    const { employee_code, full_name, email, phone, password, role, department_id, supervisor_id, designation } = req.body || {};
    if (!employee_code || !full_name || !role) {
      return res.status(400).json({ error: 'Employee code, full name, and role are required' });
    }

    const cleanEmail = email && String(email).trim() ? String(email).trim().toLowerCase() : null;
    const cleanPhone = phone && String(phone).trim() ? String(phone).trim() : null;
    const cleanDesig = designation && String(designation).trim() ? String(designation).trim() : null;

    const rawPassword = typeof password === 'string' && password.length > 0 ? password : 'Password@123';
    if (rawPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const hash = await bcrypt.hash(rawPassword, 10);
    const r = await db.query(
      `INSERT INTO users (employee_code, full_name, email, phone, password_hash, role, department_id, supervisor_id, designation)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING id, employee_code, full_name, email, phone, role, department_id, supervisor_id, designation, is_active`,
      [
        String(employee_code).trim(),
        String(full_name).trim(),
        cleanEmail,
        cleanPhone,
        hash,
        role,
        department_id || null,
        supervisor_id || null,
        cleanDesig
      ]
    );
    await logAudit({
      userId: req.user.id,
      action: 'CREATE_USER',
      entityType: 'user',
      entityId: r.rows[0].id,
      ipAddress: req.ip,
      metadata: { role, email: r.rows[0].email, employee_code: r.rows[0].employee_code }
    });
    res.status(201).json({ user: r.rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      const detail = `${err.constraint || ''} ${err.detail || ''}`.toLowerCase();
      if (detail.includes('employee_code')) {
        return res.status(409).json({ error: 'Employee Code already exists' });
      }
      if (detail.includes('email')) {
        return res.status(409).json({ error: 'Shared emails are blocked by database. Run the Neon SQL query to drop the email unique constraint.' });
      }
      return res.status(409).json({ error: 'Duplicate Employee Code' });
    }
    next(err);
  }
});

router.put('/:id', authenticate, authorize('Admin'), async (req, res, next) => {
  try {
    const existingRes = await db.query('SELECT * FROM users WHERE id = $1', [req.params.id]);
    if (existingRes.rows.length === 0) return res.status(404).json({ error: 'User not found' });
    const ex = existingRes.rows[0];

    const { employee_code, full_name, email, phone, role, department_id, supervisor_id, designation, is_active } = req.body || {};

    const nextCode = employee_code !== undefined && employee_code !== null ? String(employee_code).trim() : ex.employee_code;
    const nextName = full_name !== undefined && full_name !== null ? String(full_name).trim() : ex.full_name;
    const nextEmail = email !== undefined
      ? (email && String(email).trim() ? String(email).trim().toLowerCase() : null)
      : ex.email;
    const nextPhone = phone !== undefined
      ? (phone && String(phone).trim() ? String(phone).trim() : null)
      : ex.phone;
    const nextRole = role !== undefined && role !== null ? role : ex.role;
    const nextDept = department_id !== undefined ? (department_id || null) : ex.department_id;
    const nextSup = supervisor_id !== undefined ? (supervisor_id || null) : ex.supervisor_id;
    const nextDesig = designation !== undefined
      ? (designation && String(designation).trim() ? String(designation).trim() : null)
      : ex.designation;
    const nextActive = is_active !== undefined ? Boolean(is_active) : ex.is_active;

    if (!nextCode || !nextName || !nextRole) {
      return res.status(400).json({ error: 'Employee code, full name, and role are required' });
    }
    if (nextSup && String(nextSup) === String(req.params.id)) {
      return res.status(400).json({ error: 'An employee cannot be assigned as their own supervisor' });
    }

    const r = await db.query(
      `UPDATE users
       SET employee_code = $1,
           full_name = $2,
           email = $3,
           phone = $4,
           role = $5,
           department_id = $6,
           supervisor_id = $7,
           designation = $8,
           is_active = $9,
           updated_at = NOW()
       WHERE id = $10
       RETURNING id, employee_code, full_name, email, phone, role, department_id, supervisor_id, designation, is_active`,
      [nextCode, nextName, nextEmail, nextPhone, nextRole, nextDept, nextSup, nextDesig, nextActive, req.params.id]
    );
    await logAudit({
      userId: req.user.id,
      action: 'UPDATE_USER',
      entityType: 'user',
      entityId: req.params.id,
      ipAddress: req.ip,
      metadata: { role: nextRole, is_active: nextActive, employee_code: nextCode }
    });
    res.json({ user: r.rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      const detail = `${err.constraint || ''} ${err.detail || ''}`.toLowerCase();
      if (detail.includes('employee_code')) {
        return res.status(409).json({ error: 'Employee Code already exists' });
      }
      if (detail.includes('email')) {
        return res.status(409).json({ error: 'Shared emails are blocked by database. Run the Neon SQL query to drop the email unique constraint.' });
      }
      return res.status(409).json({ error: 'Duplicate Employee Code' });
    }
    next(err);
  }
});

router.post('/:id/reset-password', authenticate, authorize('Admin'), async (req, res, next) => {
  try {
    const newPassword = req.body?.newPassword ?? req.body?.password ?? '';
    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const hash = await bcrypt.hash(newPassword, 10);
    const r = await db.query(
      `UPDATE users
       SET password_hash = $1, reset_token = NULL, reset_token_expires = NULL, updated_at = NOW()
       WHERE id = $2
       RETURNING id, employee_code, full_name, email`,
      [hash, req.params.id]
    );
    if (r.rows.length === 0) return res.status(404).json({ error: 'User not found' });

    await logAudit({
      userId: req.user.id,
      action: 'RESET_EMPLOYEE_PASSWORD',
      entityType: 'user',
      entityId: req.params.id,
      ipAddress: req.ip,
      metadata: { employee_code: r.rows[0].employee_code }
    });
    res.json({ message: 'Password updated successfully', user: r.rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
