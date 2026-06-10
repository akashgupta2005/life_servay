/* =====================================================
   LIFE HAPPINESS SURVEY — Frontend JavaScript
   Handles: step navigation, state, validation,
            localStorage persistence, animations
   ===================================================== */

'use strict';

// ──────────────────────────────────────────────────────
// STATE
// ──────────────────────────────────────────────────────
const state = {
  feeling: null,       // 'fine' | 'notfine'
  name: '',
  ratings: {           // q1–q7
    q1: 5, q2: 5, q3: 5, q4: 5, q5: 5, q6: 5, q7: 5
  },
  starRating: 0,
  feedback: '',
  consent: null,       // true | false
  submittedAt: null
};

// Step metadata: stepIndex -> progressPercent
const TOTAL_STEPS = 12;   // 0–11
const STEP_QUESTIONS = {  // steps that ARE questions (for progress calc)
  0: 0, 1: 8, 2: 16, 3: 24, 4: 32, 5: 40, 6: 48, 7: 56, 8: 64, 9: 72, 10: 84, 11: 100
};

const SLIDER_EMOJIS = [
  '', '😢','😞','😕','😐','🙂','😊','😄','😁','🤩','🥳'
];
const STAR_LABELS = ['', 'Needs improvement', 'Below average', 'Average', 'Good', 'Excellent! ⭐'];

let currentStep = 0;

// ──────────────────────────────────────────────────────
// INIT
// ──────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  // Inject SVG gradient for the ring
  document.body.insertAdjacentHTML('beforeend', `
    <svg width="0" height="0" style="position:absolute;overflow:hidden">
      <defs>
        <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" style="stop-color:#8b5cf6"/>
          <stop offset="50%" style="stop-color:#ec4899"/>
          <stop offset="100%" style="stop-color:#f97316"/>
        </linearGradient>
      </defs>
    </svg>
  `);

  // Loading screen
  setTimeout(() => {
    const ls = document.getElementById('loading-screen');
    ls.classList.add('hidden');
    // Show first step
    showStep(0);
  }, 1800);

  // Theme toggle
  document.getElementById('themeToggle').addEventListener('click', toggleTheme);

  // Feedback textarea char count
  const ta = document.getElementById('feedbackText');
  if (ta) {
    ta.addEventListener('input', () => {
      document.getElementById('charCount').textContent = `${ta.value.length} / 500`;
    });
  }

  // Load saved theme
  const savedTheme = localStorage.getItem('lhs-theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);

  // Initialize all sliders
  Object.keys(state.ratings).forEach(key => updateSlider(key));
});

// ──────────────────────────────────────────────────────
// THEME
// ──────────────────────────────────────────────────────
function toggleTheme() {
  const html = document.documentElement;
  const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  html.setAttribute('data-theme', next);
  localStorage.setItem('lhs-theme', next);
}

// ──────────────────────────────────────────────────────
// STEP NAVIGATION
// ──────────────────────────────────────────────────────
function showStep(index) {
  const steps = document.querySelectorAll('.survey-step');
  const prev  = document.getElementById(`step-${currentStep}`);
  const next  = document.getElementById(`step-${index}`);

  if (prev && prev !== next) {
    prev.classList.add('exit-left');
    prev.classList.remove('active');
    setTimeout(() => prev.classList.remove('exit-left'), 450);
  }

  currentStep = index;

  if (next) {
    next.classList.add('active');
  }

  updateProgress(index);

  // Show/hide progress bar (hide on landing + thank you)
  const pc = document.getElementById('progressContainer');
  pc.style.display = (index === 0 || index === 11) ? 'none' : 'flex';

  // Scroll top on mobile
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function goToStep(index) {
  showStep(index);
}

function updateProgress(stepIndex) {
  const pct = STEP_QUESTIONS[stepIndex] || 0;
  document.getElementById('progressFill').style.width = `${pct}%`;
  document.getElementById('progressLabel').textContent = `${pct}%`;
}

// ──────────────────────────────────────────────────────
// STEP 0: FEELING
// ──────────────────────────────────────────────────────
function handleFeeling(type) {
  state.feeling = type;

  // Visually mark selected
  document.getElementById('fineBtn').classList.remove('selected');
  document.getElementById('notFineBtn').classList.remove('selected');
  document.getElementById(`${type === 'fine' ? 'fine' : 'notFine'}Btn`).classList.add('selected');

  if (type === 'fine') {
    showToast('Great to hear! 😊', 'success');
    setTimeout(() => showStep(1), 600);
  } else {
    const msg = document.getElementById('notFineMsg');
    msg.classList.add('show');
    msg.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

// ──────────────────────────────────────────────────────
// STEP 1: NAME
// ──────────────────────────────────────────────────────
function submitName() {
  const input = document.getElementById('nameInput');
  const hint  = document.getElementById('nameHint');
  const val   = input.value.trim();

  if (!val) {
    hint.textContent = 'Please enter your name to continue.';
    input.focus();
    shake(input);
    return;
  }
  if (val.length < 2) {
    hint.textContent = 'Name must be at least 2 characters.';
    shake(input);
    return;
  }

  hint.textContent = '';
  state.name = val;

  // Personalize Q1
  document.getElementById('q1-title').textContent = `${escHtml(val)}, how much do you like your name?`;

  showToast(`Nice to meet you, ${escHtml(val)}! 👋`, 'success');
  setTimeout(() => showStep(2), 400);
}

// ──────────────────────────────────────────────────────
// SLIDER LOGIC
// ──────────────────────────────────────────────────────
function updateSlider(key) {
  const slider  = document.getElementById(`slider-${key}`);
  const display = document.getElementById(`display-${key}`);
  if (!slider || !display) return;

  const val = parseInt(slider.value, 10);
  state.ratings[key] = val;

  // Update number
  const numEl = display.querySelector('.slider-number');
  if (numEl) numEl.textContent = val;

  // Update emoji
  const emojiEl = document.getElementById(`emoji-${key}`);
  if (emojiEl) emojiEl.textContent = SLIDER_EMOJIS[val] || '😐';

  // Update slider fill gradient dynamically
  const pct = ((val - 1) / 9) * 100;
  slider.style.background = `linear-gradient(to right, 
    var(--accent-1) 0%, 
    var(--accent-2) ${pct}%, 
    var(--slider-track) ${pct}%)`;
}

function saveAndNext(key, fromStep, toStep) {
  // Value already saved in state via oninput; just navigate
  showStep(toStep);
}

// ──────────────────────────────────────────────────────
// STEP 9: STAR RATING
// ──────────────────────────────────────────────────────
function setStar(value) {
  state.starRating = value;
  const stars = document.querySelectorAll('.star');
  stars.forEach((s, i) => {
    s.classList.toggle('active', i < value);
    s.style.transform = i < value ? 'scale(1.15)' : '';
  });
  document.getElementById('starLabel').textContent = STAR_LABELS[value] || '';
  // Pop animation
  if (stars[value - 1]) {
    stars[value - 1].style.transform = 'scale(1.3)';
    setTimeout(() => { if (stars[value-1]) stars[value-1].style.transform = 'scale(1.15)'; }, 200);
  }
}

function submitReview() {
  if (state.starRating === 0) {
    showToast('Please select a star rating', 'error');
    shake(document.getElementById('starsContainer'));
    return;
  }
  state.feedback = document.getElementById('feedbackText').value.trim();
  showStep(10);
}

// ──────────────────────────────────────────────────────
// STEP 10: CONSENT
// ──────────────────────────────────────────────────────
function setConsent(value) {
  state.consent = value;
  state.submittedAt = new Date().toISOString();

  // Highlight selected button
  document.querySelectorAll('.consent-btn').forEach(btn => {
    btn.classList.remove('selected-yes', 'selected-no');
  });
  const btnSel = value ? document.querySelector('.yes-btn') : document.querySelector('.no-btn');
  if (btnSel) btnSel.classList.add(value ? 'selected-yes' : 'selected-no');

  // Save to localStorage (simulating DB call)
  saveSubmission();

  showToast('Saving your responses…', 'info');
  setTimeout(() => {
    buildSummary();
    showStep(11);
  }, 800);
}

// ──────────────────────────────────────────────────────
// SAVE TO LOCALSTORAGE (replaces API call in demo)
// ──────────────────────────────────────────────────────
function saveSubmission() {
  const payload = state.consent
    ? { ...state, savedAt: new Date().toISOString() }
    : {
        // anonymous: only review data
        starRating: state.starRating,
        feedback: state.feedback,
        consent: false,
        savedAt: new Date().toISOString()
      };

  // Get existing submissions
  const existing = JSON.parse(localStorage.getItem('lhs-submissions') || '[]');
  payload.id = Date.now();
  existing.push(payload);
  localStorage.setItem('lhs-submissions', JSON.stringify(existing));

  // Also save for admin
  sendToAPI(payload);
}

async function sendToAPI(payload) {
  // In production: POST to /api/surveys
  try {
    const res = await fetch('/api/surveys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('API error');
  } catch (_) {
    // Silently fail in demo (no server running)
  }
}

// ──────────────────────────────────────────────────────
// THANK YOU — BUILD SUMMARY
// ──────────────────────────────────────────────────────
function buildSummary() {
  const grid = document.getElementById('summaryGrid');
  grid.innerHTML = '';

  const items = [
    { label: 'Your Name',       value: state.name || '—' },
    { label: 'Feeling Today',   value: state.feeling === 'fine' ? '😊 Fine' : '😔 Not Fine' },
    { label: 'Likes Their Name',   value: `${state.ratings.q1}/10 ${SLIDER_EMOJIS[state.ratings.q1]}` },
    { label: 'Life Happiness',     value: `${state.ratings.q2}/10 ${SLIDER_EMOJIS[state.ratings.q2]}` },
    { label: 'Lifestyle Satisfaction', value: `${state.ratings.q3}/10 ${SLIDER_EMOJIS[state.ratings.q3]}` },
    { label: 'Future Confidence', value: `${state.ratings.q4}/10 ${SLIDER_EMOJIS[state.ratings.q4]}` },
    { label: 'Mental Peace',       value: `${state.ratings.q5}/10 ${SLIDER_EMOJIS[state.ratings.q5]}` },
    { label: 'Motivation',         value: `${state.ratings.q6}/10 ${SLIDER_EMOJIS[state.ratings.q6]}` },
    { label: 'Relationships',      value: `${state.ratings.q7}/10 ${SLIDER_EMOJIS[state.ratings.q7]}` },
    { label: 'Website Rating',     value: `${'⭐'.repeat(state.starRating)} (${state.starRating}/5)` },
    { label: 'Data Consent',       value: state.consent ? '✅ Shared' : '🔒 Anonymous' },
  ];

  items.forEach((item, i) => {
    const el = document.createElement('div');
    el.className = 'summary-item animate-in';
    el.style.animationDelay = `${i * 60}ms`;
    el.innerHTML = `
      <div class="summary-item-label">${escHtml(item.label)}</div>
      <div class="summary-item-value">${item.value}</div>
    `;
    grid.appendChild(el);
  });

  // Calculate happiness score (average of q1-q7)
  const qKeys = ['q1','q2','q3','q4','q5','q6','q7'];
  const avg = qKeys.reduce((sum, k) => sum + state.ratings[k], 0) / qKeys.length;
  const score = Math.round(avg * 10) / 10;

  document.getElementById('scoreNum').textContent = score.toFixed(1);

  // Animate ring
  setTimeout(() => {
    const circumference = 2 * Math.PI * 50; // 314.15...
    const offset = circumference - (avg / 10) * circumference;
    const ring = document.getElementById('ringProgress');
    ring.setAttribute('stroke', 'url(#ringGrad)');
    ring.style.strokeDashoffset = offset;
  }, 300);

  // Score message
  const msgs = [
    '', 'Keep going — small steps matter 💪',
    'You\'re finding your path 🌱',
    'There\'s growth ahead for you 🌿',
    'You\'re doing okay — be kind to yourself 💙',
    'You\'re on a good track! 🌟',
    'Life is treating you well ✨',
    'You\'re flourishing! 🌺',
    'You\'re thriving — keep it up! 🚀',
    'You\'re living your best life! 🥳',
    'Absolutely radiant happiness! 🌈'
  ];
  const msgIndex = Math.min(10, Math.round(avg));
  document.getElementById('scoreMessage').textContent = msgs[msgIndex] || '';
}

// ──────────────────────────────────────────────────────
// RESTART
// ──────────────────────────────────────────────────────
function restartSurvey() {
  // Reset state
  Object.assign(state, {
    feeling: null, name: '', starRating: 0, feedback: '', consent: null,
    ratings: { q1:5, q2:5, q3:5, q4:5, q5:5, q6:5, q7:5 }
  });

  // Reset inputs
  document.getElementById('nameInput').value = '';
  document.getElementById('nameHint').textContent = '';
  document.getElementById('feedbackText').value = '';
  document.getElementById('charCount').textContent = '0 / 500';
  document.getElementById('starLabel').textContent = 'Select a rating';
  document.querySelectorAll('.star').forEach(s => {
    s.classList.remove('active'); s.style.transform = '';
  });
  document.getElementById('notFineMsg').classList.remove('show');

  // Reset sliders
  Object.keys(state.ratings).forEach(k => {
    const sl = document.getElementById(`slider-${k}`);
    if (sl) { sl.value = 5; updateSlider(k); }
  });

  showStep(0);
}

// ──────────────────────────────────────────────────────
// HELPERS
// ──────────────────────────────────────────────────────
function showToast(msg, type = 'info', duration = 2800) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `toast ${type} show`;
  setTimeout(() => toast.classList.remove('show'), duration);
}

function shake(el) {
  el.style.animation = 'none';
  el.offsetHeight; // reflow
  el.style.animation = 'shakeX 0.4s ease';
  setTimeout(() => el.style.animation = '', 400);
}

function escHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;');
}

// Add shake keyframes dynamically
const styleEl = document.createElement('style');
styleEl.textContent = `
@keyframes shakeX {
  0%,100%{transform:translateX(0)}
  20%{transform:translateX(-8px)}
  40%{transform:translateX(8px)}
  60%{transform:translateX(-5px)}
  80%{transform:translateX(5px)}
}
.feeling-btn.selected {
  border-color: var(--accent-1);
  box-shadow: 0 0 0 2px rgba(139,92,246,0.4);
}
`;
document.head.appendChild(styleEl);