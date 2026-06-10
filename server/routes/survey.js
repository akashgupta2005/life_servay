// =====================================================
//  Survey API Routes
//  File: server/routes/survey.js
// =====================================================

const router  = require('express').Router();
const Survey  = require('../models/Survey');
const { requireAdmin } = require('../middleware/auth');
const ExcelJS = require('exceljs');

// ──────────────────────────────────────────────────────
// PUBLIC: Submit survey
// POST /api/surveys
// ──────────────────────────────────────────────────────
router.post('/', async (req, res) => {
  try {
    const {
      name, age, gender, feeling,
      ratings, starRating, feedback, consent
    } = req.body;

    // Build payload based on consent
    const payload = {
      consent: !!consent,
      starRating,
      feedback,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    };

    if (consent) {
      Object.assign(payload, { name, age, gender, feeling, ratings });
    }

    const survey = new Survey(payload);
    await survey.save();

    res.status(201).json({
      success: true,
      message: 'Survey submitted successfully',
      id: survey._id,
    });
  } catch (err) {
    console.error('Survey save error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ──────────────────────────────────────────────────────
// ADMIN: Get all surveys (with filters)
// GET /api/surveys?page=1&limit=20&search=&from=&to=
// ──────────────────────────────────────────────────────
router.get('/', requireAdmin, async (req, res) => {
  try {
    const {
      page  = 1,
      limit = 20,
      search = '',
      from, to,
      feeling,
    } = req.query;

    const filter = {};

    if (search) filter.name = { $regex: search, $options: 'i' };

    if (from || to) {
      filter.submittedAt = {};
      if (from) filter.submittedAt.$gte = new Date(from);
      if (to)   filter.submittedAt.$lte = new Date(to + 'T23:59:59');
    }

    if (feeling) filter.feeling = feeling;

    const total   = await Survey.countDocuments(filter);
    const surveys = await Survey.find(filter)
      .sort({ submittedAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .lean({ virtuals: true });

    res.json({
      success: true,
      data: surveys,
      pagination: {
        total, page: Number(page),
        pages: Math.ceil(total / limit), limit: Number(limit),
      }
    });
  } catch (err) {
    console.error('Fetch surveys error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ──────────────────────────────────────────────────────
// ADMIN: Get single survey
// GET /api/surveys/:id
// ──────────────────────────────────────────────────────
router.get('/:id', requireAdmin, async (req, res) => {
  try {
    const survey = await Survey.findById(req.params.id).lean({ virtuals: true });
    if (!survey) return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, data: survey });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ──────────────────────────────────────────────────────
// ADMIN: Delete survey
// DELETE /api/surveys/:id
// ──────────────────────────────────────────────────────
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    await Survey.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ──────────────────────────────────────────────────────
// ADMIN: Export CSV
// GET /api/surveys/export/csv
// ──────────────────────────────────────────────────────
router.get('/export/csv', requireAdmin, async (req, res) => {
  try {
    const surveys = await Survey.find({ consent: true }).sort({ submittedAt: -1 }).lean({ virtuals: true });

    const headers = [
      'ID','Name','Age','Gender','Feeling',
      'Q1 Like Name','Q2 Happiness','Q3 Lifestyle','Q4 Future',
      'Q5 Mental Peace','Q6 Motivation','Q7 Relationships',
      'Avg Score','Site Rating','Feedback','Submitted At'
    ];

    const rows = surveys.map(s => [
      s._id, s.name||'', s.age||'', s.gender||'', s.feeling||'',
      s.ratings?.q1||'', s.ratings?.q2||'', s.ratings?.q3||'', s.ratings?.q4||'',
      s.ratings?.q5||'', s.ratings?.q6||'', s.ratings?.q7||'',
      s.avgScore||'', s.starRating||'', (s.feedback||'').replace(/,/g,';'),
      s.submittedAt ? new Date(s.submittedAt).toISOString() : ''
    ]);

    const csv = [headers, ...rows].map(r => r.join(',')).join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="survey-export.csv"');
    res.send(csv);
  } catch (err) {
    res.status(500).json({ success: false, message: 'Export error' });
  }
});

// ──────────────────────────────────────────────────────
// ADMIN: Export Excel
// GET /api/surveys/export/excel
// ──────────────────────────────────────────────────────
router.get('/export/excel', requireAdmin, async (req, res) => {
  try {
    const surveys = await Survey.find({ consent: true }).sort({ submittedAt: -1 }).lean({ virtuals: true });

    const wb = new ExcelJS.Workbook();
    wb.creator = 'Life Happiness Survey';
    wb.created = new Date();

    const ws = wb.addWorksheet('Survey Results');

    ws.columns = [
      { header: 'Name',        key: 'name',    width: 20 },
      { header: 'Age',         key: 'age',     width: 8  },
      { header: 'Gender',      key: 'gender',  width: 15 },
      { header: 'Feeling',     key: 'feeling', width: 12 },
      { header: 'Like Name',   key: 'q1',      width: 12 },
      { header: 'Happiness',   key: 'q2',      width: 12 },
      { header: 'Lifestyle',   key: 'q3',      width: 12 },
      { header: 'Future',      key: 'q4',      width: 12 },
      { header: 'Mental Peace',key: 'q5',      width: 14 },
      { header: 'Motivation',  key: 'q6',      width: 12 },
      { header: 'Relationships',key:'q7',      width: 15 },
      { header: 'Avg Score',   key: 'avg',     width: 12 },
      { header: 'Site Rating', key: 'star',    width: 12 },
      { header: 'Feedback',    key: 'fb',      width: 30 },
      { header: 'Submitted',   key: 'date',    width: 22 },
    ];

    // Style header row
    ws.getRow(1).eachCell(cell => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF8B5CF6' } };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });

    surveys.forEach(s => {
      ws.addRow({
        name: s.name, age: s.age, gender: s.gender, feeling: s.feeling,
        q1: s.ratings?.q1, q2: s.ratings?.q2, q3: s.ratings?.q3,
        q4: s.ratings?.q4, q5: s.ratings?.q5, q6: s.ratings?.q6, q7: s.ratings?.q7,
        avg: s.avgScore, star: s.starRating, fb: s.feedback,
        date: s.submittedAt ? new Date(s.submittedAt).toLocaleString() : '',
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="survey-export.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Excel export error:', err);
    res.status(500).json({ success: false, message: 'Export error' });
  }
});

// ──────────────────────────────────────────────────────
// ADMIN: Statistics
// GET /api/surveys/stats/summary
// ──────────────────────────────────────────────────────
router.get('/stats/summary', requireAdmin, async (req, res) => {
  try {
    const [total, fine, notFine, withConsent, avgData] = await Promise.all([
      Survey.countDocuments(),
      Survey.countDocuments({ feeling: 'fine' }),
      Survey.countDocuments({ feeling: 'notfine' }),
      Survey.countDocuments({ consent: true }),
      Survey.aggregate([
        { $match: { consent: true } },
        { $project: {
          avgScore: {
            $avg: ['$ratings.q1','$ratings.q2','$ratings.q3','$ratings.q4',
                   '$ratings.q5','$ratings.q6','$ratings.q7']
          },
          starRating: 1
        }},
        { $group: {
          _id: null,
          globalAvg: { $avg: '$avgScore' },
          avgStar: { $avg: '$starRating' },
          q1Avg: { $avg: '$ratings.q1' },
          q2Avg: { $avg: '$ratings.q2' },
        }}
      ])
    ]);

    const stats = avgData[0] || {};

    res.json({
      success: true,
      data: {
        total, fine, notFine,
        withConsent,
        consentRate: total ? Math.round((withConsent / total) * 100) : 0,
        globalAvg: stats.globalAvg ? parseFloat(stats.globalAvg.toFixed(2)) : null,
        avgStar: stats.avgStar ? parseFloat(stats.avgStar.toFixed(1)) : null,
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Stats error' });
  }
});

module.exports = router;