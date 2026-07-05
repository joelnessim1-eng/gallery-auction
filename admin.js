(function () {
  const LOGIN_URL = '/.netlify/functions/admin-login';
  const STATE_URL = '/.netlify/functions/admin-state';
  const SAVE_URL = '/.netlify/functions/admin-save';
  const RESET_URL = '/.netlify/functions/admin-reset';
  const MEDIA_URL = '/.netlify/functions/media';
  const TOKEN_KEY = 'gallery_admin_token';

  const el = (id) => document.getElementById(id);
  let images = [];

  function token() { return localStorage.getItem(TOKEN_KEY); }
  function authHeaders() {
    return { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token() };
  }

  function showDashboard(show) {
    el('loginView').style.display = show ? 'none' : 'block';
    el('dashboardView').style.display = show ? 'block' : 'none';
  }

  async function login() {
    el('loginError').textContent = '';
    try {
      const res = await fetch(LOGIN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: el('password').value }),
      });
      const data = await res.json();
      if (!res.ok) {
        el('loginError').textContent = data.error || 'Sign in failed.';
        return;
      }
      localStorage.setItem(TOKEN_KEY, data.token);
      showDashboard(true);
      loadState();
    } catch (e) {
      el('loginError').textContent = 'Network error — please try again.';
    }
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    showDashboard(false);
  }

  function toLocalDatetimeInputValue(isoString) {
    const d = new Date(isoString);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  async function loadState() {
    try {
      const res = await fetch(STATE_URL, { headers: authHeaders() });
      if (res.status === 401) { logout(); return; }
      const state = await res.json();
      populate(state);
    } catch (e) {
      console.error(e);
    }
  }

  function populate(state) {
    const a = state.artwork;
    el('fTitle').value = a.title || '';
    el('fArtist').value = a.artist || '';
    el('fYear').value = a.year || '';
    el('fMedium').value = a.medium || '';
    el('fDimensions').value = a.dimensions || '';
    el('fDescription').value = a.description || '';
    el('fStartingBid').value = a.startingBid || 0;
    el('fCurrentBid').value = state.auction.currentBid || 0;
    el('fEndsAt').value = toLocalDatetimeInputValue(state.auction.endsAt);
    el('fHonorText').value = state.honorSystemText || '';

    images = Array.isArray(a.images) ? [...a.images] : [];
    renderImages();

    renderBidders(state.bids || []);
  }

  function renderImages() {
    const wrap = el('imageList');
    wrap.innerHTML = '';
    images.forEach((src, i) => {
      const item = document.createElement('div');
      item.className = 'image-item';
      item.innerHTML = `<img src="${src}" alt="" /><button title="Remove" data-i="${i}">✕</button>`;
      item.querySelector('button').addEventListener('click', () => {
        images.splice(i, 1);
        renderImages();
      });
      wrap.appendChild(item);
    });
  }

  function renderBidders(bids) {
    const body = el('biddersBody');
    body.innerHTML = '';
    const sorted = [...bids].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    sorted.forEach((b) => {
      const tr = document.createElement('tr');
      const when = new Date(b.timestamp).toLocaleString();
      tr.innerHTML = `<td>${escapeHtml(b.name)}</td><td>$${Number(b.amount).toLocaleString()}</td><td>${escapeHtml(b.email || '—')}</td><td>${escapeHtml(b.phone || '—')}</td><td>${when}</td>`;
      body.appendChild(tr);
    });
    if (!sorted.length) {
      body.innerHTML = '<tr><td colspan="5" style="color:var(--stone);font-style:italic;">No bids yet.</td></tr>';
    }
  }

  function escapeHtml(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }

  async function uploadFiles(fileList) {
    for (const file of fileList) {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      try {
        const res = await fetch(MEDIA_URL, {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ dataUrl }),
        });
        const data = await res.json();
        if (res.ok) {
          images.push(data.url);
          renderImages();
        }
      } catch (e) {
        console.error('Upload failed', e);
      }
    }
  }

  async function save() {
    const status = el('saveStatus');
    status.textContent = 'Saving…';
    status.className = 'save-status';

    const endsAtLocal = el('fEndsAt').value;
    const endsAtIso = endsAtLocal ? new Date(endsAtLocal).toISOString() : undefined;

    const payload = {
      artwork: {
        title: el('fTitle').value,
        artist: el('fArtist').value,
        year: el('fYear').value,
        medium: el('fMedium').value,
        dimensions: el('fDimensions').value,
        description: el('fDescription').value,
        startingBid: Number(el('fStartingBid').value) || 0,
        images,
      },
      auction: {
        currentBid: Number(el('fCurrentBid').value) || 0,
        endsAt: endsAtIso,
      },
      honorSystemText: el('fHonorText').value,
    };

    try {
      const res = await fetch(SAVE_URL, { method: 'POST', headers: authHeaders(), body: JSON.stringify(payload) });
      if (res.status === 401) { logout(); return; }
      const data = await res.json();
      if (!res.ok) {
        status.textContent = data.error || 'Save failed.';
        status.classList.add('error');
        return;
      }
      status.textContent = 'Saved.';
      status.classList.add('success');
    } catch (e) {
      status.textContent = 'Network error — please try again.';
      status.classList.add('error');
    }
  }

  async function resetAuction() {
    if (!confirm('This clears all bids and restores the current bid to the starting bid. Continue?')) return;
    try {
      const res = await fetch(RESET_URL, { method: 'POST', headers: authHeaders(), body: '{}' });
      if (res.status === 401) { logout(); return; }
      const data = await res.json();
      if (res.ok) {
        populate(data.state);
        el('saveStatus').textContent = 'Auction reset.';
        el('saveStatus').className = 'save-status success';
      }
    } catch (e) {
      console.error(e);
    }
  }

  el('loginBtn').addEventListener('click', login);
  el('password').addEventListener('keydown', (e) => { if (e.key === 'Enter') login(); });
  el('logoutBtn').addEventListener('click', logout);
  el('saveBtn').addEventListener('click', save);
  el('resetBtn').addEventListener('click', resetAuction);
  el('uploadBtn').addEventListener('click', () => el('fileInput').click());
  el('fileInput').addEventListener('change', (e) => uploadFiles(e.target.files));

  if (token()) {
    showDashboard(true);
    loadState();
  } else {
    showDashboard(false);
  }
})();
