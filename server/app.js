/**
 * app.js — Express application factory.
 * Separated from server.js so it can be imported by tests.
 */
const express      = require('express');
const cors         = require('cors');
const helmet       = require('helmet');
const morgan       = require('morgan');
const cookieParser = require('cookie-parser');

const env                       = require('./config/env');
const { apiLimiter }            = require('./middleware/rateLimiter');
const { errorHandler }          = require('./middleware/errorHandler');

// --- Route imports ---
const authRoutes    = require('./modules/auth/auth.routes');
const usersRoutes   = require('./modules/users/users.routes');
const orgsRoutes    = require('./modules/organizations/organizations.routes');
const rolesRoutes   = require('./modules/roles/roles.routes');
const membersRoutes = require('./modules/members/members.routes');
const pastorsRoutes = require('./modules/pastors/pastors.routes');
const financeRoutes = require('./modules/finance/finance.routes');

const app = express();

// ── Security headers ──────────────────────────────────────────────────────────
app.use(helmet());

// ── CORS ──────────────────────────────────────────────────────────────────────
app.use(cors({
  origin:      env.clientUrl,
  credentials: true,              // allow cookies (refresh token)
  methods:     ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ── Body parsers ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ── HTTP request logging ──────────────────────────────────────────────────────
if (env.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}

// ── Global rate limiter ───────────────────────────────────────────────────────
app.use('/api/', apiLimiter);

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'AMMS API is running.', version: '1.0.0' });
});

// ── API routes ────────────────────────────────────────────────────────────────
app.use('/api/v1/auth',          authRoutes);
app.use('/api/v1/users',         usersRoutes);
app.use('/api/v1/organizations', orgsRoutes);
app.use('/api/v1/roles',         rolesRoutes);
app.use('/api/v1/members',       membersRoutes);
app.use('/api/v1/pastors',       pastorsRoutes);
app.use('/api/v1/finance',       financeRoutes);

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.url}` });
});

// ── Global error handler (must be last) ───────────────────────────────────────
app.use(errorHandler);

module.exports = app;
