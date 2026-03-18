/**
 * Auth Controller — thin layer delegating to authService.
 */
const authService = require('../services/authService');
const asyncHandler = require('../utils/asyncHandler');

exports.register = asyncHandler(async (req, res) => {
  const { orgName, email, password } = req.body;

  if (!orgName || !email || !password) {
    return res.status(400).json({ success: false, error: 'orgName, email, and password are required.' });
  }

  const result = await authService.register({ orgName, email, password });

  res.status(201).json({
    success: true,
    data: result,
  });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, error: 'Email and password are required.' });
  }

  const result = await authService.login({ email, password });

  res.status(200).json({
    success: true,
    data: result,
  });
});
