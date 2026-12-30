// Background music player (public site). One <audio> instance per page.
// Autoplay is attempted, never forced: if the browser blocks it, the panel opens with an enable prompt.
(async () => {
  await loadSettings();
  const src = [S.music_url, S.music_url2, S.music_url3][(Number(S.music_default) || 1) - 1] || S.music_url;
  if (!isOn(S.music_on) || !safeUrl(src)) return;
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const m = new Audio(); m.src = src; m.loop = true; m.preload = 'auto';
  const box = document.createElement('div'); box.className = 'player';
  box.innerHTML = '<div class="glass panel" hidden><button type="button" class="btn"></button><input type="range" min="0" max="1" step="0.05" aria-label="Volume"><small role="status"></small></div><button type="button" class="glass mfab" aria-label="Music settings" aria-expanded="false" title="Music (drag to move)">🎵</button>';
  const [panel, fab] = box.children, [b, v, msg] = panel.children;
  v.value = get('vol') ?? 0.4; m.volume = +v.value;
  let blocked = false;

  const sync = () => { b.textContent = m.paused ? 'Sound on' : 'Sound off'; fab.textContent = m.paused ? '🔇' : '🎵'; };
  const fail = () => { msg.textContent = m.error ? 'Music file load nahi hui.' : 'Sound on dobara dabayein.'; };
  const play = () => m.play().then(() => { blocked = false; msg.textContent = ''; }).catch(err => {
    if (err && err.name === 'NotAllowedError') {
      blocked = true; panel.hidden = false; fab.setAttribute('aria-expanded', 'true');
      msg.textContent = 'Music chalane ke liye "Sound on" dabaiye.';
    } else fail();
  });
  m.onplay = m.onpause = sync; m.onerror = fail; sync();

  // Autoplay attempt. Browsers may block it: we do not try to bypass that.
  if (get('music') !== 'off') play();
  // First tap/key anywhere unlocks playback when autoplay was blocked (single shared listener)
  const unlock = () => { if (blocked && get('music') !== 'off') play(); };
  document.addEventListener('pointerdown', unlock, {passive: true});
  document.addEventListener('keydown', unlock);

  b.onclick = () => { if (m.paused) { set('music', 'on'); play(); } else { set('music', 'off'); m.pause(); } };
  v.oninput = () => { m.volume = +v.value; set('vol', v.value); };
  fab.onclick = () => {
    if (moved) return; // a drag just happened; swallow this click
    panel.hidden = !panel.hidden; fab.setAttribute('aria-expanded', String(!panel.hidden));
  };
  document.addEventListener('click', e => { if (!box.contains(e.target)) { panel.hidden = true; fab.setAttribute('aria-expanded', 'false'); } });

  // Pause while the tab is hidden; resume only if the visitor had music on
  let resumeOnShow = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { resumeOnShow = !m.paused; m.pause(); }
    else if (resumeOnShow && get('music') !== 'off') { resumeOnShow = false; play(); }
  });

  // Draggable floating button, position saved per visitor and kept inside the viewport
  let moved = false, drag = false, sx = 0, sy = 0, ox = 0, oy = 0;
  const place = (x, y) => {
    x = Math.max(4, Math.min(innerWidth - 56, x)); y = Math.max(4, Math.min(innerHeight - 56, y));
    box.style.left = x + 'px'; box.style.top = y + 'px'; box.style.bottom = 'auto';
    const up = y < 220; // near the top: open the panel below the button instead of above
    panel.style.top = up ? '52px' : ''; panel.style.bottom = up ? 'auto' : '';
  };
  fab.addEventListener('pointerdown', e => {
    drag = true; moved = false; sx = e.clientX; sy = e.clientY;
    const r = box.getBoundingClientRect(); ox = r.left; oy = r.top;
  });
  fab.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (!moved && Math.hypot(dx, dy) < 6) return;
    moved = true; place(ox + dx, oy + dy);
  });
  const endDrag = () => {
    if (!drag) return; drag = false;
    if (moved) { const r = box.getBoundingClientRect(); set('mpos', JSON.stringify({x: r.left, y: r.top})); }
  };
  fab.addEventListener('pointerup', endDrag);
  fab.addEventListener('pointercancel', endDrag);
  try { const p = JSON.parse(get('mpos') || 'null'); if (p && isFinite(p.x) && isFinite(p.y)) place(p.x, p.y); } catch {}
  addEventListener('resize', () => { if (box.style.top) { const r = box.getBoundingClientRect(); place(r.left, r.top); } }, {passive: true});

  document.body.append(box);
})();
