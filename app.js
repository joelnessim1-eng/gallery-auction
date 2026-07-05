(function () {
  const STATE_URL = '/.netlify/functions/state';
  const BID_URL = '/.netlify/functions/bid';
  const POLL_MS = 5000;

  let currentImages = [];
  let currentIndex = 0;
  let auctionEndsAt = null;
  let zoomed = false;

  const el = (id) => document.getElementById(id);

  function money(n) {
    return '$' + Number(n).toLocaleString(undefined, { maximumFractionDigits: 0 });
  }

  function renderState(state) {
    const a = state.artwork;

    el('artTitle').textContent = a.title || 'Untitled';
    el('artByline').textContent = [a.artist, a.year].filter(Boolean).join(', ');
    el('artMedium').textContent = a.medium || '—';
    el('artDimensions').textContent = a.dimensions || '—';
    el('artStartingBid').textContent = money(a.startingBid || 0);
    el('artDescription').textContent = a.description || '';
    el('honorText').textContent = state.honorSystemText || '';
    el('currentBid').textContent = money(state.auction.currentBid || 0);

    auctionEndsAt = new Date(state.auction.endsAt).getTime();

    currentImages = Array.isArray(a.images) ? a.images : [];
    if (currentIndex >= currentImages.length) currentIndex = 0;
    renderViewer();
    renderThumbs();
    renderLedger(state.bids || []);
    updateCountdown();
  }

  function renderViewer() {
    const img = el('viewerImage');
    const empty = el('viewerEmpty');
    if (currentImages.length) {
      img.src = currentImages[currentIndex];
      img.style.display = 'block';
      empty.style.display = 'none';
    } else {
      img.style.display = 'none';
      empty.style.display = 'block';
    }
  }

  function renderThumbs() {
    const wrap = el('thumbs');
    wrap.innerHTML = '';
    if (currentImages.length < 2) return;
    currentImages.forEach((src, i) => {
      const btn = document.createElement('button');
      btn.className = 'thumb' + (i === currentIndex ? ' active' : '');
      btn.innerHTML = `<img src="${src}" alt="" />`;
      btn.addEventListener('click', () => {
        currentIndex = i;
        renderViewer();
        renderThumbs();
      });
      wrap.appendChild(btn);
    });
  }

  function renderLedger(bids) {
    const wrap = el('ledger');
    wrap.innerHTML = '';
    if (!bids.length) {
      wrap.innerHTML = '<div class="ledger-empty">No bids have been placed yet.</div>';
      return;
    }
    const sorted = [...bids].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    sorted.forEach((b) => {
      const row = document.createElement('div');
      row.className = 'ledger-row';
      const when = new Date(b.timestamp).toLocaleString(undefined, {
        month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
      });
      row.innerHTML = `<span class="who">${escapeHtml(b.name)}<span class="when">${when}</span></span><span class="amount">${money(b.amount)}</span>`;
      wrap.appendChild(row);
    });
  }

  function escapeHtml(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }

  function updateCountdown() {
    const el2 = el('countdown');
    if (!auctionEndsAt) return;
    const diff = auctionEndsAt - Date.now();
    if (diff <= 0) {
      el2.textContent = 'Auction ended';
      el2.classList.add('ended');
      el('bidSubmit').disabled = true;
      return;
    }
    el2.classList.remove('ended');
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    el2.textContent = `${d}d ${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')} remaining`;
  }

  async function loadState() {
    try {
      const res = await fetch(STATE_URL);
      const data = await res.json();
      renderState(data);
    } catch (e) {
      console.error('Failed to load auction state', e);
    }
  }

  // --- Bid form ---
  el('bidForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = el('bidMessage');
    msg.textContent = '';
    msg.className = 'form-message';
    const btn = el('bidSubmit');
    btn.disabled = true;

    const payload = {
      amount: el('bidAmount').value,
      name: el('bidderName').value,
      email: el('bidderEmail').value,
      phone: el('bidderPhone').value,
    };

    try {
      const res = await fetch(BID_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        msg.textContent = data.error || 'Something went wrong.';
        msg.classList.add('error');
      } else {
        msg.textContent = 'Your bid has been placed.';
        msg.classList.add('success');
        el('bidAmount').value = '';
        loadState();
      }
    } catch (err) {
      msg.textContent = 'Network error — please try again.';
      msg.classList.add('error');
    } finally {
      btn.disabled = false;
    }
  });

  // --- Lightbox ---
  const lightbox = el('lightbox');
  const lightboxImage = el('lightboxImage');

  function openLightbox() {
    if (!currentImages.length) return;
    lightbox.classList.add('open');
    zoomed = false;
    lightboxImage.classList.remove('zoomed');
    lightboxImage.style.transform = '';
    updateLightboxImage();
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    lightbox.classList.remove('open');
    document.body.style.overflow = '';
  }

  function updateLightboxImage() {
    lightboxImage.src = currentImages[currentIndex];
    el('lightboxCounter').textContent = currentImages.length > 1
      ? `${currentIndex + 1} / ${currentImages.length}` : '';
  }

  el('viewerFrame').addEventListener('click', openLightbox);
  el('lightboxClose').addEventListener('click', closeLightbox);
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) closeLightbox();
  });
  document.addEventListener('keydown', (e) => {
    if (!lightbox.classList.contains('open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') stepLightbox(-1);
    if (e.key === 'ArrowRight') stepLightbox(1);
  });

  function stepLightbox(dir) {
    if (currentImages.length < 2) return;
    currentIndex = (currentIndex + dir + currentImages.length) % currentImages.length;
    zoomed = false;
    lightboxImage.classList.remove('zoomed');
    lightboxImage.style.transform = '';
    updateLightboxImage();
    renderThumbs();
  }

  el('lightboxPrev').addEventListener('click', (e) => { e.stopPropagation(); stepLightbox(-1); });
  el('lightboxNext').addEventListener('click', (e) => { e.stopPropagation(); stepLightbox(1); });

  lightboxImage.addEventListener('click', (e) => {
    e.stopPropagation();
    zoomed = !zoomed;
    if (zoomed) {
      lightboxImage.classList.add('zoomed');
      lightboxImage.style.transform = 'scale(2.2)';
    } else {
      lightboxImage.classList.remove('zoomed');
      lightboxImage.style.transform = '';
    }
  });

  // simple drag-to-pan when zoomed
  let dragging = false, startX = 0, startY = 0, offX = 0, offY = 0;
  lightboxImage.addEventListener('mousedown', (e) => {
    if (!zoomed) return;
    dragging = true;
    startX = e.clientX - offX;
    startY = e.clientY - offY;
  });
  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    offX = e.clientX - startX;
    offY = e.clientY - startY;
    lightboxImage.style.transform = `scale(2.2) translate(${offX / 2.2}px, ${offY / 2.2}px)`;
  });
  window.addEventListener('mouseup', () => { dragging = false; });

  // --- init ---
  loadState();
  setInterval(loadState, POLL_MS);
  setInterval(updateCountdown, 1000);
})();
