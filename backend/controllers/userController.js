/**
 * User Controller — list users, invite, remove, change role.
 */
const userService = require('../services/userService');
const asyncHandler = require('../utils/asyncHandler');

exports.listUsers = asyncHandler(async (req, res) => {
  const users = await userService.listUsers(req.user.tenantId);

  res.status(200).json({
    success: true,
    data: users,
  });
});

exports.invite = asyncHandler(async (req, res) => {
  const { email, role, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, error: 'Email and password are required.' });
  }

  const user = await userService.invite(req.user.tenantId, { email, role, password });

  res.status(201).json({
    success: true,
    data: user,
  });
});

exports.removeUser = asyncHandler(async (req, res) => {
  const result = await userService.removeUser(req.user.tenantId, req.params.userId);

  res.status(200).json({
    success: true,
    data: result,
  });
});

exports.changeRole = asyncHandler(async (req, res) => {
  const { role } = req.body;
  if (!role) {
    return res.status(400).json({ success: false, error: 'Role is required.' });
  }

  const user = await userService.changeRole(req.user.tenantId, req.params.userId, role);

  res.status(200).json({
    success: true,
    data: user,
  });
});
