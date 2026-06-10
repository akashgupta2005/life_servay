// =====================================================
//  Auth Middleware + Admin Routes
//  File: server/middleware/auth.js
// =====================================================

const jwt = require('jsonwebtoken');

const JWT_SECRET  = process.env.JWT_SECRET  || 'lhs-super-secret-change-in-production';
const ADMIN_USER  = process.env.ADMIN_USER  || 'admin';
const ADMIN_PASS  = process.env.ADMIN_PASS  || 'admin123';
const TOKEN_EXPIRY = '24h';

// ──────────────────────────────────────────────────────
// Middleware: require admin JWT
// ──────────────────────────────────────────────────────
function requireAdmin(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.slice(7)
    : req.cookies?.adminToken;

  if (!token) {
    return res.status(401).json({ success: false, message: 'Unauthorized — no token' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }
    req.admin = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Token invalid or expired' });
  }
}

// ──────────────────────────────────────────────────────
// Admin login route handler (used in main server)
// POST /api/admin/login
// ──────────────────────────────────────────────────────
function adminLogin(req, res) {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ success: false, message: 'Username and password required' });
  }

  // In production: hash passwords with bcrypt
  if (username !== ADMIN_USER || password !== ADMIN_PASS) {
    // Add delay to slow brute force
    return setTimeout(() =>
      res.status(401).json({ success: false, message: 'Invalid credentials' }),
    800);
  }

  const token = jwt.sign(
    { username, role: 'admin', iat: Date.now() },
    JWT_SECRET,
    { expiresIn: TOKEN_EXPIRY }
  );

  // Set HTTP-only cookie (more secure) + return token in body
  res.cookie('adminToken', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  });

  res.json({
    success: true,
    message: 'Login successful',
    token,
    expiresIn: TOKEN_EXPIRY
  });
}

function adminLogout(req, res) {
  res.clearCookie('adminToken');
  res.json({ success: true, message: 'Logged out' });
}

module.exports = { requireAdmin, adminLogin, adminLogout };