# QueueLess — Virtual Queue Management System

QueueLess is a web-based virtual queue management system for university services. Students register, choose an office, receive a virtual queue token, and track their place without standing in a physical line. Staff can process tokens only for their assigned university service and counter. Administrators oversee users, services, counters, staff assignments, queue activity, and reports.

## Technology

- Node.js and Express
- EJS with ejs-mate layouts
- Bootstrap 5, custom CSS, and Vanilla JavaScript
- MySQL through mysql2/promise
- express-session, bcrypt, and Helmet

## Project structure

```text
QueueLess/
├── config/                 # MySQL pool, persistent session store, and view locals
├── controllers/            # HTTP controllers
├── database/               # SQL schema, migrations, and development seed script
├── middleware/             # Authentication, active-account and role access, CSRF, errors
├── models/                 # Student and Admin/Staff database models
├── routes/                 # Public, authentication, student, staff, admin routes
├── services/               # Queue and availability business logic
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

   ```powershell
   Copy-Item .env.example .env
   ```

   Update `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` to match your MySQL installation. Set a long random `SESSION_SECRET`. Do not commit `.env`.

3. Initialize a new database by running `database/schema.sql` in MySQL Workbench or the MySQL command line. It creates the database, tables, six university services, and one open `Counter 01` for each service. A service is shown as available to students only when it is active and has at least one open counter assigned to an active staff account.

4. Optionally seed a development administrator and staff account:

   ```bash
   npm run db:seed
   ```

   This requires `SEED_DEFAULT_PASSWORD` in `.env` and is disabled when `NODE_ENV=production`. It creates `admin@queueless.local` and `staff@queueless.local` if they do not already exist, and assigns the development staff account to the first active service. Use the configured seed password to sign in. For the other five services, create and assign staff through Admin → User Management / Staff Assignments.

5. Check database connectivity and start the application:

   ```bash
   npm run db:check
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

The application checks its MySQL connection before listening. If startup fails, verify that MySQL is running, the schema has been imported, and the environment values are correct.

### Updating an existing database

The updated `schema.sql` is for new installations. For an existing database, take a backup, then apply the migrations in numeric order:

1. `database/migrations/001_enforce_staff_assignment_and_counter_indexes.sql` — run exactly once on databases created before the staff-assignment constraint and counter/status index were added.
2. `database/migrations/002_create_admin_activity_logs.sql` — creates the admin activity-log table if it is missing. It uses `CREATE TABLE IF NOT EXISTS`, so it is safe when the table already exists.

Do not run migration 001 on a fresh database initialized with the updated `database/schema.sql`; that schema already contains its changes. Migration 002 is safe when the table already exists.

## Core role workflows

| Role | Responsibilities |
|---|---|
| Student | Register/login, browse available services, join a queue, cancel a token while it is still WAITING, view token/status/position/people ahead, and follow current/next token progress. |
| Staff | View and process the shared queue for their one assigned service; once a token is claimed by a counter, only that counter can process it. |
| Administrator | View student/staff accounts, enable/disable accounts, provision staff, assign/reassign staff services, manage services/counters, monitor tokens, and view activity/reports. Service/counter shutdown is blocked when it would strand active queue tokens. |

Admin and Staff page requests and all protected APIs check the current database account status and role, not only the role saved in an old browser session. Inactive accounts or accounts whose role changed are signed out on their next protected request. A staff member is allowed one active assignment at a time. Multiple staff members may share a counter, but that counter can have only one token in the CALLED/SERVING state at a time.

Development UI previews can be opened with `?preview=1` when `NODE_ENV` is not `production`; previews use fictional sample records and do not permit writes. The preview query is not an authentication bypass for APIs.

## Queue lifecycle and tracking

A student receives a token in `WAITING` state. Staff can call it (`CALLED`), start service (`SERVING`), complete it (`COMPLETED`), or skip eligible waiting/called tokens (`SKIPPED`). Queue transitions run in a database transaction and are recorded in `queue_history`.

The student tracker refreshes every 15 seconds. Position counts earlier tokens in `WAITING`, `CALLED`, or `SERVING` states. It shows the currently called/served token(s) and the next waiting token. The estimated wait uses average service duration from valid completed requests in the last 30 days and is displayed only after at least three samples exist. Until then, the UI explicitly says there is not enough data; it does not guess an ETA.

## Checks and tests

Run JavaScript syntax checks, compile every EJS template, and execute the automated tests:

```bash
npm run check
npm test
```

Check database connectivity:

```bash
npm run db:check
```

The automated tests cover middleware checks, account revocation, queue position/ETA calculations, service availability, staff service scoping, and counter active-token protection. Run database-backed/browser end-to-end checks using a separate development/test database before deployment.

## Security and known deployment considerations

- Passwords are stored as bcrypt hashes.
- Protected pages and APIs verify authentication, current database account status, and role.
- State-changing requests require a session-bound CSRF token.
- Queue state changes use database transactions and parameterized SQL.
- Helmet supplies security headers.
- Production startup requires an explicitly configured `SESSION_SECRET`.

In development, the application uses express-session's in-memory store. When `NODE_ENV=production`, it uses the MySQL-backed session store in `config/mysqlSessionStore.js`, sharing the application's existing MySQL pool. Apply migration 003 before enabling production traffic; the application checks the sessions table before processing the first request. Set a unique production `SESSION_SECRET`, production database credentials, and `TRUST_PROXY=1` behind Vercel's HTTPS proxy. Configure `DB_SSL=true` when required by the MySQL provider and provide `DB_SSL_CA` if the provider requires a custom CA certificate. Keep `DB_CONNECTION_LIMIT` low (start with 2–3) because each serverless instance owns its own connection pool.

Password-reset email delivery, contact-form delivery, persistent global settings, and report export are not implemented. The password-reset and contact pages are explicitly frontend prototypes, and the staff profile is read-only. Admin reports summarize the latest seven days; the student live token estimate uses valid service-completion history from the last 30 days.

## Development notes

Use feature branches and pull requests for changes. Keep database and frontend contracts aligned. Do not commit `.env`, passwords, session secrets, or `node_modules`.

**QueueLess — Less Waiting, Better Service.**
