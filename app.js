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

const app = express();
const PORT = Number(process.env.PORT || 3000);
const trustProxySetting = process.env.TRUST_PROXY;
if (trustProxySetting) {
  const trustProxyValue = Number(trustProxySetting);
  app.set('trust proxy', Number.isFinite(trustProxyValue) ? trustProxyValue : trustProxySetting);
}
const isProduction = process.env.NODE_ENV === 'production';
const sessionSecret = process.env.SESSION_SECRET || (isProduction ? '' : 'development-only-change-this-secret');

if (!sessionSecret) {
  throw new Error('SESSION_SECRET must be configured when NODE_ENV=production.');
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
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  name: 'queueless.sid',
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
    maxAge: Number(process.env.SESSION_MAX_AGE_MS || 1000 * 60 * 60 * 4)
  }
}));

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
