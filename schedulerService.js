const cron = require('node-cron');
const db = require('../config/db');
const { dispatchNotification, getSettings } = require('./notificationService');

async function checkOverdueAndReminders() {
  try {
    const settings = await getSettings();
    const hours = Number(settings.reminder_hours_before || 4);

    // 1. Mark newly overdue tasks and notify employee + supervisor
    const overdueRes = await db.query(
      `UPDATE tasks
       SET is_overdue = TRUE, overdue_notified = TRUE, updated_at = NOW()
       WHERE status <> 'Completed'
         AND due_date < NOW()
         AND overdue_notified = FALSE
       RETURNING id, task_code, title, assigned_to, supervisor_id, due_date`
    );

    if (settings.notify_on_overdue) {
      for (const t of overdueRes.rows) {
        const msg = `Task ${t.task_code} ("${t.title}") is now OVERDUE (Due: ${new Date(t.due_date).toLocaleString()}).`;
        await dispatchNotification({ userId: t.assigned_to, taskId: t.id, eventType: 'OVERDUE', title: `Overdue: ${t.task_code}`, message: msg });
        await dispatchNotification({ userId: t.supervisor_id, taskId: t.id, eventType: 'OVERDUE', title: `Team Task Overdue: ${t.task_code}`, message: msg });
      }
    }

    // 2. Send deadline-approaching reminders
    const remindRes = await db.query(
      `UPDATE tasks
       SET reminder_sent = TRUE
       WHERE status NOT IN ('Completed', 'Submitted for Verification')
         AND reminder_sent = FALSE
         AND due_date > NOW()
         AND due_date <= NOW() + ($1 || ' hours')::INTERVAL
       RETURNING id, task_code, title, assigned_to, due_date`,
      [hours]
    );

    for (const t of remindRes.rows) {
      await dispatchNotification({
        userId: t.assigned_to,
        taskId: t.id,
        eventType: 'REMINDER',
        title: `Deadline Approaching: ${t.task_code}`,
        message: `Reminder: Task ${t.task_code} ("${t.title}") is due at ${new Date(t.due_date).toLocaleString()}.`
      });
    }
  } catch (err) {
    console.error('[Scheduler Overdue/Reminder Error]', err.message);
  }
}

async function generateRecurringTasks() {
  try {
    const templates = await db.query(
      `SELECT * FROM tasks
       WHERE recurrence_active = TRUE
         AND recurrence_type IN ('Daily', 'Weekly', 'Monthly')
         AND parent_recurring_id IS NULL`
    );

    const today = new Date();
    for (const tpl of templates.rows) {
      const shouldRun =
        tpl.recurrence_type === 'Daily' ||
        (tpl.recurrence_type === 'Weekly' && today.getDay() === 1) ||
        (tpl.recurrence_type === 'Monthly' && today.getDate() === 1);

      if (!shouldRun) continue;

      // Avoid duplicate spawn on same day
      const exists = await db.query(
        `SELECT 1 FROM tasks WHERE parent_recurring_id = $1 AND start_date = CURRENT_DATE`,
        [tpl.id]
      );
      if (exists.rows.length > 0) continue;

      const countRes = await db.query('SELECT COUNT(*)::int AS cnt FROM tasks');
      const nextCode = `TSK-${today.getFullYear()}-${String(countRes.rows[0].cnt + 1).padStart(4, '0')}`;
      const due = new Date(today.getTime() + 8 * 3600000); // 8 hours shift deadline

      const ins = await db.query(
        `INSERT INTO tasks (
           task_code, title, description, assigned_to, supervisor_id, created_by,
           department_id, priority, status, start_date, due_date, recurrence_type,
           recurrence_active, parent_recurring_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'Pending',CURRENT_DATE,$9,$10,FALSE,$11)
         RETURNING id, task_code, title, assigned_to`,
        [
          nextCode, tpl.title, tpl.description, tpl.assigned_to, tpl.supervisor_id,
          tpl.created_by, tpl.department_id, tpl.priority, due, tpl.recurrence_type, tpl.id
        ]
      );

      const created = ins.rows[0];
      await dispatchNotification({
        userId: created.assigned_to,
        taskId: created.id,
        eventType: 'TASK_ASSIGNED',
        title: `Recurring Task Assigned: ${created.task_code}`,
        message: `New ${tpl.recurrence_type} recurring task "${created.title}" has been assigned to you.`
      });
    }
  } catch (err) {
    console.error('[Scheduler Recurring Error]', err.message);
  }
}

function startSchedulers() {
  // Run overdue & reminder check every 15 minutes
  cron.schedule('*/15 * * * *', checkOverdueAndReminders);
  // Spawn daily/weekly/monthly recurring tasks every day at 07:00 AM
  cron.schedule('0 7 * * *', generateRecurringTasks);
  console.log('[Scheduler] Overdue detector (15m) & Recurring task spawner (07:00) active.');
}

module.exports = { startSchedulers, checkOverdueAndReminders, generateRecurringTasks };
