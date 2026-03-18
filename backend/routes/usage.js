const router = require('express').Router();
const billingController = require('../controllers/billingController');
const auth = require('../middleware/auth');
const { tenantIsolation } = require('../middleware/tenantIsolation');
const requireRole = require('../middleware/requireRole');
const usageTracker = require('../middleware/usageTracker');

// All usage report routes require auth + tenant isolation
router.use(auth, tenantIsolation);

// GET /api/usage/report — aggregated metrics by day/week (Admin+)
router.get('/report', requireRole('owner', 'admin'), usageTracker, billingController.getUsageReport);

module.exports = router;
