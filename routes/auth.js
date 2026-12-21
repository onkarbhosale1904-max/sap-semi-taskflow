const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { logAudit } = require('../services/auditService');
const { dispatchNotification } = require('../services/notificationService');

const router = express.Router();

router.post('/login', async (req, res, next) => {
  try {
    const identifierRaw = req.body?.email || req.body?.identifier || req.body?.username || '';
    const password = req.body?.password || '';
    const identifier = String(identifierRaw).trim();

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Employee Code, Name, or Email and password are required' });
    }

    const r = await db.query(
      `SELECT u.*, d.name AS department_name
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       WHERE LOWER(TRIM(u.email)) = LOWER($1)
          OR LOWER(TRIM(u.employee_code)) = LOWER($1)
          OR LOWER(TRIM(u.full_name)) = LOWER($1)`,
      [identifier]
    );

    if (r.rows.length === 0) return res.status(401).json({ error: 'Invalid credentials' });

    const needle = identifier.toLowerCase();
    const exactIdMatches = r.rows.filter(
      (row) =>
        (row.email && row.email.trim().toLowerCase() === needle) ||
        (row.employee_code && row.employee_code.trim().toLowerCase() === needle)
    );

    let user;
    if (exactIdMatches.length === 1) {
      user = exactIdMatches[0];
    } else if (r.rows.length === 1) {
      user = r.rows[0];
    } else {
      const activeMatches = r.rows.filter((row) => row.is_active);
      if (activeMatches.length === 1) {
        user = activeMatches[0];
      } else {
        return res.status(409).json({
          error: 'Multiple accounts share this name. Please login using your Employee Code or Email.'
        });
      }
    }

    if (!user.is_active) return res.status(403).json({ error: 'Account is deactivated. Contact Admin.' });
    if (!user.password_hash) return res.status(401).json({ error: 'Invalid credentials' });

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign(
      { userId: user.id, role: user.role },
      process.env.JWT_SECRET || 'dev_secret_change_me',
      { expiresIn: process.env.JWT_EXPIRES_IN || '12h' }
    );

    await logAudit({ userId: user.id, action: 'LOGIN', entityType: 'user', entityId: user.id, ipAddress: req.ip });

    delete user.password_hash;
    delete user.reset_token;
    res.json({ token, user });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const r = await db.query(
      `SELECT u.id, u.employee_code, u.full_name, u.email, u.phone, u.role, u.department_id,
              d.name AS department_name, u.supervisor_id, s.full_name AS supervisor_name,
              u.designation, u.is_active, u.created_at
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN users s ON s.id = u.supervisor_id
       WHERE u.id = $1`,
      [req.user.id]
    );
    res.json({ user: r.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.put('/profile', authenticate, async (req, res, next) => {
  try {
    const { full_name, phone, designation } = req.body || {};
    const r = await db.query(
      `UPDATE users
       SET full_name = COALESCE($1, full_name),
           phone = COALESCE($2, phone),
           designation = COALESCE($3, designation),
           updated_at = NOW()
       WHERE id = $4
       RETURNING id, employee_code, full_name, email, phone, role, department_id, designation`,
      [full_name, phone, designation, req.user.id]
    );
    await logAudit({ userId: req.user.id, action: 'UPDATE_PROFILE', entityType: 'user', entityId: req.user.id, ipAddress: req.ip });
    res.json({ user: r.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.post('/change-password', authenticate, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword || newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters' });
    }
    const r = await db.query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    const ok = await bcrypt.compare(currentPassword, r.rows[0].password_hash);
    if (!ok) return res.status(400).json({ error: 'Current password is incorrect' });

    const hash = await bcrypt.hash(newPassword, 10);
    await db.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [hash, req.user.id]);
    await logAudit({ userId: req.user.id, action: 'CHANGE_PASSWORD', entityType: 'user', entityId: req.user.id, ipAddress: req.ip });
    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    next(err);
  }
});

router.post('/forgot-password', async (req, res, next) => {
  try {
    const { email } = req.body || {};
    if (!email) return res.status(400).json({ error: 'Email is required' });

    const r = await db.query('SELECT id, full_name FROM users WHERE LOWER(email) = LOWER($1)', [email.trim()]);
    if (r.rows.length > 0) {
      const token = crypto.randomBytes(20).toString('hex');
      const expires = new Date(Date.now() + 3600000);
      await db.query('UPDATE users SET reset_token = $1, reset_token_expires = $2 WHERE id = $3', [token, expires, r.rows[0].id]);
      await dispatchNotification({
        userId: r.rows[0].id,
        eventType: 'PASSWORD_RESET',
        title: 'Password Reset Token',
        message: `Use this password reset token within 1 hour: ${token}`
      });
    }
    res.json({ message: 'If that email exists, a reset token has been sent via configured channels.' });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const { email, token, newPassword } = req.body || {};
    if (!email || !token || !newPassword || newPassword.length < 8) {
      return res.status(400).json({ error: 'Email, token, and 8+ char password are required' });
    }
    const r = await db.query(
      `SELECT id FROM users WHERE LOWER(email) = LOWER($1) AND reset_token = $2 AND reset_token_expires > NOW()`,
      [email.trim(), token.trim()]
    );
    if (r.rows.length === 0) return res.status(400).json({ error: 'Invalid or expired reset token' });

    const hash = await bcrypt.hash(newPassword, 10);
    await db.query(
      `UPDATE users SET password_hash = $1, reset_token = NULL, reset_token_expires = NULL, updated_at = NOW() WHERE id = $2`,
      [hash, r.rows[0].id]
    );
    await logAudit({ userId: r.rows[0].id, action: 'RESET_PASSWORD', entityType: 'user', entityId: r.rows[0].id, ipAddress: req.ip });
    res.json({ message: 'Password reset successfully. You may now log in.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
