/* ─── dashboard.js ─── */

const API_BASE = 'http://127.0.0.1:8000';

// ─────────────────────────────────────────
// Token helpers
// ─────────────────────────────────────────
const Token = {
  get()      { return localStorage.getItem('access_token'); },
  getUser()  { return localStorage.getItem('username'); },
  clear()    {
    localStorage.removeItem('access_token');
    localStorage.removeItem('username');
    localStorage.removeItem('email');
  },
};

// ─────────────────────────────────────────
// Guard: redirect to login if no token
// ─────────────────────────────────────────
if (!Token.get()) {
  window.location.href = 'index.html';
}

// ─────────────────────────────────────────
// Logout
// ─────────────────────────────────────────
function logout() {
  Token.clear();
  window.location.href = 'index.html';
}

// ─────────────────────────────────────────
// Copy JWT token to clipboard
// ─────────────────────────────────────────
function copyToken() {
  navigator.clipboard.writeText(Token.get() || '').then(() => {
    const btn = document.querySelector('.copy-btn');
    btn.textContent = 'Copied ✓';
    setTimeout(() => btn.textContent = 'Copy Token', 2000);
  });
}

// ─────────────────────────────────────────
// Decode JWT payload (no library needed)
// Returns expiry as Date object
// ─────────────────────────────────────────
function decodeJWT(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload;
  } catch {
    return null;
  }
}

// ─────────────────────────────────────────
// Session expiry countdown
// ─────────────────────────────────────────
function startExpiryCountdown(token) {
  const payload = decodeJWT(token);
  if (!payload?.exp) return;

  const expiryMs = payload.exp * 1000;

  function tick() {
    const now       = Date.now();
    const remaining = expiryMs - now;

    if (remaining <= 0) {
      // Token expired — force logout
      Token.clear();
      window.location.href = 'index.html?reason=expired';
      return;
    }

    // Update countdown display
    const mins = Math.floor(remaining / 60000);
    const secs = Math.floor((remaining % 60000) / 1000);
    const el   = document.getElementById('statExpiry');
    if (el) el.textContent = `${mins}m ${secs}s`;

    // Show warning banner when < 5 min left
    if (remaining < 5 * 60 * 1000) {
      document.getElementById('expiryBanner').classList.add('show');
    }
  }

  tick();
  setInterval(tick, 1000);
}

// ─────────────────────────────────────────
// Format date nicely
// ─────────────────────────────────────────
function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

function timeAgo(iso) {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)  return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)  return `${hrs} hr ago`;
  return fmtDate(iso);
}

// ─────────────────────────────────────────
// Fetch /auth/me and populate dashboard
// ─────────────────────────────────────────
async function loadDashboard() {
  const token = Token.get();

  // Show username from localStorage immediately (no flash)
  const cachedUser = Token.getUser() || '…';
  document.getElementById('navUsername').textContent = cachedUser;
  document.getElementById('greetName').textContent   = cachedUser;

  // Show token in dev box
  document.getElementById('tokenBox').textContent = token;

  // Start countdown
  startExpiryCountdown(token);

  try {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });

    // 401 = token expired or invalid → back to login
    if (res.status === 401) {
      Token.clear();
      window.location.href = 'index.html?reason=expired';
      return;
    }

    if (!res.ok) throw new Error('Failed to load profile.');

    const user = await res.json();
    // user = { id, username, email, is_active, created_at }

    // ── Populate all elements ──
    const initial = (user.username || '?')[0].toUpperCase();

    document.getElementById('avatarLetter').textContent  = initial;
    document.getElementById('profileName').textContent   = user.username;
    document.getElementById('profileEmail').textContent  = user.email;
    document.getElementById('navUsername').textContent   = user.username;
    document.getElementById('greetName').textContent     = user.username;

    document.getElementById('infoUsername').textContent  = user.username;
    document.getElementById('infoEmail').textContent     = user.email;
    document.getElementById('infoJoined').textContent    = fmtDate(user.created_at);

    document.getElementById('statId').textContent        = `#${user.id}`;
    document.getElementById('statSince').textContent     = fmtDate(user.created_at);
    document.getElementById('statStatus').textContent    = user.is_active ? 'Active ✓' : 'Inactive';

    document.getElementById('createdTime').textContent   = timeAgo(user.created_at);

  } catch (err) {
    console.error('Dashboard load error:', err.message);
    // Don't redirect on network error — server might just be slow
  }
}

// ─────────────────────────────────────────
// Handle ?reason=expired in URL
// ─────────────────────────────────────────
const params = new URLSearchParams(window.location.search);
if (params.get('reason') === 'expired') {
  // This would show on the login page — handled in app.js
}

// ── Init ──
loadDashboard();
