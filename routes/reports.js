const express = require('express');
const db = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { generateTasksExcelBuffer, streamTasksPdf } = require('../services/reportService');

const router = express.Router();

async function fetchReportTasks(req) {
  const { period = 'all', department_id, status } = req.query;
  const params = [];
  const where = [];

  if (req.user.role === 'Supervisor') {
    params.push(req.user.id);
    where.push(`t.supervisor_id = $${params.length}`);
  }
  if (department_id) { params.push(department_id); where.push(`t.department_id = $${params.length}`); }
  if (status) { params.push(status); where.push(`t.status = $${params.length}`); }
  if (period === 'daily') where.push(`t.created_at >= NOW() - INTERVAL '1 day'`);
  else if (period === 'weekly') where.push(`t.created_at >= NOW() - INTERVAL '7 days'`);
  else if (period === 'monthly') where.push(`t.created_at >= NOW() - INTERVAL '30 days'`);

  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const r = await db.query(
    `SELECT t.*, u_emp.full_name AS assigned_name, u_sup.full_name AS supervisor_name, d.name AS department_name
     FROM tasks t
     LEFT JOIN users u_emp ON u_emp.id = t.assigned_to
     LEFT JOIN users u_sup ON u_sup.id = t.supervisor_id
     LEFT JOIN departments d ON d.id = t.department_id
     ${w}
     ORDER BY t.created_at DESC`,
    params
  );
  return r.rows;
}

router.get('/export/excel', authenticate, authorize('Admin', 'Supervisor'), async (req, res, next) => {
  try {
    const tasks = await fetchReportTasks(req);
    const buffer = await generateTasksExcelBuffer(tasks, `Task Report (${req.query.period || 'All'})`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="TaskFlow_Report.xlsx"');
    res.send(Buffer.from(buffer));
  } catch (err) {
    next(err);
  }
});

router.get('/export/pdf', authenticate, authorize('Admin', 'Supervisor'), async (req, res, next) => {
  try {
    const tasks = await fetchReportTasks(req);
    streamTasksPdf(res, tasks, `Task Report (${req.query.period || 'All'})`);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
