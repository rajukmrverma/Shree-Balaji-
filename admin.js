// SHREE BALA JI CHARITY — admin dashboard. Security is enforced by Supabase RLS, not by this file.
let role = null, me = null, current = 'dash';
const isAdmin = () => role === 'owner' || role === 'admin';
const must = r => { if (r.error) throw r.error; return r.data; };
const view = () => $('#view');
const run = async fn => { try { await fn(); } catch (e) { console.error(e); toast(e.message || 'Error', 'err'); } };
const none = '<p class="muted center">Abhi kuch nahi hai.</p>';

/* f: [key, label, type, options]  */
const CONTENT = {
  campaigns: {label: 'Campaigns', table: 'campaigns', title: 'name', admin: true, fields: [['name','Campaign name','req'],['description','Description','area'],['category','Category'],['cover_url','Cover image','image'],['target','Target ₹','number'],['start_date','Start date','date'],['end_date','End date','date'],['active','Active (donation open)','check'],['published','Published','check']]},
  projects: {label: 'Our Work', table: 'projects', title: 'name', admin: true, fields: [['name','Project / help name','req'],['description','Description','area'],['category','Category (e.g. Dog Feeding)'],['cover_url','Cover photo','image'],['video_url','Video (YouTube link ya upload)','video'],['project_date','Date','date'],['status','Status','select',['ongoing','planned','completed']],['location','Location'],['impact','Impact','area'],['people_helped','People helped','number'],['animals_helped','Animals helped','number'],['amount_spent','Amount spent ₹','number'],['campaign_id','Campaign','ref','campaigns'],['published','Published','check']]},
  gallery: {label: 'Proof Gallery', table: 'gallery', title: 'caption', fields: [['media_url','Photo / video (ya YouTube link)','media'],['caption','Caption'],['category','Category'],['taken_on','Date','date'],['project_id','Project','ref','projects'],['consent','Photo me dikhne walon ki permission hai','check'],['published','Published (permission zaroori)','check']]},
  team: {label: 'Team', table: 'team_members', title: 'name', admin: true, order: ['sort_order', true], fields: [['name','Name','req'],['designation','Designation'],['member_group','Group','select',['member','leadership','volunteer']],['intro','Short intro','area'],['photo_url','Photo','image'],['telegram','Telegram link','url'],['instagram','Instagram link','url'],['youtube','YouTube link','url'],['discord','Discord link','url'],['twitter','X link','url'],['facebook','Facebook link','url'],['sort_order','Display order (1, 2, 3…)','number'],['published','Published','check']]},
  testimonials: {label: 'Testimonials', table: 'testimonials', title: 'name', fields: [['name','Person name','req'],['message','Testimonial (asli, permission ke saath)','reqarea'],['photo_url','Photo (optional)','image'],['story_date','Date','date'],['approved','Approved / publish','check']]},
  faqs: {label: 'FAQs', table: 'faqs', title: 'question', order: ['sort_order', true], fields: [['question','Question','req'],['answer','Answer','reqarea'],['sort_order','Order','number'],['published','Published','check']]}
};
CONTENT.notes = {label: 'Team Notes', table: 'team_notes', title: 'title', fields: [['title','Title','req'],['body','Note (sirf admins dekhenge)','area']]};
const SETTINGS = {
  'Music': [['music_on','Background music chalu','check'],['music_url','Track 1','audio'],['music_url2','Track 2','audio'],['music_url3','Track 3','audio'],['music_default','Default track','select',['1','2','3']]],
  'Payment & QR': [['upi_id','UPI ID'],['payee_name','Payee name (bank wala)'],['dynamic_qr','Amount wala QR auto banayein','check'],['qr_url','Static QR image (backup)','image'],['pay_steps','Payment instructions (1 line = 1 step)','area']],
  'Social & Contact': [['telegram','Telegram link','url'],['instagram','Instagram','url'],['youtube','YouTube','url'],['discord','Discord','url'],['twitter','X','url'],['facebook','Facebook','url'],['email','Email'],['phone','Phone'],['address','Address','area']],
  'Website text': [['site_name','Website name'],['hero_title','Hero heading'],['hero_text','Hero description','area'],['hero_image','Hero image','image'],['about','About','area'],['mission','Mission','area'],['vision','Vision','area'],['values','Values','area'],['what_we_do','What we do','area'],['why','Why we exist','area'],['fund_use','How donations are used','area'],['footer','Footer text']],
  'Thank-you message': [['thank_you','Thank-you message after donation','area']],
  'Donation display': [['show_total','SHOW TOTAL DONATION AMOUNT ON WEBSITE (OFF = public se total chhupa rahega)','check']],
  'Look & Logo': [['logo_url','Logo','image'],['favicon_url','Favicon','image'],['accent','Main colour','color'],['gold','Gold colour','color'],['snow','Snowfall','check'],['animations','Animations','check'],['show_wall','Donation wall + ticker dikhayein','check']],
  'Announcement & Maintenance': [['announcement','Announcement text','area'],['announcement_on','Announcement dikhayein','check'],['announcement_from','Start (optional)','datetime-local'],['announcement_to','End (optional)','datetime-local'],['maintenance','Maintenance mode','check'],['maintenance_message','Maintenance message','area']],
  'SEO': [['seo_title','Page title'],['seo_description','Meta description','area']],
  'Policies': [['privacy','Privacy Policy (## = heading)','area'],['terms','Terms','area'],['donation_policy','Donation Policy','area'],['refund_policy','Refund Policy','area']]
};

/* ---------- uploads ---------- */
async function upload(file) {
  if (!/^(image\/(jpeg|png|webp)|video\/(mp4|webm)|audio\/mpeg)$/.test(file.type)) throw new Error('Sirf JPG, PNG, WEBP, MP4, WEBM.');
  if (file.size > (file.type.startsWith('video') ? 50 : 15) * 1048576) throw new Error('File bahut badi hai (video max 50 MB). YouTube link use kijiye.');
  const blob = await shrink(file);
  const ext = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm', 'audio/mpeg': 'mp3'}[blob.type];
  const path = `${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;
  must(await sb.storage.from('media').upload(path, blob, {contentType: blob.type}));
  return sb.storage.from('media').getPublicUrl(path).data.publicUrl;
}
async function removeMedia(row) {
  const paths = Object.values(row).filter(v => typeof v === 'string' && v.includes('/public/media/')).map(v => v.split('/public/media/')[1]);
  if (paths.length) await sb.storage.from('media').remove(paths);
}

/* ---------- form builder ---------- */
function input([k, label, type = 'text', opt], v, refs, multi) {
  v = v ?? '';
  if (type === 'check') return `<label class="check"><input type="checkbox" name="${k}" ${isOn(v) ? 'checked' : ''}> ${label}</label>`;
  if (type === 'area' || type === 'reqarea') return `<label>${label}<textarea name="${k}" rows="4" ${type === 'reqarea' ? 'required' : ''}>${esc(v)}</textarea></label>`;
  if (type === 'select') return `<label>${label}<select name="${k}">${opt.map(o => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`;
  if (type === 'ref') return `<label>${label}<select name="${k}"><option value="">— none —</option>${refs[opt].map(o => `<option value="${o.id}" ${o.id === v ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>`;
  if (['image', 'video', 'media', 'audio'].includes(type)) {
    const accept = type === 'audio' ? 'audio/mpeg' : type === 'image' ? 'image/jpeg,image/png,image/webp' : type === 'video' ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp,video/mp4,video/webm';
    return `<label>${label}${type === 'image' && safeUrl(v) ? `<img class="preview" src="${safeUrl(v)}" alt="">` : ''}
      <input type="file" name="file_${k}" accept="${accept}" ${multi ? 'multiple' : ''}><input name="${k}" value="${esc(v)}" placeholder="ya link (https://…)">${type === 'audio' && safeUrl(v) ? `<audio controls preload="none" src="${safeUrl(v)}"></audio>` : ''}</label>`;
  }
  return `<label>${label}<input name="${k}" type="${type === 'req' ? 'text' : type}" value="${esc(v)}" ${type === 'req' ? 'required' : ''} ${type === 'number' ? 'min="0" step="any"' : ''}></label>`;
}
async function collect(form, fields) {
  const out = {};
  for (const [k, , type = 'text'] of fields) {
    const el = form.elements[k];
    if (type === 'check') { out[k] = el.checked; continue; }
    let v = el.value.trim();
    const f = form.elements['file_' + k]?.files;
    if (f?.length === 1) v = await upload(f[0]);
    if (type === 'url' && v && !/^https:\/\//.test(v)) throw new Error(k + ': link https:// se shuru hona chahiye');
    out[k] = type === 'number' ? Number(v || 0) : ['date', 'ref', 'image', 'video', 'audio'].includes(type) && !v ? null : v;
  }
  return out;
}

/* ---------- generic content CRUD ---------- */
async function contentView(key) {
  const c = CONTENT[key], can = !c.admin || isAdmin(), [col, asc] = c.order || ['created_at', false];
  const list = must(await sb.from(c.table).select('*').order(col, {ascending: asc}).limit(500));
  view().innerHTML = `${can ? '<button class="btn gold" id="add">+ Add new</button>' : '<p class="muted">Sirf admin/owner edit kar sakte hain.</p>'}<div class="tools"></div>` +
    (list.map(r => {
      const m = r.cover_url || r.photo_url || r.media_url;
      const live = r.published ?? r.approved;
      return `<div class="glass item">${m && safeUrl(m) && !/\.(mp4|webm)|youtu/i.test(m) ? `<img src="${safeUrl(m)}" alt="" loading="lazy">` : ''}
      <div class="info"><b>${esc(r[c.title] || '(no title)')}</b><br>${key === 'notes' ? `<span class="small">${esc(r.body)}</span>` : `<span class="tag">${live ? 'Published' : 'Hidden'}</span>`}${c.table === 'campaigns' ? `<span class="small">${inr(r.collected)} / ${inr(r.target)}</span>` : ''}</div>
      ${can ? `<div class="row"><button class="btn" data-edit="${r.id}">Edit</button>${key === 'notes' ? '' : `<button class="btn" data-toggle="${r.id}">${live ? 'Unpublish' : 'Publish'}</button>`}<button class="btn red" data-del="${r.id}">Delete</button>${key === 'campaigns' ? `<button class="btn" data-dons="${r.id}">Donations</button>` : ''}</div>` : ''}</div>`;
    }).join('') || none);
  if ($('#add')) $('#add').onclick = () => run(() => editor(key, key === 'gallery' ? {} : {published: true, active: true, approved: false}));
  view().onclick = e => run(async () => {
    const {edit, toggle, del, dons} = e.target.dataset, r = list.find(x => x.id === (edit || toggle || del));
    if (edit) await editor(key, r);
    if (toggle) { const f = key === 'testimonials' ? 'approved' : 'published'; must(await sb.from(c.table).update({[f]: !r[f]}).eq('id', r.id)); await go(key); }
    if (del && confirm('Pakka delete karna hai? Wapas nahi aayega.')) { must(await sb.from(c.table).delete().eq('id', r.id)); await removeMedia(r); toast('Deleted'); await go(key); }
    if (dons) { donFilter = {status: '', q: '', campaign: dons}; await go('donations'); }
  });
}
async function editor(key, row) {
  const c = CONTENT[key], refs = {};
  for (const f of c.fields) if (f[2] === 'ref') refs[f[3]] = must(await sb.from(f[3]).select('id,name'));
  const bulk = key === 'gallery' && !row.id;
  const d = modal(`<h3>${row.id ? 'Edit' : 'Add'} — ${c.label}</h3><form>${c.fields.map(f => input(f, row[f[0]], refs, bulk && f[2] === 'media')).join('')}<button class="btn gold wide">Save</button></form>`);
  $('form', d).onsubmit = e => {
    e.preventDefault();
    const b = $('button.wide', d); b.disabled = true; b.textContent = 'Saving…';
    run(async () => {
      const form = e.target, files = [...(form.elements.file_media_url?.files || [])];
      const data = await collect(form, c.fields);
      if (key === 'gallery') {
        if (data.published && !data.consent) throw new Error('Publish karne ke liye permission checkbox zaroori hai.');
        if (!data.media_url && !files.length) throw new Error('Photo/video ya link daaliye.');
      }
      if (bulk && files.length > 1) {
        for (const f of files) must(await sb.from(c.table).insert({...data, media_url: await upload(f)}));
      } else must(row.id ? await sb.from(c.table).update(data).eq('id', row.id) : await sb.from(c.table).insert(data));
      d.close(); toast('Saved ✔'); await go(key);
    }).finally(() => { b.disabled = false; b.textContent = 'Save'; });
  };
}

/* ---------- donations ---------- */
let donFilter = {status: '', q: '', campaign: ''}, dons = [];
async function allRows(table) {
  let out = [];
  for (let i = 0; ; i += 1000) {
    const part = must(await sb.from(table).select('*').order('created_at', {ascending: false}).order('id').range(i, i + 999));
    out = out.concat(part);
    if (part.length < 1000) return out;
  }
}
async function donationsView() {
  dons = await allRows('donations');
  const camps = must(await sb.from('campaigns').select('id,name'));
  const cname = id => camps.find(c => c.id === id)?.name || 'General';
  view().innerHTML = `<div class="tools"><input type="search" id="dq" placeholder="Name, UTR, phone, email" value="${esc(donFilter.q)}">
    <select id="ds"><option value="">All status</option>${['pending','under_review','approved','rejected'].map(s => `<option ${s === donFilter.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
    <select id="dc"><option value="">All campaigns</option>${camps.map(c => `<option value="${c.id}" ${c.id === donFilter.campaign ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
    ${isAdmin() ? '<button class="btn" id="csv">Export CSV</button>' : ''}</div><div id="dl"></div>`;
  let shown = 30, list = [];
  const draw = () => {
    donFilter = {q: $('#dq').value, status: $('#ds').value, campaign: $('#dc').value};
    const q = donFilter.q.toLowerCase();
    list = dons.filter(d => (!donFilter.status || d.status === donFilter.status) && (!donFilter.campaign || d.campaign_id === donFilter.campaign)
      && [d.full_name, d.txn_ref, d.phone, d.email].join(' ').toLowerCase().includes(q));
    $('#dl').innerHTML = (list.slice(0, shown).map(d => `<div class="glass item"><div class="info"><b>${inr(d.amount)}</b> <span class="tag">${d.status}</span>${d.hidden ? '<span class="tag">hidden</span>' : ''}<br>
      ${esc(d.full_name || 'Anonymous')}${d.is_anonymous ? ' (anonymous)' : ''} · ${esc(cname(d.campaign_id))}<br><span class="small">UTR: ${esc(d.txn_ref)} · Paid ${day(d.paid_on)} · Sent ${new Date(d.created_at).toLocaleString('en-IN')}<br>${esc(d.email)} ${esc(d.phone)}${d.message ? '<br>Msg: ' + esc(d.message) : ''}${d.reject_reason ? '<br>Reason: ' + esc(d.reject_reason) : ''}${d.admin_note ? '<br>Note: ' + esc(d.admin_note) : ''}</span></div>
      <div class="row" data-id="${d.id}"><button class="btn" data-a="proof">View proof</button>${isAdmin() ? '<button class="btn green" data-a="approved">Approve</button><button class="btn red" data-a="rejected">Reject</button><button class="btn" data-a="edit">Edit</button>' : ''}
      ${isAdmin() || !['approved','rejected'].includes(d.status) ? '<button class="btn" data-a="under_review">Under review</button>' : ''}<button class="btn" data-a="note">Note</button><button class="btn" data-a="hide">${d.hidden ? 'Show on wall' : 'Hide from wall'}</button></div></div>`).join('') || none)
      + (list.length > shown ? '<button class="btn" data-a="more">Load more</button>' : '');
  };
  $('#dq').oninput = $('#ds').onchange = $('#dc').onchange = () => { shown = 30; draw(); };
  if ($('#csv')) $('#csv').onclick = () => {
    const cols = ['created_at','full_name','email','phone','amount','txn_ref','paid_on','status','receipt_no','reject_reason'];
    const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + [cols.join(','), ...list.map(d => cols.map(k => cell(d[k])).join(','))].join('\n')], {type: 'text/csv'}));
    a.download = 'donations.csv'; a.click();
  };
  view().onclick = e => {
    const a = e.target.dataset.a;
    if (!a) return;
    if (a === 'more') { shown += 30; return draw(); }
    const d = dons.find(x => x.id === e.target.parentElement.dataset.id);
    run(async () => {
      if (a === 'proof') {
        const {signedUrl} = must(await sb.storage.from('proofs').createSignedUrl(d.proof_path, 120));
        return modal(`<h3>Payment proof</h3><p>${inr(d.amount)} · UTR ${esc(d.txn_ref)}</p><img src="${esc(signedUrl)}" alt="Payment screenshot"><p class="small">Screenshot fake ho sakta hai. Bank / UPI statement me UTR aur amount zaroor match kijiye.</p>`);
      }
      if (a === 'edit') {
        const m = modal(`<h3>Edit</h3><form><label>Name<input name="n" value="${esc(d.full_name)}"></label><label>Message<textarea name="m">${esc(d.message)}</textarea></label><label>Campaign<select name="c"><option value="">General</option>${camps.map(c => `<option value="${c.id}" ${c.id === d.campaign_id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label><button class="btn gold wide">Save</button></form>`);
        $('form', m).onsubmit = ev => { ev.preventDefault(); const f = ev.target.elements; run(async () => {
          must(await sb.rpc('edit_donation', {p_id: d.id, p_name: f.n.value, p_message: f.m.value, p_campaign: f.c.value || null})); m.close(); await go('donations'); }); };
        return;
      }
      const args = {p_id: d.id, p_status: d.status, p_reason: d.reject_reason, p_note: null, p_hidden: null};
      if (a === 'approved') { if (!confirm(`Kya aapne bank statement me ${inr(d.amount)} (UTR ${d.txn_ref}) dekh liya hai?`)) return; args.p_status = a; }
      else if (a === 'rejected') { const r = prompt('Reject karne ka reason:'); if (!r) return; args.p_status = a; args.p_reason = r; }
      else if (a === 'under_review') args.p_status = a;
      else if (a === 'note') { const n = prompt('Admin note:', d.admin_note || ''); if (n === null) return; args.p_note = n; }
      else if (a === 'hide') args.p_hidden = !d.hidden;
      must(await sb.rpc('review_donation', args)); toast('Updated ✔'); await go('donations');
    });
  };
  draw();
}

/* ---------- other views ---------- */
async function dashView() {
  const d = await allRows('donations');
  const n = s => d.filter(x => x.status === s).length;
  const active = must(await sb.from('campaigns').select('id').eq('active', true).eq('published', true)).length;
  const totals = must(await sb.from('public_totals').select('*').eq('id', 1).single());
  const logs = isAdmin() ? must(await sb.from('admin_activity_logs').select('*').order('id', {ascending: false}).limit(8)) : [];
  view().innerHTML = `<div class="stats">${[['Verified amount', inr(totals.total_amount)], ['Pending', n('pending')], ['Under review', n('under_review')], ['Approved', n('approved')], ['Rejected', n('rejected')], ['Donors', totals.donors_count], ['Active campaigns', active]]
    .map(([k, v]) => `<div class="glass stat"><b>${v}</b><span>${k}</span></div>`).join('')}</div>
    ${isAdmin() ? '<h3>Recent activity</h3>' + (logList(logs) || none) : ''}`;
}
const logList = l => l.map(x => `<div class="glass item"><div class="info small">${new Date(x.created_at).toLocaleString('en-IN')} — <b>${esc(x.actor_email)}</b> ${esc(x.action)} ${esc(x.entity)}</div></div>`).join('');
async function logsView() { view().innerHTML = logList(must(await sb.from('admin_activity_logs').select('*').order('id', {ascending: false}).limit(200))) || none; view().onclick = null; }

async function inboxView(table) {
  const list = must(await sb.from(table).select('*').order('created_at', {ascending: false}).limit(300));
  view().innerHTML = list.map(m => `<div class="glass item ${m.is_read ? '' : 'unread'}"><div class="info"><b>${esc(m.name)}</b> <span class="small muted">${new Date(m.created_at).toLocaleString('en-IN')}</span><br>
    ${esc(m.email || m.contact)}<br><b>${esc(m.subject || m.skills)}</b><p>${esc(m.message)}</p></div><div class="row"><button class="btn" data-read="${m.id}">${m.is_read ? 'Mark unread' : 'Mark read'}</button>${isAdmin() ? `<button class="btn red" data-del="${m.id}">Delete</button>` : ''}</div></div>`).join('') || none;
  view().onclick = e => run(async () => {
    const {read, del} = e.target.dataset;
    if (read) { must(await sb.from(table).update({is_read: !list.find(x => x.id === read).is_read}).eq('id', read)); await go(current); }
    if (del && confirm('Delete karein?')) { must(await sb.from(table).delete().eq('id', del)); await go(current); }
  });
}
async function notifView() {
  const list = must(await sb.from('notifications').select('*').order('created_at', {ascending: false}).limit(200));
  view().innerHTML = '<button class="btn" data-all="1">Sab read mark karein</button><div class="tools"></div>' + (list.map(n => `<div class="glass item ${n.is_read ? '' : 'unread'}"><div class="info">${esc(n.title)}<br><span class="small muted">${new Date(n.created_at).toLocaleString('en-IN')}</span></div>${n.is_read ? '' : `<button class="btn" data-n="${n.id}">Read</button>`}</div>`).join('') || none);
  view().onclick = e => run(async () => {
    const {n, all} = e.target.dataset;
    if (!n && !all) return;
    const q = sb.from('notifications').update({is_read: true});
    must(await (all ? q.eq('is_read', false) : q.eq('id', n))); await go('notifications'); await badge();
  });
}
async function badge() {
  const {count} = await sb.from('notifications').select('*', {count: 'exact', head: true}).eq('is_read', false);
  const b = $('[data-tab=notifications]'); if (b) b.textContent = `🔔 Notifications${count ? ` (${count})` : ''}`;
}
async function settingsView() {
  await loadSettings();
  view().innerHTML = Object.entries(SETTINGS).map(([g, fields]) => `<details class="glass"><summary>${g}</summary><form data-g="${g}">${fields.map(f => input(f, S[f[0]], {})).join('')}<button class="btn gold wide">Save ${g}</button></form></details>`).join('');
  view().onclick = null;
  $$('form', view()).forEach(form => form.onsubmit = e => {
    e.preventDefault();
    const g = form.dataset.g, b = $('button.wide', form);
    if (g === 'Payment & QR' && !confirm('UPI details check kar liye? Paisa isi UPI ID par aayega.')) return;
    b.disabled = true;
    run(async () => {
      const changes = await collect(form, SETTINGS[g]);
      for (const k in changes) if (changes[k] === null) changes[k] = '';
      if (changes.upi_id !== undefined && !/^[\w.\-]+@[a-z]+$/i.test(changes.upi_id)) throw new Error('UPI ID sahi nahi hai.');
      await loadSettings();
      S = {...S, ...changes};
      must(await sb.from('website_settings').update({data: S, updated_at: new Date().toISOString()}).eq('id', 1).select().single());
      toast('Saved ✔ Website update ho gayi.'); applyBrand();
    }).finally(() => b.disabled = false);
  });
}
async function adminsView() {
  const list = must(await sb.from('admin_roles').select('user_id,role,profiles(email)'));
  view().innerHTML = `<form class="glass card" id="addAdmin"><p class="small">Pehle Supabase → Authentication → Users → Add user se account banaiye, phir yahan email daaliye.</p>
    <label>Email<input name="email" type="email" required></label><label>Role<select name="role"><option>moderator</option><option>admin</option><option>owner</option></select></label><button class="btn gold wide">Give access</button></form>` +
    list.map(a => `<div class="glass item"><div class="info"><b>${esc(a.profiles?.email)}</b> <span class="tag">${a.role}</span></div>${a.user_id !== me.id ? `<button class="btn red" data-rm="${a.user_id}">Remove access</button>` : ''}</div>`).join('');
  view().onclick = e => run(async () => {
    const id = e.target.dataset.rm;
    if (id && confirm('Access hataayein?')) { must(await sb.from('admin_roles').delete().eq('user_id', id)); await go('admins'); }
  });
  $('#addAdmin').onsubmit = e => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.target)); run(async () => {
    const p = must(await sb.from('profiles').select('id').ilike('email', v.email.trim().replace(/[%_\\]/g, '\\$&')).maybeSingle());
    if (!p) throw new Error('Is email ka user nahi mila.');
    if (p.id === me.id) throw new Error('Apna role aap nahi badal sakte.');
    must(await sb.from('admin_roles').upsert({user_id: p.id, role: v.role})); toast('Access diya gaya'); await go('admins');
  }); };
}

/* ---------- navigation & auth ---------- */
const VIEWS = {
  dash: ['Dashboard', dashView], donations: ['Donations', donationsView],
  ...Object.fromEntries(Object.entries(CONTENT).map(([k, c]) => [k, [c.label, () => contentView(k)]])),
  contact_messages: ['Messages', () => inboxView('contact_messages')], volunteer_applications: ['Volunteers', () => inboxView('volunteer_applications')],
  notifications: ['🔔 Notifications', notifView], settings: ['Settings', settingsView, 'admin'], admins: ['Admins', adminsView, 'owner'], logs: ['Activity log', logsView, 'admin']
};
async function go(key) {
  current = key; view().onclick = null;
  $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === key));
  if (!view().innerHTML) view().textContent = 'Loading…';
  await run(VIEWS[key][1]);
}
let started = false;
async function enter() {
  const {data: {session}} = await sb.auth.getSession();
  if (!session) return;
  me = session.user;
  role = must(await sb.rpc('my_role'));
  if (!role) { await sb.auth.signOut(); $('#loginMsg').textContent = 'Is account ko admin access nahi hai.'; return; }
  $('#loginBox').hidden = true; $('#app').hidden = false; $('#who').textContent = `Welcome (${role})`;
  $('#tabs').innerHTML = Object.entries(VIEWS).filter(([, v]) => !v[2] || (v[2] === 'admin' ? isAdmin() : role === 'owner'))
    .map(([k, v]) => `<button data-tab="${k}">${v[0]}</button>`).join('');
  $('#tabs').onclick = e => { if (e.target.dataset.tab) { donFilter = {status: '', q: '', campaign: ''}; view().innerHTML = ''; go(e.target.dataset.tab); } };
  await go('dash'); await badge();
  if (!started) { started = true; sb.channel('admin-live').on('postgres_changes', {event: 'INSERT', schema: 'public', table: 'notifications'}, p => { toast(p.new.title); badge(); }).subscribe(); }
}
(function start() {
  if (!sb) { $('#loginMsg').textContent = 'config.js me Supabase URL aur key daaliye (README dekhiye).'; $$('button', $('#loginBox')).forEach(b => b.disabled = true); return; }
  sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') { $('#newPass').hidden = false; $('#loginForm').hidden = true; $('#loginBox').hidden = false; $('#app').hidden = true; } });
  const recovering = location.hash.includes('type=recovery');
  $('#loginForm').onsubmit = e => { e.preventDefault(); run(async () => {
    must(await sb.auth.signInWithPassword(Object.fromEntries(new FormData(e.target)))); e.target.reset(); await enter(); }); };
  $('#forgot').onclick = () => run(async () => {
    const email = $('#loginForm [name=email]').value.trim();
    if (!email) throw new Error('Pehle upar email likhiye.');
    must(await sb.auth.resetPasswordForEmail(email, {redirectTo: location.origin + location.pathname}));
    toast('Reset link email par bhej diya gaya.');
  });
  $('#newPass').onsubmit = e => { e.preventDefault(); run(async () => {
    must(await sb.auth.updateUser({password: e.target.elements.password.value})); toast('Password badal gaya.'); history.replaceState(null, '', location.pathname); location.reload(); }); };
  $('#logout').onclick = async () => { await sb.auth.signOut(); location.reload(); };
  if (!recovering) run(enter);
})();

$('.eye').onclick = e => { const i = $('#loginForm [name=password]'), show = i.type === 'password'; i.type = show ? 'text' : 'password'; e.target.textContent = show ? 'Password chhupayein' : 'Password dikhayein'; e.target.setAttribute('aria-pressed', show); };
