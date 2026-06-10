/* =====================================================
   ADMIN DASHBOARD — JavaScript
   Auth · Data · Charts · Export · Search · Filter
   ===================================================== */

'use strict';

// ──────────────────────────────────────────────────────
// AUTH
// ──────────────────────────────────────────────────────
const ADMIN_CREDS = { username: 'admin', password: 'admin123' };

function doLogin() {
  const user = document.getElementById('adminUser').value.trim();
  const pass = document.getElementById('adminPass').value;
  const err  = document.getElementById('loginError');

  if (!user || !pass) {
    err.textContent = 'Please enter username and password.';
    return;
  }

  // Simulate API check (in production: POST /api/admin/login)
  if (user === ADMIN_CREDS.username && pass === ADMIN_CREDS.password) {
    sessionStorage.setItem('lhs-admin', 'true');
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('dashboard').style.display = 'flex';
    initDashboard();
  } else {
    err.textContent = 'Invalid credentials. Try admin / admin123';
    shake(document.querySelector('.login-card'));
  }
}

function doLogout() {
  sessionStorage.removeItem('lhs-admin');
  document.getElementById('dashboard').style.display = 'none';
  document.getElementById('loginScreen').style.display = 'flex';
  document.getElementById('adminUser').value = '';
  document.getElementById('adminPass').value = '';
  document.getElementById('loginError').textContent = '';
}

function togglePwd() {
  const inp = document.getElementById('adminPass');
  inp.type = inp.type === 'password' ? 'text' : 'password';
}

// Check session on load
window.addEventListener('DOMContentLoaded', () => {
  if (sessionStorage.getItem('lhs-admin')) {
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('dashboard').style.display = 'flex';
    initDashboard();
  }

  // Enter key on login
  document.getElementById('adminPass')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') doLogin();
  });

  // Load saved theme
  const t = localStorage.getItem('lhs-theme') || 'dark';
  document.documentElement.setAttribute('data-theme', t);
});

// ──────────────────────────────────────────────────────
// DATA
// ──────────────────────────────────────────────────────
function getSubmissions() {
  return JSON.parse(localStorage.getItem('lhs-submissions') || '[]')
    .filter(s => s.consent !== false || s.starRating);  // include anon with reviews
}

function getAllWithConsent() {
  return getSubmissions().filter(s => s.consent === true);
}

function refreshData() {
  initDashboard();
  showToast('Data refreshed ✅', 'success');
}

// ──────────────────────────────────────────────────────
// INIT DASHBOARD
// ──────────────────────────────────────────────────────
let charInstances = {};

function initDashboard() {
  const data = getSubmissions();
  const consented = getAllWithConsent();

  updateStats(data, consented);
  buildTable(consented);
  buildCharts(data, consented);
  buildReviews(data);
}

// ──────────────────────────────────────────────────────
// STATS
// ──────────────────────────────────────────────────────
function updateStats(all, consented) {
  document.getElementById('statTotal').textContent = all.length;

  const fine = all.filter(s => s.feeling === 'fine').length;
  document.getElementById('statFine').textContent = fine;

  const qKeys = ['q1','q2','q3','q4','q5','q6','q7'];
  let totalScore = 0, scoreCount = 0;
  consented.forEach(s => {
    if (s.ratings) {
      const avg = qKeys.reduce((sum,k) => sum + (s.ratings[k]||0), 0) / qKeys.length;
      totalScore += avg; scoreCount++;
    }
  });
  const globalAvg = scoreCount ? (totalScore / scoreCount).toFixed(1) : '—';
  document.getElementById('statAvgRating').textContent = globalAvg;

  const consentPct = all.length ? Math.round((consented.length / all.length) * 100) : 0;
  document.getElementById('statConsent').textContent = `${consentPct}%`;
}

// ──────────────────────────────────────────────────────
// TABLE
// ──────────────────────────────────────────────────────
let allRows = [];

function buildTable(data) {
  allRows = [...data];
  renderTable(allRows);
}

function renderTable(rows) {
  const tbody = document.getElementById('tableBody');
  document.getElementById('tableCount').textContent = `Showing ${rows.length} submission${rows.length !== 1 ? 's' : ''}`;

  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="8" class="empty-row">No matching submissions.</td></tr>';
    return;
  }

  const qKeys = ['q1','q2','q3','q4','q5','q6','q7'];

  tbody.innerHTML = rows.map((row, i) => {
    const avg = row.ratings
      ? (qKeys.reduce((s,k) => s + (row.ratings[k]||0), 0) / qKeys.length).toFixed(1)
      : '—';
    const dateStr = row.savedAt ? new Date(row.savedAt).toLocaleDateString('en-IN', {
      day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit'
    }) : '—';

    return `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${escHtml(row.name || 'Anonymous')}</strong></td>
        <td><span class="badge ${row.feeling === 'fine' ? 'badge-fine' : 'badge-notfine'}">
          ${row.feeling === 'fine' ? '😊 Fine' : '😔 Not Fine'}
        </span></td>
        <td><strong>${avg}</strong>/10</td>
        <td>${'⭐'.repeat(row.starRating || 0)} (${row.starRating || 0})</td>
        <td><span class="badge ${row.consent ? 'badge-yes' : 'badge-no'}">
          ${row.consent ? '✅ Yes' : '🔒 No'}
        </span></td>
        <td style="font-size:0.78rem; color:var(--text-muted)">${dateStr}</td>
        <td><button class="view-btn" onclick="openDetail(${row.id || i})">View</button></td>
      </tr>
    `;
  }).join('');
}

function filterTable() {
  const search    = document.getElementById('searchInput').value.toLowerCase();
  const dateFrom  = document.getElementById('dateFrom').value;
  const dateTo    = document.getElementById('dateTo').value;

  let filtered = allRows.filter(row => {
    const nameMatch = (row.name || '').toLowerCase().includes(search);
    if (!nameMatch) return false;

    if (dateFrom || dateTo) {
      const d = row.savedAt ? new Date(row.savedAt) : null;
      if (!d) return false;
      if (dateFrom && d < new Date(dateFrom)) return false;
      if (dateTo   && d > new Date(dateTo + 'T23:59:59')) return false;
    }
    return true;
  });

  renderTable(filtered);
}

// ──────────────────────────────────────────────────────
// CHARTS
// ──────────────────────────────────────────────────────
const CHART_DEFAULTS = () => ({
  color: getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim(),
  gridColor: 'rgba(255,255,255,0.07)',
});

function buildCharts(all, consented) {
  destroyCharts();

  const theme = document.documentElement.getAttribute('data-theme');
  const textColor = theme === 'light' ? '#4b3d6e' : '#a89fc0';
  const gridColor = theme === 'light' ? 'rgba(139,92,246,0.1)' : 'rgba(255,255,255,0.07)';

  // Chart 1: Feeling donut
  const fine    = all.filter(s => s.feeling === 'fine').length;
  const notFine = all.filter(s => s.feeling === 'notfine').length;
  const other   = all.length - fine - notFine;

  const feelingCtx = document.getElementById('chartFeeling')?.getContext('2d');
  if (feelingCtx) {
    charInstances.feeling = new Chart(feelingCtx, {
      type: 'doughnut',
      data: {
        labels: ['Fine 😊', 'Not Fine 😔', 'No response'],
        datasets: [{
          data: [fine, notFine, other],
          backgroundColor: ['rgba(16,185,129,0.7)','rgba(139,92,246,0.7)','rgba(100,100,120,0.4)'],
          borderColor: ['rgba(16,185,129,1)','rgba(139,92,246,1)','rgba(100,100,120,0.6)'],
          borderWidth: 2
        }]
      },
      options: chartOptions(textColor, { cutout: '65%', plugins: { legend: { position: 'bottom' } } })
    });
  }

  // Chart 2: Radar of avg ratings
  const qKeys    = ['q1','q2','q3','q4','q5','q6','q7'];
  const qLabels  = ['Name','Happiness','Lifestyle','Future','Mental Peace','Motivation','Relationships'];
  const qAvgs    = qKeys.map(k => {
    const vals = consented.filter(s => s.ratings?.[k]).map(s => s.ratings[k]);
    return vals.length ? (vals.reduce((a,b)=>a+b,0)/vals.length).toFixed(1) : 0;
  });

  const radarCtx = document.getElementById('chartRadar')?.getContext('2d');
  if (radarCtx) {
    charInstances.radar = new Chart(radarCtx, {
      type: 'radar',
      data: {
        labels: qLabels,
        datasets: [{
          label: 'Avg Score',
          data: qAvgs,
          backgroundColor: 'rgba(139,92,246,0.15)',
          borderColor: 'rgba(139,92,246,0.7)',
          borderWidth: 2,
          pointBackgroundColor: 'rgba(236,72,153,0.9)',
          pointRadius: 4,
        }]
      },
      options: {
        ...chartOptions(textColor),
        scales: {
          r: {
            min: 0, max: 10,
            ticks: { stepSize: 2, color: textColor, font: { size: 10 } },
            grid: { color: gridColor },
            angleLines: { color: gridColor },
            pointLabels: { color: textColor, font: { size: 11 } }
          }
        }
      }
    });
  }

  // Chart 3: Star ratings bar
  const starCounts = [0,0,0,0,0];
  all.forEach(s => { if (s.starRating >= 1) starCounts[s.starRating - 1]++; });

  const starsCtx = document.getElementById('chartStars')?.getContext('2d');
  if (starsCtx) {
    charInstances.stars = new Chart(starsCtx, {
      type: 'bar',
      data: {
        labels: ['⭐','⭐⭐','⭐⭐⭐','⭐⭐⭐⭐','⭐⭐⭐⭐⭐'],
        datasets: [{
          label: 'Count',
          data: starCounts,
          backgroundColor: ['rgba(239,68,68,0.6)','rgba(249,115,22,0.6)','rgba(234,179,8,0.6)','rgba(132,204,22,0.6)','rgba(16,185,129,0.6)'],
          borderRadius: 8, borderSkipped: false,
        }]
      },
      options: chartOptions(textColor, { scales: { y: { beginAtZero: true, ticks: { color: textColor, stepSize: 1 }, grid: { color: gridColor } }, x: { ticks: { color: textColor }, grid: { display: false } } } })
    });
  }

  // Chart 4: Timeline
  const sorted = [...consented].sort((a,b) => new Date(a.savedAt) - new Date(b.savedAt));
  const timelineLabels = sorted.map((s,i) => s.name || `#${i+1}`);
  const timelineScores = sorted.map(s => {
    if (!s.ratings) return null;
    return (qKeys.reduce((sum,k) => sum + (s.ratings[k]||0), 0) / qKeys.length).toFixed(1);
  });

  const tlCtx = document.getElementById('chartTimeline')?.getContext('2d');
  if (tlCtx) {
    charInstances.timeline = new Chart(tlCtx, {
      type: 'line',
      data: {
        labels: timelineLabels,
        datasets: [{
          label: 'Avg Happiness',
          data: timelineScores,
          borderColor: 'rgba(139,92,246,0.8)',
          backgroundColor: 'rgba(139,92,246,0.1)',
          borderWidth: 2.5,
          fill: true,
          tension: 0.4,
          pointBackgroundColor: 'rgba(236,72,153,1)',
          pointRadius: 5,
        }]
      },
      options: chartOptions(textColor, {
        scales: {
          y: { min: 0, max: 10, ticks: { color: textColor }, grid: { color: gridColor } },
          x: { ticks: { color: textColor }, grid: { display: false } }
        }
      })
    });
  }

  // Chart 5: Bar per question
  const barCtx = document.getElementById('chartBar')?.getContext('2d');
  if (barCtx) {
    charInstances.bar = new Chart(barCtx, {
      type: 'bar',
      data: {
        labels: qLabels,
        datasets: [{
          label: 'Average Rating',
          data: qAvgs,
          backgroundColor: [
            'rgba(139,92,246,0.6)', 'rgba(236,72,153,0.6)', 'rgba(249,115,22,0.6)',
            'rgba(16,185,129,0.6)', 'rgba(6,182,212,0.6)', 'rgba(234,179,8,0.6)',
            'rgba(99,102,241,0.6)'
          ],
          borderRadius: 8, borderSkipped: false,
        }]
      },
      options: chartOptions(textColor, {
        scales: {
          y: { min: 0, max: 10, ticks: { color: textColor, stepSize: 2 }, grid: { color: gridColor } },
          x: { ticks: { color: textColor }, grid: { display: false } }
        }
      })
    });
  }
}

function chartOptions(textColor, extra = {}) {
  return {
    responsive: true, maintainAspectRatio: true,
    plugins: {
      legend: {
        labels: { color: textColor, font: { family: "'DM Sans', sans-serif", size: 11 } }
      }
    },
    ...extra
  };
}

function destroyCharts() {
  Object.values(charInstances).forEach(c => { try { c.destroy(); } catch(_){} });
  charInstances = {};
}

// ──────────────────────────────────────────────────────
// REVIEWS
// ──────────────────────────────────────────────────────
function buildReviews(data) {
  const grid = document.getElementById('reviewsGrid');
  const withReviews = data.filter(s => s.starRating && s.starRating > 0);

  if (!withReviews.length) {
    grid.innerHTML = '<p class="empty-msg">No reviews yet. Complete the survey to leave one!</p>';
    document.getElementById('avgStarNum').textContent = '—';
    document.getElementById('avgStarDisplay').textContent = 'No ratings yet';
    return;
  }

  const avg = (withReviews.reduce((s,r) => s + r.starRating, 0) / withReviews.length);
  document.getElementById('avgStarNum').textContent = avg.toFixed(1);
  document.getElementById('avgStarDisplay').textContent = '⭐'.repeat(Math.round(avg));

  grid.innerHTML = withReviews.map(s => {
    const dateStr = s.savedAt ? new Date(s.savedAt).toLocaleDateString('en-IN', {
      day:'2-digit', month:'short', year:'numeric'
    }) : '';
    return `
      <div class="review-card">
        <div class="review-name">${escHtml(s.name || 'Anonymous')}</div>
        <div class="review-stars">${'⭐'.repeat(s.starRating)}</div>
        ${s.feedback ? `<div class="review-text">${escHtml(s.feedback)}</div>` : '<div class="review-text" style="font-style:italic;opacity:0.5">No comment left</div>'}
        <div class="review-date">${dateStr}</div>
      </div>
    `;
  }).join('');
}

// ──────────────────────────────────────────────────────
// DETAIL MODAL
// ──────────────────────────────────────────────────────
function openDetail(id) {
  const all   = getSubmissions();
  const row   = all.find(s => s.id === id) || all[id];
  if (!row) return;

  const qLabels = {
    q1: 'Likes Name', q2: 'Life Happiness', q3: 'Lifestyle',
    q4: 'Future Confidence', q5: 'Mental Peace', q6: 'Motivation', q7: 'Relationships'
  };
  const EMOJIS = ['','😢','😞','😕','😐','🙂','😊','😄','😁','🤩','🥳'];

  const items = [
    { label: 'Name', value: row.name || 'Anonymous' },
    { label: 'Feeling', value: row.feeling === 'fine' ? '😊 Fine' : '😔 Not Fine' },
    { label: 'Data Consent', value: row.consent ? '✅ Shared' : '🔒 Anonymous' },
    { label: 'Website Rating', value: '⭐'.repeat(row.starRating||0) + ` (${row.starRating||0}/5)` },
    { label: 'Feedback', value: row.feedback || '—' },
    { label: 'Submitted', value: row.savedAt ? new Date(row.savedAt).toLocaleString() : '—' },
    ...Object.entries(qLabels).map(([k,l]) => ({
      label: l,
      value: row.ratings?.[k] ? `${row.ratings[k]}/10 ${EMOJIS[row.ratings[k]]}` : '—'
    }))
  ];

  document.getElementById('modalContent').innerHTML = `
    <div class="modal-name">${escHtml(row.name || 'Anonymous')}'s Response</div>
    <div class="modal-grid">
      ${items.map(item => `
        <div class="modal-item">
          <div class="modal-item-label">${escHtml(item.label)}</div>
          <div class="modal-item-value">${item.value}</div>
        </div>
      `).join('')}
    </div>
  `;

  document.getElementById('modalOverlay').classList.add('show');
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('show');
}

// ──────────────────────────────────────────────────────
// EXPORT
// ──────────────────────────────────────────────────────
function exportCSV() {
  const data = getAllWithConsent();
  if (!data.length) { showToast('No data to export', 'error'); return; }

  const headers = ['Name','Feeling','Q1_Name','Q2_Happiness','Q3_Lifestyle','Q4_Future','Q5_MentalPeace','Q6_Motivation','Q7_Relationships','SiteRating','Feedback','Consent','SubmittedAt'];

  const rows = data.map(s => [
    s.name || '',
    s.feeling || '',
    s.ratings?.q1 || '', s.ratings?.q2 || '', s.ratings?.q3 || '',
    s.ratings?.q4 || '', s.ratings?.q5 || '', s.ratings?.q6 || '', s.ratings?.q7 || '',
    s.starRating || '',
    (s.feedback || '').replace(/,/g, ';'),
    s.consent ? 'Yes' : 'No',
    s.savedAt || ''
  ]);

  const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
  downloadFile(csv, 'life-happiness-survey.csv', 'text/csv');
  showToast('CSV exported! ✅', 'success');
}

function exportExcel() {
  const data = getAllWithConsent();
  if (!data.length) { showToast('No data to export', 'error'); return; }

  // Simple TSV that Excel can open
  const headers = ['Name','Feeling','Like Name','Life Happiness','Lifestyle','Future','Mental Peace','Motivation','Relationships','Site Rating','Feedback','Consent','Submitted At'];

  const rows = data.map(s => [
    s.name || '',
    s.feeling || '',
    s.ratings?.q1 || '', s.ratings?.q2 || '', s.ratings?.q3 || '',
    s.ratings?.q4 || '', s.ratings?.q5 || '', s.ratings?.q6 || '', s.ratings?.q7 || '',
    s.starRating || '',
    (s.feedback || '').replace(/\t/g, ' '),
    s.consent ? 'Yes' : 'No',
    s.savedAt ? new Date(s.savedAt).toLocaleString() : ''
  ]);

  // Build HTML table for Excel
  const tableHtml = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office"
          xmlns:x="urn:schemas-microsoft-com:office:excel"
          xmlns="http://www.w3.org/TR/REC-html40">
    <head><meta charset="UTF-8"/></head>
    <body><table border="1">
      <thead><tr>${headers.map(h => `<th><b>${h}</b></th>`).join('')}</tr></thead>
      <tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></body></html>
  `;
  downloadFile(tableHtml, 'life-happiness-survey.xls', 'application/vnd.ms-excel');
  showToast('Excel file exported! ✅', 'success');
}

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 200);
}

// ──────────────────────────────────────────────────────
// TAB SWITCHING
// ──────────────────────────────────────────────────────
const TAB_TITLES = {
  overview: ['Overview', 'Survey analytics and insights'],
  submissions: ['Submissions', 'All survey responses'],
  analytics: ['Analytics', 'Deep-dive charts and trends'],
  reviews: ['Reviews', 'User feedback and ratings']
};

function switchTab(name, el) {
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  document.getElementById(`tab-${name}`)?.classList.add('active');
  el.classList.add('active');
  const [title, sub] = TAB_TITLES[name] || [name, ''];
  document.getElementById('dashTitle').textContent = title;
  document.getElementById('dashSub').textContent = sub;

  // Close sidebar on mobile
  document.getElementById('sidebar').classList.remove('open');
}

// ──────────────────────────────────────────────────────
// SIDEBAR
// ──────────────────────────────────────────────────────
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// ──────────────────────────────────────────────────────
// THEME
// ──────────────────────────────────────────────────────
function toggleTheme() {
  const html = document.documentElement;
  const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  html.setAttribute('data-theme', next);
  localStorage.setItem('lhs-theme', next);
  // Rebuild charts with new colors
  setTimeout(() => buildCharts(getSubmissions(), getAllWithConsent()), 100);
}

// ──────────────────────────────────────────────────────
// HELPERS
// ──────────────────────────────────────────────────────
function showToast(msg, type='info', dur=2800) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast ${type} show`;
  setTimeout(() => t.classList.remove('show'), dur);
}
function shake(el) {
  el.style.animation = 'none'; el.offsetHeight;
  el.style.animation = 'shakeX 0.4s ease';
  setTimeout(() => el.style.animation='', 500);
}
function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// Inject shakeX if not already present
if (!document.getElementById('adminAnimStyle')) {
  const s = document.createElement('style');
  s.id = 'adminAnimStyle';
  s.textContent = '@keyframes shakeX{0%,100%{transform:translateX(0)}20%{transform:translateX(-8px)}40%{transform:translateX(8px)}60%{transform:translateX(-5px)}80%{transform:translateX(5px)}}';
  document.head.appendChild(s);
}