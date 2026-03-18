const router = require('express').Router();
const tenantController = require('../controllers/tenantController');
const auth = require('../middleware/auth');
const { tenantIsolation } = require('../middleware/tenantIsolation');

router.get('/me', auth, tenantIsolation, tenantController.getMe);

module.exports = router;
