const env = require('../config/env');
const svc = require('../services/authService');
const userSvc = require('../services/userService');
const asyncHandler = require('../utils/asyncHandler');
const { ok, noContent } = require('../utils/response');

const COOKIE = 'refreshToken';
const cookieOpts = { httpOnly: true, sameSite: env.cookieSameSite, secure: env.cookieSameSite === 'none' || process.env.NODE_ENV === 'production', path: '/api/v1/auth', maxAge: 7 * 24 * 3600 * 1000 };
const sendSession = (res, { user, accessToken, refreshToken }, status = 200) => {
  res.cookie(COOKIE, refreshToken, cookieOpts);
  return ok(res, { user, accessToken }, undefined, status);
};

exports.register = asyncHandler(async (req, res) => sendSession(res, await svc.register(req.body), 201));
exports.login = asyncHandler(async (req, res) => sendSession(res, await svc.login(req.body)));
exports.refresh = asyncHandler(async (req, res) => sendSession(res, await svc.refresh(req.cookies[COOKIE])));
exports.logout = asyncHandler(async (req, res) => { await svc.logout(req.cookies[COOKIE]); res.clearCookie(COOKIE, { path: cookieOpts.path, sameSite: cookieOpts.sameSite, secure: cookieOpts.secure, httpOnly: true }); noContent(res); });
exports.forgot = asyncHandler(async (req, res) => { await svc.forgotPassword(req.body.email); ok(res, { message: 'If that email exists, a reset link has been sent.' }); });
exports.reset = asyncHandler(async (req, res) => { await svc.resetPassword(req.body); ok(res, { message: 'Password updated' }); });
exports.me = asyncHandler(async (req, res) => ok(res, req.user));
exports.updateMe = asyncHandler(async (req, res) => ok(res, await userSvc.updateProfile(req.user._id, req.body)));
exports.changePassword = asyncHandler(async (req, res) => { await svc.changePassword(req.user._id, req.body); res.clearCookie(COOKIE, { path: cookieOpts.path, sameSite: cookieOpts.sameSite, secure: cookieOpts.secure, httpOnly: true }); ok(res, { message: 'Password changed. Please log in again.' }); });
