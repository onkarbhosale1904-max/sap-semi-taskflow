# End-to-End Verification & Testing Checklist

1. **Authentication & RBAC:**
   - Log in as `admin@mfgcorp.com`, `supervisor.prod@mfgcorp.com`, and `employee@mfgcorp.com` (Password: `Password@123`).
   - Verify Employee cannot access `/employees`, `/departments`, `/reports`, or `/audit`.
   - Verify Supervisor only sees their assigned team members and team tasks.
2. **Full Task Workflow:**
   - As Supervisor: Assign a new task to `employee@mfgcorp.com` with High priority.
   - As Employee: Confirm in-app notification arrives; open task drawer; move `Pending` -> `In Progress`; add a progress comment; upload a PDF/image attachment; click **Submit for Verification**.
   - As Supervisor: Open task -> **Reject** with remarks -> verify status returns to `In Progress` and rejection remarks appear in red banner.
   - As Employee: Re-submit -> As Supervisor: **Approve & Complete** -> verify status becomes `Completed` and `completion_date` is populated.
3. **Recurring & Overdue Automation:**
   - Create a task with a past due date -> wait 15 min (or trigger `checkOverdueAndReminders()`) -> verify `Overdue` badge and notifications fire.
4. **Reports & Audit:**
   - As Admin/Supervisor: Export both `.xlsx` and `.pdf` reports from `/reports` and open them.
   - As Admin: Check `/audit` to confirm login, task creation, status changes, and reviews are logged.
