const router = require('express').Router();
const userController = require('../controllers/userController');
const auth = require('../middleware/auth');
const { tenantIsolation } = require('../middleware/tenantIsolation');
const requireRole = require('../middleware/requireRole');
const usageTracker = require('../middleware/usageTracker');

// All user routes require auth + tenant isolation + usage tracking
router.use(auth, tenantIsolation, usageTracker);

router.get('/', requireRole('owner', 'admin'), userController.listUsers);
router.post('/invite', requireRole('owner', 'admin'), userController.invite);
router.delete('/:userId', requireRole('owner', 'admin'), userController.removeUser);
router.patch('/:userId/role', requireRole('owner', 'admin'), userController.changeRole);

module.exports = router;
