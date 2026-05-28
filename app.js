/* ─── app.js — Connected to FastAPI backend ─── */

const API_BASE = 'http://127.0.0.1:8000';

// ─────────────────────────────────────────
// Token helpers
// ─────────────────────────────────────────
const Token = {
  save(obj) {
    localStorage.setItem('access_token', obj.access_token);
    localStorage.setItem('username',     obj.username);
    localStorage.setItem('email',        obj.email);
  },
  get()    { return localStorage.getItem('access_token'); },
  getUser(){ return localStorage.getItem('username'); },
  clear()  {
    localStorage.removeItem('access_token');
    localStorage.removeItem('username');
    localStorage.removeItem('email');
  },
  exists() { return !!localStorage.getItem('access_token'); },
};

// Already logged in → skip to dashboard
if (Token.exists()) {
  window.location.href = 'dashboard.html';
}

// Show "session expired" toast if redirected back from dashboard
const urlReason = new URLSearchParams(window.location.search).get('reason');
if (urlReason === 'expired') {
  // Toast will show after DOM loads
  window.addEventListener('DOMContentLoaded', () => {
    showToast('Your session expired. Please log in again.', 'error');
  });
}

// ─────────────────────────────────────────
// Tab Switching
// ─────────────────────────────────────────
let currentTab   = 'login';
let forgotActive = false;

function switchTab(tab) {
  if (forgotActive) hideForgot();
  currentTab = tab;

  const loginForm  = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');
  const tabLogin   = document.getElementById('tabLogin');
  const tabSignup  = document.getElementById('tabSignup');
  const indicator  = document.getElementById('tabIndicator');

  loginForm.classList.remove('active');
  signupForm.classList.remove('active');

  if (tab === 'login') {
    loginForm.classList.add('active');
    tabLogin.classList.add('active');
    tabSignup.classList.remove('active');
    indicator.classList.remove('right');
  } else {
    signupForm.classList.add('active');
    tabSignup.classList.add('active');
    tabLogin.classList.remove('active');
    indicator.classList.add('right');
  }
  clearErrors();
}

// ─────────────────────────────────────────
// Forgot Password Panel
// ─────────────────────────────────────────
function showForgot(e) {
  if (e) e.preventDefault();
  forgotActive = true;
  document.getElementById('loginForm').classList.remove('active');
  document.getElementById('forgotForm').classList.add('active');
  document.querySelector('.tab-switcher').style.display = 'none';
}

function showForgotBack() {
  forgotActive = false;
  document.getElementById('forgotForm').classList.remove('active');
  document.getElementById('loginForm').classList.add('active');
  document.querySelector('.tab-switcher').style.display = 'flex';
}

function hideForgot() {
  forgotActive = false;
  document.getElementById('forgotForm').classList.remove('active');
  document.querySelector('.tab-switcher').style.display = 'flex';
}

// ─────────────────────────────────────────
// Toggle Password Visibility
// ─────────────────────────────────────────
function togglePass(inputId, iconEl) {
  const input     = document.getElementById(inputId);
  const eyeOpen   = iconEl.querySelector('.eye-open');
  const eyeClosed = iconEl.querySelector('.eye-closed');
  if (input.type === 'password') {
    input.type = 'text';
    eyeOpen.classList.add('hidden');
    eyeClosed.classList.remove('hidden');
  } else {
    input.type = 'password';
    eyeClosed.classList.add('hidden');
    eyeOpen.classList.remove('hidden');
  }
}

// ─────────────────────────────────────────
// Password Strength Meter
// ─────────────────────────────────────────
const signupPass = document.getElementById('signupPass');
if (signupPass) {
  signupPass.addEventListener('input', () => {
    const val   = signupPass.value;
    const fill  = document.getElementById('strengthFill');
    const label = document.getElementById('strengthLabel');
    let score   = 0;
    if (val.length >= 8)          score++;
    if (/[A-Z]/.test(val))        score++;
    if (/[0-9]/.test(val))        score++;
    if (/[^a-zA-Z0-9]/.test(val)) score++;
    const levels = [
      { pct:'0%',   color:'transparent', text:'' },
      { pct:'25%',  color:'#e07070',     text:'Weak' },
      { pct:'50%',  color:'#e0a070',     text:'Fair' },
      { pct:'75%',  color:'#c9d870',     text:'Good' },
      { pct:'100%', color:'#6fcf97',     text:'Strong ✓' },
    ];
    fill.style.width      = levels[score].pct;
    fill.style.background = levels[score].color;
    label.textContent     = levels[score].text;
    label.style.color     = levels[score].color;
  });
}

// ─────────────────────────────────────────
// Toast Notification
// ─────────────────────────────────────────
let toastTimer;
function showToast(msg, type = 'info') {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.className   = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3500);
}

// ─────────────────────────────────────────
// Validation helpers
// ─────────────────────────────────────────
function markError(id)  { document.getElementById(id)?.classList.add('error'); }
function clearErrors()  { document.querySelectorAll('.input-wrap input').forEach(i => i.classList.remove('error')); }
function setLoading(btn, state) { btn.classList.toggle('loading', state); btn.disabled = state; }

// ─────────────────────────────────────────
// Central API fetch — handles FastAPI errors
// ─────────────────────────────────────────
async function apiFetch(path, body) {
  const res  = await fetch(`${API_BASE}${path}`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    const msg = Array.isArray(data.detail)
      ? data.detail.map(e => e.msg.replace('Value error, ','')).join(', ')
      : (data.detail || 'Something went wrong.');
    throw new Error(msg);
  }
  return data;
}

// ─────────────────────────────────────────
// LOGIN
// ─────────────────────────────────────────
async function handleLogin(e) {
  e.preventDefault();
  clearErrors();

  const username = document.getElementById('loginUser').value.trim();
  const password = document.getElementById('loginPass').value;
  const btn      = e.currentTarget;

  let valid = true;
  if (!username) { markError('loginUser'); valid = false; }
  if (!password) { markError('loginPass'); valid = false; }
  if (!valid) { showToast('Please fill in all fields.', 'error'); return; }

  setLoading(btn, true);
  try {
    // POST /auth/login → { access_token, token_type, username, email }
    const data = await apiFetch('/auth/login', { username, password });
    Token.save(data);
    showToast(`Welcome back, ${data.username}! 🎉`, 'success');
    setTimeout(() => { window.location.href = 'dashboard.html'; }, 900);
  } catch (err) {
    showToast(err.message, 'error');
    markError('loginUser');
    markError('loginPass');
  } finally {
    setLoading(btn, false);
  }
}

// ─────────────────────────────────────────
// SIGNUP
// ─────────────────────────────────────────
async function handleSignup(e) {
  e.preventDefault();
  clearErrors();

  const username = document.getElementById('signupUser').value.trim();
  const email    = document.getElementById('signupEmail').value.trim();
  const password = document.getElementById('signupPass').value;
  const btn      = e.currentTarget;

  let valid = true;
  if (!username) { markError('signupUser'); valid = false; }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { markError('signupEmail'); valid = false; }
  if (password.length < 8) { markError('signupPass'); valid = false; }
  if (!valid) { showToast('Please fix the highlighted fields.', 'error'); return; }

  setLoading(btn, true);
  try {
    // POST /auth/register → { detail: "Account created..." }
    const data = await apiFetch('/auth/register', { username, email, password });
    showToast(data.detail, 'success');
    setTimeout(() => {
      switchTab('login');
      document.getElementById('loginUser').value = username;
    }, 1500);
  } catch (err) {
    const msg = err.message.toLowerCase();
    showToast(err.message, 'error');
    if (msg.includes('username')) markError('signupUser');
    if (msg.includes('email'))    markError('signupEmail');
    if (msg.includes('password')) markError('signupPass');
  } finally {
    setLoading(btn, false);
  }
}

// ─────────────────────────────────────────
// FORGOT PASSWORD
// ─────────────────────────────────────────
async function handleForgot() {
  clearErrors();
  const input = document.getElementById('forgotInput').value.trim();
  const btn   = document.querySelector('#forgotForm .btn-primary');

  if (!input) { markError('forgotInput'); showToast('Enter your username or email.', 'error'); return; }

  setLoading(btn, true);
  try {
    // POST /auth/forgot-password → { detail: "If that account exists..." }
    const data = await apiFetch('/auth/forgot-password', { identifier: input });
    showToast(data.detail, 'success');
    setTimeout(() => showForgotBack(), 2500);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    setLoading(btn, false);
  }
}
