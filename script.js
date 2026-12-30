// SHREE BALA JI CHARITY — public website
const D = {campaigns: [], projects: [], gallery: [], team: [], totals: null};
const empty = t => `<p class="muted center">${t}</p>`;
const NOT_SET = 'Database abhi connect nahi hua (config.js).';

async function rows(table, order = 'created_at', asc = false) {
  if (!sb) return [];
  const {data, error} = await sb.from(table).select('*').order(order, {ascending: asc}).limit(500);
  if (error) throw error;
  return data;
}
async function block(el, fn) {
  try { await fn(); } catch (e) { console.error(e); $(el).innerHTML = empty('Load nahi ho paya. Page refresh kijiye.'); }
}

/* ---------- settings ---------- */
let staff = false;
function renderSettings() {
  applyBrand(); snow();
  $$('[data-s]').forEach(e => e.textContent = S[e.dataset.s] || '');
  $$('[data-rich]').forEach(e => e.innerHTML = rich(S[e.dataset.rich]));
  $$('.socials').forEach(e => e.innerHTML = socialsHTML(S));
  $$('[data-tg]').forEach(a => { a.hidden = !safeUrl(S.telegram); if (safeUrl(S.telegram)) a.href = S.telegram; });
  document.title = S.seo_title || S.site_name;
  $('meta[name=description]').content = S.seo_description || '';
  $('#heroImg').innerHTML = safeUrl(S.hero_image) ? `<img src="${safeUrl(S.hero_image)}" alt="${esc(S.site_name)} ka kaam">` : '';
  $('#contactInfo').innerHTML = [S.telegram && ['Telegram', '@' + S.telegram.split('/').pop()], S.email && ['Email', S.email],
    S.phone && ['Phone', S.phone], S.address && ['Address', S.address]].filter(Boolean).map(([k, v]) => `<p><b>${k}:</b> ${esc(v)}</p>`).join('');
  const now = new Date(), from = S.announcement_from && new Date(S.announcement_from), to = S.announcement_to && new Date(S.announcement_to);
  $('#announce').hidden = !(isOn(S.announcement_on) && S.announcement && !(from && now < from) && !(to && now > to));
  $('#announce span').textContent = S.announcement;
  $('#maint').hidden = !isOn(S.maintenance) || staff;
  $('#maint p').textContent = S.maintenance_message;
  $('#donors').hidden = S.show_wall === false; $('#ticker').hidden = S.show_wall === false;
  $('#payee').textContent = S.payee_name; $('#upi').textContent = S.upi_id;
  $('#paySteps').innerHTML = String(S.pay_steps || '').split('\n').filter(Boolean).map(l => `<li>${esc(l)}</li>`).join('');
  drawQR();
}

/* ---------- UPI QR with chosen amount ---------- */
const amount = () => { const n = Math.round(parseFloat($('#amount').value) * 100) / 100; return n >= 1 && n <= 500000 ? n : 0; };
function upiURL() {
  const a = amount();
  return `upi://pay?pa=${encodeURIComponent(S.upi_id).replace('%40', '@')}&pn=${encodeURIComponent(S.payee_name)}&cu=INR` +
    (a ? `&am=${a.toFixed(2)}` : '') + `&tn=${encodeURIComponent('Donation SHREE BALA JI CHARITY')}`;
}
function drawQR() {
  const a = amount(), box = $('#qr'), dyn = isOn(S.dynamic_qr) && window.QRCode && S.upi_id;
  box.innerHTML = '';
  $$('#chips button').forEach(b => b.classList.toggle('on', +b.dataset.amt === a));
  $('#qrWrap').hidden = !a;          // QR and its payment buttons stay hidden until a valid amount
  $('#qrPrompt').hidden = !!a;
  if (!a) return;                    // never draw a QR without an amount (would be misleading)
  $('#qrAmount').textContent = 'Amount: ' + inr(a);
  if (dyn) new QRCode(box, {text: upiURL(), width: 440, height: 440, correctLevel: QRCode.CorrectLevel.M});
  else if (safeUrl(S.qr_url)) box.innerHTML = `<img src="${safeUrl(S.qr_url)}" alt="UPI QR code">`;
  else box.innerHTML = '<p class="small">QR abhi available nahi hai. UPI ID copy karke payment kijiye.</p>';
  $('#qrNote').textContent = dyn ? `Is QR me ${inr(a)} set hai. Payee name check kijiye.`
    : `Yeh static QR hai, isme amount set nahi hota. UPI app me ${inr(a)} khud likhiye.`;
  $('#upiLink').href = upiURL();
}

/* ---------- live totals, ticker, wall ---------- */
function countUp(el, to, money) {
  const from = +el.dataset.v || 0; el.dataset.v = to;
  if (document.body.classList.contains('calm') || from === to) return el.textContent = money ? inr(to) : to;
  const t0 = performance.now();
  (function step(t) {
    const k = Math.min(1, (t - t0) / 1200), v = Math.round(from + (to - from) * k);
    el.textContent = money ? inr(k === 1 ? to : v) : k === 1 ? to : v;
    if (k < 1) requestAnimationFrame(step);
  })(t0);
}
const stat = (k, v, money) => $$(`[data-stat=${k}]`).forEach(e => countUp(e, +v || 0, money));
function contentStats() {
  const sum = k => D.projects.reduce((t, p) => t + Number(p[k] || 0), 0);
  stat('people', sum('people_helped')); stat('animals', sum('animals_helped')); stat('spent', sum('amount_spent'), true);
  stat('active', D.campaigns.filter(c => c.active).length);
  stat('done', D.projects.filter(p => p.status === 'completed').length);
}
async function loadTotals() {
  if (!sb) { $('#statState').textContent = NOT_SET; return; }
  const {data, error} = await sb.from('public_totals').select('*').eq('id', 1).maybeSingle();
  if (error) { $('#statState').textContent = 'Statistics load nahi ho payi.'; return; }
  // Hidden when admin turned the total OFF. The DB policy (migration_total_visibility.sql) is what actually
  // protects the number from API callers; this check keeps the page consistent even before that runs.
  if (!data || !isOn(S.show_total)) {
    $$('[data-stat=total],[data-stat=donors],[data-stat=count]').forEach(e => e.textContent = '—');
    $('#tickTotal').textContent = 'Live';
    $('#statState').textContent = 'Verified total abhi website par hidden hai.';
    return;
  }
  $('#statState').textContent = 'Sirf admin se verify hua data dikhaya jata hai.';
  stat('total', data.total_amount, true); stat('donors', data.donors_count); stat('count', data.donations_count);
  $('#tickTotal').textContent = 'Total ' + inr(data.total_amount);
}
async function loadTicker() {
  const run = $('#tickRun');
  const {data} = sb ? await sb.from('public_feed').select('*').order('approved_at', {ascending: false}).limit(15) : {data: []};
  run.classList.remove('run');
  if (!data?.length) return run.textContent = 'Pehle donor baniye ❤ Verified donations yahan live dikhenge.';
  const html = data.map(d => `<span>❤ ${esc(d.donor_name)} ${d.amount ? `<em>${inr(d.amount)}</em>` : ''} · ${day(d.donated_on)}</span>`).join('');
  run.innerHTML = html + html; run.classList.add('run');
}
let page = 0; const SIZE = 9;
async function loadWall(reset = true) {
  if (reset) page = 0;
  if (!sb) return $('#wall').innerHTML = empty(NOT_SET);
  let q = sb.from('public_feed').select('*').order('approved_at', {ascending: false}).range(page * SIZE, page * SIZE + SIZE - 1);
  const s = $('#wallQ').value.replace(/[%,()*\\]/g, '').trim();
  if (s) q = q.or(`donor_name.ilike.%${s}%,message.ilike.%${s}%`);
  const {data, error} = await q;
  if (error) return $('#wall').innerHTML = empty('Donation wall load nahi hua.');
  const html = data.map(d => `<article class="glass card"><h3>${esc(d.donor_name)}</h3>${d.amount ? `<b class="big">${inr(d.amount)}</b>` : ''}
    ${d.message ? `<p>“${esc(d.message)}”</p>` : ''}<p class="small muted">${day(d.donated_on)} · <span class="tag">✔ Approved</span></p></article>`).join('');
  if (reset) $('#wall').innerHTML = html || empty(s ? 'Koi result nahi mila.' : 'Abhi koi verified donation nahi hai.');
  else $('#wall').insertAdjacentHTML('beforeend', html);
  $('#more').hidden = data.length < SIZE;
}

/* ---------- campaigns & projects ---------- */
function mark(text, q) {
  const t = String(text || ''), i = q ? t.toLowerCase().indexOf(q.toLowerCase()) : -1;
  return i < 0 ? esc(t) : esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length));
}
const short = t => t && t.length > 120 ? t.slice(0, 120) + '…' : t || '';
const img = (u, alt) => safeUrl(u) ? `<img class="thumb" loading="lazy" src="${safeUrl(u)}" alt="${esc(alt)}">` : '';
function filtered(list, key) {
  const q = $(`#${key}Q`).value.trim(), c = $(`#${key}Cat`).value;
  return [q, list.filter(x => (!c || x.category === c) && (x.name + ' ' + (x.description || '')).toLowerCase().includes(q.toLowerCase()))];
}
function categories(list, key) {
  $(`#${key}Cat`).innerHTML = '<option value="">All categories</option>' + [...new Set(list.map(x => x.category).filter(Boolean))].map(c => `<option>${esc(c)}</option>`).join('');
}
const progress = c => +c.target ? `<div class="bar" role="progressbar" aria-valuenow="${Math.round(c.collected / c.target * 100)}"><i data-w="${Math.min(100, c.collected / c.target * 100)}"></i></div>
  <p class="small">${inr(c.collected)} raised of ${inr(c.target)}</p>` : `<p class="small">${inr(c.collected)} raised</p>`;
const open = c => c.active && !(c.end_date && new Date(c.end_date + 'T23:59:59') < new Date());
const fillBars = () => setTimeout(() => $$('.bar i').forEach(i => i.style.width = i.dataset.w + '%'), 80);
function renderCampaigns() {
  const [q, list] = filtered(D.campaigns, 'camp');
  $('#campList').innerHTML = list.map(c => `<article class="glass card">${img(c.cover_url, c.name)}<h3>${mark(c.name, q)}</h3><p>${mark(short(c.description), q)}</p>${progress(c)}
    <div class="row"><button class="btn" data-camp="${c.id}">Details</button>${open(c) ? `<button class="btn gold" data-give="${c.id}">Donate</button>` : '<span class="tag">Closed</span>'}</div></article>`).join('')
    || empty(D.campaigns.length ? 'Koi result nahi mila.' : 'Abhi koi campaign nahi hai.');
  fillBars();
}
function renderProjects() {
  const [q, list] = filtered(D.projects, 'work');
  $('#workList').innerHTML = list.map(p => `<article class="glass card">${img(p.cover_url, p.name)}<span class="tag">${esc(p.status)}</span>${p.category ? `<span class="tag">${esc(p.category)}</span>` : ''}
    <h3>${mark(p.name, q)}</h3><p>${mark(short(p.description), q)}</p><p class="small muted">${day(p.project_date)} ${esc(p.location)}</p><button class="btn" data-proj="${p.id}">Proof dekhiye</button></article>`).join('')
    || empty(D.projects.length ? 'Koi result nahi mila.' : 'Kaam ki jaankari jaldi yahan add hogi.');
}
function videoHTML(u) {
  const yt = String(u || '').match(/(?:youtu\.be\/|v=|shorts\/|live\/)([\w-]{11})/);
  if (yt) return `<iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}" title="Video proof" allowfullscreen></iframe>`;
  if (!safeUrl(u)) return '';
  return /\.(mp4|webm)($|\?)/i.test(u) ? `<video src="${safeUrl(u)}" controls playsinline preload="metadata"></video>` : `<p><a href="${safeUrl(u)}" target="_blank" rel="noopener">Video dekhiye</a></p>`;
}
const isVideo = u => /\.(mp4|webm)($|\?)|youtu\.?be/i.test(u || '');
function tile(g) {
  const yt = g.media_url.match(/(?:youtu\.be\/|v=|shorts\/|live\/)([\w-]{11})/);
  const pic = yt ? `<img loading="lazy" src="https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg" alt="${esc(g.caption || 'Video proof')}">`
    : isVideo(g.media_url) ? `<video src="${safeUrl(g.media_url)}#t=0.1" preload="metadata" muted playsinline></video>`
    : `<img loading="lazy" src="${safeUrl(g.media_url)}" alt="${esc(g.caption || 'Help proof')}">`;
  return `<button class="glass shot" data-shot="${g.id}">${pic}<span>${isVideo(g.media_url) ? '▶ ' : ''}${esc(g.caption)} <i class="muted">${day(g.taken_on)}</i></span></button>`;
}
let galCat = '', galShow = 12;
function renderGallery() {
  const cats = [...new Set(D.gallery.map(g => g.category).filter(Boolean))];
  $('#galTabs').innerHTML = cats.length ? ['', ...cats].map(c => `<button data-cat="${esc(c)}" class="${c === galCat ? 'on' : ''}">${esc(c || 'All')}</button>`).join('') : '';
  const list = D.gallery.filter(g => !galCat || g.category === galCat);
  $('#galList').innerHTML = list.slice(0, galShow).map(tile).join('') || empty('Photos aur videos jaldi yahan aayenge.');
  $('#galMore').hidden = list.length <= galShow;
}
function lightbox(id) {
  const list = D.gallery.filter(g => !galCat || g.category === galCat);
  let i = list.findIndex(g => g.id === id);
  const d = modal('<div id="lb"></div><div class="row center"><button class="btn" data-go="-1">←</button><button class="btn" data-go="1">→</button></div>');
  const show = () => { const g = list[i]; $('#lb', d).innerHTML = (isVideo(g.media_url) ? videoHTML(g.media_url) : `<img src="${safeUrl(g.media_url)}" alt="${esc(g.caption)}">`) + `<p class="center">${esc(g.caption)}<br><span class="small muted">${day(g.taken_on)}</span></p>`; };
  d.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) { i = (i + +b.dataset.go + list.length) % list.length; show(); } });
  show();
}
function renderTeam() {
  const groups = [['leadership', 'Leadership'], ['member', 'Team Members'], ['volunteer', 'Volunteers']];
  $('#teamList').innerHTML = groups.map(([k, label]) => {
    const l = D.team.filter(m => m.member_group === k);
    return l.length ? `<h3 class="center">${label}</h3><div class="grid">${l.map(m => `<article class="glass card center">${safeUrl(m.photo_url) ? `<img class="avatar" loading="lazy" src="${safeUrl(m.photo_url)}" alt="${esc(m.name)}">` : `<div class="avatar">${esc(m.name[0])}</div>`}
      <h3>${esc(m.name)}</h3><p class="small">${esc(m.designation)}</p><p class="muted">${esc(m.intro)}</p><div class="socials">${socialsHTML(m)}</div></article>`).join('')}</div>` : '';
  }).join('') || empty('Team ki jaankari jaldi add hogi.');
}
async function loadContent() {
  await Promise.all([
    block('#campList', async () => {
      D.campaigns = (await rows('campaigns')).filter(c => c.published);
      categories(D.campaigns, 'camp'); renderCampaigns();
      const sel = $('#campSelect'), v = sel.value;
      sel.innerHTML = '<option value="">General donation</option>' + D.campaigns.filter(open).map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
      sel.value = v;
    }),
    block('#workList', async () => { D.projects = (await rows('projects', 'project_date')).filter(p => p.published); categories(D.projects, 'work'); renderProjects(); }),
    block('#galList', async () => { D.gallery = (await rows('gallery')).filter(g => g.published); renderGallery(); }),
    block('#teamList', async () => { D.team = (await rows('team_members', 'sort_order', true)).filter(m => m.published); renderTeam(); }),
    block('#storyList', async () => {
      const l = (await rows('testimonials')).filter(t => t.approved);
      $('#stories').hidden = !l.length;
      $('#storyList').innerHTML = l.map(t => `<article class="glass card">${safeUrl(t.photo_url) ? `<img class="avatar" loading="lazy" src="${safeUrl(t.photo_url)}" alt="${esc(t.name)}">` : ''}<p>“${esc(t.message)}”</p><h3>${esc(t.name)}</h3><p class="small muted">${day(t.story_date)}</p></article>`).join('');
    }),
    block('#faqList', async () => {
      const l = (await rows('faqs', 'sort_order', true)).filter(f => f.published);
      $('#faqList').innerHTML = l.map(f => `<details class="glass"><summary>${esc(f.question)}</summary><p>${esc(f.answer)}</p></details>`).join('') || empty(sb ? 'No FAQs yet.' : NOT_SET);
    })
  ]);
  if (sb) contentStats();
}

/* ---------- forms ---------- */
async function send(form, fn) {
  const b = $('button:not([type=button])', form);
  if (b.disabled) return;
  if (!form.reportValidity()) return;
  if (form.elements.website?.value) return; // spam bot
  if (!sb) return toast(NOT_SET, 'err');
  b.disabled = true; const label = b.textContent; b.textContent = 'Please wait…';
  try { await fn(Object.fromEntries(new FormData(form))); }
  catch (e) { toast(e.message || 'Kuch galat ho gaya.', 'err'); }
  b.disabled = false; b.textContent = label;
}
async function donate(e) {
  e.preventDefault();
  const form = e.target;
  await send(form, async v => {
    const a = amount(), file = form.elements.proof.files[0];
    if (!a) { $('#amount').focus(); throw new Error('Pehle amount chuniye (₹1 se ₹5,00,000).'); }
    if (!/^[A-Za-z0-9]{8,35}$/.test(v.txn_ref.trim())) throw new Error('UTR 8-35 letters/numbers ka hona chahiye.');
    if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 5 * 1048576) throw new Error('JPG/PNG/WEBP screenshot, max 5 MB.');
    const blob = await shrink(file);
    const path = `proofs/${crypto.randomUUID()}.${blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg'}`;
    const up = await sb.storage.from('proofs').upload(path, blob, {contentType: blob.type});
    if (up.error) throw up.error;
    const anon = form.elements.is_anonymous.checked;
    const {data, error} = await sb.rpc('submit_donation', {p: {...v, proof: undefined, amount: a, proof_path: path, is_anonymous: anon,
      full_name: anon ? '' : v.full_name, show_amount: form.elements.show_amount.checked}});
    if (error) throw error;
    try { localStorage.setItem('bc_code', data); } catch {}
    form.reset(); today(); $('[name=code]').value = data;
    const d = modal(`<h2>🙏 Thank you</h2><p>${esc(S.thank_you)}</p><p>Status: <span class="tag">Pending verification</span></p><p>Yeh tracking code save kar lijiye (receipt ke liye):</p><p><b style="word-break:break-all">${esc(data)}</b></p><button class="btn gold" id="cp">Copy code</button>`);
    $('#cp', d).onclick = () => copy(data);
  });
}
const copy = t => navigator.clipboard.writeText(t).then(() => toast('Copied'), () => toast('Copy nahi hua, long-press karke copy kijiye', 'err'));
function receipt(r) {
  if (!window.jspdf) return toast('PDF library load nahi hui.', 'err');
  const c = document.createElement('canvas'); c.width = 1000; c.height = 1200;
  const x = c.getContext('2d');
  x.fillStyle = '#fffdf6'; x.fillRect(0, 0, 1000, 1200);
  x.strokeStyle = '#0f7a55'; x.lineWidth = 8; x.strokeRect(30, 30, 940, 1140);
  const text = (t, y, font, color = '#12261e') => { x.font = font; x.fillStyle = color; x.textAlign = 'center'; x.fillText(t, 500, y, 880); };
  text(S.site_name, 130, 'bold 56px Georgia', '#0f7a55'); text('Donation Payment Acknowledgement', 190, '32px sans-serif');
  [['Receipt ID', r.receipt_no], ['Donor', r.name], ['Amount', 'INR ' + Number(r.amount).toLocaleString('en-IN')], ['Payment date', day(r.paid_on)],
   ['Campaign', r.campaign], ['Status', 'Verified & Approved'], ['Reference (UTR)', r.txn_ref]].forEach(([k, v], i) => {
    text(k, 290 + i * 100, '24px sans-serif', '#5b7168'); text(String(v), 326 + i * 100, 'bold 34px sans-serif');
  });
  text('Yeh sirf payment acknowledgement hai.', 1060, '24px sans-serif', '#8a3b2b');
  text('This is NOT a tax-deductible (80G) receipt.', 1100, '24px sans-serif', '#8a3b2b');
  const pdf = new jspdf.jsPDF({unit: 'px', format: [500, 600]});
  pdf.addImage(c.toDataURL('image/jpeg', .92), 'JPEG', 0, 0, 500, 600);
  pdf.save(r.receipt_no + '.pdf');
}
async function track(e) {
  e.preventDefault();
  await send(e.target, async v => {
    const out = $('#trackOut');
    const {data, error} = await sb.rpc('donation_status', {p_code: v.code.trim()});
    if (error) throw new Error('Code sahi nahi hai.');
    if (!data) return out.innerHTML = empty('Is code se koi donation nahi mila.');
    const names = {pending: 'Pending', under_review: 'Under Review', approved: 'Approved', rejected: 'Rejected'};
    out.innerHTML = `<p>${inr(data.amount)} · <span class="tag">${names[data.status]}</span></p>${data.reason ? `<p>Reason: ${esc(data.reason)}</p>` : ''}${data.status === 'approved' ? '<button type="button" class="btn gold">Download receipt (PDF)</button>' : ''}`;
    const b = $('button', out); if (b) b.onclick = () => receipt(data);
  });
}
function today() {
  const n = new Date(), iso = new Date(n - n.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const f = $('[name=paid_on]'); f.value = iso; f.max = iso;
}
function simpleForm(id, rpc, msg) {
  $(id).onsubmit = e => { e.preventDefault(); send(e.target, async v => {
    if ('consent' in v) v.consent = true;
    const {error} = await sb.rpc(rpc, {p: v});
    if (error) throw error;
    e.target.reset(); toast(msg);
  }); };
}

/* ---------- events & start ---------- */
function events() {
  const menu = $('#menu'), burger = $('#burger');
  burger.onclick = () => burger.setAttribute('aria-expanded', menu.classList.toggle('open'));
  menu.onclick = () => menu.classList.remove('open');
  $('#fx').onclick = () => {
    if (!isOn(S.animations) || !isOn(S.snow)) return toast('Admin ne is effect ko band rakha hai.', 'err');
    if (calmMotion()) return toast('Aapke phone me motion kam karne ki setting on hai.', 'err');
    const turningOff = fxOn();
    try { localStorage.setItem('bc_fx', turningOff ? 'off' : 'on'); } catch {}
    snow(); toast(turningOff ? 'Snowfall band kiya' : 'Snowfall chalu kiya');
  };
  $('#announce .x').onclick = () => $('#announce').remove();
  $('#top').onclick = () => scrollTo({top: 0});
  addEventListener('scroll', () => {
    $('#top').hidden = scrollY < 500;
    $('#progress').style.width = (scrollY / (document.body.scrollHeight - innerHeight) * 100) + '%';
  }, {passive: true});
  $('#amount').oninput = drawQR;
  $('#chips').onclick = e => { const b = e.target.closest('[data-amt]'); if (b) { $('#amount').value = b.dataset.amt; drawQR(); } };
  $('#copyUpi').onclick = () => copy(S.upi_id);
  $('#saveQr').onclick = () => {
    const c = $('#qr canvas'), a = document.createElement('a');
    if (c) { const o = document.createElement('canvas'); o.width = o.height = c.width + 60; const x = o.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, o.width, o.height); x.drawImage(c, 30, 30); a.href = o.toDataURL(); }
    else a.href = $('#qr img')?.src || '';
    a.download = `upi-qr-${amount() || 'any'}.png`; a.click();
  };
  $('#upiLink').onclick = () => toast('UPI app na khule to QR scan kijiye.');
  $('[name=is_anonymous]').onchange = e => { const f = $('[name=full_name]'); f.disabled = e.target.checked; };
  $('#donateForm').onreset = () => $('[name=full_name]').disabled = false;
  $('#donateForm').onsubmit = donate; $('#trackForm').onsubmit = track;
  simpleForm('#contactForm', 'send_contact', 'Message bhej diya gaya.');
  simpleForm('#volForm', 'send_volunteer', 'Application bhej di gayi.');
  ['camp', 'work'].forEach(k => $(`#${k}Q`).oninput = $(`#${k}Cat`).onchange = k === 'camp' ? renderCampaigns : renderProjects);
  let t; $('#wallQ').oninput = () => { clearTimeout(t); t = setTimeout(loadWall, 350); };
  $('#more').onclick = () => { page++; loadWall(false); };
  $('#galMore').onclick = () => { galShow += 12; renderGallery(); };
  document.addEventListener('click', e => {
    const b = e.target.closest('.btn');
    if (b && !document.body.classList.contains('calm')) {
      const r = b.getBoundingClientRect(), s = document.createElement('span'), w = Math.max(r.width, r.height);
      s.className = 'ripple'; s.style.cssText = `width:${w}px;height:${w}px;left:${e.clientX - r.left - w / 2}px;top:${e.clientY - r.top - w / 2}px`;
      b.append(s); setTimeout(() => s.remove(), 600);
    }
    const el = e.target.closest('[data-shot],[data-cat],[data-camp],[data-give],[data-proj]');
    if (!el) return;
    const {shot, cat, camp, give, proj} = el.dataset;
    if (shot) lightbox(shot);
    if (cat !== undefined) { galCat = cat; galShow = 12; renderGallery(); }
    if (give) { $('#campSelect').value = give; $('#donate').scrollIntoView(); }
    if (camp) { const c = D.campaigns.find(x => x.id === camp); const d = modal(`<h2>${esc(c.name)}</h2>${img(c.cover_url, c.name)}${rich(c.description)}${progress(c)}<p class="small muted">${day(c.start_date)} – ${day(c.end_date)}</p>${open(c) ? `<button class="btn gold" data-give="${c.id}">Donate</button>` : ''}`); d.addEventListener('click', ev => ev.target.closest('[data-give]') && d.close()); fillBars(); }
    if (proj) { const p = D.projects.find(x => x.id === proj), pics = D.gallery.filter(g => g.project_id === p.id);
      modal(`<h2>${esc(p.name)}</h2>${img(p.cover_url, p.name)}${rich(p.description)}${videoHTML(p.video_url)}${p.impact ? `<h3>Impact</h3>${rich(p.impact)}` : ''}
      <p class="small muted">${day(p.project_date)} ${esc(p.location)}<br>People: ${p.people_helped} · Animals: ${p.animals_helped} · Spent: ${inr(p.amount_spent)}</p>
      ${pics.map(g => isVideo(g.media_url) ? videoHTML(g.media_url) : `<img loading="lazy" src="${safeUrl(g.media_url)}" alt="${esc(g.caption)}">`).join('')}`); }
  });
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('show'); io.unobserve(x.target); } }), {rootMargin: '0px 0px -40px'});
  $$('.reveal').forEach(e => io.observe(e));
}
let timer;
function live() {
  if (!sb) return;
  const soon = fn => { clearTimeout(timer); timer = setTimeout(fn, 600); };
  sb.channel('public-live')
    .on('postgres_changes', {event: '*', schema: 'public', table: 'public_totals'}, () => { loadTotals(); loadTicker(); loadWall(); })
    .on('postgres_changes', {event: '*', schema: 'public', table: 'campaigns'}, () => soon(loadContent))
    .on('postgres_changes', {event: 'UPDATE', schema: 'public', table: 'website_settings'}, p => { S = {...S, ...p.new.data}; renderSettings(); loadTotals(); })
    .subscribe();
}
(async function start() {
  events(); today();
  try { $('[name=code]').value = localStorage.getItem('bc_code') || ''; } catch {}
  await loadSettings();
  if (sb) {
    const {data} = await sb.auth.getSession();
    if (data.session) staff = !!(await sb.rpc('my_role')).data;
  }
  renderSettings();
  await Promise.all([loadContent(), loadTotals(), loadTicker(), loadWall()]);
  live();
})();
