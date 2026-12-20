const express = require('express');
const db = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, authorize('Admin'), async (_req, res, next) => {
  try {
    const r = await db.query(
      `SELECT a.*, u.full_name AS user_name, u.employee_code
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.user_id
       ORDER BY a.created_at DESC
       LIMIT 150`
    );
    res.json({ logs: r.rows });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
