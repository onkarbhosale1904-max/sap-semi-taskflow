const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { logAudit } = require('../services/auditService');
const { dispatchNotification } = require('../services/notificationService');

const router = express.Router();

const normalizeText = (val) => String(val || '').trim().replace(/\s+/g, ' ').toLowerCase();

const findUsersByIdentifier = async (identifier) => {
  const r = await db.query(
    `SELECT u.*, d.name AS department_name
     FROM users u
     LEFT JOIN departments d ON d.id = u.department_id
     WHERE LOWER(TRIM(COALESCE(u.employee_code, ''))) = LOWER(TRIM($1))
        OR REGEXP_REPLACE(LOWER(TRIM(COALESCE(u.full_name, ''))), '\\s+', ' ', 'g') = REGEXP_REPLACE(LOWER(TRIM($1)), '\\s+', ' ', 'g')
        OR LOWER(TRIM(COALESCE(u.email, ''))) = LOWER(TRIM($1))`,
    [identifier]
  );

  const needle = normalizeText(identifier);
  const codeMatches = r.rows.filter((row) => normalizeText(row.employee_code) === needle);
  const nameMatches = r.rows.filter((row) => normalizeText(row.full_name) === needle);
  const emailMatches = r.rows.filter((row) => row.email && normalizeText(row.email) === needle);

  if (codeMatches.length > 0) return { type: 'code', rows: codeMatches };
  if (nameMatches.length > 0) return { type: 'name', rows: nameMatches };
  if (emailMatches.length > 0) return { type: 'email', rows: emailMatches };
  return { type: 'none', rows: [] };
};

router.post('/login', async (req, res, next) => {
  try {
    const identifierRaw =
      req.body?.email ||
      req.body?.identifier ||
      req.body?.username ||
      req.body?.full_name ||
      req.body?.employee_code ||
      '';
    const password = req.body?.password || '';
    const identifier = String(identifierRaw).trim();

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Full Name or Employee Code and password are required' });
    }

    const match = await findUsersByIdentifier(identifier);
    if (match.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    let user;
    if (match.rows.length === 1) {
      user = match.rows[0];
    } else {
      const activeRows = match.rows.filter((row) => row.is_active);
      if (activeRows.length === 1) {
        user = activeRows[0];
      } else if (match.type === 'email') {
        return res.status(409).json({
          error: 'This email is shared by multiple employees. Please login using your Full Name or Employee Code.'
        });
      } else {
        return res.status(409).json({
          error: 'Multiple accounts share this name. Please login using your Employee Code.'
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
    const raw = req.body?.email || req.body?.identifier || req.body?.employee_code || '';
    const identifier = String(raw).trim();
    if (!identifier) return res.status(400).json({ error: 'Employee Code, Full Name, or Email is required' });

    const match = await findUsersByIdentifier(identifier);
    const activeRows = match.rows.filter((row) => row.is_active);
    if (activeRows.length > 1) {
      return res.status(409).json({
        error: 'Multiple accounts match this detail. Please enter your Employee Code or ask Admin to reset your password.'
      });
    }
    if (activeRows.length === 1) {
      const token = crypto.randomBytes(20).toString('hex');
      const expires = new Date(Date.now() + 3600000);
      await db.query('UPDATE users SET reset_token = $1, reset_token_expires = $2 WHERE id = $3', [token, expires, activeRows[0].id]);
      await dispatchNotification({
        userId: activeRows[0].id,
        eventType: 'PASSWORD_RESET',
        title: 'Password Reset Token',
        message: `Use this password reset token within 1 hour: ${token}`
      });
    }
    res.json({ message: 'If that account exists, a reset token has been sent via configured channels.' });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const raw = req.body?.email || req.body?.identifier || req.body?.employee_code || '';
    const identifier = String(raw).trim();
    const { token, newPassword } = req.body || {};
    if (!identifier || !token || !newPassword || newPassword.length < 8) {
      return res.status(400).json({ error: 'Account ID, token, and 8+ char password are required' });
    }

    const r = await db.query(
      `SELECT id
       FROM users
       WHERE (
         LOWER(TRIM(COALESCE(employee_code, ''))) = LOWER(TRIM($1))
         OR REGEXP_REPLACE(LOWER(TRIM(COALESCE(full_name, ''))), '\\s+', ' ', 'g') = REGEXP_REPLACE(LOWER(TRIM($1)), '\\s+', ' ', 'g')
         OR LOWER(TRIM(COALESCE(email, ''))) = LOWER(TRIM($1))
       )
       AND reset_token = $2
       AND reset_token_expires > NOW()`,
      [identifier, token.trim()]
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
