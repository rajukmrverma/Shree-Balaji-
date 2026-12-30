// Shared helpers for website + admin
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl = u => { u = String(u || '').trim(); return /^https:\/\//i.test(u) || /^assets\/[\w\-./]+$/.test(u) ? esc(u) : ''; };
const inr = n => '₹' + Number(n || 0).toLocaleString('en-IN');
const day = d => d ? new Date(d).toLocaleDateString('en-IN', {day:'numeric', month:'short', year:'numeric'}) : '';
const isOn = v => v === true || v === 'true';
const cfg = window.BC_CONFIG;
const configured = /^https:\/\//.test(cfg.SUPABASE_URL) && !cfg.SUPABASE_KEY.startsWith('PASTE');
const sb = configured && window.supabase ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY) : null;
let S = {...window.BC_DEFAULTS};

function toast(msg, type = 'ok') {
  let box = $('#toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.append(box); }
  if (box.showPopover) { box.setAttribute('popover', 'manual'); if (box.matches(':popover-open')) box.hidePopover(); box.showPopover(); } // stays above dialogs
  const t = document.createElement('div'); t.className = 'toast glass ' + type; t.textContent = msg; box.append(t);
  setTimeout(() => t.remove(), 4500);
}
function modal(html) {
  const d = document.createElement('dialog'); d.className = 'glass modal';
  d.innerHTML = '<button class="x" aria-label="Close">✕</button>' + html;
  document.body.append(d); d.showModal();
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('.x')) d.close(); });
  return d;
}
async function loadSettings() {
  if (!sb) return S;
  const {data, error} = await sb.from('website_settings').select('data').eq('id', 1).maybeSingle();
  if (error) toast('Settings load nahi hui', 'err');
  if (data) S = {...window.BC_DEFAULTS, ...data.data};
  return S;
}
function applyBrand() {
  const r = document.documentElement.style;
  if (/^#[0-9a-f]{6}$/i.test(S.accent)) r.setProperty('--accent', S.accent);
  if (/^#[0-9a-f]{6}$/i.test(S.gold)) r.setProperty('--gold', S.gold);
  $$('[data-brand]').forEach(e => e.textContent = S.site_name);
  if (safeUrl(S.logo_url)) $$('img.logo').forEach(i => i.src = S.logo_url);
  if (safeUrl(S.favicon_url)) $('link[rel=icon]').href = S.favicon_url;
}
const SOCIALS = [['telegram','fa-brands fa-telegram','Telegram'],['instagram','fa-brands fa-instagram','Instagram'],
  ['youtube','fa-brands fa-youtube','YouTube'],['discord','fa-brands fa-discord','Discord'],
  ['twitter','fa-brands fa-x-twitter','X'],['facebook','fa-brands fa-facebook','Facebook']];
const socialsHTML = o => SOCIALS.filter(([k]) => safeUrl(o[k])).map(([k, i, n]) =>
  `<a class="soc ${k}" href="${safeUrl(o[k])}" target="_blank" rel="noopener" aria-label="${n}" title="${n}"><i class="${i}"></i></a>`).join('');
// "## Heading" + plain lines -> safe HTML
const rich = t => String(t || '').split('\n').filter(l => l.trim()).map(l =>
  l.startsWith('## ') ? `<h3>${esc(l.slice(3))}</h3>` : `<p>${esc(l)}</p>`).join('');
// shrink images before upload (also removes photo location data)
async function shrink(file, max = 1600) {
  if (!file.type.startsWith('image/')) return file;
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = bmp.width * k; c.height = bmp.height * k;
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const png = file.type === 'image/png' && file.size < 500000;
  return new Promise(ok => c.toBlob(b => ok(b), png ? 'image/png' : 'image/jpeg', .85));
}
// Snowfall / animation. Admin switches (snow, animations) and reduced-motion always win;
// the visitor's button (bc_fx) can only turn the effect off for themselves.
let fxRaf = 0, fxResize = null;
const calmMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const fxVisitorPref = () => { try { return localStorage.getItem('bc_fx'); } catch { return null; } };
const fxOn = () => !calmMotion() && isOn(S.animations) && isOn(S.snow) && fxVisitorPref() !== 'off';
function snow() {
  const on = fxOn();
  document.body.classList.toggle('calm', calmMotion() || !isOn(S.animations));
  const btn = $('#fx');
  if (btn) {
    btn.setAttribute('aria-pressed', String(on));
    btn.classList.toggle('off', !on);
    btn.title = on ? 'Snowfall on (click to turn off)' : 'Snowfall off (click to turn on)';
  }
  if (fxRaf) cancelAnimationFrame(fxRaf);
  if (fxResize) removeEventListener('resize', fxResize);
  fxRaf = 0; fxResize = null;
  $('#snow')?.remove();
  if (!on) return;
  const c = document.createElement('canvas'); c.id = 'snow'; document.body.prepend(c);
  const x = c.getContext('2d');
  fxResize = () => { c.width = innerWidth; c.height = innerHeight; };
  fxResize(); addEventListener('resize', fxResize);
  const f = Array.from({length: innerWidth < 700 ? 40 : 90}, () => ({x: Math.random(), y: Math.random(), r: Math.random() * 2.2 + .6, s: Math.random() * .0009 + .0004}));
  (function loop() {
    x.clearRect(0, 0, c.width, c.height); x.fillStyle = 'rgba(255,255,255,.7)';
    for (const p of f) {
      p.y += p.s; p.x += Math.sin(p.y * 12) * .00025; if (p.y > 1) p.y = -.02;
      x.beginPath(); x.arc(p.x * c.width, p.y * c.height, p.r, 0, 7); x.fill();
    }
    fxRaf = requestAnimationFrame(loop);
  })();
}
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
