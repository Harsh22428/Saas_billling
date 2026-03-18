const router = require('express').Router();
const billingController = require('../controllers/billingController');
const auth = require('../middleware/auth');
const { tenantIsolation } = require('../middleware/tenantIsolation');
const requireRole = require('../middleware/requireRole');
const usageTracker = require('../middleware/usageTracker');

// All billing routes require auth + tenant isolation
router.use(auth, tenantIsolation);

// Subscribe / change / cancel require owner role
router.post('/subscribe', requireRole('owner'), billingController.subscribe);
router.post('/change-plan', requireRole('owner'), billingController.changePlan);
router.post('/cancel', requireRole('owner'), billingController.cancel);

// Invoices and usage readable by admin+ (with usage tracking)
router.get('/invoices', requireRole('owner', 'admin'), usageTracker, billingController.getInvoices);
router.get('/usage', requireRole('owner', 'admin'), usageTracker, billingController.getUsage);

module.exports = router;
