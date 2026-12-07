require('dotenv').config();

const path = require('path');
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const ejsMate = require('ejs-mate');

const pageRoutes = require('./routes/pageRoutes');
const authRoutes = require('./routes/authRoutes');
const studentRoutes = require('./routes/studentRoutes');
const staffRoutes = require('./routes/staffRoutes');
const adminRoutes = require('./routes/adminRoutes');

const viewLocals = require('./config/viewlocals');
const csrfProtection = require('./middleware/csrfProtection');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { pool, testConnection } = require('./config/database');
const MySQLSessionStore = require('./config/mysqlSessionStore');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isVercel = process.env.VERCEL === '1';
const isProduction = process.env.NODE_ENV === 'production' || isVercel;
const trustProxySetting = process.env.TRUST_PROXY;

if (trustProxySetting) {
  const trustProxyValue = Number(trustProxySetting);
  app.set(
    'trust proxy',
    Number.isFinite(trustProxyValue) ? trustProxyValue : trustProxySetting
  );
} else if (isVercel) {
  // Vercel terminates HTTPS at its proxy before forwarding requests.
  app.set('trust proxy', 1);
}

const sessionSecret = process.env.SESSION_SECRET || (
  isProduction ? '' : 'development-only-change-this-secret'
);

if (!sessionSecret) {
  throw new Error('SESSION_SECRET must be configured for production and Vercel deployments.');
}

app.engine('ejs', ejsMate);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      'script-src': ["'self'", 'https://cdn.jsdelivr.net'],
      'style-src': ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net', 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com', 'https://cdn.jsdelivr.net'],
      'img-src': ["'self'", 'data:']
    }
  }
}));

app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// Vercel serves files in /public through its CDN. Express static middleware
// remains enabled for local Node.js development only.
if (!isVercel) {
  app.use(express.static(path.join(__dirname, 'public')));
}

// Vercel deployments are serverless, including Preview deployments. Use a
// shared persistent store there instead of express-session's MemoryStore.
const sessionStore = isProduction ? new MySQLSessionStore(pool) : undefined;
const sessionMiddleware = session({
  name: 'queueless.sid',
  secret: sessionSecret,
  ...(sessionStore ? { store: sessionStore } : {}),
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
    maxAge: Number(process.env.SESSION_MAX_AGE_MS || 1000 * 60 * 60 * 4)
  }
});

// Do not process a production request until the persistent session table has
// been checked. Failed checks can retry on the next request.
if (sessionStore) {
  app.use((req, res, next) => {
    sessionStore.ensureReady().then(
      () => sessionMiddleware(req, res, next),
      next
    );
  });
} else {
  app.use(sessionMiddleware);
}

app.use(viewLocals);
app.use(csrfProtection);

app.use('/', pageRoutes);
app.use('/', authRoutes);
app.use('/student', studentRoutes);
app.use('/admin', adminRoutes);
app.use('/staff', staffRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', app: 'QueueLess' });
});

app.use(notFound);
app.use(errorHandler);

if (require.main === module) {
  async function startServer() {
    try {
      await testConnection();
      const server = app.listen(PORT, () => {
        console.log('QueueLess is running at http://localhost:' + PORT);
      });

      const shutdown = async () => {
        server.close(async () => {
          try {
            await pool.end();
          } finally {
            process.exit(0);
          }
        });
      };

      process.once('SIGINT', shutdown);
      process.once('SIGTERM', shutdown);
    } catch (error) {
      console.error('Database connection failed:', error.message);
      process.exit(1);
    }
  }

  startServer();
}

module.exports = app;
