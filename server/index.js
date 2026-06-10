// =====================================================
//  Life Happiness Survey — Express Server
//  File: server/index.js
//  Run: node server/index.js
// =====================================================

require('dotenv').config();

const express    = require('express');
const mongoose   = require('mongoose');
const cors       = require('cors');
const helmet     = require('helmet');
const morgan     = require('morgan');
const rateLimit  = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const path       = require('path');

const surveyRoutes = require('./routes/survey');
const { adminLogin, adminLogout, requireAdmin } = require('./middleware/auth');

const app  = express();
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/life-happiness-survey';

// ──────────────────────────────────────────────────────
// CONNECT TO MONGODB
// ──────────────────────────────────────────────────────
mongoose.connect(MONGO_URI)
  .then(() => console.log('✅ MongoDB connected:', MONGO_URI))
  .catch(err => { console.error('❌ MongoDB connection error:', err); process.exit(1); });

// ──────────────────────────────────────────────────────
// MIDDLEWARE
// ──────────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "cdn.jsdelivr.net", "fonts.googleapis.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "fonts.googleapis.com", "fonts.gstatic.com"],
      fontSrc: ["'self'", "fonts.gstatic.com"],
      imgSrc: ["'self'", "data:"],
    }
  }
}));
app.use(cors({
  origin: process.env.ALLOWED_ORIGIN || 'http://localhost:3000',
  credentials: true,
}));
app.use(morgan('dev'));
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 100,
  message: { success: false, message: 'Too many requests, please try again later.' }
});
const submitLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5,
  message: { success: false, message: 'Submission limit reached for this hour.' }
});

app.use('/api', apiLimiter);

// ──────────────────────────────────────────────────────
// STATIC FILES
// ──────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, '../public')));

// ──────────────────────────────────────────────────────
// API ROUTES
// ──────────────────────────────────────────────────────

// Admin auth
app.post('/api/admin/login',  adminLogin);
app.post('/api/admin/logout', requireAdmin, adminLogout);

// Surveys (public submit + admin read)
app.post('/api/surveys', submitLimiter, surveyRoutes);
app.use('/api/surveys', surveyRoutes);

// Health check
app.get('/api/health', (req, res) => res.json({
  status: 'ok',
  uptime: process.uptime(),
  timestamp: new Date().toISOString(),
}));

// ──────────────────────────────────────────────────────
// SPA FALLBACK — serve index.html for all non-API routes
// ──────────────────────────────────────────────────────
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/admin/index.html'));
});
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, '../public/index.html'));
  } else {
    res.status(404).json({ success: false, message: 'Route not found' });
  }
});

// ──────────────────────────────────────────────────────
// GLOBAL ERROR HANDLER
// ──────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.stack);
  res.status(500).json({
    success: false,
    message: process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message
  });
});

// ──────────────────────────────────────────────────────
// START SERVER
// ──────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 Life Happiness Survey running at http://localhost:${PORT}`);
  console.log(`📊 Admin Dashboard at http://localhost:${PORT}/admin`);
  console.log(`🔑 Admin credentials: admin / admin123\n`);
});

module.exports = app;