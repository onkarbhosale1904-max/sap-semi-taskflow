const express = require('express');
const db = require('../config/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/summary', authenticate, async (req, res, next) => {
  try {
    const { period = 'monthly', department_id } = req.query;
    const params = [];
    const where = [];

    if (req.user.role === 'Employee') {
      params.push(req.user.id);
      where.push(`t.assigned_to = $${params.length}`);
    } else if (req.user.role === 'Supervisor') {
      params.push(req.user.id);
      where.push(`(t.supervisor_id = $${params.length} OR t.assigned_to = $${params.length})`);
    }
    if (department_id) {
      params.push(department_id);
      where.push(`t.department_id = $${params.length}`);
    }
    if (period === 'daily') {
      where.push(`t.created_at >= NOW() - INTERVAL '1 day'`);
    } else if (period === 'weekly') {
      where.push(`t.created_at >= NOW() - INTERVAL '7 days'`);
    } else if (period === 'monthly') {
      where.push(`t.created_at >= NOW() - INTERVAL '30 days'`);
    }

    const w = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [empCount, kpiRes, deptPerf, empPerf, statusDist] = await Promise.all([
      db.query(`SELECT COUNT(*)::int AS total_employees FROM users WHERE is_active = TRUE`),
      db.query(
        `SELECT
           COUNT(*)::int AS total_tasks,
           COUNT(*) FILTER (WHERE status = 'Pending')::int AS pending_tasks,
           COUNT(*) FILTER (WHERE status = 'In Progress')::int AS in_progress_tasks,
           COUNT(*) FILTER (WHERE status = 'On Hold')::int AS on_hold_tasks,
           COUNT(*) FILTER (WHERE status = 'Submitted for Verification')::int AS awaiting_verification,
           COUNT(*) FILTER (WHERE status = 'Completed')::int AS completed_tasks,
           COUNT(*) FILTER (WHERE status <> 'Completed' AND due_date < NOW())::int AS overdue_tasks
         FROM tasks t ${w}`,
        params
      ),
      db.query(
        `SELECT d.name AS department,
                COUNT(t.id)::int AS total,
                COUNT(t.id) FILTER (WHERE t.status = 'Completed')::int AS completed,
                COUNT(t.id) FILTER (WHERE t.status <> 'Completed' AND t.due_date < NOW())::int AS overdue
         FROM departments d
         LEFT JOIN tasks t ON t.department_id = d.id
         GROUP BY d.id, d.name
         ORDER BY total DESC`
      ),
      db.query(
        `SELECT u.id, u.employee_code, u.full_name, d.name AS department,
                COUNT(t.id)::int AS total,
                COUNT(t.id) FILTER (WHERE t.status = 'Completed')::int AS completed,
                COUNT(t.id) FILTER (WHERE t.status <> 'Completed' AND t.due_date < NOW())::int AS overdue,
                CASE WHEN COUNT(t.id) = 0 THEN 0
                     ELSE ROUND((COUNT(t.id) FILTER (WHERE t.status = 'Completed')::numeric / COUNT(t.id)) * 100, 1)
                END AS completion_rate
         FROM users u
         LEFT JOIN departments d ON d.id = u.department_id
         LEFT JOIN tasks t ON t.assigned_to = u.id
         WHERE u.is_active = TRUE AND u.role = 'Employee'
         GROUP BY u.id, u.employee_code, u.full_name, d.name
         ORDER BY completed DESC, total DESC
         LIMIT 15`
      ),
      db.query(
        `SELECT status AS name, COUNT(*)::int AS value FROM tasks t ${w} GROUP BY status`,
        params
      )
    ]);

    res.json({
      kpis: {
        total_employees: empCount.rows[0].total_employees,
        ...kpiRes.rows[0]
      },
      departmentPerformance: deptPerf.rows,
      employeePerformance: empPerf.rows,
      statusDistribution: statusDist.rows
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
