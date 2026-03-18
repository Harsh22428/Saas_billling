const router = require('express').Router();
const planController = require('../controllers/planController');
const auth = require('../middleware/auth');

// Plans are readable by any authenticated user
router.get('/', auth, planController.getPlans);

module.exports = router;
