# QueueLess — Virtual Queue Management System

QueueLess is a web-based virtual queue management system for university services. Students can register, view available services, join a queue, receive a token, and follow its status. Staff manage tokens for their assigned service, while administrators manage users, services, counters, assignments, and reports.

## Technology

- Node.js and Express
- EJS with ejs-mate layouts
- Bootstrap 5, custom CSS, and Vanilla JavaScript
- MySQL through mysql2/promise
- express-session, bcrypt, and Helmet

## Project structure

```text
QueueLess/
├── config/                 # MySQL pool and view locals
├── controllers/            # HTTP controllers
├── database/               # SQL schema and development seed script
├── middleware/             # Authentication, role access, CSRF, errors
├── models/                 # Student and Admin/Staff database models
├── routes/                 # Public, authentication, student, staff, admin routes
├── services/               # Queue business logic
├── public/                 # CSS, JavaScript, and images
├── views/                  # EJS pages, layouts, and partials
├── scripts/                # Repository checks
├── tests/                  # Node built-in tests
├── app.js
├── package.json
└── .env.example
```

## Requirements

- Node.js 20 or later
- MySQL 8 or compatible MySQL server
- npm

## Setup

1. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/ShaheerAhmedSiddiqui/QueueLess.git
   cd QueueLess
   npm install
   ```

2. Create a local environment file:

   ```bash
   copy .env.example .env
   ```

   Update `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` to match your MySQL installation. The example uses port `3307`, matching the local XAMPP setup used during development. Set a long random `SESSION_SECRET`. Do not commit `.env`.

3. Initialize the schema by running `database/schema.sql` in MySQL Workbench or the MySQL command line. The script creates `queueless_db` and the required tables and default university services.

4. Optionally seed a development administrator and staff account:

   ```bash
   npm run db:seed
   ```

   This requires `SEED_DEFAULT_PASSWORD` in `.env`, and is disabled when `NODE_ENV=production`. It creates `admin@queueless.local` and `staff@queueless.local` if they do not already exist, and attempts to assign the staff account to an open counter for the first active service. Use the configured seed password to sign in.

5. Check database connectivity and start the application:

   ```bash
   npm run db:check
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

The application checks its MySQL connection before listening. If startup fails, verify that MySQL is running, the database schema has been imported, and the environment values are correct.

## Role routes

| Role | Page routes | API routes |
|---|---|---|
| Student | `/student/dashboard`, `/student/services`, `/student/my-queues`, `/student/queue-status`, `/student/history`, `/student/profile` | Student form actions under `/student` |
| Staff | `/staff/dashboard`, `/staff/queue-management`, `/staff/queue-history`, `/staff/profile` | `/staff/api/dashboard`, `/staff/api/queues`, `/staff/api/queues/:id/status` |
| Admin | `/admin/dashboard`, `/admin/users`, `/admin/services`, `/admin/counters`, `/admin/staff-assignments`, `/admin/queue-monitor`, `/admin/reports`, `/admin/settings` | Admin JSON endpoints are under `/admin/api` |

Admin and Staff page requests require a signed-in account with the correct role. Development UI previews can be opened with `?preview=1` when `NODE_ENV` is not `production`; previews use fictional records and do not permit writes. The preview query is not an authentication bypass for APIs.

## Queue lifecycle

A student joins a service and receives a token in `WAITING` state. Staff can call it (`CALLED`), start service (`SERVING`), complete it (`COMPLETED`), or skip eligible waiting/called tokens (`SKIPPED`). Eligible students' tokens can be cancelled (`CANCELLED`). Staff transitions are performed in a database transaction and recorded in `queue_history`.

## Checks and tests

Run the JavaScript syntax scan and focused middleware tests:

```bash
npm run check
npm test
```

Check the database connection with:

```bash
npm run db:check
```

The middleware tests do not require a running MySQL instance. End-to-end role workflows should be verified against a separate development/test database.

## Security notes

- Passwords are stored as bcrypt hashes.
- Protected pages and APIs enforce authentication and role authorization.
- State-changing requests require a session-bound CSRF token.
- SQL statements use parameterized values.
- Helmet supplies security headers.
- Production startup requires an explicitly configured `SESSION_SECRET`.

The current application uses express-session's in-memory store. Before production deployment, configure a persistent session store and production cookie settings for the deployment environment. Password reset, email delivery, persistent global settings, and report export are not implemented yet.

## Development notes

Use feature branches and pull requests for changes. Keep database and frontend contracts aligned. Do not commit `.env`, passwords, session secrets, or `node_modules`.

**QueueLess — Less Waiting, Better Service.**
