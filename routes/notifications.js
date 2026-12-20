const express = require('express');
const db = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { logAudit } = require('../services/auditService');

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const r = await db.query(
      `SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 60`,
      [req.user.id]
    );
    const unread = r.rows.filter((n) => !n.is_read).length;
    res.json({ notifications: r.rows, unreadCount: unread });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', authenticate, async (req, res, next) => {
  try {
    await db.query(`UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2`, [req.params.id, req.user.id]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/mark-all-read', authenticate, async (req, res, next) => {
  try {
    await db.query(`UPDATE notifications SET is_read = TRUE WHERE user_id = $1`, [req.user.id]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Admin notification settings
router.get('/settings', authenticate, authorize('Admin'), async (_req, res, next) => {
  try {
    const r = await db.query('SELECT * FROM notification_settings WHERE id = 1');
    res.json({ settings: r.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.put('/settings', authenticate, authorize('Admin'), async (req, res, next) => {
  try {
    const s = req.body || {};
    const r = await db.query(
      `UPDATE notification_settings
       SET in_app_enabled = COALESCE($1, in_app_enabled),
           email_enabled = COALESCE($2, email_enabled),
           whatsapp_enabled = COALESCE($3, whatsapp_enabled),
           reminder_hours_before = COALESCE($4, reminder_hours_before),
           notify_on_assign = COALESCE($5, notify_on_assign),
           notify_on_status_change = COALESCE($6, notify_on_status_change),
           notify_on_submit = COALESCE($7, notify_on_submit),
           notify_on_review = COALESCE($8, notify_on_review),
           notify_on_overdue = COALESCE($9, notify_on_overdue),
           updated_by = $10, updated_at = NOW()
       WHERE id = 1 RETURNING *`,
      [
        s.in_app_enabled, s.email_enabled, s.whatsapp_enabled, s.reminder_hours_before,
        s.notify_on_assign, s.notify_on_status_change, s.notify_on_submit, s.notify_on_review,
        s.notify_on_overdue, req.user.id
      ]
    );
    await logAudit({ userId: req.user.id, action: 'UPDATE_NOTIFICATION_SETTINGS', entityType: 'settings', entityId: '1', ipAddress: req.ip });
    res.json({ settings: r.rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
