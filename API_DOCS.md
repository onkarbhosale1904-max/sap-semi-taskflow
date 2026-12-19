# TaskFlow Manufacturing — REST API Documentation

Base URL: `/api` | Auth Header: `Authorization: Bearer <JWT_TOKEN>`

## Authentication (`/api/auth`)
- `POST /auth/login` — Body: `{ email, password }` -> Returns `{ token, user }`
- `GET /auth/me` — Returns current authenticated user profile
- `PUT /auth/profile` — Body: `{ full_name, phone, designation }`
- `POST /auth/change-password` — Body: `{ currentPassword, newPassword }`
- `POST /auth/forgot-password` — Body: `{ email }` -> Issues 1-hour reset token via configured channels
- `POST /auth/reset-password` — Body: `{ email, token, newPassword }`

## Departments (`/api/departments`)
- `GET /departments` — List all departments with employee & task counts
- `POST /departments` *(Admin)* — Create department `{ name, code, description }`
- `PUT /departments/:id` *(Admin)* — Update department

## Users / Employees (`/api/users`)
- `GET /users` — Filter by `?role=&department_id=&search=&include_inactive=true`
- `POST /users` *(Admin)* — Create user
- `PUT /users/:id` *(Admin)* — Edit user, reassign supervisor, activate/deactivate

## Tasks (`/api/tasks`)
- `GET /tasks` — Filter by `?status=&priority=&department_id=&assigned_to=&overdue=true&search=`
- `GET /tasks/:id` — Returns `{ task, comments, attachments, activity }`
- `POST /tasks` *(Admin, Supervisor)* — Create & assign task (supports `recurrence_type`: `None|Daily|Weekly|Monthly`)
- `PATCH /tasks/:id/status` — Update workflow status (`Pending`, `In Progress`, `On Hold`, `Submitted for Verification`, `Completed`)
- `POST /tasks/:id/review` *(Admin, Supervisor)* — Body: `{ decision: 'approve'|'reject', remarks }` (Reject returns to `In Progress`)
- `PATCH /tasks/:id/reassign` *(Admin, Supervisor)* — Body: `{ assigned_to, reason }`
- `POST /tasks/:id/comments` — Body: `{ comment }`
- `POST /tasks/:id/attachments` — Multipart form-data (`file`, max 10 MB)

## Dashboard, Notifications, Reports & Audit
- `GET /dashboard/summary?period=daily|weekly|monthly|all&department_id=`
- `GET /notifications` | `PATCH /notifications/:id/read` | `POST /notifications/mark-all-read`
- `GET /notifications/settings` *(Admin)* | `PUT /notifications/settings` *(Admin)*
- `GET /reports/export/excel?period=&department_id=&status=` *(Admin, Supervisor)*
- `GET /reports/export/pdf?period=&department_id=&status=` *(Admin, Supervisor)*
- `GET /audit` *(Admin)* — System audit trail
