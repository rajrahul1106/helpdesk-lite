const express = require('express');
const { listAgents, createAgent } = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { registerRules } = require('../validators/authRules');

const router = express.Router();

// Every route in this file is admin-only
router.use(protect, authorize('admin'));

router.get('/agents', listAgents);
router.post('/agents', registerRules, validate, createAgent);

module.exports = router;