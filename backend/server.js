/**
 * Express Server Entry Point
 *
 * Critical ordering:
 * 1. Webhook route is mounted BEFORE express.json() because Stripe
 *    signature verification requires the raw body buffer.
 * 2. CORS, Helmet, and rate limiting are applied globally.
 * 3. All tenant-scoped routes go through auth + tenantIsolation middleware.
 */
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const connectDB = require('./config/db');
const config = require('./config');
const errorHandler = require('./middleware/errorHandler');

// Import routes
const authRoutes = require('./routes/auth');
const tenantRoutes = require('./routes/tenants');
const planRoutes = require('./routes/plans');
const billingRoutes = require('./routes/billing');
const userRoutes = require('./routes/users');
const webhookRoutes = require('./routes/webhooks');
const usageRoutes = require('./routes/usage');

const app = express();

// ─── Security Middleware ─────────────────────────────────────────
app.use(helmet());
app.use(
  cors({
    origin: config.clientUrl,
    credentials: true,
  })
);

// ─── Rate Limiting ───────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per window
  message: { success: false, error: 'Too many requests. Please try again later.' },
});
app.use('/api/', limiter);

// ─── Webhook route (raw body — MUST come before express.json) ───
app.use('/api/webhooks', express.raw({ type: 'application/json' }), webhookRoutes);

// ─── Body Parsing (JSON for all other routes) ────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ─── API Routes ──────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/tenants', tenantRoutes);
app.use('/api/plans', planRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/users', userRoutes);
app.use('/api/usage', usageRoutes);

// ─── Health Check ────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── Global Error Handler ────────────────────────────────────────
app.use(errorHandler);

// ─── Start Server ────────────────────────────────────────────────
const startServer = async () => {
  await connectDB();

  app.listen(config.port, () => {
    console.log(`Server running in ${config.nodeEnv} mode on port ${config.port}`);
  });
};

// Only start if run directly (not imported for testing)
if (require.main === module) {
  startServer();
}

module.exports = app; // Export for testing with supertest
