// Waypoint — trip itinerary & planner (Supabase edition)
(() => {
'use strict';
const cfg = window.WAYPOINT_CONFIG || {};
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const ICON = {
  flight:['Flight','<path d="M2 13l20-6-6 13-3-5-5 3 1-4z" fill="currentColor"/>'],
  stay:['Stay','<path d="M3 18V7M3 13h18v5M7 13V10h6a4 4 0 0 1 4 3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'],
  activity:['See & do','<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8z" fill="currentColor"/>'],
  food:['Food','<path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 3c-2 2-3 5-3 8h3v10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'],
  transit:['Transit','<rect x="5" y="3" width="14" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M5 11h14M8 21l2-4M16 21l-2-4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'],
  note:['Note','<path d="M5 4h14v12l-4 4H5z M15 20v-4h4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>']
};
const svg = t => `<svg viewBox="0 0 24 24" aria-hidden="true">${(ICON[t] || ICON.note)[1]}</svg>`;
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parse = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
const today = () => iso(new Date());
const daysOf = t => { const out = []; if (!t?.start || !t?.end) return out; let d = parse(t.start); const e = parse(t.end); while (d <= e && out.length < 120) { out.push(iso(d)); d.setDate(d.getDate()+1); } return out; };
const fmt = (s, o) => parse(s).toLocaleDateString(undefined, o);
const t12 = s => { if (!s) return ''; const [h,m] = s.split(':').map(Number); return `${(h%12)||12}${m ? ':'+pad(m) : ''}${h<12?'am':'pm'}`; };
const money = (n, c) => `${c || ''}${Number(n).toLocaleString(undefined, {maximumFractionDigits:2})}`;

const app = $('#app'), sync = $('#sync');

if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) {
  app.innerHTML = `<div class="empty"><strong>Almost there</strong>Add your Supabase URL and anon key to <code>config.js</code>, then reload. See the README for the full setup.</div>`;
  return;
}
if (!window.supabase) {
  app.innerHTML = `<div class="empty"><strong>Couldn’t load</strong>Check your internet connection and reload.</div>`;
  return;
}
const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);

// ── State ──────────────────────────────────────────────────────────
let me = null, trips = [], items = [], members = [], profiles = [], loaded = false;
let curId = null, view = null, editing = null, undoFn = null, channel = null;
try { curId = localStorage.getItem('wp.trip'); } catch (e) {}

const tripRow = r => ({ id:r.id, owner:r.owner, name:r.name, place:r.place||'', start:r.start_date, end:r.end_date, cur:r.cur||'', titles:r.day_titles||{} });
const itemRow = r => ({ id:r.id, trip:r.trip_id, type:r.type, title:r.title, day:r.day||'', start:r.start_time||'', end:r.end_time||'', place:r.place||'', conf:r.conf||'', cost:r.cost ?? '', link:r.link||'', notes:r.notes||'', done:!!r.done, created:r.created_at, pos:r.pos, lat:r.lat ?? null, lng:r.lng ?? null });
const itemToRow = i => ({ trip_id:i.trip, type:i.type, title:i.title, day:i.day||null, start_time:i.start||null, end_time:i.end||null, place:i.place||null, conf:i.conf||null, cost:i.cost === '' || i.cost == null ? null : Number(i.cost), link:i.link||null, notes:i.notes||null, done:!!i.done, pos:i.pos ?? null, lat:i.lat ?? null, lng:i.lng ?? null });

const cur = () => trips.find(t => t.id === curId) || null;
const isOwner = t => !!t && t.owner === me?.id;
const canEdit = t => !!t && (isOwner(t) || members.some(m => m.trip_id === t.id && m.email === me?.email && m.role === 'editor'));
const byTime = (a, b) => (a.start||'99') < (b.start||'99') ? -1 : (a.start||'99') > (b.start||'99') ? 1 : String(a.created).localeCompare(String(b.created));
const byPos = (a, b) => ((a.pos ?? 1e9) - (b.pos ?? 1e9)) || byTime(a, b);
const dayList = (day, exceptId) => items.filter(i => i.trip === curId && (i.day||'') === (day||'') && i.id !== exceptId).sort(byPos);
// Where a plan lands in a day: by its start time among timed plans, or at the end if untimed.
function slotPos(day, start, exceptId) {
  const l = dayList(day, exceptId), p = i => i.pos ?? (l.indexOf(i) + 1);
  if (!l.length) return 1;
  if (start) { const k = l.findIndex(i => i.start && i.start > start); if (k === 0) return p(l[0]) - 1; if (k > 0) return (p(l[k-1]) + p(l[k])) / 2; }
  return p(l[l.length-1]) + 1;
}

function toast(msg, undo) {
  $('#toastT').textContent = msg; undoFn = undo || null; $('#toastU').hidden = !undo;
  $('#toast').classList.add('on'); clearTimeout(toast.t);
  toast.t = setTimeout(() => $('#toast').classList.remove('on'), undo ? 6000 : 2600);
}
$('#toastU').onclick = () => { $('#toast').classList.remove('on'); if (undoFn) undoFn(); };
const fail = err => { console.error(err); toast('Couldn’t save: ' + (err?.message || 'check your connection')); };

// ── Data ───────────────────────────────────────────────────────────
async function load() {
  const [t, i, m, p] = await Promise.all([
    sb.from('trips').select('*'),
    sb.from('items').select('*'),
    sb.from('trip_members').select('*'),
    sb.from('profiles').select('id,full_name,email')
  ]);
  const err = t.error || i.error || m.error || p.error;
  if (err) { sync.textContent = 'Couldn’t load trips: ' + err.message; if (!loaded) { $('#fab').hidden = true; app.innerHTML = '<p class="status">Couldn’t load your trips. Pull to refresh or try again shortly.</p>'; } return; }
  trips = t.data.map(tripRow); items = i.data.map(itemRow); members = m.data; profiles = p.data;
  loaded = true; render();
  if ($('#paxScrim').classList.contains('open') && editing?.id && !$('#shareBox').contains(document.activeElement) && !$('#inviteBox')) renderShare(trips.find(x => x.id === editing.id));
}
let reloadT; const reload = () => { clearTimeout(reloadT); reloadT = setTimeout(load, 250); };

function subscribe() {
  if (channel) sb.removeChannel(channel);
  channel = sb.channel('waypoint-sync');
  for (const table of ['trips','items','trip_members','profiles'])
    channel.on('postgres_changes', { event:'*', schema:'public', table }, reload);
  channel.subscribe(status => {
    sync.textContent = status === 'SUBSCRIBED' ? 'Synced across your devices' : status === 'CLOSED' ? '' : 'Reconnecting…';
    if (status === 'SUBSCRIBED') reload();
  });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && me) reload(); });

// ── Auth: email + password accounts, with the passenger's name ─────
function showSignIn(mode = 'in', note = '') {
  ['#fab','#tripSel','#newTrip','#acct','#topMap'].forEach(s => $(s).hidden = true);
  sync.textContent = '';
  const up = mode === 'up';
  app.innerHTML = `<section class="welcome auth"><div class="authtxt"><h1>${up ? 'Join the trip' : 'Where are you headed?'}</h1><p>${up ? 'Create your Waypoint account. If someone invited you, use the email they invited and their trip will be waiting.' : 'Sign in to plan trips day by day and see them on every device.'}</p></div>
    <div class="authcard"><div class="seg" role="tablist"><button role="tab" aria-selected="${!up}" class="${up ? '' : 'on'}" data-mode="in">Sign in</button><button role="tab" aria-selected="${up}" class="${up ? 'on' : ''}" data-mode="up">Create account</button></div>
    ${note ? `<p class="note">${note}</p>` : ''}
    <form class="signin" id="authForm">
      ${up ? `<div class="row"><label>First name<input name="first" required autocomplete="given-name" maxlength="40"></label><label>Last name<input name="last" required autocomplete="family-name" maxlength="40"></label></div>` : ''}
      <label>Email<input type="email" name="email" required autocomplete="email" placeholder="you@example.com"></label>
      <label>Password<input type="password" name="password" required minlength="6" autocomplete="${up ? 'new-password' : 'current-password'}" placeholder="${up ? 'At least 6 characters' : ''}"></label>
      <button class="primary" type="submit">${up ? 'Create account' : 'Sign in'}</button>
    </form>
    ${up ? '' : '<button class="link" id="magic" type="button">Email me a sign-in link instead</button>'}</div></section>`;
  app.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => showSignIn(b.dataset.mode));
  const mg = $('#magic'); if (mg) mg.onclick = async () => {
    const email = $('#authForm').email.value.trim().toLowerCase();
    if (!email) { toast('Enter your email first'); $('#authForm').email.focus(); return; }
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname, shouldCreateUser: false } });
    if (error) return toast(error.message);
    showSignIn('in', `Sign-in link sent to <b>${esc(email)}</b>. Open it on this device.`);
  };
  $('#authForm').onsubmit = async e => {
    e.preventDefault();
    const f = e.target, btn = f.querySelector('[type=submit]'), label = btn.textContent;
    const email = f.email.value.trim().toLowerCase(), password = f.password.value;
    btn.disabled = true; btn.textContent = up ? 'Creating…' : 'Signing in…';
    let res;
    if (up) {
      const full_name = `${f.first.value.trim()} ${f.last.value.trim()}`.trim();
      res = await sb.auth.signUp({ email, password, options: { data: { full_name }, emailRedirectTo: location.origin + location.pathname } });
      if (!res.error && !res.data.session) { showSignIn('in', `Almost done — check <b>${esc(email)}</b> for a confirmation email, then sign in.`); return; }
    } else res = await sb.auth.signInWithPassword({ email, password });
    btn.disabled = false; btn.textContent = label;
    if (res.error) toast(/invalid login/i.test(res.error.message) ? 'Email or password is wrong' : res.error.message);
  };
}

// First sign-in without a name (e.g. accounts made before passengers existed)
function showProfileSetup() {
  ['#fab','#tripSel','#newTrip','#topMap'].forEach(s => $(s).hidden = true);
  app.innerHTML = `<section class="welcome auth"><div class="authtxt"><h1>One more thing</h1><p>Add your name so your fellow passengers know who’s who. Set a password too, so you can sign in on any device without waiting for an email.</p></div>
    <div class="authcard"><form class="signin" id="profForm"><div class="row"><label>First name<input name="first" required autocomplete="given-name" maxlength="40"></label><label>Last name<input name="last" required autocomplete="family-name" maxlength="40"></label></div>
    <label>Password <span class="opt">(optional)</span><input type="password" name="password" minlength="6" autocomplete="new-password" placeholder="At least 6 characters"></label>
    <button class="primary" type="submit">Continue</button></form></div></section>`;
  $('#profForm').onsubmit = async e => {
    e.preventDefault();
    const f = e.target, full_name = `${f.first.value.trim()} ${f.last.value.trim()}`.trim();
    const { error } = await sb.from('profiles').upsert({ id: me.id, full_name, email: me.email });
    if (error) return fail(error);
    if (f.password.value) { const r = await sb.auth.updateUser({ password: f.password.value }); if (r.error) toast('Name saved, but the password wasn’t: ' + r.error.message); }
    me.name = full_name; setAcct(); await load(); subscribe();
  };
}
function setAcct() { const a = $('#acct'); a.hidden = false; a.textContent = initials(me.name || me.email); a.style.setProperty('--h', hue(me.id)); }

async function handleSession(session) {
  if (!session) {
    me = null; trips = []; items = []; members = []; profiles = []; loaded = false;
    if (channel) { sb.removeChannel(channel); channel = null; }
    showSignIn(); return;
  }
  if (me && me.id === session.user.id) return;
  me = { id: session.user.id, email: (session.user.email || '').toLowerCase(), name: '' };
  app.innerHTML = '<p class="status">Loading your trips…</p>';
  const { data: prof } = await sb.from('profiles').select('full_name').eq('id', me.id).maybeSingle();
  if (!prof?.full_name) {
    const metaName = session.user.user_metadata?.full_name;
    if (metaName) { await sb.from('profiles').upsert({ id: me.id, full_name: metaName, email: me.email }); me.name = metaName; }
    else { setAcct(); showProfileSetup(); return; }
  } else me.name = prof.full_name;
  setAcct();
  await load(); subscribe();
}
// Don't await Supabase calls inside this callback (supabase-js guidance) — defer them.
sb.auth.onAuthStateChange((_event, session) => setTimeout(() => handleSession(session), 0));

// ── Account sheet ──────────────────────────────────────────────────
$('#acct').onclick = () => {
  const f = $('#acctForm'), [first, ...rest] = (me?.name || '').split(' ');
  f.first.value = first || ''; f.last.value = rest.join(' '); f.password.value = '';
  $('#acctEmail').textContent = me?.email || '';
  openSheet('#acctScrim');
};
$('#acctForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, full_name = `${f.first.value.trim()} ${f.last.value.trim()}`.trim();
  if (!full_name) return;
  closeSheets();
  const { error } = await sb.from('profiles').upsert({ id: me.id, full_name, email: me.email });
  if (error) return fail(error);
  if (f.password.value) { const r = await sb.auth.updateUser({ password: f.password.value }); if (r.error) return toast('Password not changed: ' + r.error.message); }
  me.name = full_name; setAcct(); toast(f.password.value ? 'Name and password saved' : 'Saved'); reload();
};
$('#signOut').onclick = async () => { closeSheets(); await sb.auth.signOut(); };

// ── Render ─────────────────────────────────────────────────────────
function render() {
  if (!loaded || !me) return;
  $('#tripSel').hidden = !trips.length; $('#newTrip').hidden = !trips.length;
  $('#topMap').hidden = !trips.length;
  if (!trips.length) {
    $('#fab').hidden = true;
    app.innerHTML = `<section class="welcome"><h1>Where are you headed?</h1><p>Make a trip, then add flights, stays, sights and meals to each day. Trips others share with you will show up here too.</p><button class="primary" id="firstTrip">Plan your first trip</button></section>`;
    $('#firstTrip').onclick = () => openTrip();
    return;
  }
  if (!cur()) curId = [...trips].sort((a,b) => (a.start||'').localeCompare(b.start||''))[0].id;
  try { localStorage.setItem('wp.trip', curId); } catch (e) {}
  const t = cur(), w = canEdit(t), days = daysOf(t), its = items.filter(i => i.trip === curId), td = today();
  $('#tripSel').innerHTML = trips.map(x => `<option value="${esc(x.id)}"${x.id === curId ? ' selected' : ''}>${esc(x.name)}</option>`).join('');
  if (!view || (view !== 'all' && view !== 'ideas' && view !== 'map' && !days.includes(view))) view = days.includes(td) ? td : 'all';
  $('#fab').hidden = !w;
  { const tm = $('#topMap'), onMap = view === 'map'; tm.classList.toggle('on', onMap); tm.querySelector('.lbl').textContent = onMap ? 'Itinerary' : 'Map'; tm.setAttribute('aria-label', onMap ? 'Back to itinerary' : 'Map'); }

  // ── Header stats ──
  let count = { big:'', small:'' };
  if (td < t.start) { const n = Math.round((parse(t.start) - parse(td)) / 864e5); count = { big:n, small:`day${n == 1 ? '' : 's'} to go` }; }
  else if (td <= t.end) count = { big:`Day ${days.indexOf(td)+1}`, small:`of ${days.length}` };
  else count = { big:'Done', small:'trip complete' };
  const cost = its.reduce((s, i) => s + (parseFloat(i.cost) || 0), 0);
  const sched = its.filter(i => i.day).length, ideas = its.filter(i => !i.day).length;
  const shared = members.filter(m => m.trip_id === t.id).length;
  const role = isOwner(t) ? '' : `<span class="badge">${w ? 'Passenger · can edit' : 'Passenger · view only'}</span>`;
  const stat = (big, small, cls='') => `<div class="stat${cls}"><b>${esc(big)}</b><span>${esc(small)}</span></div>`;
  const stats = stat(count.big, count.small, ' hot') + stat(days.length, 'days') + stat(sched, 'plans') + stat(ideas, ideas == 1 ? 'idea' : 'ideas') + (cost ? stat(money(cost, t.cur), 'estimated') : '');
  const nDay = d => its.filter(i => i.day === d).length;

  // ── Day navigation: chips on phones, sidebar on wide screens ──
  const chip = (id, top, big, dot, cls='') => `<button class="chip${view === id ? ' on' : ''}${cls}" data-v="${esc(id)}"><small>${top}</small><strong>${big}</strong>${dot ? '<i></i>' : ''}</button>`;
  const strip = chip('all','Whole','trip',0) + days.map(d => chip(d, fmt(d,{weekday:'short'}), fmt(d,{day:'numeric'}), nDay(d), d === td ? ' today' : '')).join('') + chip('ideas','Ideas',ideas,0) + chip('map','Trip','Map',0,' mapchip');
  const srow = (id, num, mon, name, sub, n, cls='') => `<button class="srow${view === id ? ' on' : ''}${cls}" data-v="${esc(id)}"><span class="snum"><b>${num}</b><small>${mon}</small></span><span class="sx"><strong>${name}</strong><em>${sub}</em></span><span class="cnt">${n || ''}</span></button>`;
  const side = `<p class="sideh">Itinerary</p>` + srow('all', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>', '', 'Whole trip', `${days.length} days at a glance`, sched, ' all') +
    days.map(d => srow(d, fmt(d,{day:'numeric'}), fmt(d,{month:'short'}), fmt(d,{weekday:'long'}) + (d === td ? ' · Today' : ''), esc(t.titles?.[d] || (nDay(d) ? '' : 'Free day')), nDay(d), d === td ? ' today' : '')).join('') +
    srow('ideas', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>', '', 'Ideas', 'Not on a day yet', ideas, ' all') +
    srow('map', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/></svg>', '', 'Map', 'Every stop, pinned', its.filter(i => i.lat != null).length, ' all');

  let body = '';
  if (view === 'all') {
    const openSet = getOpen(t.id, days, td);
    body = `<div class="tilebar"><span>${days.length} days · tap a day to open it</span><span><button class="link" id="expAll">Expand all</button> · <button class="link" id="colAll">Collapse all</button></span></div>` +
      days.map(d => dayTile(d, its.filter(i => i.day === d).sort(byPos), td, w, openSet.has(d))).join('');
  }
  else if (view === 'map') body = mapView(t, days, its);
  else if (view === 'ideas') { const l = its.filter(i => !i.day).sort(byPos); body = `<div class="dhead"><div class="dbadge idea">${svg('note')}</div><div class="dh"><h2>Ideas</h2><p class="dtitle">Not on a day yet. Tap one to schedule it.</p></div></div>` + (l.length ? `<ol class="tl">${l.map(card).join('')}</ol>` : emptyBox('No ideas saved', 'Park places you might visit here, then move them onto a day.', w ? '' : undefined)); }
  else body = dayBlock(view, its.filter(i => i.day === view).sort(byPos), td, false, w);

  const route = `<svg class="route" viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden="true"><path d="M10 140 C 180 10, 420 10, 590 120" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="2 10" stroke-linecap="round"/><circle cx="10" cy="140" r="6" fill="currentColor"/><circle cx="590" cy="120" r="9" fill="none" stroke="currentColor" stroke-width="3"/></svg>`;
  app.innerHTML = `<section class="hero">${route}<div class="in hero-in">
      <div class="htxt">${t.place ? `<p class="where"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c-4 0-7 3-7 7 0 5 7 13 7 13s7-8 7-13c0-4-3-7-7-7z" fill="currentColor"/><circle cx="12" cy="9" r="2.6" fill="var(--hero)"/></svg>${esc(t.place)}</p>` : ''}<h1>${esc(t.name)}</h1>
        <p class="when">${fmt(t.start,{weekday:'short',month:'long',day:'numeric'})} – ${fmt(t.end,{weekday:'short',month:'long',day:'numeric',year:'numeric'})}</p>
        <div class="hacts">${w ? `<button class="hbtn" id="editTrip">Edit trip</button>` : ''}${role}</div>${paxStrip(t)}</div>
      <div class="stats">${stats}</div></div></section>
    <nav class="days" aria-label="Days"><div class="in days-in">${strip}</div></nav>
    <div class="in layout"><aside class="side" aria-label="Days">${side}</aside><div class="mainc">${body}</div></div>`;

  app.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { view = b.dataset.v; render(); window.scrollTo({top: Math.min(window.scrollY, app.querySelector('.layout').offsetTop - 70)}); });
  app.querySelectorAll('.card').forEach(b => b.onclick = e => { if (e.target.closest('a')) return; openItem(items.find(i => i.id === b.dataset.id)); });
  app.querySelectorAll('[data-title]').forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); openTitle(b.dataset.title); });
  app.querySelectorAll('details.dtile').forEach(dt => dt.addEventListener('toggle', () => { const o = getOpen(t.id, days, td); dt.open ? o.add(dt.dataset.day) : o.delete(dt.dataset.day); saveOpen(t.id, o); }));
  app.querySelectorAll('[data-mapday]').forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); mapDay = b.dataset.mapday; view = 'map'; render(); window.scrollTo({ top: 0 }); });
  if (view === 'map') initMap(t, days, its);
  const ea = $('#expAll'), ca = $('#colAll');
  if (ea) ea.onclick = () => { saveOpen(t.id, new Set(days)); render(); };
  if (ca) ca.onclick = () => { saveOpen(t.id, new Set()); render(); };
  app.querySelectorAll('[data-add]').forEach(b => b.onclick = e => { e.preventDefault(); openItem(null, b.dataset.add); });
  const et = $('#editTrip'); if (et) et.onclick = () => openTrip(t);
  const pb = $('#paxBtn'); if (pb) pb.onclick = () => openPax(t);
  app.querySelectorAll('.paxp').forEach(x => x.onclick = () => openPax(t));
  const on = app.querySelector('.chip.on'); if (on) on.scrollIntoView({ inline:'center', block:'nearest' });
}
// ── Distances between stops ────────────────────────────────────────
const hav = (a, b) => { const R = 6371, r = x => x * Math.PI / 180, dl = r(b.lat - a.lat), dn = r(b.lng - a.lng);
  const h = Math.sin(dl/2)**2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dn/2)**2; return 2 * R * Math.asin(Math.sqrt(h)); };
const fmtDist = km => { const mi = km * 0.621371; return mi < 0.1 ? `${Math.round(mi * 5280 / 10) * 10} ft` : `${mi < 10 ? mi.toFixed(1) : Math.round(mi)} mi`; };
function legHtml(a, b) {
  const km = hav(a, b), walkMin = Math.round(km * 1.3 / 4.8 * 60);
  const dir = `https://www.google.com/maps/dir/?api=1&origin=${a.lat},${a.lng}&destination=${b.lat},${b.lng}&travelmode=${km <= 2.5 ? 'walking' : 'transit'}`;
  const how = km < 0.05 ? 'Same spot' : km <= 2.5 ? `~${Math.max(1, walkMin)} min walk` : km <= 40 ? 'Transit or taxi' : 'Long trip — train or car';
  return `<li class="leg${km > 2.5 ? ' far' : ''}"><span></span><span class="legline"></span><span class="legtxt"><b>${fmtDist(km)}</b> · ${how}${km >= 0.05 ? ` · <a href="${dir}" target="_blank" rel="noopener">Directions</a>` : ''}</span></li>`;
}
// Timeline for a day: cards, a "Now" marker today, and the distance between consecutive mapped stops.
function timeline(l, d, td) {
  let html = '', nowDone = d !== td, prev = null; const n = new Date(), nowT = `${pad(n.getHours())}:${pad(n.getMinutes())}`;
  for (const i of l) {
    const here = i.lat != null && i.lng != null;
    if (here && prev) { const km = hav(prev, i); if (km < 300 && !(prev.type === 'flight' && km > 100)) html += legHtml(prev, i); }
    if (!nowDone && i.start && i.start > nowT) { html += `<li class="now" aria-label="Now"><b>Now</b><i></i></li>`; nowDone = true; }
    html += card(i);
    if (here) prev = i;
  }
  return html;
}
// Find coordinates for an address (OpenStreetMap Nominatim, then Photon as a fallback).
async function geocode(q) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=' + encodeURIComponent(q), { signal: ctl.signal, headers: { 'Accept-Language': 'en' } });
    const j = await r.json(); if (j[0]) return { lat: +j[0].lat, lng: +j[0].lon };
    const r2 = await fetch('https://photon.komoot.io/api/?limit=1&q=' + encodeURIComponent(q), { signal: ctl.signal });
    const f = (await r2.json()).features?.[0]; if (f) return { lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] };
  } catch (e) {} finally { clearTimeout(timer); }
  return null;
}

// ── Map view ───────────────────────────────────────────────────────
let mapDay = 'all', lmap = null, mapState = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  if (loadLeaflet.p) return loadLeaflet.p;
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(css);
  return loadLeaflet.p = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
}
function mapView(t, days, its) {
  if (mapDay !== 'all' && !days.includes(mapDay)) mapDay = 'all';
  const pins = its.filter(i => i.day && i.lat != null && (mapDay === 'all' || i.day === mapDay)).sort((a, b) => a.day.localeCompare(b.day) || byPos(a, b));
  const missing = its.filter(i => i.day && i.place && i.lat == null && (mapDay === 'all' || i.day === mapDay));
  const fchip = (id, label) => `<button class="mchip${mapDay === id ? ' on' : ''}" data-mf="${esc(id)}">${label}</button>`;
  const filters = fchip('all', 'All days') + days.map(d => its.some(i => i.day === d && i.lat != null) ? fchip(d, fmt(d, {weekday:'short', month:'short', day:'numeric'})) : '').join('');
  let num = 0, lastDay = '';
  const list = pins.map(i => { if (mapDay === 'all' && i.day !== lastDay) { lastDay = i.day; num = 0; } num++; return `<button class="mrow" data-pin="${esc(i.id)}"><span class="mnum ${ICON[i.type] ? i.type : 'note'}">${mapDay === 'all' ? '' : num}</span><span class="mx"><strong>${esc(i.title)}</strong><em>${mapDay === 'all' ? fmt(i.day, {weekday:'short', month:'short', day:'numeric'}) : ''}${i.start ? (mapDay === 'all' ? ' · ' : '') + esc(t12(i.start)) : ''}</em></span></button>`; }).join('');
  const title = mapDay === 'all' ? 'Every stop' : `${fmt(mapDay, {weekday:'long', month:'long', day:'numeric'})}`;
  const sub = mapDay !== 'all' && cur()?.titles?.[mapDay] ? `<p class="dtitle">${esc(cur().titles[mapDay])}</p>` : `<p class="dtitle">${pins.length} place${pins.length == 1 ? '' : 's'} on the map${mapDay === 'all' ? ' · pick a day to see its route' : ''}</p>`;
  let total = 0; if (mapDay !== 'all') for (let k = 1; k < pins.length; k++) total += hav(pins[k-1], pins[k]);
  return `<div class="dhead"><div class="dbadge idea map">${'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/></svg>'}</div><div class="dh"><h2>${title}</h2>${sub}</div>${total ? `<span class="dcount">${fmtDist(total)} route</span>` : ''}</div>
    <div class="mfilters">${filters}</div>
    <div class="mapwrap"><div id="map" role="region" aria-label="Map of stops"><p class="status" style="padding:20px">Loading map…</p></div><div class="mlist">${list || '<p class="status" style="padding:12px">No mapped places yet.</p>'}</div></div>
    ${missing.length ? `<p class="mmiss">${missing.length} place${missing.length == 1 ? ' isn’t' : 's aren’t'} on the map yet (${missing.slice(0, 3).map(i => esc(i.title)).join(', ')}${missing.length > 3 ? '…' : ''}). ${canEdit(t) ? '<button class="link" id="locate">Find them</button>' : ''}</p>` : ''}`;
}
async function initMap(t, days, its) {
  app.querySelectorAll('[data-mf]').forEach(b => b.onclick = () => { mapDay = b.dataset.mf; mapState = null; render(); });
  const loc = $('#locate'); if (loc) loc.onclick = async () => {
    const todo = its.filter(i => i.day && i.place && i.lat == null && (mapDay === 'all' || i.day === mapDay));
    loc.disabled = true; let found = 0;
    for (const [k, i] of todo.entries()) {
      loc.textContent = `Finding ${k + 1} of ${todo.length}…`;
      const g = await geocode(i.place);
      if (g) { found++; await sb.from('items').update({ lat: g.lat, lng: g.lng }).eq('id', i.id); }
      await new Promise(r => setTimeout(r, 1100));   // be polite to the free geocoder
    }
    toast(`Placed ${found} of ${todo.length} on the map`); reload();
  };
  try { await loadLeaflet(); } catch (e) { const m = $('#map'); if (m) m.innerHTML = '<p class="status" style="padding:20px">The map couldn’t load. Check your connection.</p>'; return; }
  const el = $('#map'); if (!el || view !== 'map') return;
  el.innerHTML = '';
  if (lmap) { try { mapState = { c: lmap.getCenter(), z: lmap.getZoom(), day: mapState?.day }; lmap.remove(); } catch (e) {} }
  lmap = L.map(el, { zoomControl: true, scrollWheelZoom: true });
  L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { maxZoom: 19, subdomains: 'abcd',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>' }).addTo(lmap);
  const pins = its.filter(i => i.day && i.lat != null && (mapDay === 'all' || i.day === mapDay)).sort((a, b) => a.day.localeCompare(b.day) || byPos(a, b));
  const marks = {}; let num = 0, lastDay = '';
  for (const i of pins) {
    if (i.day !== lastDay) { lastDay = i.day; num = 0; } num++;
    const tp = ICON[i.type] ? i.type : 'note';
    const icon = L.divIcon({ className: '', html: `<span class="pin ${tp}${mapDay === 'all' ? ' small' : ''}">${mapDay === 'all' ? '' : num}</span>`, iconSize: mapDay === 'all' ? [16, 16] : [30, 30], iconAnchor: mapDay === 'all' ? [8, 8] : [15, 15] });
    const m = L.marker([i.lat, i.lng], { icon, title: i.title }).addTo(lmap);
    const pop = document.createElement('div'); pop.className = 'mpop';
    const h = document.createElement('strong'); h.textContent = i.title; pop.appendChild(h);
    const sm = document.createElement('span'); sm.textContent = fmt(i.day, {weekday:'short', month:'short', day:'numeric'}) + (i.start ? ' · ' + t12(i.start) : ''); pop.appendChild(sm);
    const b = document.createElement('button'); b.className = 'link'; b.textContent = 'Open details'; b.onclick = () => openItem(i); pop.appendChild(b);
    m.bindPopup(pop); marks[i.id] = m;
  }
  if (mapDay !== 'all' && pins.length > 1) L.polyline(pins.map(i => [i.lat, i.lng]), { color: '#0019a8', weight: 3, opacity: .7, dashArray: '6 8' }).addTo(lmap);
  if (mapState && mapState.day === mapDay) lmap.setView(mapState.c, mapState.z);
  else if (pins.length) {
    // In "All days", frame where most stops are (ignore far-off airports at home).
    let pts = pins.map(i => [i.lat, i.lng]);
    if (mapDay === 'all' && pts.length > 4) { const mid = [...pts].sort((a, b) => a[0] - b[0])[pts.length >> 1], md = [...pts].sort((a, b) => a[1] - b[1])[pts.length >> 1]; const near = pts.filter(p => hav({lat:p[0], lng:p[1]}, {lat:mid[0], lng:md[1]}) < 150); if (near.length >= pts.length / 2) pts = near; }
    lmap.fitBounds(pts, { padding: [36, 36], maxZoom: 16 });
  } else lmap.setView([20, 0], 2);
  mapState = { ...(mapState || {}), day: mapDay };
  lmap.on('moveend', () => { mapState = { c: lmap.getCenter(), z: lmap.getZoom(), day: mapDay }; });
  app.querySelectorAll('[data-pin]').forEach(b => b.onclick = () => { const m = marks[b.dataset.pin]; if (!m) return; lmap.setView(m.getLatLng(), Math.max(lmap.getZoom(), 15)); m.openPopup(); });
  setTimeout(() => lmap && lmap.invalidateSize(), 50);
}

// ── Collapsible day tiles (Whole trip view) ────────────────────────
const openMem = {};
function getOpen(tripId, days, td) {
  if (openMem[tripId]) return openMem[tripId];
  let v = null; try { v = JSON.parse(localStorage.getItem('wp.open.' + tripId)); } catch (e) {}
  return openMem[tripId] = new Set(Array.isArray(v) ? v : (days.includes(td) ? [td] : []));
}
function saveOpen(tripId, set) { openMem[tripId] = set; try { localStorage.setItem('wp.open.' + tripId, JSON.stringify([...set])); } catch (e) {} }
function dayTile(d, l, td, w, open) {
  const title = cur()?.titles?.[d] || '';
  const timed = l.filter(i => i.start).map(i => i.start).sort();
  const span = timed.length ? `${t12(timed[0])}${timed.length > 1 ? ' – ' + t12(timed[timed.length - 1]) : ''}` : '';
  const prev = l.slice(0, 4).map(i => `<span class="pv ${ICON[i.type] ? i.type : 'note'}"><i></i>${esc(i.title)}</span>`).join('') + (l.length > 4 ? `<span class="pvmore">+${l.length - 4} more</span>` : '');
  const chev = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const list = timeline(l, d, td);
  return `<details class="dtile${d === td ? ' istoday' : ''}${l.length ? '' : ' empty-day'}" data-day="${esc(d)}"${open ? ' open' : ''}>
    <summary><div class="dhead"><div class="dbadge"><small>${fmt(d,{month:'short'})}</small><b>${fmt(d,{day:'numeric'})}</b></div>
      <div class="dh"><h2>${fmt(d,{weekday:'long'})}${d === td ? ' <span class="pill">Today</span>' : ''}</h2>${title ? `<p class="dtitle">${esc(title)}</p>` : (l.length ? '' : '<p class="dtitle">Free day</p>')}</div>
      <div class="dmeta"><span class="dcount">${l.length ? `${l.length} plan${l.length == 1 ? '' : 's'}` : 'Nothing planned'}</span>${span ? `<span class="dspan">${span}</span>` : ''}</div>${chev}</div>
      ${l.length ? `<div class="preview">${prev}</div>` : ''}</summary>
    <div class="dbody">${w ? `<div class="dtools"><button class="link" data-title="${esc(d)}">${title ? 'Rename day' : '+ Name this day'}</button>${w ? ` · <button class="link" data-add="${esc(d)}">+ Add a plan</button>` : ''}${l.some(i => i.lat != null) ? ` · <button class="link" data-mapday="${esc(d)}">View on map</button>` : ''}</div>` : ''}
      ${l.length ? `<ol class="tl">${list}</ol>` : `<p class="free">Nothing planned yet.</p>`}</div>
  </details>`;
}
function emptyBox(h, p, d) { return `<div class="empty"><strong>${h}</strong>${p}${d !== undefined ? `<div style="margin-top:12px"><button class="ghost" data-add="${esc(d)}">+ Add something</button></div>` : ''}</div>`; }
function dayBlock(d, l, td, compact, w) {
  const title = cur()?.titles?.[d] || '';
  const sub = title ? `<p class="dtitle">${esc(title)}${w ? ` <button class="link" data-title="${esc(d)}">Edit</button>` : ''}</p>` : (w ? `<p class="dtitle"><button class="link" data-title="${esc(d)}">+ Name this day</button></p>` : '');
  const head = `<div class="dhead${d === td ? ' istoday' : ''}"><div class="dbadge"><small>${fmt(d,{month:'short'})}</small><b>${fmt(d,{day:'numeric'})}</b></div><div class="dh"><h2>${fmt(d,{weekday:'long'})}${d === td ? ' <span class="pill">Today</span>' : ''}</h2>${sub}</div>${l.length ? `<span class="dcount">${l.length} plan${l.length == 1 ? '' : 's'}${l.some(i => i.lat != null) ? ` · <a href="#" data-mapday="${esc(d)}">Map</a>` : ''}</span>` : ''}</div>`;
  if (!l.length) return head + (compact ? `<p class="free">Nothing planned${w ? ` · <a href="#" data-add="${esc(d)}">add something</a>` : ''}</p>` : emptyBox('A free day', 'Nothing planned yet.', w ? d : undefined));
  return head + `<ol class="tl">${timeline(l, d, td)}</ol>`;
}
function card(i) {
  const tp = ICON[i.type] ? i.type : 'note', t = cur();
  const map = i.place ? `<a class="maplink" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(i.place)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c-4 0-7 3-7 7 0 5 7 13 7 13s7-8 7-13c0-4-3-7-7-7z" fill="currentColor"/></svg>${esc(i.place)}</a>` : '';
  const link = /^https?:\/\//.test(i.link || '') ? `<a href="${esc(i.link)}" target="_blank" rel="noopener">Website</a>` : '';
  const meta = [i.conf ? `<span class="tag">Conf. <b>${esc(i.conf)}</b></span>` : '', parseFloat(i.cost) ? `<span class="tag">${esc(money(parseFloat(i.cost), t?.cur))}</span>` : '', link].filter(Boolean).join('');
  return `<li class="it ${tp}${i.done ? ' done' : ''}"><div class="time">${i.start ? esc(t12(i.start)) : ''}${i.end ? `<small>to ${esc(t12(i.end))}</small>` : ''}</div><div class="dot">${svg(tp)}</div><button class="card" data-id="${esc(i.id)}"><span class="tlabel">${ICON[tp][0]}</span><h3>${esc(i.title)}</h3>${map}${i.notes ? `<p>${esc(i.notes)}</p>` : ''}${meta ? `<div class="tags">${meta}</div>` : ''}</button></li>`;
}

$('#topMap').onclick = () => {
  if (view === 'map') { view = lastListView || 'all'; }
  else { lastListView = view; if (view && view !== 'all' && view !== 'ideas' && view !== 'map') mapDay = view; view = 'map'; }
  render(); window.scrollTo({ top: 0 });
};
let lastListView = null;

// ── Sheets ─────────────────────────────────────────────────────────
function openSheet(id) { $(id).classList.add('open'); setTimeout(() => $(id).querySelector('input:not([type=radio]):not(:disabled),select:not(:disabled)')?.focus(), 60); }
function closeSheets() { document.querySelectorAll('.scrim').forEach(s => s.classList.remove('open')); }
document.querySelectorAll('[data-close]').forEach(b => b.onclick = closeSheets);
document.querySelectorAll('.scrim').forEach(s => s.addEventListener('click', e => { if (e.target === s) closeSheets(); }));
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheets(); });
$('#typePick').innerHTML = Object.entries(ICON).map(([k,[l]]) => `<label><input type="radio" name="type" value="${k}">${svg(k)}${l}</label>`).join('');

function openItem(i, day) {
  const t = cur(), w = canEdit(t);
  if (!w && !i) return;
  editing = i || null; const f = $('#itemForm');
  $('#itemH').textContent = i ? (w ? 'Edit plan' : 'Plan details') : 'Add to itinerary';
  $('#daySel').innerHTML = '<option value="">Ideas (no day yet)</option>' + daysOf(t).map(d => `<option value="${d}">${fmt(d,{weekday:'short',month:'short',day:'numeric'})}</option>`).join('');
  const v = i || { type:'activity', day: day ?? ((view === 'all' || view === 'ideas') ? '' : view) };
  for (const k of ['title','start','end','place','conf','cost','link','notes']) f[k].value = v[k] ?? '';
  f.day.value = v.day ?? ''; f.done.checked = !!v.done;
  f.querySelector(`input[name=type][value="${ICON[v.type] ? v.type : 'note'}"]`).checked = true;
  $('#delItem').hidden = !i || !w;
  $('#moveBox').hidden = !i || !w;
  f.querySelector('[type=submit]').hidden = !w;
  [...f.elements].forEach(el => { if (!el.hasAttribute('data-close')) el.disabled = !w; });
  openSheet('#itemScrim');
}
$('#fab').onclick = () => openItem(null);

$('#itemForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target;
  const i = { trip:curId, type:f.type.value, title:f.title.value.trim(), day:f.day.value, start:f.start.value, end:f.end.value, place:f.place.value.trim(), conf:f.conf.value.trim(), cost:f.cost.value.replace(/[^0-9.]/g,''), link:f.link.value.trim(), notes:f.notes.value.trim(), done:f.done.checked };
  if (!i.title) return;
  const was = editing; closeSheets();
  if (!was || was.day !== i.day || was.start !== i.start) i.pos = slotPos(i.day, i.start, was?.id); else i.pos = was.pos ?? null;
  if (was && was.place === i.place) { i.lat = was.lat; i.lng = was.lng; }
  else if (i.place) { const g = await geocode(i.place); i.lat = g?.lat ?? null; i.lng = g?.lng ?? null; }
  else { i.lat = null; i.lng = null; }
  const q = was ? sb.from('items').update(itemToRow(i)).eq('id', was.id) : sb.from('items').insert(itemToRow(i));
  const { error } = await q;
  if (error) return fail(error);
  toast(was ? 'Saved' : 'Added to ' + (i.day ? fmt(i.day,{weekday:'short',month:'short',day:'numeric'}) : 'Ideas'));
  reload();
};
$('#delItem').onclick = async () => {
  const old = editing; if (!old) return; closeSheets();
  const { error } = await sb.from('items').delete().eq('id', old.id);
  if (error) return fail(error);
  reload();
  toast(`Deleted “${old.title}”`, async () => {
    const { error } = await sb.from('items').insert({ id: old.id, ...itemToRow(old) });
    if (error) fail(error); else reload();
  });
};

function openTrip(t) {
  const f = $('#tripForm'); editing = t || null;
  $('#tripH').textContent = t ? 'Edit trip' : 'New trip';
  f.name.value = t?.name || ''; f.place.value = t?.place || ''; f.start.value = t?.start || ''; f.end.value = t?.end || ''; f.cur.value = t ? t.cur : '£';
  $('#delTrip').hidden = !t || !isOwner(t);
  openSheet('#tripScrim');
}
$('#newTrip').onclick = () => openTrip();

$('#tripForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target; let s = f.start.value, en = f.end.value; if (en < s) [s, en] = [en, s];
  const row = { name:f.name.value.trim(), place:f.place.value.trim() || null, start_date:s, end_date:en, cur:f.cur.value.trim() };
  const was = editing; closeSheets();
  if (was) {
    const { error } = await sb.from('trips').update(row).eq('id', was.id);
    if (error) return fail(error);
    toast('Trip updated');
  } else {
    const { data, error } = await sb.from('trips').insert(row).select().single();
    if (error) return fail(error);
    curId = data.id; view = null; toast('Trip created');
  }
  reload();
};
$('#delTrip').onclick = async () => {
  const t = editing, btn = $('#delTrip'); if (!t) return;
  if (btn.dataset.sure !== '1') { btn.dataset.sure = '1'; btn.textContent = 'Tap again to delete everything'; setTimeout(() => { btn.dataset.sure = ''; btn.textContent = 'Delete trip'; }, 4000); return; }
  btn.dataset.sure = ''; btn.textContent = 'Delete trip'; closeSheets();
  const { error } = await sb.from('trips').delete().eq('id', t.id);   // items & shares cascade
  if (error) return fail(error);
  curId = null; view = null; toast('Trip deleted'); reload();
};
$('#tripSel').onchange = e => { curId = e.target.value; view = null; render(); };

// ── Passengers (trip owner invites; everyone sees the list) ────────
const initials = n => (n || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const avatar = (name, key, cls = '') => `<span class="av${cls}" style="--h:${hue(key)}" aria-hidden="true">${esc(initials(name))}</span>`;
const profById = id => profiles.find(p => p.id === id);
const profByEmail = e => profiles.find(p => (p.email || '').toLowerCase() === e);
function passengers(t) {
  if (!t) return [];
  const o = profById(t.owner);
  const list = [{ key: t.owner, name: o?.full_name || (isOwner(t) ? me.name : 'Trip organizer'), email: o?.email || '', role: 'owner', joined: true }];
  for (const m of members.filter(m => m.trip_id === t.id).sort((a, b) => a.email.localeCompare(b.email))) {
    const p = profByEmail(m.email);
    list.push({ key: m.email, name: p?.full_name || '', email: m.email, role: m.role, joined: !!p });
  }
  return list;
}
const roleLabel = r => r === 'owner' ? 'Organizer' : r === 'editor' ? 'Can edit' : 'Can view';
function paxStrip(t) {
  const list = passengers(t);
  return `<div class="pax">${list.map(x => `<span class="paxp${x.joined ? '' : ' pending'}" title="${esc(x.name || x.email)} · ${roleLabel(x.role)}${x.joined ? '' : ' · invited'}">${avatar(x.name || x.email, x.key)}<span class="pn">${esc(x.name ? x.name.split(' ')[0] : x.email.split('@')[0])}</span></span>`).join('')}<button class="hbtn sm" id="paxBtn">${isOwner(t) ? '+ Invite' : 'Passengers'}</button></div>`;
}
function inviteText(t, email) {
  return `Hi! I added you to "${t.name}" on Waypoint, the app I'm using to plan our trip.\n\n1. Go to ${location.origin}${location.pathname}\n2. Tap "Create account" and use this email: ${email}\n\nThe trip will be there as soon as you sign in.`;
}
function openPax(t) { editing = t; renderShare(t); openSheet('#paxScrim'); }
function renderShare(t, invited) {
  const box = $('#shareBox'); if (!t) return;
  const own = isOwner(t), list = passengers(t);
  $('#paxH').textContent = 'Passengers · ' + t.name;
  let html = `<div class="plist">${list.map(x => `<div class="mem">${avatar(x.name || x.email, x.key)}<span class="mx"><strong>${esc(x.name || x.email)}${x.key === me.id || x.email === me.email ? ' (you)' : ''}</strong><em>${x.joined ? (x.name ? esc(x.email) : '') : 'Invited · hasn’t joined yet'}</em></span>${own && x.role !== 'owner' ? `<select data-role="${esc(x.email)}" aria-label="Access for ${esc(x.email)}"><option value="viewer"${x.role === 'viewer' ? ' selected' : ''}>Can view</option><option value="editor"${x.role === 'editor' ? ' selected' : ''}>Can edit</option></select>${x.joined ? '' : `<button class="ghost sm" type="button" data-resend="${esc(x.email)}">Invite text</button>`}<button class="ghost sm" type="button" data-rm="${esc(x.email)}" aria-label="Remove ${esc(x.email)}">Remove</button>` : `<span class="rl">${roleLabel(x.role)}</span>`}</div>`).join('')}</div>`;
  if (own) html += `<h3>Invite a passenger</h3><p class="tag" style="margin:0;white-space:normal">Add their email. When they create a Waypoint account with that email, this trip shows up for them. Editors can add and change plans.</p>
    <form class="addmem" id="addMem"><input type="email" name="email" required placeholder="friend@example.com" aria-label="Passenger email"><select name="role" aria-label="Access"><option value="editor">Can edit</option><option value="viewer">Can view</option></select><button class="primary" type="submit">Invite</button></form>`;
  else html += `<p class="tag" style="white-space:normal">Only the organizer can invite passengers.</p>`;
  if (invited) html += `<div class="invite" id="inviteBox"><h3>Send ${esc(invited)} their invite</h3><textarea readonly id="inviteMsg" rows="6">${esc(inviteText(t, invited))}</textarea>
    <div class="acts"><button class="primary" type="button" id="copyInvite">Copy message</button><a class="ghost btnlink" href="mailto:${encodeURIComponent(invited)}?subject=${encodeURIComponent('Join ' + t.name + ' on Waypoint')}&body=${encodeURIComponent(inviteText(t, invited))}">Open in email</a><a class="ghost btnlink" href="sms:?&body=${encodeURIComponent(inviteText(t, invited))}">Text it</a></div></div>`;
  box.innerHTML = html;
  box.querySelectorAll('[data-role]').forEach(s => s.onchange = async () => {
    const { error } = await sb.from('trip_members').update({ role: s.value }).eq('trip_id', t.id).eq('email', s.dataset.role);
    if (error) fail(error); else { toast('Access updated'); reload(); }
  });
  box.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap to confirm'; setTimeout(() => { b.dataset.sure = ''; b.textContent = 'Remove'; }, 4000); return; }
    const { error } = await sb.from('trip_members').delete().eq('trip_id', t.id).eq('email', b.dataset.rm);
    if (error) fail(error); else { toast('Removed ' + b.dataset.rm); reload(); }
  });
  box.querySelectorAll('[data-resend]').forEach(b => b.onclick = () => renderShare(t, b.dataset.resend));
  const cp = $('#copyInvite'); if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText($('#inviteMsg').value); toast('Invite copied — paste it in a text or email'); } catch (e) { $('#inviteMsg').select(); toast('Select the message and copy it'); } };
  const ib = $('#inviteBox'); if (ib) ib.scrollIntoView({ block: 'nearest' });
  const f = $('#addMem'); if (f) f.onsubmit = async e => {
    e.preventDefault();
    const email = e.target.email.value.trim().toLowerCase(), role = e.target.role.value;
    if (!email) return;
    if (email === me.email) { toast('That’s you — you’re already on this trip'); return; }
    const { error } = await sb.from('trip_members').upsert({ trip_id: t.id, email, role });
    if (error) return fail(error);
    members = members.filter(m => !(m.trip_id === t.id && m.email === email)).concat({ trip_id: t.id, email, role });
    renderShare(t, profByEmail(email) ? null : email);
    toast(profByEmail(email) ? 'Added ' + (profByEmail(email).full_name) : 'Invited ' + email);
    reload();
  };
}

// ── Reorder within a day ───────────────────────────────────────────
async function move(dir) {
  const it = editing; if (!it) return;
  const l = dayList(it.day), k = l.findIndex(x => x.id === it.id), j = k + dir;
  if (k < 0 || j < 0 || j >= l.length) { toast(dir < 0 ? 'Already first' : 'Already last'); return; }
  // give every item in the day a clean 1..n position, then swap the two
  const order = l.map(x => x.id); [order[k], order[j]] = [order[j], order[k]];
  closeSheets();
  for (let n = 0; n < order.length; n++) {
    const x = l.find(y => y.id === order[n]);
    if (x.pos === n + 1) continue;
    const { error } = await sb.from('items').update({ pos: n + 1 }).eq('id', x.id);
    if (error) return fail(error);
  }
  reload();
}
$('#moveUp').onclick = () => move(-1);
$('#moveDown').onclick = () => move(1);

// ── Day titles ─────────────────────────────────────────────────────
let titleDay = null;
function openTitle(d) {
  titleDay = d; const t = cur();
  $('#titleH').textContent = 'Name ' + fmt(d, {weekday:'long', month:'short', day:'numeric'});
  $('#titleForm').title.value = t?.titles?.[d] || '';
  openSheet('#titleScrim');
}
$('#titleForm').onsubmit = async e => {
  e.preventDefault();
  const t = cur(); if (!t || !titleDay) return;
  const titles = { ...(t.titles || {}) }, v = e.target.title.value.trim();
  if (v) titles[titleDay] = v; else delete titles[titleDay];
  closeSheets();
  const { error } = await sb.from('trips').update({ day_titles: titles }).eq('id', t.id);
  if (error) return fail(error);
  reload();
};

setInterval(() => { if (me && view === today() && !document.querySelector('.scrim.open')) render(); }, 60000);
})();
