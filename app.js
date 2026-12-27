// Waypoint — trip itinerary & planner (Supabase edition)
(() => {
'use strict';
const cfg = window.WAYPOINT_CONFIG || {};
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// ── Event types: icon library + per-trip labels, colours and symbols ──
const S = d => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
const ICONS = {
  plane:'<path d="M2 13l20-6-6 13-3-5-5 3 1-4z" fill="currentColor"/>',
  bed:S('M3 18V7M3 13h18v5M7 13V10h6a4 4 0 0 1 4 3'),
  star:'<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8z" fill="currentColor"/>',
  food:S('M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 3c-2 2-3 5-3 8h3v10'),
  train:'<rect x="5" y="3" width="14" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="2.2"/>' + S('M5 11h14M8 21l2-4M16 21l-2-4'),
  note:S('M5 4h14v12l-4 4H5zM15 20v-4h4'),
  pin:S('M12 21s-7-7.5-7-12a7 7 0 0 1 14 0c0 4.5-7 12-7 12z') + '<circle cx="12" cy="9" r="2.4" fill="currentColor"/>',
  coffee:S('M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10h2a2.5 2.5 0 0 1 0 5h-2M8 3v3M12 3v3'),
  drink:S('M6 4h10l-1 16H7zM16 8h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2.5'),
  wine:S('M8 3h8l-.5 5a3.5 3.5 0 0 1-7 0zM12 12v8M8 21h8'),
  bag:S('M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2'),
  museum:S('M3 9l9-5 9 5M5 9v9M9.5 9v9M14.5 9v9M19 9v9M3 20h18'),
  castle:S('M4 21V8l2-1v2h2V6l2-1v2h4V5l2 1v3h2V7l2 1v13zM10 21v-4a2 2 0 0 1 4 0v4'),
  church:S('M12 2v5M10 4h4M6 21V12l6-5 6 5v9M4 21h16M10 21v-4a2 2 0 0 1 4 0v4'),
  camera:S('M4 8h3l2-3h6l2 3h3v11H4z') + '<circle cx="12" cy="13" r="3.2" fill="none" stroke="currentColor" stroke-width="2.2"/>',
  ticket:S('M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM14 7v10'),
  music:S('M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3zM20 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3z'),
  tree:S('M12 3l-5 8h3l-4 6h12l-4-6h3zM12 17v4'),
  walk:'<circle cx="13" cy="4.5" r="1.8" fill="currentColor"/>' + S('M10 21l2-6 3 3v3M9 12l2-4 4 2 2 3M11 8l-3 2-1 3'),
  car:S('M5 16h14v-4l-2-5H7l-2 5zM5 16v2M19 16v2M5 12h14M8 14h.01M16 14h.01'),
  bus:S('M6 4h12a1 1 0 0 1 1 1v12H5V5a1 1 0 0 1 1-1zM5 11h14M8 17v3M16 17v3M8 14h.01M16 14h.01'),
  boat:S('M3 17l2 3h14l2-3M5 17l1-6h12l1 6M12 4v7M12 4l5 4h-5'),
  gift:S('M4 10h16v11H4zM3 7h18v3H3zM12 7v14M12 7c-1.5-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3.5-2-5 1'),
  heart:S('M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z'),
  sun:'<circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2.2"/>' + S('M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'),
  key:'<circle cx="8" cy="15" r="4" fill="none" stroke="currentColor" stroke-width="2.2"/>' + S('M11 12l9-9M17 6l3 3M15 8l2 2'),
};
const DEF_TYPES = {
  flight:{ label:'Flight', color:'#dc241f', icon:'plane' },
  stay:{ label:'Stay', color:'#7b3fe4', icon:'bed' },
  activity:{ label:'See & do', color:'#2547d0', icon:'star' },
  food:{ label:'Food', color:'#e8590c', icon:'food' },
  transit:{ label:'Transit', color:'#0b8a7a', icon:'train' },
  note:{ label:'Note', color:'#6b7280', icon:'note' },
};
const okColor = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : null;
function typesOf(t) {
  const st = t?.styles || {}, o = {};
  for (const k in DEF_TYPES) { const v = st[k] || {}; o[k] = { label: v.label || DEF_TYPES[k].label, color: okColor(v.color) || DEF_TYPES[k].color, icon: ICONS[v.icon] ? v.icon : DEF_TYPES[k].icon }; }
  for (const [k, v] of Object.entries(st)) if (!DEF_TYPES[k] && v && v.label) o[k] = { label: v.label, color: okColor(v.color) || '#6b7280', icon: ICONS[v.icon] ? v.icon : 'pin', custom: true };
  return o;
}
const tkey = k => typesOf(cur())[k] ? k : 'note';
const ty = k => typesOf(cur())[tkey(k)];
const tcol = k => `--tc:${ty(k).color}`;
const iconSvg = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ICONS.pin}</svg>`;
const svg = k => iconSvg(ty(k).icon);
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parse = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const today = () => iso(new Date());
// "16 days to go", "Day 4 of 13", "Trip complete"
function countdown(t) {
  const td = today(), n = daysOf(t).length; if (!n) return null;
  const diff = Math.round((parse(t.start) - parse(td)) / 864e5);
  if (diff > 1) return { text: `<b>${diff}</b> days to go` };
  if (diff === 1) return { text: '<b>Tomorrow!</b>' };
  if (td <= t.end) { const k = Math.round((parse(td) - parse(t.start)) / 864e5) + 1; return { text: `Day <b>${k}</b> of ${n}`, live: true }; }
  return { text: 'Trip complete' };
}
const daysOf = t => { const out = []; if (!t?.start || !t?.end) return out; let d = parse(t.start); const e = parse(t.end); while (d <= e && out.length < 120) { out.push(iso(d)); d.setDate(d.getDate()+1); } return out; };
const fmt = (s, o) => parse(s).toLocaleDateString(undefined, o);
const t12 = s => { if (!s) return ''; const [h,m] = s.split(':').map(Number); return `${(h%12)||12}${m ? ':'+pad(m) : ''}${h<12?'am':'pm'}`; };
const money = (n, c) => `${c || ''}${Number(n).toLocaleString(undefined, { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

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

// ── Offline: saved copy of the trip, an outbox for changes, downloaded tickets ──
const CACHE_KEY = 'wp.cache.v1', OUT_KEY = 'wp.outbox.v1', TICKET_CACHE = 'wp-tickets-v1', DOC_CACHE = 'wp-docs-v1';
let raw = null, outbox = [], offline = false, savedAt = 0, flushing = false;
let forced = (() => { try { return localStorage.getItem('wp.forceOffline') === '1'; } catch (e) { return false; } })();
try { outbox = JSON.parse(localStorage.getItem(OUT_KEY) || '[]'); } catch (e) {}
const isNetErr = e => !!e && !e.code && /fetch|network|load failed|timed? ?out|offline/i.test(String(e.message || e));
const realFrom = sb.from.bind(sb);
const WRITE = ['insert', 'update', 'upsert', 'delete'];
const runSteps = (table, steps) => steps.reduce((q, [m, a]) => q[m](...a), realFrom(table));
// every sb.from(...) goes through here: reads pass straight through; writes queue if there's no connection
sb.from = table => {
  const steps = [];
  const b = new Proxy({}, { get(_, m) {
    if (m === 'then') return (res, rej) => sendSteps(table, steps).then(res, rej);
    return (...a) => { steps.push([m, a]); return b; };
  } });
  return b;
};
async function sendSteps(table, steps) {
  if (!steps.some(([m]) => WRITE.includes(m))) return runSteps(table, steps);
  if (outbox.length || offline || forced || !navigator.onLine) return queueWrite(table, steps);
  const r = await runSteps(table, steps);
  if (r.error && isNetErr(r.error)) return queueWrite(table, steps);
  return r;
}
function queueWrite(table, steps) {
  const ins = steps.find(([m]) => m === 'insert');
  if (ins && ['items', 'trips', 'bookings', 'trip_lists', 'trip_polls', 'trip_poll_options', 'trip_docs', 'trip_photo_folders'].includes(table)) {       // give new rows their id now, so later edits can find them
    const rows = Array.isArray(ins[1][0]) ? ins[1][0] : [ins[1][0]];
    for (const r of rows) if (!r.id) r.id = crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const v = Math.random() * 16 | 0; return (c === 'x' ? v : (v & 3 | 8)).toString(16); });
  }
  const op = JSON.parse(JSON.stringify({ table, steps }));
  outbox.push(op); saveOutbox(); offline = true;
  applyLocal(op.table, op.steps); if (raw) { writeCache(); applyRaw(false); }
  const payload = ins ? ins[1][0] : (steps.find(([m]) => m === 'update' || m === 'upsert')?.[1][0] || null);
  const single = steps.some(([m]) => m === 'single' || m === 'maybeSingle');
  return Promise.resolve({ data: single ? (Array.isArray(payload) ? payload[0] : payload) : (payload ? [].concat(payload) : null), error: null, queued: true });
}
function saveOutbox() { try { localStorage.setItem(OUT_KEY, JSON.stringify(outbox)); } catch (e) {} netBar(); }
const KEYS = { trip_members: ['trip_id', 'email'], album_seen: ['user_id', 'trip_id'], trip_list_checks: ['item_id', 'email'] };
function applyLocal(table, steps) {
  if (!raw) return;
  const rows = raw[table] = raw[table] || [];
  const eqs = steps.filter(([m]) => m === 'eq').map(([, a]) => a);
  const match = r => eqs.every(([c, v]) => r[c] === v);
  for (const [m, a] of steps) {
    const p = a[0];
    if (m === 'insert') for (const x of [].concat(p)) rows.push({ created_at: new Date().toISOString(), ...x });
    if (m === 'update') rows.filter(match).forEach(r => Object.assign(r, p));
    if (m === 'delete') raw[table] = rows.filter(r => !match(r));
    if (m === 'upsert') for (const x of [].concat(p)) { const k = KEYS[table] || ['id']; const hit = rows.find(r => k.every(c => r[c] === x[c])); hit ? Object.assign(hit, x) : rows.push(x); }
  }
}
async function flush() {
  if (flushing || !outbox.length || forced) return;
  flushing = true; netBar();
  let sent = 0;
  while (outbox.length) {
    const o = outbox[0], r = await runSteps(o.table, o.steps);
    if (r.error && isNetErr(r.error)) { offline = true; break; }
    if (r.error) toast('One change couldn’t be saved: ' + r.error.message);
    outbox.shift(); saveOutbox(); sent++;
  }
  flushing = false;
  if (!outbox.length) { offline = false; if (sent) toast(`Back online · ${sent} change${sent == 1 ? '' : 's'} synced`); reload(); }
  netBar();
}
window.addEventListener('online', () => { if (forced) return netBar(); offline = false; netBar(); flush(); reload(); });
window.addEventListener('offline', () => { offline = true; netBar(); });
setInterval(() => { if (outbox.length && navigator.onLine) flush(); }, 20000);
function writeCache() { try { localStorage.setItem(CACHE_KEY, JSON.stringify({ me, raw, savedAt })); } catch (e) {} }
function readCache() { try { const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); return c && (!me || c.me?.id === me.id) ? c : null; } catch (e) { return null; } }
function netState() {
  if (forced) return 'forced';
  if (offline || !navigator.onLine) return 'off';
  if (outbox.length || flushing) return 'sync';
  return 'on';
}
function netBar() {
  const bar = $('#netbar'), pill = $('#netPill'); if (!bar) return;
  const n = outbox.length, st = netState(), time = savedAt ? new Date(savedAt).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : '';
  const waiting = n ? ` · ${n} change${n == 1 ? '' : 's'} will sync when you’re back online` : ' · changes you make will sync later';
  if (st === 'forced') { bar.hidden = false; bar.className = 'netbar off'; bar.innerHTML = `Offline mode is on · using your saved copy${time ? ' from ' + esc(time) : ''}${n ? ` · ${n} change${n == 1 ? '' : 's'} waiting` : ''} · <button class="barbtn" id="barOn">Go online</button>`; $('#barOn').onclick = () => setForced(false); }
  else if (st === 'off') { bar.hidden = false; bar.className = 'netbar off'; bar.textContent = `No connection · showing your saved copy${time ? ' from ' + time : ''}${waiting}`; }
  else if (st === 'sync') { bar.hidden = false; bar.className = 'netbar sync'; bar.textContent = `Syncing ${n} change${n == 1 ? '' : 's'}…`; }
  else bar.hidden = true;
  if (pill) {
    pill.hidden = !me; pill.dataset.st = st;
    pill.querySelector('.lbl').textContent = { forced: 'Offline mode', off: 'Offline', sync: `Syncing ${n}`, on: 'Online' }[st];
    pill.setAttribute('aria-label', 'Connection: ' + pill.querySelector('.lbl').textContent + '. Open offline settings');
  }
  if ($('#netScrim')?.classList.contains('open')) renderNet();
}
async function setForced(on) {
  forced = on; try { localStorage.setItem('wp.forceOffline', on ? '1' : '0'); } catch (e) {}
  if (on) { offline = true; if (channel) { sb.removeChannel(channel); channel = null; } toast('Offline mode on · Waypoint won’t use any data'); netBar(); render(); }
  else { offline = !navigator.onLine; netBar(); if (navigator.onLine) { toast('Back online'); await flush(); reload(); subscribe(); } else toast('Offline mode off · waiting for a connection'); }
}
async function offlineCounts() {
  const files = bookings.flatMap(b => b.files.map(f => f.path)), dfiles = docs.flatMap(d => d.files.map(f => f.path));
  let tickets = 0, media = 0, dsaved = 0;
  if ('caches' in window) {
    const c = await caches.open(TICKET_CACHE); for (const p of files) if (await c.match(ticketKey(p))) tickets++;
    for (const u of mediaUrls()) if (await caches.match(u)) media++;
    const dc = await caches.open(DOC_CACHE); for (const p of dfiles) if (await dc.match(docKey(p))) dsaved++;
  }
  return { tickets, ticketsAll: files.length, media, mediaAll: mediaUrls().length, docs: dsaved, docsAll: dfiles.length };
}
function mediaUrls() {
  const t = cur(), list = items.filter(i => i.trip === t?.id && i.photo).map(i => photoUrl(i.photo));
  for (const p of profiles) if (p.avatar_path) list.push(avatarUrl(p.avatar_path));
  return [...new Set(list.filter(Boolean))];
}
async function renderNet() {
  const st = netState(), box = $('#netBody'), n = outbox.length;
  const head = { forced: ['Offline mode is on', 'Waypoint is using only what’s saved on this device and won’t use any data. Changes you make wait here until you go online.'],
    off: ['No connection', 'You’re seeing the copy saved on this device. Changes you make will sync automatically when you’re back online.'],
    sync: ['Syncing', 'Sending the changes you made while offline…'],
    on: ['Online', 'Everything is live and synced across everyone’s devices. A copy is kept on this device for when you lose signal.'] }[st];
  const time = savedAt ? new Date(savedAt).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'not yet';
  box.innerHTML = `<div class="nethead" data-st="${st}"><span class="ndot"></span><div><b>${head[0]}</b><p>${head[1]}</p></div></div>
    <label class="switch"><input type="checkbox" id="forceSw"${forced ? ' checked' : ''}><span class="sl"></span><span><b>Offline mode</b><em>Use only what’s saved on this phone. Handy abroad to avoid roaming data.</em></span></label>
    <div class="netlist">
      <div><span>Trip details saved</span><b>${esc(time)}</b></div>
      <div><span>Tickets &amp; QR codes downloaded</span><b id="nTk">…</b></div>
      <div><span>Travel documents downloaded</span><b id="nDc">…</b></div>
      <div><span>Plan photos &amp; profile pictures saved</span><b id="nMd">…</b></div>
      <div><span>Changes waiting to sync</span><b>${n}</b></div>
    </div>
    <div class="acts">${navigator.onLine && !forced ? '<button class="primary" type="button" id="dlAll">Download everything now</button>' : ''}${n && navigator.onLine && !forced ? '<button class="ghost" type="button" id="syncNow">Sync now</button>' : ''}<button class="ghost" type="button" data-close>Close</button></div>
    <p class="tag" style="white-space:normal;margin:0">Still needs a connection: uploading photos, tickets or documents, album photos you haven’t opened, and parts of the map you haven’t viewed.</p>`;
  box.querySelector('[data-close]').onclick = closeSheets;
  $('#forceSw').onchange = e => setForced(e.target.checked);
  const sn = $('#syncNow'); if (sn) sn.onclick = () => flush();
  const dl = $('#dlAll'); if (dl) dl.onclick = async () => {
    dl.disabled = true; dl.textContent = 'Downloading…';
    await cacheTickets(); await cacheDocs();
    for (const u of mediaUrls()) { try { await fetch(u, { mode: 'no-cors' }); } catch (e) {} }   // the service worker saves these as they load
    await new Promise(r => setTimeout(r, 400));
    dl.textContent = 'All set'; toast('Everything is saved for offline'); renderNet();
  };
  const c = await offlineCounts();
  const tk = $('#nTk'), md = $('#nMd'); if (!tk) return;
  tk.textContent = c.ticketsAll ? `${c.tickets} of ${c.ticketsAll}${c.tickets === c.ticketsAll ? ' ✓' : ''}` : 'none yet'; tk.classList.toggle('ok', c.ticketsAll > 0 && c.tickets === c.ticketsAll);
  const dcx = $('#nDc'); if (dcx) { dcx.textContent = c.docsAll ? `${c.docs} of ${c.docsAll}${c.docs === c.docsAll ? ' ✓' : ''}` : 'none yet'; dcx.classList.toggle('ok', c.docsAll > 0 && c.docs === c.docsAll); }
  md.textContent = c.mediaAll ? `${c.media} of ${c.mediaAll}${c.media === c.mediaAll ? ' ✓' : ''}` : 'none yet'; md.classList.toggle('ok', c.mediaAll > 0 && c.media === c.mediaAll);
}
// Tickets: download every booking's files to this device so they open with no signal
const ticketKey = p => location.origin + '/__tickets/' + encodeURIComponent(p);
async function cacheTickets() {
  if (!('caches' in window) || !navigator.onLine) return;
  try {
    const c = await caches.open(TICKET_CACHE), want = bookings.flatMap(b => b.files.map(f => f.path));
    const have = new Set((await c.keys()).map(r => r.url));
    for (const r of await c.keys()) if (!want.some(p => ticketKey(p) === r.url)) c.delete(r);   // tidy deleted tickets
    const missing = want.filter(p => !have.has(ticketKey(p)));
    if (!missing.length) return;
    const urls = await signUrls(missing);
    for (const p of missing) { if (!urls[p]) continue; const res = await fetch(urls[p]); if (res.ok) await c.put(ticketKey(p), res); }
  } catch (e) { console.warn('ticket download', e); }
}
async function ticketLocal(paths) {          // object URLs for downloaded tickets; falls back to signed links
  const out = {};
  if ('caches' in window) { const c = await caches.open(TICKET_CACHE); for (const p of paths) { const r = await c.match(ticketKey(p)); if (r) out[p] = URL.createObjectURL(await r.blob()); } }
  const rest = paths.filter(p => !out[p]);
  if (rest.length && navigator.onLine) Object.assign(out, await signUrls(rest));
  return out;
}
// ── Travel documents (private bucket "docs": <trip id>/<document id>/<file>) ──
// Every document you can see is downloaded to this device, so passports and insurance open with no signal.
let docs = [], docsReady = false, docView = null, docEditing = null, docFiles = [], docNew = [];
const DOC_KINDS = { passport: ['Passport', '🛂'], visa: ['Visa / ETA / ESTA', '🎫'], id: ['ID or driving licence', '🪪'], insurance: ['Travel insurance', '🛡️'], health: ['Health / vaccination', '💊'], booking: ['Booking confirmation', '🧾'], other: ['Other', '📄'] };
const docRow = r => ({ id: r.id, trip: r.trip_id, owner: r.owner, kind: DOC_KINDS[r.kind] ? r.kind : 'other', title: r.title, person: r.person || '', expires: r.expires || '', notes: r.notes || '', private: !!r.private, files: Array.isArray(r.files) ? r.files : [], created: r.created_at || '' });
const docKey = p => location.origin + '/__docs/' + encodeURIComponent(p);
async function cacheDocs() {
  if (!('caches' in window) || !navigator.onLine || !docsReady) return;
  try {
    const c = await caches.open(DOC_CACHE), want = docs.flatMap(d => d.files.map(f => f.path));
    const keys = await c.keys(), have = new Set(keys.map(r => r.url));
    for (const r of keys) if (!want.some(p => docKey(p) === r.url)) c.delete(r);   // removed, or no longer shared with you
    const missing = want.filter(p => !have.has(docKey(p))); if (!missing.length) return;
    const urls = await signUrls(missing, 'docs');
    for (const p of missing) { if (!urls[p]) continue; const res = await fetch(urls[p]); if (res.ok) await c.put(docKey(p), res); }
  } catch (e) { console.warn('document download', e); }
}
async function docLocal(paths) {
  const out = {};
  if ('caches' in window) { const c = await caches.open(DOC_CACHE); for (const p of paths) { const r = await c.match(docKey(p)); if (r) out[p] = URL.createObjectURL(await r.blob()); } }
  const rest = paths.filter(p => !out[p]); if (rest.length && navigator.onLine) Object.assign(out, await signUrls(rest, 'docs'));
  return out;
}
function openDocs(id) { docView = id || null; $('#docsOv').hidden = false; document.body.classList.add('ovopen'); renderDocs(); cacheDocs(); }
function closeDocs() { $('#docsOv').hidden = true; docView = null; if ($('#plansOv').hidden && $('#bookOv').hidden && $('#albumOv').hidden && $('#pollsOv').hidden) document.body.classList.remove('ovopen'); }
$('#docsOv').addEventListener('click', e => { if (e.target.id === 'docsOv' || e.target.closest('[data-closedoc]')) closeDocs(); });
const docWho = d => d.person || (d.owner === me.id ? (me.name || 'You').split(' ')[0] : personName(d.owner).split(' ')[0]);
function docExpiry(d, t) {
  if (!d.expires) return '';
  const left = Math.round((parse(d.expires) - parse(today())) / 864e5), bad = d.expires < t.end, soon = !bad && d.kind === 'passport' && d.expires < addDays(t.end, 183);
  const txt = `Expires ${fmt(d.expires, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  return `<span class="dexp${bad ? ' bad' : soon ? ' warn' : ''}">${bad ? (left < 0 ? '⚠️ Expired · ' : '⚠️ Expires before the trip ends · ') : soon ? '⚠️ Expires within 6 months of the trip: check entry rules · ' : ''}${txt}</span>`;
}
async function renderDocs() {
  const t = cur(), box = $('#docsBody'); if (!t) return closeDocs();
  $('#docAdd').hidden = !docsReady;
  if (!docsReady) { $('#docsSub').textContent = ''; box.innerHTML = '<p class="status">Documents need a quick database update before they can be used.</p>'; return; }
  const list = docs.filter(d => d.trip === t.id).sort((a, b) => docWho(a).localeCompare(docWho(b)) || Object.keys(DOC_KINDS).indexOf(a.kind) - Object.keys(DOC_KINDS).indexOf(b.kind) || a.title.localeCompare(b.title));
  const d = docView && list.find(x => x.id === docView);
  if (d) {                                           // ── one document, full size
    const mine = d.owner === me.id;
    $('#docsSub').textContent = `${DOC_KINDS[d.kind][0]} · ${docWho(d)}${d.private ? ' · only you can see this' : ' · shared with the trip'}`;
    box.innerHTML = `<div class="bkone"><button class="link" id="docBack">← All documents</button>
      <h3 class="dtitle2">${DOC_KINDS[d.kind][1]} ${esc(d.title)}</h3>${docExpiry(d, t)}
      ${d.notes ? `<p class="bknotes">${esc(d.notes)}</p>` : ''}
      <div class="bkfiles">${d.files.length ? d.files.map((f, k) => /pdf/i.test(f.type)
        ? `<div class="bkpdf"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS.note}</svg><span>${esc(f.name || 'Document.pdf')}</span><a class="primary btnlink" target="_blank" rel="noopener" data-open="${esc(f.path)}">Open PDF</a></div>`
        : `<img alt="${esc(d.title)}, page ${k + 1}" data-img="${esc(f.path)}" class="docimg">`).join('') : '<p class="tag">No pages added yet.</p>'}</div>
      <p class="tag" style="white-space:normal">${navigator.onLine ? 'Saved on this device, so it opens without a connection.' : 'You’re offline. This is the copy saved on this device.'} Tap a page to zoom.</p>
      ${mine ? `<div class="acts"><button class="ghost" id="docEdit">Edit</button></div>` : `<p class="tag">Added by ${esc(personName(d.owner))}</p>`}</div>`;
    $('#docBack').onclick = () => { docView = null; renderDocs(); };
    const ed = $('#docEdit'); if (ed) ed.onclick = () => openDocForm(d);
    const urls = await docLocal(d.files.map(f => f.path));
    if (!navigator.onLine && d.files.some(f => !urls[f.path])) toast('Some pages weren’t downloaded before you went offline');
    box.querySelectorAll('[data-img]').forEach(img => { img.src = urls[img.dataset.img] || ''; img.onclick = () => img.classList.toggle('zoom'); });
    box.querySelectorAll('[data-open]').forEach(a => { a.href = urls[a.dataset.open] || '#'; });
    return;
  }
  docView = null;
  const mineN = list.filter(x => x.owner === me.id && x.private).length;
  $('#docsSub').textContent = list.length ? `${list.length} document${list.length == 1 ? '' : 's'} · saved on this device for offline use` : 'Passports, visas, insurance… saved for offline use';
  const groups = [...new Set(list.map(docWho))];
  box.innerHTML = list.length ? groups.map(g => `<h3 class="dgroup">${esc(g)}</h3><div class="docgrid">${list.filter(x => docWho(x) === g).map(x => `<button class="doccard" data-doc="${esc(x.id)}">
      <span class="dic" aria-hidden="true">${DOC_KINDS[x.kind][1]}</span>
      <span class="dtx"><b>${esc(x.title)}</b><em>${DOC_KINDS[x.kind][0]} · ${x.files.length} page${x.files.length == 1 ? '' : 's'}</em>${docExpiry(x, t)}</span>
      ${x.private ? '<span class="dlock" title="Only you can see this" aria-label="Private">🔒</span>' : ''}</button>`).join('')}</div>`).join('')
      + `<p class="tag" style="white-space:normal;margin-top:14px">🔒 documents are only visible to the person who added them. Everything here is downloaded to this device so it opens offline, and removed from it when you sign out.</p>`
    : `<div class="empty"><strong>Keep your travel documents handy</strong>Snap your passport, ESTA/ETA, insurance and anything else you might need at the border. They’re saved on your phone so they open with no signal.${mineN ? '' : ''}<div class="acts" style="justify-content:center;margin-top:14px"><button class="primary" id="docFirst">+ Add a document</button></div></div>`;
  box.querySelectorAll('[data-doc]').forEach(b => b.onclick = () => { docView = b.dataset.doc; renderDocs(); });
  const fst = $('#docFirst'); if (fst) fst.onclick = () => openDocForm(null);
}
$('#docAdd').onclick = () => openDocForm(null);
function openDocForm(d) {
  const t = cur(), f = $('#docForm'); docEditing = d; docFiles = d ? [...d.files] : []; docNew = [];
  $('#docH').textContent = d ? 'Edit document' : 'Add a document';
  f.kind.innerHTML = Object.entries(DOC_KINDS).map(([k, [l, e]]) => `<option value="${k}">${e} ${l}</option>`).join('');
  const names = [...new Set([(me.name || '').split(' ')[0] || 'Me', ...passengers(t).map(x => (x.name || x.email.split('@')[0]).split(' ')[0])])].filter(Boolean);
  f.person.innerHTML = names.map((n, k) => `<option value="${k === 0 ? '' : esc(n)}">${k === 0 ? `${esc(n)} (me)` : esc(n)}</option>`).join('') + '<option value="Everyone">Everyone / group</option>';
  f.kind.value = d?.kind || 'passport'; f.person.value = d?.person || ''; f.title.value = d?.title || ''; f.expires.value = d?.expires || ''; f.notes.value = d?.notes || ''; f.ref.value = '';
  const priv = d ? d.private : true; f.vis.value = priv ? 'private' : 'trip'; f.querySelectorAll('.pm2').forEach(l => l.classList.toggle('on', l.querySelector('input').checked));
  f.title.dataset.auto = d ? '' : '1'; if (!d) autoDocTitle();
  $('#delDoc').hidden = !d; renderDocFiles(); openSheet('#docScrim');
}
function autoDocTitle() { const f = $('#docForm'); if (f.title.dataset.auto !== '1') return; const who = f.person.value || (me.name || '').split(' ')[0]; const k = DOC_KINDS[f.kind.value][0].split(' / ')[0].split(' or ')[0]; f.title.value = who && who !== 'Everyone' ? `${who}’s ${k.toLowerCase()}` : k; }
$('#docForm').kind.onchange = () => { autoDocTitle(); const f = $('#docForm'); if (!docEditing) { f.vis.value = ['passport', 'id', 'visa', 'health'].includes(f.kind.value) ? 'private' : 'trip'; f.querySelectorAll('.pm2').forEach(l => l.classList.toggle('on', l.querySelector('input').checked)); } };
$('#docForm').person.onchange = autoDocTitle;
$('#docForm').title.oninput = e => { e.target.dataset.auto = ''; };
$('#docForm').querySelectorAll('[name=vis]').forEach(r => r.onchange = () => $('#docForm').querySelectorAll('.pm2').forEach(l => l.classList.toggle('on', l.querySelector('input').checked)));
function renderDocFiles() {
  $('#docFileList').innerHTML = [...docFiles.map((f, k) => `<div class="bfile"><span>${/pdf/i.test(f.type) ? 'PDF' : 'Photo'} · ${esc(f.name || 'page ' + (k + 1))}</span><button type="button" class="ghost sm" data-rmf="${k}">Remove</button></div>`),
    ...docNew.map((f, k) => `<div class="bfile new"><span>${/pdf/i.test(f.type) ? 'PDF' : 'Photo'} · ${esc(f.name || 'Camera photo')} <em>(uploads when you save)</em></span><button type="button" class="ghost sm" data-rmn="${k}">Remove</button></div>`)].join('') || '<p class="tag" style="margin:0">No pages yet. Add the photo page, or both sides of a card.</p>';
  $('#docFileList').querySelectorAll('[data-rmf]').forEach(x => x.onclick = () => { docFiles.splice(+x.dataset.rmf, 1); renderDocFiles(); });
  $('#docFileList').querySelectorAll('[data-rmn]').forEach(x => x.onclick = () => { docNew.splice(+x.dataset.rmn, 1); renderDocFiles(); });
}
for (const id of ['#docFileIn', '#docCamIn']) $(id).onchange = e => {
  for (const f of e.target.files) { if (!/^image\/|pdf$/i.test(f.type)) { toast(f.name + ' isn’t a photo or PDF'); continue; } if (f.size > 20e6) { toast(f.name + ' is over 20 MB'); continue; } docNew.push(f); }
  e.target.value = ''; renderDocFiles();
};
$('#docForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, t = cur(), was = docEditing;
  const ref = f.ref.value.trim(), notes = [ref ? `Ref: ${ref}` : '', f.notes.value.trim()].filter(Boolean).join('\n');
  const row = { trip_id: t.id, kind: f.kind.value, title: f.title.value.trim(), person: f.person.value || null, expires: f.expires.value || null, notes: notes || null, private: f.vis.value === 'private' };
  if (!row.title) return;
  if (!docFiles.length && !docNew.length) return toast('Add a photo or PDF of the document');
  const btn = f.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = docNew.length ? 'Uploading…' : 'Saving…';
  try {
    const id = was?.id || uuid();
    if (!was) { const r = await sb.from('trip_docs').insert({ id, ...row, owner: me.id, files: [] }); if (r.error) throw r.error; }
    const files = [...docFiles];
    for (const file of docNew) {
      const pdf = /pdf$/i.test(file.type), blob = pdf ? file : (file.size > 2.5e6 ? await shrinkImage(file, 2600) : file);   // keep text readable
      const ext = pdf ? 'pdf' : blob.type === 'image/jpeg' ? 'jpg' : ((file.name || 'x.jpg').split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `${t.id}/${id}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.${ext}`;
      const up = await sb.storage.from('docs').upload(path, blob, { contentType: pdf ? 'application/pdf' : blob.type || 'image/jpeg' });
      if (up.error) throw up.error;
      files.push({ path, name: (file.name || 'Camera photo').slice(0, 80), type: pdf ? 'application/pdf' : 'image' });
    }
    const gone = (was?.files || []).filter(x => !files.some(y => y.path === x.path)).map(x => x.path);
    const { error } = await sb.from('trip_docs').update({ ...row, files }).eq('id', id);
    if (error) throw error;
    if (gone.length) sb.storage.from('docs').remove(gone);
    const saved = docRow({ id, ...row, owner: was?.owner || me.id, files, created_at: was?.created || new Date().toISOString() });
    docs = [...docs.filter(x => x.id !== id), saved];             // show it now; the full refresh follows
    closeSheets(); toast(was ? 'Document saved' : 'Document added and saved for offline'); docView = id; reload(); cacheDocs();
    if ($('#docsOv').hidden) openDocs(id); else renderDocs();
  } catch (err) { fail(err); } finally { btn.disabled = false; btn.textContent = 'Save'; }
};
$('#delDoc').onclick = async () => {
  const d = docEditing, btn = $('#delDoc'); if (!d) return;
  if (btn.dataset.sure !== '1') { btn.dataset.sure = '1'; btn.textContent = 'Tap again to delete'; setTimeout(() => { btn.dataset.sure = ''; btn.textContent = 'Delete'; }, 4000); return; }
  btn.dataset.sure = ''; btn.textContent = 'Delete'; closeSheets();
  const { error } = await sb.from('trip_docs').delete().eq('id', d.id);
  if (error) return fail(error);
  if (d.files.length) sb.storage.from('docs').remove(d.files.map(x => x.path));
  docs = docs.filter(x => x.id !== d.id); docView = null; toast('Document deleted'); render(); cacheDocs();
};
$('#netPill').onclick = () => { openSheet('#netScrim'); renderNet(); };
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});

// ── State ──────────────────────────────────────────────────────────
let me = null, trips = [], items = [], members = [], profiles = [], bookings = [], loaded = false;
let openArchived = false;
let curId = null, view = null, editing = null, undoFn = null, channel = null;
try { curId = localStorage.getItem('wp.trip'); } catch (e) {}
// a tapped notification opens the app at /?trip=<id>&open=votes|album
let deepOpen = null;
{ const q = new URLSearchParams(location.search); if (q.get('trip')) { curId = q.get('trip'); openArchived = true; deepOpen = q.get('open'); history.replaceState(null, '', location.pathname); } }
function runDeepOpen() { if (!deepOpen || !cur()) return; const o = deepOpen; deepOpen = null; if (o === 'votes') openPolls(); else if (o === 'album') openAlbum(); }

const tripRow = r => ({ id:r.id, owner:r.owner, name:r.name, place:r.place||'', start:r.start_date, end:r.end_date, cur:r.cur||'', titles:r.day_titles||{}, styles:r.type_styles||{}, lodging:Array.isArray(r.lodging) ? r.lodging : null, archived:r.archived_at || null, pass:r.pass_name || '', cover:r.cover_path || '' });
// what still needs sorting at the door: pay there, show the sightseeing pass, or already paid
// 'free' is already a page class (free days), so the chip uses its own name
const payCls = k => k === 'free' ? 'nofee' : k;
const PAY = { due: 'Pay on arrival', pass: 'Use pass', paid: 'Paid', free: 'Nothing needed' };
const payLabel = (k, t = cur()) => k === 'pass' ? (t?.pass ? 'Use ' + t.pass : 'Use pass') : PAY[k] || '';
const PAYIC = { due: '<path d="M15 6.5A4 4 0 0 0 9 9v9M7 13h6M6.5 18H16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>', pass: '<rect x="3" y="6" width="18" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 10.5h6M7 13.5h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>', paid: '<path d="M5.5 12.5l4 4 9-9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>', free: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.5 12h7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>', clear: '<path d="M7 7l10 10M17 7L7 17" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>', none: '<path d="M15 6.5A4 4 0 0 0 9 9v9M7 13h6M6.5 18H16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' };
const ppText = (i, t = cur()) => i.pay === 'due' && parseFloat(i.pp) ? `${money(parseFloat(i.pp), t?.cur)} per person` : '';
const payText = i => payLabel(i.pay) + (ppText(i) ? ' · ' + ppText(i) : '');
const payChip = (i, w) => i.pay ? `<span class="paytag ${payCls(i.pay)}"${w ? ` data-pay="${esc(i.id)}" role="button" tabindex="0" aria-label="${esc(payText(i))}: change"` : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${PAYIC[i.pay]}</svg>${esc(payLabel(i.pay))}${ppText(i) ? ` <b>· ${esc(ppText(i))}</b>` : ''}</span>` : (w ? `<span class="paytag none" data-pay="${esc(i.id)}" role="button" tabindex="0" aria-label="Mark payment or pass for ${esc(i.title)}" title="Pay or pass?"><svg viewBox="0 0 24 24" aria-hidden="true">${PAYIC.none}</svg>Pay / pass</span>` : '');
const payBadge = i => i.pay ? `<span class="pbadge ${payCls(i.pay)}" title="${esc(payText(i))}" aria-label="${esc(payText(i))}"><svg viewBox="0 0 24 24" aria-hidden="true">${PAYIC[i.pay]}</svg></span>` : '';
const itemRow = r => ({ id:r.id, trip:r.trip_id, type:r.type, title:r.title, day:r.day||'', start:r.start_time||'', end:r.end_time||'', place:r.place||'', conf:r.conf||'', cost:r.cost ?? '', link:r.link||'', notes:r.notes||'', done:!!r.done, created:r.created_at, pos:r.pos, lat:r.lat ?? null, lng:r.lng ?? null, photo:r.photo_path || '', pay:PAY[r.pay] ? r.pay : '', pp:r.pay_pp ?? '' });
const itemToRow = i => ({ trip_id:i.trip, type:i.type, title:i.title, day:i.day||null, start_time:i.start||null, end_time:i.end||null, place:i.place||null, conf:i.conf||null, cost:i.cost === '' || i.cost == null ? null : Number(i.cost), link:i.link||null, notes:i.notes||null, done:!!i.done, pos:i.pos ?? null, lat:i.lat ?? null, lng:i.lng ?? null, photo_path:i.photo || null, ...(i.pay || i.payWas ? { pay: i.pay || null } : {}), ...(i.pp !== '' && i.pp != null || i.ppWas ? { pay_pp: i.pp === '' || i.pp == null ? null : Number(i.pp) } : {}) });

const cur = () => trips.find(t => t.id === curId) || null;
const isOwner = t => !!t && t.owner === me?.id;
const canEdit = t => !!t && (isOwner(t) || members.some(m => m.trip_id === t.id && m.email === me?.email && m.role === 'editor'));
// can tick plans off as done: editors, plus passengers given "Can check off"
const canCheck = t => canEdit(t) || (!!t && members.some(m => m.trip_id === t.id && m.email === me?.email && m.role === 'checker'));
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

function toast(msg, undo, label = 'Undo', ms) {
  $('#toastT').textContent = msg; undoFn = undo || null; $('#toastU').hidden = !undo; $('#toastU').textContent = label;
  $('#toast').classList.add('on'); clearTimeout(toast.t);
  toast.t = setTimeout(() => $('#toast').classList.remove('on'), ms || (undo ? 6000 : 2600));
}
$('#toastU').onclick = () => { $('#toast').classList.remove('on'); if (undoFn) undoFn(); };
const fail = err => { console.error(err); toast(isNetErr(err) || !navigator.onLine ? 'You’re offline. That needs a connection; try again when you’re back online.' : 'Couldn’t save: ' + (err?.message || 'check your connection')); };

// ── Data ───────────────────────────────────────────────────────────
async function load() {
  if (forced && useCache()) return;
  const T = ['trips', 'items', 'trip_members', 'profiles', 'bookings', 'trip_photos', 'album_seen', 'trip_lists', 'trip_list_checks', 'trip_polls', 'trip_poll_options', 'trip_poll_votes', 'trip_docs', 'trip_photo_folders'];
  const rs = await Promise.all(T.map(t => sb.from(t).select('*')));
  const err = rs.slice(0, 4).find(r => r.error)?.error;
  if (err) {
    if ((isNetErr(err) || !navigator.onLine) && useCache()) return;
    sync.textContent = 'Couldn’t load trips: ' + err.message;
    if (!loaded) { $('#fab').hidden = true; app.innerHTML = '<p class="status">Couldn’t load your trips. Pull to refresh or try again shortly.</p>'; }
    return;
  }
  const fresh = {}; T.forEach((t, k) => { fresh[t] = rs[k].error ? null : rs[k].data; });
  listsReady = !!fresh.trip_lists && !!fresh.trip_list_checks; bookingsReady = !!fresh.bookings; pollsReady = !!fresh.trip_polls && !!fresh.trip_poll_votes; docsReady = !!fresh.trip_docs; albumReady = !!fresh.trip_photos; seenDb = !!fresh.album_seen;
  for (const t of T) fresh[t] = fresh[t] || [];
  raw = fresh;
  for (const o of outbox) applyLocal(o.table, o.steps);          // keep changes that haven't synced yet
  if (!outbox.length) offline = false;
  savedAt = Date.now(); writeCache();
  applyRaw(true);
  if (outbox.length) flush();
  cacheTickets(); cacheDocs();
}
function useCache() {
  const c = readCache(); if (!c?.raw) return false;
  raw = c.raw; savedAt = c.savedAt; offline = true;
  bookingsReady = true; albumReady = true; listsReady = true; pollsReady = !!raw.trip_polls; docsReady = !!raw.trip_docs;
  for (const o of outbox) applyLocal(o.table, o.steps);
  applyRaw(false); return true;
}
function applyRaw(announce) {
  const before = new Set(album.map(p => p.id)), firstLoad = !albumLoaded;
  trips = raw.trips.map(tripRow); items = raw.items.map(itemRow); members = raw.trip_members; profiles = raw.profiles;
  bookings = raw.bookings.map(bookRow); album = raw.trip_photos; albumLoaded = true; lists = raw.trip_lists || []; listChecks = raw.trip_list_checks || []; polls = raw.trip_polls || []; pollOpts = raw.trip_poll_options || []; votes = raw.trip_poll_votes || []; docs = (raw.trip_docs || []).map(docRow); folders = raw.trip_photo_folders || [];
  for (const r of raw.album_seen) if (String(r.seen_at) > (albumSeen[r.trip_id] || '')) albumSeen[r.trip_id] = r.seen_at;
  if (announce && !firstLoad) announcePhotos(album.filter(p => !before.has(p.id) && p.user_id !== me.id));
  loaded = true; render(); netBar(); runDeepOpen();
  if ($('#paxScrim').classList.contains('open') && editing?.id && !$('#shareBox').contains(document.activeElement) && !$('#inviteBox')) renderShare(trips.find(x => x.id === editing.id));
}
let reloadT; const reload = () => { clearTimeout(reloadT); reloadT = setTimeout(load, 250); };

function subscribe() {
  if (forced) return;
  if (channel) sb.removeChannel(channel);
  channel = sb.channel('waypoint-sync');
  for (const table of ['trips','items','trip_members','profiles','bookings','trip_photos','album_seen','trip_lists','trip_list_checks','trip_polls','trip_poll_options','trip_poll_votes','trip_docs','trip_photo_folders'])
    channel.on('postgres_changes', { event:'*', schema:'public', table }, reload);
  channel.subscribe(status => {
    sync.textContent = status === 'SUBSCRIBED' ? 'Synced across your devices' : status === 'CLOSED' ? '' : 'Reconnecting…';
    if (status === 'SUBSCRIBED') reload();
  });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && me) reload(); });

// ── Auth: email + password accounts, with the passenger's name ─────
function showSignIn(mode = 'in', note = '') {
  ['#fab','#tripSel','#newTrip','#acct','#vsw','#netPill'].forEach(s => $(s).hidden = true);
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
  ['#fab','#tripSel','#newTrip','#vsw'].forEach(s => $(s).hidden = true);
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
function setAcct() {
  const a = $('#acct'), u = avatarUrl(me.avatar);
  a.hidden = false; netBar(); a.textContent = u ? '' : initials(me.name || me.email); a.style.setProperty('--h', hue(me.email));
  a.style.backgroundImage = u ? `url("${u}")` : ''; a.classList.toggle('img', !!u);
}

async function handleSession(session) {
  if (!session) {
    if (!navigator.onLine) { const c = readCache(); if (c?.me) { me = c.me; setAcct(); useCache(); return; } }
    me = null; trips = []; items = []; members = []; profiles = []; loaded = false;
    if (channel) { sb.removeChannel(channel); channel = null; }
    showSignIn(); return;
  }
  if (me && me.id === session.user.id) return;
  me = { id: session.user.id, email: (session.user.email || '').toLowerCase(), name: '' };
  app.innerHTML = '<p class="status">Loading your trips…</p>';
  const { data: prof, error: pErr } = await sb.from('profiles').select('*').eq('id', me.id).maybeSingle();
  if (pErr && isNetErr(pErr)) { const c = readCache(); me.name = c?.me?.name || me.email; me.avatar = c?.me?.avatar || ''; setAcct(); await load(); subscribe(); return; }
  me.avatar = prof?.avatar_path || ''; me.visited = Array.isArray(prof?.visited) ? prof.visited : [];
  if (!prof?.full_name) {
    const metaName = session.user.user_metadata?.full_name;
    if (metaName) { await sb.from('profiles').upsert({ id: me.id, full_name: metaName, email: me.email }); me.name = metaName; }
    else { setAcct(); showProfileSetup(); return; }
  } else me.name = prof.full_name;
  setAcct();
  await load(); subscribe(); pushRefresh();
}
// Don't await Supabase calls inside this callback (supabase-js guidance) — defer them.
sb.auth.onAuthStateChange((_event, session) => setTimeout(() => handleSession(session), 0));

// ── Account sheet ──────────────────────────────────────────────────
$('#acct').onclick = () => {
  showAcctAvatar(); renderPush();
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
$('#signOut').onclick = async () => { closeSheets(); await pushOff(true).catch(() => {}); if ('caches' in window) await caches.delete(DOC_CACHE).catch(() => {}); await sb.auth.signOut(); };

// ── Render ─────────────────────────────────────────────────────────
function render() {
  if (!loaded || !me) return;
  if (drag) { drag.pending = true; return; }
  $('#tripSel').hidden = !trips.length; $('#newTrip').hidden = !trips.length;
  $('#vsw').hidden = !trips.length;
  if (!trips.length) {
    $('#fab').hidden = true;
    app.innerHTML = `<section class="welcome"><h1>Where are you headed?</h1><p>Make a trip, then add flights, stays, sights and meals to each day. Trips others share with you will show up here too.</p><button class="primary" id="firstTrip">Plan your first trip</button></section>`;
    $('#firstTrip').onclick = () => openTrip();
    return;
  }
  const active = trips.filter(x => !x.archived);
  if (!cur() || (cur().archived && !openArchived && active.length)) {
    const td0 = today(), pick = [...active].sort((a, b) => (a.end < td0) - (b.end < td0) || (a.start || '').localeCompare(b.start || ''))[0] || [...trips].sort((a, b) => (b.start || '').localeCompare(a.start || ''))[0];
    curId = pick.id; view = null;
  }
  try { localStorage.setItem('wp.trip', curId); } catch (e) {}
  const t = cur(), w = canEdit(t), days = daysOf(t), its = items.filter(i => i.trip === curId), td = today();
  { const act = trips.filter(x => !x.archived).sort((a, b) => (a.start || '').localeCompare(b.start || '')), arc = trips.filter(x => x.archived).sort((a, b) => (b.start || '').localeCompare(a.start || ''));
    const opt = x => `<option value="${esc(x.id)}"${x.id === curId ? ' selected' : ''}>${esc(x.name)}</option>`;
    $('#tripSel').innerHTML = act.map(opt).join('') + (arc.length ? `<optgroup label="Archived">${arc.map(opt).join('')}</optgroup>` : '') + '<option disabled>──────────</option><option value="__travels">My travels (globe)…</option><option value="__new">+ New trip…</option>'; }
  if (!view || (view !== 'all' && view !== 'ideas' && view !== 'map' && view !== 'cal' && view !== 'today' && !days.includes(view))) view = days.includes(td) ? 'today' : 'all';
  $('#fab').hidden = !w;
  document.body.classList.toggle('calmode', view === 'cal'); document.body.classList.toggle('mapmode', view === 'map');
  const focus = view === 'cal' || view === 'today' || view === 'map';   // full-width views: no trip header or day sidebar
  $('#vsw').querySelectorAll('[data-vw]').forEach(b => { const on = b.dataset.vw === (['map', 'cal', 'today'].includes(view) ? view : 'list'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });

  // ── Header stats ──
  let count = { big:'', small:'' };
  if (td < t.start) { const n = Math.round((parse(t.start) - parse(td)) / 864e5); count = { big:n, small:`day${n == 1 ? '' : 's'} to go` }; }
  else if (td <= t.end) count = { big:`Day ${days.indexOf(td)+1}`, small:`of ${days.length}` };
  else count = { big:'Done', small:'trip complete' };
  const cost = its.reduce((s, i) => s + (parseFloat(i.cost) || 0), 0);
  const sched = its.filter(i => i.day).length, ideas = its.filter(i => !i.day).length;
  const shared = members.filter(m => m.trip_id === t.id).length;
  const role = isOwner(t) ? '' : `<span class="badge">${w ? 'Passenger · can edit' : canCheck(t) ? 'Passenger · can check off' : 'Passenger · view only'}</span>`;
  const stat = (big, small, cls='') => `<div class="stat${cls}"><b>${esc(big)}</b><span>${esc(small)}</span></div>`;
  const stats = stat(days.length, 'days') + `<button class="stat link-stat" id="statPlans" aria-label="See all ${sched} plans"><b>${sched}</b><span>plans <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button>` + `<button class="stat link-stat${unreadPhotos(t).length ? ' hasnew' : ''}" id="statAlbum" aria-label="Trip photo album${unreadPhotos(t).length ? ', ' + unreadPhotos(t).length + ' new' : ''}">${unreadPhotos(t).length ? `<i class="newbadge">${unreadPhotos(t).length} new</i>` : ''}<b>${album.filter(p => p.trip_id === t.id).length}</b><span>photos <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button>` + `<button class="stat link-stat" id="statBook" aria-label="Bookings and tickets"><b>${bookings.filter(b => b.trip === t.id).length}</b><span>bookings <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button>` + `<button class="stat link-stat" id="statDocs" aria-label="Travel documents"><b>${docs.filter(d => d.trip === t.id).length}</b><span>documents <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button>` + (() => { const pk = lists.filter(x => x.trip_id === t.id && x.list === 'packing' && listFor(x, me.email)), dn = pk.filter(x => isTicked(x, me.email)).length; return `<button class="stat link-stat" id="statLists" aria-label="Packing and to-do lists"><b>${pk.length ? dn + '/' + pk.length : '0'}</b><span>packed <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button>`; })() + (() => { const open = polls.filter(p => p.trip_id === t.id && !p.closed), todo = open.filter(p => !votes.some(v => v.poll_id === p.id && v.user_id === me.id)).length;
    return `<button class="stat link-stat${todo ? ' hasnew' : ''}" id="statVotes" aria-label="Group votes${todo ? `, ${todo} waiting for your vote` : ''}">${todo ? `<i class="newbadge">Vote!</i>` : ''}<b>${open.length}</b><span>${open.length == 1 ? 'vote' : 'votes'} <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button>`; })() + stat(ideas, ideas == 1 ? 'idea' : 'ideas') + (cost ? stat(money(cost, t.cur), 'estimated') : '');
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
  else if (view === 'cal') body = calView(t, days, its, w);
  else if (view === 'today') body = todayView(t, days, its, w);
  else if (view === 'ideas') { const l = its.filter(i => !i.day).sort(byPos); body = `<div class="dhead"><div class="dbadge idea">${iconSvg('note')}</div><div class="dh"><h2>Ideas</h2><p class="dtitle">Not on a day yet. Tap one to schedule it.</p></div></div>` + (l.length ? `<ol class="tl">${l.map(card).join('')}</ol>` : emptyBox('No ideas saved', 'Park places you might visit here, then move them onto a day.', w ? '' : undefined)); }
  else body = dayBlock(view, its.filter(i => i.day === view).sort(byPos), td, false, w);

  const route = `<svg class="route" viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden="true"><path d="M10 140 C 180 10, 420 10, 590 120" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="2 10" stroke-linecap="round"/><circle cx="10" cy="140" r="6" fill="currentColor"/><circle cx="590" cy="120" r="9" fill="none" stroke="currentColor" stroke-width="3"/></svg>`;
  const arcBar = t.archived ? `<div class="arcbar"><span>This trip is archived. It’s hidden from your trip menu but nothing’s been deleted.</span>${w ? '<button class="barbtn" id="unarc">Restore</button>' : ''}<button class="barbtn ghosty" id="arcGlobe">My travels</button></div>` : '';
  const cov = photoUrl(t.cover), cd = countdown(t);
  app.innerHTML = arcBar + (focus ? '' : `<section class="hero${cov ? ' cover' : ''}"${cov ? ` style="--cover:url(&quot;${esc(cov)}&quot;)"` : ''}>${cov ? '' : route}<div class="in hero-in">
      <div class="htxt">${cd ? `<p class="cdown${cd.live ? ' live' : ''}">${cd.text}</p>` : ''}${t.place ? `<p class="where"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c-4 0-7 3-7 7 0 5 7 13 7 13s7-8 7-13c0-4-3-7-7-7z" fill="currentColor"/><circle cx="12" cy="9" r="2.6" fill="var(--hero)"/></svg>${esc(t.place)}</p>` : ''}<h1>${esc(t.name)}</h1>
        <p class="when">${fmt(t.start,{weekday:'short',month:'long',day:'numeric'})} – ${fmt(t.end,{weekday:'short',month:'long',day:'numeric',year:'numeric'})}</p>
        <div class="hacts">${today() >= t.start && items.some(i => i.trip === t.id && i.done) || album.some(p => p.trip_id === t.id) ? `<button class="hbtn wrapbtn" id="openWrap">🎬 ${today() > t.end || t.archived ? 'Trip Wrapped' : 'Wrapped so far'}</button>` : ''}${w ? `<button class="hbtn" id="editTrip"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>Trip settings</button>` : ''}${role}</div>${paxStrip(t)}</div>
      <div class="stats">${stats}</div></div></section>`) + `
    <nav class="days${focus ? ' hide' : ''}" aria-label="Days"><div class="in days-in">${strip}</div></nav>
    <div class="in layout${focus ? ' wide' + (view === 'today' ? ' todaylay' : '') : ''}"><aside class="side" aria-label="Days">${side}</aside><div class="mainc">${body}</div></div>`;

  app.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { view = b.dataset.v; render(); window.scrollTo({top: Math.min(window.scrollY, app.querySelector('.layout').offsetTop - 70)}); });
  app.querySelectorAll('.card').forEach(b => b.onclick = e => { if (e.target.closest('a')) return; const pc = e.target.closest('[data-pay]'); if (pc) { e.stopPropagation(); return openPayMenu(pc); } const tk = e.target.closest('[data-book]'); if (tk) return openBookings(tk.dataset.book); openItem(items.find(i => i.id === b.dataset.id)); });
  app.querySelectorAll('[data-title]').forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); openTitle(b.dataset.title); });
  app.querySelectorAll('details.dtile').forEach(dt => dt.addEventListener('toggle', () => { const o = getOpen(t.id, days, td); dt.open ? o.add(dt.dataset.day) : o.delete(dt.dataset.day); saveOpen(t.id, o); }));
  app.querySelectorAll('[data-mapday]').forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); mapDay = b.dataset.mapday; view = 'map'; render(); window.scrollTo({ top: 0 }); });
  if (view === 'map') initMap(t, days, its);
  if (view === 'cal') initCal(t, days, its, w);
  if (view === 'today') initToday(t);
  wantWeather(t, days, its);
  const ea = $('#expAll'), ca = $('#colAll');
  if (ea) ea.onclick = () => { saveOpen(t.id, new Set(days)); render(); };
  if (ca) ca.onclick = () => { saveOpen(t.id, new Set()); render(); };
  app.querySelectorAll('[data-add]').forEach(b => b.onclick = e => { e.preventDefault(); openItem(null, b.dataset.add); });
  const et = $('#editTrip'); if (et) et.onclick = () => openTrip(t);
  const ua = $('#unarc'); if (ua) ua.onclick = () => setArchived(t, false);
  const ag = $('#arcGlobe'); if (ag) ag.onclick = openGlobe;
  const sp = $('#statPlans'); if (sp) sp.onclick = openPlans;
  const sb2 = $('#statBook'); if (sb2) sb2.onclick = () => openBookings();
  const sd = $('#statDocs'); if (sd) sd.onclick = () => openDocs();
  const ow = $('#openWrap'); if (ow) ow.onclick = () => openWrap(t);
  if (!$('#docsOv').hidden) renderDocs();
  const sa = $('#statAlbum'); if (sa) sa.onclick = openAlbum;
  const sl = $('#statLists'); if (sl) sl.onclick = () => openLists();
  const sv = $('#statVotes'); if (sv) sv.onclick = () => openPolls();
  if (!$('#pollsOv').hidden) renderPolls();
  if (!$('#listsOv').hidden) renderLists();
  if (!$('#albumOv').hidden) renderAlbum();
  if (!$('#bookOv').hidden) renderBookings();
  if (!$('#plansOv').hidden) renderPlans();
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
// ── Lodging: where you sleep each night → home base for each day ──
const HOUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5M10 20v-5h4v5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function lodgingOf(t) {
  if (!t) return [];
  if (Array.isArray(t.lodging) && t.lodging.length) return t.lodging.filter(x => x.from && x.to);
  // until it's set in Trip settings, work it out from "Check in: …" / "Check out: …" plans
  const its = items.filter(i => i.trip === t.id && i.type === 'stay' && i.day);
  return its.filter(i => /^check.?in:?\s*/i.test(i.title)).map(i => {
    const name = i.title.replace(/^check.?in:?\s*/i, '').trim();
    const out = its.find(o => /^check.?out:?\s*/i.test(o.title) && o.title.replace(/^check.?out:?\s*/i, '').trim().toLowerCase() === name.toLowerCase() && o.day > i.day);
    return { id: i.id, name, address: i.place, lat: i.lat, lng: i.lng, from: i.day, to: out?.day || t.end, derived: true };
  });
}
const nightBase = (t, d) => lodgingOf(t).find(x => x.from <= d && d < x.to) || null;         // where you sleep after day d
const morningBase = (t, d) => lodgingOf(t).find(x => x.from < d && d <= x.to) || null;       // where you woke up on day d
const homeShort = h => (h?.name || 'home').replace(/,.*$/, '');
function homeLeg(from, to, dir, home) {
  const km = hav(from, to); if (km < 0.05 || km > 300) return '';
  const walkMin = Math.round(km * 1.3 / 4.8 * 60), how = km <= 2.5 ? `~${Math.max(1, walkMin)} min walk` : km <= 40 ? 'Transit or taxi' : 'Long trip — train or car';
  const url = `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lng}&destination=${to.lat},${to.lng}&travelmode=${km <= 2.5 ? 'walking' : 'transit'}`;
  return `<li class="leg home${km > 2.5 ? ' far' : ''}"><span></span><span class="legline"></span><span class="legtxt">${dir === 'out' ? `From <b>${esc(homeShort(home))}</b>` : `Back to <b>${esc(homeShort(home))}</b>`} · <b>${fmtDist(km)}</b> · ${how} · <a href="${url}" target="_blank" rel="noopener">Directions</a></span></li>`;
}
function timeline(l, d, td) {
  const t = cur(), mb = morningBase(t, d), nb = nightBase(t, d), mapped = l.filter(i => i.lat != null && i.type !== 'flight');
  let html = '', nowDone = d !== td, prev = null;
  const startHome = mb && mb.lat != null ? mb : null, endHome = nb && nb.lat != null ? nb : null;
  const homeRow = (h, word) => `<li class="homeend"><span></span><span class="homeic">${HOUSE}</span><span class="legtxt">${word} at ${esc(homeShort(h))}</span></li>`;
  if (startHome && mapped.length) { html += homeRow(startHome, 'Morning'); if (hav(startHome, mapped[0]) >= 0.05) html += homeLeg(startHome, mapped[0], 'out', startHome); } const n = new Date(), nowT = `${pad(n.getHours())}:${pad(n.getMinutes())}`;
  for (const i of l) {
    const here = i.lat != null && i.lng != null;
    if (here && prev) { const km = hav(prev, i); if (km < 300 && !(prev.type === 'flight' && km > 100)) html += legHtml(prev, i); }
    if (!nowDone && i.start && i.start > nowT) { html += `<li class="now" aria-label="Now"><b>Now</b><i></i></li>`; nowDone = true; }
    html += card(i);
    if (here) prev = i;
  }
  const lastStop = mapped[mapped.length - 1];
  if (endHome && lastStop && !l.slice(l.indexOf(lastStop) + 1).some(i => i.type === 'flight')) { if (hav(endHome, lastStop) >= 0.05) html += homeLeg(lastStop, endHome, 'back', endHome); html += homeRow(endHome, 'Night'); }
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
let mapDay = null, lmap = null, mapState = null, mlOpen = false;
// Leaflet draws the pins; MapLibre draws the clean OpenFreeMap base map underneath (no key needed)
const ML_JS = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl.js', ML_CSS = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl.css', ML_LEAF = 'https://cdn.jsdelivr.net/npm/@maplibre/maplibre-gl-leaflet@0.1.4/leaflet-maplibre-gl.js';
const addCss = href => { if (!document.querySelector(`link[href="${href}"]`)) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); } };
const addJs = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
const hasWebGL = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } };
function loadLeaflet() {
  if (loadLeaflet.p) return loadLeaflet.p;
  addCss('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css');
  const leaf = window.L ? Promise.resolve() : addJs('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js');
  const gl = hasWebGL() ? (addCss(ML_CSS), addJs(ML_JS).catch(() => null)) : Promise.resolve();
  return loadLeaflet.p = leaf.then(async () => { await gl; if (window.maplibregl && !L.maplibreGL) await addJs(ML_LEAF).catch(() => null); });
}
const OFM = 'https://tiles.openfreemap.org/styles/';
const mapStyleKey = () => { try { return localStorage.getItem('wp.mapStyle') === 'detailed' ? 'detailed' : 'clean'; } catch (e) { return 'clean'; } };
const darkUI = () => document.documentElement.dataset.theme === 'dark' || (document.documentElement.dataset.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const osmLayer = () => L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: OSM_ATTR });
function baseLayer(map) {
  if (!(window.maplibregl && L.maplibreGL)) return osmLayer().addTo(map);
  const style = OFM + (mapStyleKey() === 'detailed' ? 'liberty' : darkUI() ? 'dark' : 'positron');
  const lay = L.maplibreGL({ style, attribution: '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">&copy; OpenMapTiles</a> · ' + OSM_ATTR }).addTo(map);
  // if the clean map can't load (offline before it was ever cached, service down), fall back to standard tiles
  let ok = false; const fallback = () => { if (ok || !map._loaded || !map.hasLayer(lay)) return; ok = true; map.removeLayer(lay); osmLayer().addTo(map); };
  try { const gm = lay.getMaplibreMap(); gm.once('load', () => { ok = true; }); gm.on('error', ev => { if (!ok && /style|Failed to fetch|NetworkError/i.test(String(ev?.error?.message || ev?.error || ''))) fallback(); }); } catch (e) {}
  setTimeout(fallback, 9000);
  return lay;
}
// a colour per day, so a day's stops and route read as one
const DAYC = ['#e11d48', '#ea580c', '#ca8a04', '#16a34a', '#0891b2', '#2563eb', '#7c3aed', '#c026d3', '#db2777', '#0d9488', '#4f46e5', '#b45309', '#475569'];
const dayCol = (d, days) => DAYC[Math.max(0, days.indexOf(d)) % DAYC.length];
// open the map on today (during the trip) or the first day with real stops, rather than all 70 pins at once
function defaultMapDay(days, its) {
  const has = d => its.some(i => i.day === d && i.lat != null && i.type !== 'flight'), td = today();
  if (days.includes(td) && has(td)) return td;
  return days.find(d => d >= td && has(d)) || days.find(has) || 'all';
}
function mapView(t, days, its) {
  if (!mapDay || (mapDay !== 'all' && !days.includes(mapDay))) mapDay = defaultMapDay(days, its);
  const all = mapDay === 'all';
  const pins = its.filter(i => i.day && i.lat != null && (all || i.day === mapDay)).sort((a, b) => a.day.localeCompare(b.day) || byPos(a, b));
  const missing = its.filter(i => i.day && i.place && i.lat == null && (all || i.day === mapDay));
  const fchip = (id, label, col) => `<button class="mchip${mapDay === id ? ' on' : ''}" data-mf="${esc(id)}">${col ? `<i style="background:${col}"></i>` : ''}${label}</button>`;
  const filters = days.map(d => its.some(i => i.day === d && i.lat != null) ? fchip(d, fmt(d, {weekday:'short', day:'numeric'}), dayCol(d, days)) : '').join('') + fchip('all', 'Whole trip');
  let num = 0, lastDay = '';
  const list = pins.map(i => { const hdr = all && i.day !== lastDay ? `<p class="mlday"><i style="background:${dayCol(i.day, days)}"></i>${fmt(i.day, {weekday:'long', month:'short', day:'numeric'})}</p>` : ''; if (i.day !== lastDay) { lastDay = i.day; num = 0; } num++;
    return `${hdr}<button class="mrow" data-pin="${esc(i.id)}"><span class="mnum" style="--tc:${dayCol(i.day, days)}">${num}</span><span class="mx"><strong>${esc(i.title)}</strong><em>${i.start ? esc(t12(i.start)) + ' · ' : ''}${esc(ty(tkey(i.type)).label)}</em></span></button>`; }).join('');
  const title = all ? 'Whole trip' : `${fmt(mapDay, {weekday:'long', month:'long', day:'numeric'})}`;
  const sub = !all && cur()?.titles?.[mapDay] ? `<p class="dtitle">${esc(cur().titles[mapDay])}</p>` : `<p class="dtitle">${pins.length} place${pins.length == 1 ? '' : 's'} on the map${all ? ' · pick a day to see its route' : ''}</p>`;
  let total = 0; if (!all) { const mb = morningBase(t, mapDay), nb = nightBase(t, mapDay), g = pins.filter(i => i.type !== 'flight'); const path = [...(mb?.lat != null && g.length ? [mb] : []), ...g, ...(nb?.lat != null && g.length ? [nb] : [])]; for (let k = 1; k < path.length; k++) total += hav(path[k-1], path[k]); }
  const sk = mapStyleKey();
  const legendDays = days.filter(d => its.some(i => i.day === d && i.lat != null));
  return `<div class="dhead mapdh"><div class="dbadge idea map">${'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/></svg>'}</div><div class="dh"><h2>${title}</h2>${sub}</div>${total ? `<span class="dcount">${fmtDist(total)} route</span>` : ''}</div>
    <div class="mfilters">${filters}</div>
    <div class="mapwrap"><div class="mstage"><div id="map" role="region" aria-label="Map of stops"><p class="status" style="padding:20px">Loading map…</p></div>
      <div class="mtools"><div class="mseg" role="group" aria-label="Map style"><button data-ms="clean" class="${sk === 'clean' ? 'on' : ''}" aria-pressed="${sk === 'clean'}">Clean</button><button data-ms="detailed" class="${sk === 'detailed' ? 'on' : ''}" aria-pressed="${sk === 'detailed'}">Detailed</button></div>
        ${all && legendDays.length ? `<details class="mlegend"${innerWidth > 820 ? ' open' : ''}><summary>Days</summary><div>${legendDays.map(d => `<button data-mf="${esc(d)}"><i style="background:${dayCol(d, days)}"></i>${fmt(d, {weekday:'short', month:'short', day:'numeric'})}</button>`).join('')}</div></details>` : ''}</div></div>
      <div class="mlist${mlOpen ? ' open' : ''}"><button class="mlhead" id="mlHead" aria-expanded="${mlOpen}"><span class="grab"></span><b>${pins.length} stop${pins.length == 1 ? '' : 's'}</b>${total ? `<span>${fmtDist(total)} route</span>` : ''}<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="mlbody">${list || '<p class="status" style="padding:12px">No mapped places yet.</p>'}</div></div></div>
    ${missing.length ? `<p class="mmiss">${missing.length} place${missing.length == 1 ? ' isn’t' : 's aren’t'} on the map yet (${missing.slice(0, 3).map(i => esc(i.title)).join(', ')}${missing.length > 3 ? '…' : ''}). ${canEdit(t) ? '<button class="link" id="locate">Find them</button>' : ''}</p>` : ''}`;
}
async function initMap(t, days, its) {
  app.querySelectorAll('[data-mf]').forEach(b => b.onclick = () => { mapDay = b.dataset.mf; mapState = null; render(); });
  const onChip = app.querySelector('.mfilters .mchip.on'); if (onChip) { const bar = onChip.parentElement, r = onChip.getBoundingClientRect(), br = bar.getBoundingClientRect(); bar.scrollLeft += r.left - br.left - (br.width - r.width) / 2; }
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
  baseLayer(lmap);
  const all = mapDay === 'all';
  const pins = its.filter(i => i.day && i.lat != null && (all || i.day === mapDay)).sort((a, b) => a.day.localeCompare(b.day) || byPos(a, b));
  // the other days' stops, faint, for context; tap one to jump to that day
  if (!all) for (const i of its.filter(i => i.day && i.day !== mapDay && i.lat != null && i.type !== 'flight')) {
    L.circleMarker([i.lat, i.lng], { radius: 4, weight: 1, color: '#fff', fillColor: '#64748b', fillOpacity: .45, opacity: .7 }).addTo(lmap)
      .bindTooltip(`${esc(i.title)} · ${fmt(i.day, {weekday:'short', day:'numeric'})}`, { direction: 'top' }).on('click', () => { mapDay = i.day; mapState = null; render(); });
  }
  const marks = {}; let num = 0, lastDay = '';
  for (const i of pins) {
    if (i.day !== lastDay) { lastDay = i.day; num = 0; } num++;
    const col = dayCol(i.day, days);
    const icon = all ? L.divIcon({ className: '', html: `<span class="pin small" style="--tc:${col}"></span>`, iconSize: [16, 16], iconAnchor: [8, 8] })
      : L.divIcon({ className: '', html: `<span class="pin" style="--tc:${col}">${num}</span>`, iconSize: [30, 30], iconAnchor: [15, 15] });
    const m = L.marker([i.lat, i.lng], { icon, title: i.title, riseOnHover: true }).addTo(lmap);
    const pop = document.createElement('div'); pop.className = 'mpop';
    const h = document.createElement('strong'); h.textContent = i.title; pop.appendChild(h);
    const sm = document.createElement('span'); sm.textContent = fmt(i.day, {weekday:'short', month:'short', day:'numeric'}) + (i.start ? ' · ' + t12(i.start) : ''); pop.appendChild(sm);
    const b = document.createElement('button'); b.className = 'link'; b.textContent = 'Open details'; b.onclick = () => openItem(i); pop.appendChild(b);
    m.bindPopup(pop); marks[i.id] = m;
  }
  const homes = all ? lodgingOf(t) : [morningBase(t, mapDay), nightBase(t, mapDay)].filter(Boolean);
  const seenH = new Set();
  for (const h of homes) { if (h.lat == null || seenH.has(h.name)) continue; seenH.add(h.name);
    L.marker([h.lat, h.lng], { icon: L.divIcon({ className: '', html: `<span class="pin homepin">${HOUSE}</span>`, iconSize: [32, 32], iconAnchor: [16, 16] }), title: h.name, zIndexOffset: -100 }).addTo(lmap).bindPopup(`<div class="mpop"><strong>${esc(h.name)}</strong><span>${fmt(h.from, {month:'short', day:'numeric'})} – ${fmt(h.to, {month:'short', day:'numeric'})}</span></div>`); }
  if (!all) { const mb = morningBase(t, mapDay), nb = nightBase(t, mapDay), ground = pins.filter(i => i.type !== 'flight');
    const path = [...(mb?.lat != null && ground.length ? [mb] : []), ...ground, ...(nb?.lat != null && ground.length ? [nb] : [])];
    if (path.length > 1) { const ll = path.map(i => [i.lat, i.lng]);
      L.polyline(ll, { color: '#fff', weight: 7, opacity: .85 }).addTo(lmap);
      L.polyline(ll, { color: dayCol(mapDay, days), weight: 3.5, opacity: .9, dashArray: '1 8', lineCap: 'round' }).addTo(lmap); } }
  if (mapState && mapState.day === mapDay) lmap.setView(mapState.c, mapState.z);
  else if (pins.length) {
    // frame where most stops are (ignore far-off airports at home)
    let pts = pins.map(i => [i.lat, i.lng]);
    if (pts.length > 2) { const mid = [...pts].sort((a, b) => a[0] - b[0])[pts.length >> 1], md = [...pts].sort((a, b) => a[1] - b[1])[pts.length >> 1]; const near = pts.filter(p => hav({lat:p[0], lng:p[1]}, {lat:mid[0], lng:md[1]}) < 150); if (near.length >= pts.length / 2) pts = near; }
    lmap.fitBounds(pts, { padding: [40, 40], paddingBottomRight: innerWidth <= 820 ? [40, 90] : [40, 40], maxZoom: 16 });
  } else lmap.setView([20, 0], 2);
  mapState = { ...(mapState || {}), day: mapDay };
  lmap.on('moveend', () => { mapState = { c: lmap.getCenter(), z: lmap.getZoom(), day: mapDay }; });
  const ml = app.querySelector('.mlist');
  app.querySelectorAll('[data-pin]').forEach(b => b.onclick = () => { const m = marks[b.dataset.pin]; if (!m) return; if (innerWidth <= 820) { mlOpen = false; ml.classList.remove('open'); $('#mlHead').setAttribute('aria-expanded', 'false'); } lmap.setView(m.getLatLng(), Math.max(lmap.getZoom(), 15)); m.openPopup(); });
  $('#mlHead').onclick = () => { mlOpen = !ml.classList.contains('open'); ml.classList.toggle('open', mlOpen); $('#mlHead').setAttribute('aria-expanded', String(mlOpen)); };
  app.querySelectorAll('[data-ms]').forEach(b => b.onclick = () => { try { localStorage.setItem('wp.mapStyle', b.dataset.ms); } catch (e) {} mapState = { c: lmap.getCenter(), z: lmap.getZoom(), day: mapDay }; render(); });
  setTimeout(() => lmap && lmap.invalidateSize(), 50);
}


// ── Calendar view: days side by side, drag to reschedule ───────────
const HH = 56, SNAP = 15;                       // px per hour, minutes per snap
const toMin = t => { if (!t) return null; const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const toHHMM = m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
let drag = null, calScroll = null;
function calRange(its) {
  let lo = 7 * 60, hi = 23 * 60;
  for (const i of its) { const s = toMin(i.start); if (s == null) continue; const e = toMin(i.end) ?? s + 60; lo = Math.min(lo, s); hi = Math.max(hi, e > s ? e : s + 60); }
  return [Math.floor(lo / 60) * 60, Math.min(24 * 60, Math.ceil(hi / 60) * 60)];
}
function layoutDay(evs) {                       // side-by-side columns for overlapping plans
  evs.sort((a, b) => a.s - b.s || b.e - a.e);
  let group = [], end = -1;
  const flush = () => { const cols = []; for (const e of group) { let c = cols.findIndex(x => x <= e.s); if (c < 0) { c = cols.length; cols.push(0); } cols[c] = e.e; e.col = c; } for (const e of group) e.n = cols.length; group = []; };
  for (const e of evs) { if (e.s >= end && group.length) flush(); group.push(e); end = Math.max(end, e.e); }
  flush(); return evs;
}
let calFit = (() => { try { return localStorage.getItem('wp.calfit') !== '0'; } catch (e) { return true; } })();
function calView(t, days, its, w) {
  const timed = its.filter(i => i.day && i.start);
  const [lo, hi] = calRange(timed), span = hi - lo, td = today();
  const estHH = calFit ? Math.max(22, (window.innerHeight - 330) / (span / 60)) : HH;   // only used to pick compact cards
  const pct = m => `${(m - lo) / span * 100}%`;
  const hours = []; for (let m = lo; m < hi; m += 60) hours.push(m);
  const head = days.map(d => `<div class="chead${d === td ? ' today' : ''}" data-day="${esc(d)}"><b>${fmt(d,{weekday:'short'})} ${fmt(d,{day:'numeric'})}${wxChip(d, true)}</b><span>${esc(t.titles?.[d] || '')}</span></div>`).join('');
  const any = days.map(d => `<div class="cany" data-day="${esc(d)}">${its.filter(i => i.day === d && !i.start).sort(byPos).map(i => `<div class="cchip${w ? ' dr' : ''}" data-id="${esc(i.id)}" style="${tcol(i.type)}" title="${esc(i.title)}">${svg(i.type)}<span>${esc(i.title)}</span></div>`).join('')}</div>`).join('');
  const cols = days.map(d => {
    const evs = layoutDay(timed.filter(i => i.day === d).map(i => { const s = toMin(i.start), e0 = toMin(i.end); const e = e0 != null && e0 > s ? e0 : s + 60; return { i, s, e, open: e0 == null || e0 <= s }; }));
    return `<div class="ccol${d === td ? ' today' : ''}" data-day="${esc(d)}">${evs.map(({ i, s, e, col, n, open }) => {
      const pxH = (e - s) / 60 * estHH, short = pxH < 44, tiny = pxH < 26;
      return `<div class="cev${w ? ' dr' : ''}${short ? ' short' : ''}${tiny ? ' tiny' : ''}${i.done ? ' done' : ''}" data-id="${esc(i.id)}" title="${esc(t12(i.start) + (open ? '' : '–' + t12(i.end)) + ' · ' + i.title)}" style="${tcol(i.type)};top:${pct(s)};height:calc(${(e - s) / span * 100}% - 2px);left:calc(${col} * 100% / ${n} + 2px);width:calc(100% / ${n} - 4px)">
        <span class="ct">${esc(t12(i.start))}${open || short ? '' : '–' + esc(t12(i.end))}</span><span class="cn">${svg(i.type)}${esc(i.title)}</span>${w ? '<span class="rz" aria-hidden="true"></span>' : ''}</div>`; }).join('')}</div>`;
  }).join('');
  let nowCss = '';
  if (days.includes(td)) { const n = new Date(), m = n.getHours() * 60 + n.getMinutes(); if (m >= lo && m <= hi) nowCss = `<style>.ccol.today::after{top:${pct(m)}}</style>`; }
  const colsCss = calFit ? `repeat(${days.length}, minmax(var(--minc), 1fr))` : `repeat(${days.length}, minmax(168px, 1fr))`;
  return `<div class="calhead"><div class="dh"><h2>Calendar</h2><p class="dtitle">${w ? 'Drag to move · drag the bottom edge to resize · tap to open' : 'Tap a plan to see its details'}</p></div>
      <div class="seg calseg" role="group" aria-label="Calendar size"><button type="button" data-fit="1" class="${calFit ? 'on' : ''}">Fit to screen</button><button type="button" data-fit="0" class="${calFit ? '' : 'on'}">Scroll</button></div></div>
    <div class="cal${calFit ? ' fit' : ''}" id="cal" style="--days:${days.length};--hh:${HH}px;--colh:${span / 60 * HH}px">
      <div class="cgrid" style="grid-template-columns:var(--gut) ${colsCss}">
        <div class="ccorner"></div>${head}
        <div class="canylbl">Any time</div>${any}
        <div class="cgut">${hours.map(m => `<span style="top:${pct(m)}">${t12(toHHMM(m)).replace(':00', '')}</span>`).join('')}</div>${cols}
      </div>
    </div>${nowCss}<script type="application/json" id="calmeta">${JSON.stringify({ lo, hi })}</script>`;
}
function sizeCal() {
  const cal = $('#cal'); if (!cal) return;
  const { lo, hi } = JSON.parse($('#calmeta').textContent), hours = (hi - lo) / 60;
  let hh = HH;
  if (calFit) {
    const top = cal.getBoundingClientRect().top + window.scrollY;                 // calendar's place on the page
    const head = (cal.querySelector('.chead')?.offsetHeight || 58) + (cal.querySelector('.canylbl')?.offsetHeight || 60);
    hh = Math.max(20, Math.floor((window.innerHeight - top - head - 14) / hours));
  }
  cal.style.setProperty('--hh', hh + 'px'); cal.style.setProperty('--colh', hh * hours + 'px');
}
window.addEventListener('resize', () => { if (view === 'cal') sizeCal(); });
function initCal(t, days, its, w) {
  const cal = $('#cal'); if (!cal) return;
  const { lo } = JSON.parse($('#calmeta').textContent);
  app.querySelectorAll('[data-fit]').forEach(b => b.onclick = () => { calFit = b.dataset.fit === '1'; try { localStorage.setItem('wp.calfit', calFit ? '1' : '0'); } catch (e) {} calScroll = null; render(); });
  sizeCal();
  const hh = parseFloat(cal.style.getPropertyValue('--hh')) || HH;
  // keep the scroll position across re-renders; first time, jump to today (or the first day), around 8am when scrolling
  if (calScroll && calScroll.trip === t.id && calScroll.fit === calFit) { cal.scrollLeft = calScroll.x; cal.scrollTop = calScroll.y; }
  else { const tc = cal.querySelector('.chead.today'); cal.scrollLeft = tc ? tc.offsetLeft - 56 : 0; cal.scrollTop = calFit ? 0 : Math.max(0, (8 * 60 - lo) / 60 * hh); }
  cal.addEventListener('scroll', () => { calScroll = { trip: t.id, fit: calFit, x: cal.scrollLeft, y: cal.scrollTop }; }, { passive: true });
  cal.addEventListener('touchmove', e => { if (drag && drag.live) e.preventDefault(); }, { passive: false });
  cal.querySelectorAll('.cev, .cchip').forEach(el => el.addEventListener('pointerdown', e => startDrag(e, el, t, w, JSON.parse($('#calmeta').textContent).lo, JSON.parse($('#calmeta').textContent).hi)));
}
function startDrag(e, el, t, w, lo, hi) {
  if (e.button > 0) return;
  const it = items.find(x => x.id === el.dataset.id); if (!it) return;
  const resize = !!e.target.closest('.rz');
  const s0 = toMin(it.start), e0 = toMin(it.end), dur = s0 != null && e0 != null && e0 > s0 ? e0 - s0 : 60;
  const r = el.getBoundingClientRect(), hh = parseFloat($('#cal').style.getPropertyValue('--hh')) || HH;
  drag = { it, el, resize, hh, x0: e.clientX, y0: e.clientY, grab: s0 != null ? (e.clientY - r.top) / hh * 60 : 15, dur, live: false, lo, hi, w, ghost: null, target: null, pid: e.pointerId };
  const touch = e.pointerType === 'touch';
  if (touch && w) drag.timer = setTimeout(() => { if (drag) { goLive(); navigator.vibrate?.(15); } }, 350);
  const move = ev => {
    if (!drag) return;
    const dx = ev.clientX - drag.x0, dy = ev.clientY - drag.y0;
    if (!drag.live) {
      if (Math.hypot(dx, dy) < 6) return;
      if (touch || !w) { clearTimeout(drag.timer); end(null, true); return; }   // touch moved before hold → it's a scroll
      goLive();
    }
    ev.preventDefault(); track(ev);
  };
  const up = ev => end(ev, false);
  function end(ev, cancelled) {
    clearTimeout(drag?.timer);
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
    const d = drag; drag = null; stopAuto();
    if (!d) return;
    document.body.classList.remove('dragging'); d.el.classList.remove('lifted'); d.ghost?.remove();
    if (!d.live) { if (!cancelled && ev && ev.type === 'pointerup') openItem(d.it); if (d.pending) render(); return; }
    commit(d);
  }
  window.addEventListener('pointermove', move, { passive: false }); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
}
function goLive() {
  drag.live = true; document.body.classList.add('dragging'); drag.el.classList.add('lifted');
  const g = document.createElement('div'); g.className = 'cghost'; g.style.cssText = tcol(drag.it.type);
  g.innerHTML = `<span class="ct"></span><span class="cn">${svg(drag.it.type)}${esc(drag.it.title)}</span>`;
  drag.ghost = g; startAuto();
}
function track(ev) {
  const d = drag; d.cx = ev.clientX; d.cy = ev.clientY;
  const cal = $('#cal'), hit = document.elementsFromPoint(ev.clientX, ev.clientY);
  if (d.resize) {
    const col = d.el.closest('.ccol'), rr = col.getBoundingClientRect();
    const s = toMin(d.it.start); let e = Math.round(((ev.clientY - rr.top) / d.hh * 60 + d.lo) / SNAP) * SNAP;
    e = Math.min(Math.max(e, s + SNAP), 24 * 60 - 1);
    d.target = { day: d.it.day, start: d.it.start, end: toHHMM(e) };
    if (d.ghost.parentNode !== col) col.appendChild(d.ghost);
    Object.assign(d.ghost.style, { top: (s - d.lo) / 60 * d.hh + 'px', height: (e - s) / 60 * d.hh - 2 + 'px', left: '2px', width: 'calc(100% - 4px)' });
    d.ghost.querySelector('.ct').textContent = `${t12(d.it.start)}–${t12(toHHMM(e))}`;
    return;
  }
  const anyCell = hit.find(x => x.classList?.contains('cany')), col = hit.find(x => x.classList?.contains('ccol'));
  if (anyCell) {
    d.target = { day: anyCell.dataset.day, start: '', end: '' };
    if (d.ghost.parentNode !== anyCell) anyCell.appendChild(d.ghost);
    Object.assign(d.ghost.style, { position: 'relative', top: '', left: '', width: '', height: '30px' });
    d.ghost.querySelector('.ct').textContent = 'Any time';
  } else if (col) {
    const rr = col.getBoundingClientRect();
    let s = Math.round(((ev.clientY - rr.top) / d.hh * 60 - d.grab + d.lo) / SNAP) * SNAP;
    s = Math.min(Math.max(s, d.lo), Math.min(d.hi, 24 * 60) - SNAP);
    const e = Math.min(s + d.dur, 24 * 60 - 1);
    d.target = { day: col.dataset.day, start: toHHMM(s), end: d.it.end || d.it.start ? toHHMM(e) : '' };
    if (!d.it.start) d.target.end = '';
    if (d.ghost.parentNode !== col) col.appendChild(d.ghost);
    Object.assign(d.ghost.style, { position: 'absolute', top: (s - d.lo) / 60 * d.hh + 'px', height: Math.max(d.dur / 60 * d.hh, 24) - 2 + 'px', left: '2px', width: 'calc(100% - 4px)' });
    d.ghost.querySelector('.ct').textContent = `${fmt(col.dataset.day, {weekday:'short'})} · ${t12(toHHMM(s))}${d.target.end ? '–' + t12(d.target.end) : ''}`;
  }
}
let autoRaf = null;
function startAuto() {
  const step = () => {
    const cal = $('#cal'); if (!drag || !cal || drag.cx == null) { autoRaf = requestAnimationFrame(step); return; }
    const r = cal.getBoundingClientRect(), m = 48, sp = 14;
    let dx = 0, dy = 0;
    if (drag.cx < r.left + 56 + m) dx = -sp; else if (drag.cx > r.right - m) dx = sp;
    if (drag.cy < r.top + m + 40) dy = -sp; else if (drag.cy > r.bottom - m) dy = sp;
    if (drag.cy > window.innerHeight - 40) window.scrollBy(0, sp); else if (drag.cy < 80) window.scrollBy(0, -sp);
    if (dx || dy) { cal.scrollLeft += dx; cal.scrollTop += dy; track({ clientX: drag.cx, clientY: drag.cy }); }
    autoRaf = requestAnimationFrame(step);
  };
  autoRaf = requestAnimationFrame(step);
}
function stopAuto() { if (autoRaf) cancelAnimationFrame(autoRaf); autoRaf = null; }
async function commit(d) {
  const tg = d.target, it = d.it;
  if (!tg || (tg.day === it.day && tg.start === (it.start || '') && tg.end === (it.end || ''))) { render(); return; }
  const before = { day: it.day, start: it.start, end: it.end, pos: it.pos };
  const pos = (tg.day !== it.day || tg.start !== it.start) ? slotPos(tg.day, tg.start, it.id) : it.pos;
  Object.assign(it, { day: tg.day, start: tg.start, end: tg.end, pos });      // show it moved right away
  render();
  const { error } = await sb.from('items').update({ day: tg.day, start_time: tg.start || null, end_time: tg.end || null, pos }).eq('id', it.id);
  if (error) { Object.assign(it, before); render(); return fail(error); }
  toast(`${it.title} → ${fmt(tg.day, {weekday:'short', month:'short', day:'numeric'})}${tg.start ? ', ' + t12(tg.start) : ' (any time)'}`, async () => {
    Object.assign(it, before); render();
    const r = await sb.from('items').update({ day: before.day || null, start_time: before.start || null, end_time: before.end || null, pos: before.pos ?? null }).eq('id', it.id);
    if (r.error) fail(r.error); else reload();
  });
  reload();
}


// ── Weather (Open-Meteo, free, no key). Forecast ~16 days out; further out, the same dates last year ──
const WX = { sun:['Sunny','<circle cx="12" cy="12" r="4.5" fill="#f5b301"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" stroke="#f5b301" stroke-width="2" stroke-linecap="round"/>'],
  part:['Partly cloudy','<circle cx="9" cy="9" r="3.6" fill="#f5b301"/><path d="M7 19h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.4 1.6A3.3 3.3 0 0 0 7 19z" fill="#cbd5e1" stroke="#94a3b8" stroke-width="1.2"/>'],
  cloud:['Cloudy','<path d="M6.5 19h11a4.5 4.5 0 0 0 0-9 6 6 0 0 0-11.4 1.8A3.6 3.6 0 0 0 6.5 19z" fill="#cbd5e1" stroke="#94a3b8" stroke-width="1.2"/>'],
  fog:['Fog','<path d="M4 9h16M3 13h18M5 17h14" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round"/>'],
  rain:['Rain','<path d="M6.5 15h11a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.4 1.6A3.2 3.2 0 0 0 6.5 15z" fill="#cbd5e1" stroke="#94a3b8" stroke-width="1.2"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3" stroke="#3b82f6" stroke-width="2" stroke-linecap="round"/>'],
  snow:['Snow','<path d="M6.5 15h11a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.4 1.6A3.2 3.2 0 0 0 6.5 15z" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.2"/><circle cx="8" cy="19" r="1.2" fill="#60a5fa"/><circle cx="12" cy="20.5" r="1.2" fill="#60a5fa"/><circle cx="16" cy="19" r="1.2" fill="#60a5fa"/>'],
  storm:['Storms','<path d="M6.5 14h11a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.4 1.6A3.2 3.2 0 0 0 6.5 14z" fill="#94a3b8"/><path d="M12 14l-2 4h3l-2 4" stroke="#f59e0b" stroke-width="2" fill="none" stroke-linejoin="round"/>'] };
const wxKind = c => c == null ? 'cloud' : c <= 1 ? 'sun' : c <= 2 ? 'part' : c <= 3 ? 'cloud' : c <= 48 ? 'fog' : c <= 67 || (c >= 80 && c <= 82) ? 'rain' : c <= 77 || c === 85 || c === 86 ? 'snow' : 'storm';
const wxIcon = c => `<svg class="wxi" viewBox="0 0 24 24" aria-hidden="true">${WX[wxKind(c)][1]}</svg>`;
let wxUnit = (() => { try { return localStorage.getItem('wp.wxUnit') || 'F'; } catch (e) { return 'F'; } })();
const deg = c => c == null ? '–' : Math.round(wxUnit === 'F' ? c * 9 / 5 + 32 : c) + '°';
let wxStore = (() => { try { return JSON.parse(localStorage.getItem('wp.wx') || '{}'); } catch (e) { return {}; } })();
const wxBusy = {};
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
function dayLoc(d) {                            // where a day happens: the middle of its mapped stops (flights aside)
  const pts = items.filter(i => i.trip === curId && i.lat != null && i.type !== 'flight');
  const day = pts.filter(i => i.day === d), use = day.length ? day : pts;
  if (!use.length) return null;
  return { lat: Math.round(median(use.map(i => i.lat)) * 10) / 10, lng: Math.round(median(use.map(i => i.lng)) * 10) / 10 };
}
const wxKey = l => `${l.lat},${l.lng}`;
function wxFor(d) {
  const l = dayLoc(d); if (!l) return null;
  const w = wxStore[wxKey(l)]; if (!w) return null;
  return w.days[d] ? { ...w.days[d], typical: false } : w.past?.[d] ? { ...w.past[d], typical: true } : null;
}
function wxChip(d, small) {
  const w = wxFor(d); if (!w) return '';
  return `<span class="wx${small ? ' sm' : ''}${w.typical ? ' typ' : ''}" title="${w.typical ? 'Same date last year (forecast not out yet)' : WX[wxKind(w.code)][0]}">${wxIcon(w.code)}<b>${deg(w.hi)}</b><em>${deg(w.lo)}</em>${!small && w.rain != null && !w.typical ? `<i>${w.rain}%</i>` : ''}</span>`;
}
async function fetchWx(l, days) {
  const k = wxKey(l), old = wxStore[k];
  if (wxBusy[k] || (old && Date.now() - old.at < 3 * 3600e3)) return false;
  if (!navigator.onLine || forced) return false;
  wxBusy[k] = true;
  try {
    const base = `latitude=${l.lat}&longitude=${l.lng}&timezone=auto`;
    const f = await (await fetch(`https://api.open-meteo.com/v1/forecast?${base}&forecast_days=16&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset`)).json();
    const out = { at: Date.now(), days: {}, past: old?.past || {}, now: f.current ? { t: f.current.temperature_2m, code: f.current.weather_code, time: f.current.time } : null };
    (f.daily?.time || []).forEach((d, n) => { out.days[d] = { code: f.daily.weather_code[n], hi: f.daily.temperature_2m_max[n], lo: f.daily.temperature_2m_min[n], rain: f.daily.precipitation_probability_max?.[n], rise: f.daily.sunrise?.[n], set: f.daily.sunset?.[n] }; });
    const missing = days.filter(d => !out.days[d] && !out.past[d]);
    if (missing.length) {                       // beyond the forecast: same dates last year, as a guide
      const shift = d => { const [y, m, dd] = d.split('-'); return `${+y - 1}-${m}-${dd}`; };
      const a = await (await fetch(`https://archive-api.open-meteo.com/v1/archive?${base}&start_date=${shift(missing[0])}&end_date=${shift(missing[missing.length - 1])}&daily=weather_code,temperature_2m_max,temperature_2m_min`)).json();
      (a.daily?.time || []).forEach((d, n) => { const [y, m, dd] = d.split('-'); out.past[`${+y + 1}-${m}-${dd}`] = { code: a.daily.weather_code[n], hi: a.daily.temperature_2m_max[n], lo: a.daily.temperature_2m_min[n] }; });
    }
    wxStore[k] = out; try { localStorage.setItem('wp.wx', JSON.stringify(wxStore)); } catch (e) {}
    return true;
  } catch (e) { return false; } finally { wxBusy[k] = false; }
}
let wxPending = false;
async function wantWeather(t, days) {
  if (wxPending) return; wxPending = true;
  const locs = {}; for (const d of days) { const l = dayLoc(d); if (l) locs[wxKey(l)] = l; }
  let changed = false;
  for (const l of Object.values(locs)) changed = (await fetchWx(l, days)) || changed;
  wxPending = false;
  if (changed) render();
}

// ── Today: what's next, when to leave, the weather and today's tickets ──
function stayFor(d) {                           // where you're sleeping the night before / that day
  const st = items.filter(i => i.trip === curId && i.type === 'stay' && i.lat != null && i.day && i.day <= d && !/^check out/i.test(i.title)).sort((a, b) => a.day.localeCompare(b.day));
  return st[st.length - 1] || null;
}
function todayView(t, days, its, w) {
  const td = today(), inTrip = days.includes(td), before = td < t.start;
  if (!inTrip && !before) {
    const done = its.filter(i => i.day && i.done).length, n = its.filter(i => i.day).length;
    return `<div class="tdwrap"><section class="tdhero"><p class="tdk">Trip complete</p><h1>Welcome home from ${esc(t.place || t.name)}</h1><p class="tdsub">${done} of ${n} plans done · ${album.filter(p => p.trip_id === t.id).length} photos in the album</p>
      <div class="acts"><button class="primary" id="tdAlbum">Open the album</button><button class="ghost" data-vw-go="all">See the whole trip</button></div></section></div>`;
  }
  const d = inTrip ? td : t.start, preview = !inTrip;
  const l = its.filter(i => i.day === d).sort(byPos);
  const n = new Date(), nowM = preview ? -1 : n.getHours() * 60 + n.getMinutes();
  const next = l.find(i => i.start && !i.done && (toMin(i.end) ?? toMin(i.start) + 30) >= nowM) || (preview ? l.find(i => i.start) : null);
  const dayN = days.indexOf(d) + 1, greet = n.getHours() < 12 ? 'Good morning' : n.getHours() < 17 ? 'Good afternoon' : 'Good evening';
  const wxT = wxFor(d), loc = dayLoc(d), wsNow = loc && wxStore[wxKey(loc)]?.now;
  // leave-by: walking time from the previous mapped stop today, or from where you're staying
  let leave = '';
  if (next && next.lat != null) {
    const k = l.indexOf(next), home = morningBase(t, d) || nightBase(t, d), prev = [...l.slice(0, k)].reverse().find(i => i.lat != null && i.type !== 'flight') || (home && home.lat != null ? { ...home, title: home.name } : null);
    if (prev && prev.id !== next.id) {
      const km = hav(prev, next), walk = Math.round(km * 1.3 / 4.8 * 60), by = toMin(next.start) - (km <= 2.5 ? walk : Math.round(km * 4 + 15)) - 5;
      const how = km <= 2.5 ? `${walk} min walk` : 'about ' + Math.round(km * 4 + 15) + ' min by transit or taxi';
      leave = `<div class="tdleave"><b>Leave by ${t12(toHHMM(Math.max(0, by)))}</b><span>${how} from ${esc(prev.title.replace(/^check in:\s*/i, ''))} · ${fmtDist(km)}</span></div>`;
    }
  }
  const startsIn = next && !preview ? (() => { const m = toMin(next.start) - nowM; return m > 0 ? (m < 60 ? `in ${m} min` : `in ${Math.floor(m / 60)} h ${m % 60} min`) : 'happening now'; })() : '';
  const tix = bookings.filter(b => b.trip === t.id && b.day === d);
  const tomorrow = days[days.indexOf(d) + 1], tmFirst = tomorrow && its.filter(i => i.day === tomorrow).sort(byPos)[0];
  const holiday = HOLIDAYS[d.slice(5)];
  const rest = l.map(i => `<div class="tdrow${i.done ? ' done' : ''}${next && i.id === next.id ? ' nx' : ''}" style="${tcol(i.type)}"><button class="pchk" data-chk="${esc(i.id)}" aria-label="${i.done ? 'Mark not done' : 'Mark done'}: ${esc(i.title)}"${canCheck(t) ? '' : ' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="tdmain" data-id="${esc(i.id)}"><span class="pt">${i.start ? esc(t12(i.start)) : ''}</span><span class="pi">${svg(i.type)}</span><span class="pn">${payBadge(i)}${esc(i.title)}</span></button></div>`).join('');
  return `<div class="tdwrap">
    <section class="tdhero">
      <p class="tdk">${preview ? `Preview · your trip starts in ${Math.round((parse(t.start) - parse(td)) / 864e5)} days` : `${greet}, ${esc((me.name || '').split(' ')[0])}`}</p>
      <h1>${fmt(d, {weekday:'long', month:'long', day:'numeric'})}</h1>
      <p class="tdsub">Day ${dayN} of ${days.length}${t.titles?.[d] ? ' · ' + esc(t.titles[d]) : ''}</p>
      ${holiday ? `<p class="tdwarn">${esc(holiday)}</p>` : ''}
    </section>
    <div class="tdgrid">
      <section class="tdcard tdnext">${next ? `<p class="tdk">${preview ? 'First up' : 'Up next'}${startsIn ? ` · <b>${startsIn}</b>` : ''}</p>
        <h2 style="${tcol(next.type)}"><span class="pi">${svg(next.type)}</span>${esc(next.title)}</h2>
        <p class="tdtime">${esc(t12(next.start))}${next.end ? '–' + esc(t12(next.end)) : ''}${next.place ? ' · ' + esc(next.place) : ''}</p>
        ${next.pay ? `<p class="tdpay">${payChip(next, canEdit(cur()))}</p>` : ''}${leave}
        <div class="acts">${next.lat != null ? `<a class="primary btnlink" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${next.lat},${next.lng}&travelmode=${'transit'}">Directions</a>` : ''}${bookings.some(b => b.item === next.id) ? `<button class="ghost" data-book="${esc(bookings.find(b => b.item === next.id).id)}">Show tickets</button>` : ''}<button class="ghost" data-id-open="${esc(next.id)}">Details</button></div>`
        : `<p class="tdk">Up next</p><h2>${l.length ? 'Nothing else scheduled today' : 'A free day'}</h2><p class="tdtime">${l.length ? 'Everything with a time is done or past. Enjoy the rest of the day.' : 'Nothing planned. Add something, or take it easy.'}</p>`}
      </section>
      <section class="tdcard tdwx">${wxT ? `<p class="tdk">${wxT.typical ? 'Last year on this date' : 'Weather'}${loc ? '' : ''}</p>
        <div class="wxbig">${wxIcon(wxT.code)}<div><b>${!preview && wsNow ? deg(wsNow.t) : deg(wxT.hi)}</b><span>${WX[wxKind(!preview && wsNow ? wsNow.code : wxT.code)][0]}</span></div></div>
        <p class="wxline">High ${deg(wxT.hi)} · Low ${deg(wxT.lo)}${wxT.rain != null && !wxT.typical ? ` · ${wxT.rain}% chance of rain` : ''}</p>
        ${wxT.rise && wxT.set ? `<p class="wxline">Sunrise ${t12(wxT.rise.slice(11, 16))} · Sunset ${t12(wxT.set.slice(11, 16))}</p>` : ''}
        ${wxT.typical ? '<p class="wxline">The real forecast appears about two weeks out.</p>' : ''}
        <button class="link" id="wxUnit">Show °${wxUnit === 'F' ? 'C' : 'F'}</button>` : `<p class="tdk">Weather</p><p class="wxline">${navigator.onLine ? 'Loading the forecast…' : 'Weather needs a connection.'}</p>`}
      </section>
      ${tix.length ? `<section class="tdcard tdtix"><p class="tdk">Today’s tickets</p>${tix.map(b => `<button class="tdtk" data-book="${esc(b.id)}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[KINDS[b.kind][1]]}</svg><span><b>${esc(b.title)}</b><em>${b.time ? esc(t12(b.time)) + ' · ' : ''}${b.conf ? 'Conf. ' + esc(b.conf) : b.files.length + ' file' + (b.files.length == 1 ? '' : 's')}</em></span></button>`).join('')}</section>` : ''}
      <section class="tdcard tdlist"><p class="tdk">${preview ? 'Day 1' : 'Today'} · ${l.filter(i => i.done).length} of ${l.length} done</p>${rest || '<p class="wxline">Nothing planned.</p>'}
        ${w ? `<button class="link" data-add="${esc(d)}">+ Add to ${preview ? 'this day' : 'today'}</button>` : ''}</section>
      ${tomorrow ? `<section class="tdcard tdtm"><p class="tdk">Tomorrow · ${fmt(tomorrow, {weekday:'short', month:'short', day:'numeric'})}${wxChip(tomorrow, true)}</p>${tmFirst ? `<p class="wxline">First up: <b>${esc(tmFirst.title)}</b>${tmFirst.start ? ' at ' + esc(t12(tmFirst.start)) : ''}</p>` : '<p class="wxline">Nothing planned yet.</p>'}${HOLIDAYS[tomorrow.slice(5)] ? `<p class="tdwarn sm">${esc(HOLIDAYS[tomorrow.slice(5)])}</p>` : ''}<button class="link" data-vw-day="${esc(tomorrow)}">Open tomorrow</button></section>` : ''}
    </div></div>`;
}
const HOLIDAYS = { '12-25': 'Christmas Day: no Tube, trains or TfL buses run, and most attractions are closed. Plan to walk or book a taxi.', '12-26': 'Boxing Day: public transport runs a reduced service, and some lines are closed. Check opening hours.', '01-01': 'New Year’s Day: Sunday service on transport, and many places open late or are closed.' };
function initToday(t) {
  app.querySelectorAll('.tdrow .pchk').forEach(b => b.onclick = () => { const it = items.find(i => i.id === b.dataset.chk); if (it) toggleDone(it); });
  app.querySelectorAll('.tdmain, [data-id-open]').forEach(b => b.onclick = () => openItem(items.find(i => i.id === (b.dataset.id || b.dataset.idOpen))));
  app.querySelectorAll('[data-book]').forEach(b => b.onclick = () => openBookings(b.dataset.book));
  app.querySelectorAll('.tdpay [data-pay]').forEach(b => b.onclick = () => openPayMenu(b));
  app.querySelectorAll('[data-vw-day]').forEach(b => b.onclick = () => { view = b.dataset.vwDay; render(); window.scrollTo({ top: 0 }); });
  app.querySelectorAll('[data-vw-go]').forEach(b => b.onclick = () => { view = b.dataset.vwGo; render(); });
  const al = $('#tdAlbum'); if (al) al.onclick = openAlbum;
  const u = $('#wxUnit'); if (u) u.onclick = () => { wxUnit = wxUnit === 'F' ? 'C' : 'F'; try { localStorage.setItem('wp.wxUnit', wxUnit); } catch (e) {} render(); };
}
setInterval(() => { if (view === 'today' && me && !document.querySelector('.scrim.open') && $('#listsOv').hidden && $('#bookOv').hidden && $('#pollsOv').hidden) render(); }, 60000);

// ── Packing & to-do lists (shared; everyone on the trip can tick things off) ──
let lists = [], listChecks = [], listsReady = false, listTab = 'packing', listWho = 'mine', listFor_ = [], listPriv = false, listEdit = null;
const assigneesOf = x => (Array.isArray(x.assignees) && x.assignees.length) ? x.assignees : (x.assignee ? [x.assignee] : []);
const listFor = (x, email) => x.private ? x.created_by === me.id : (!assigneesOf(x).length || assigneesOf(x).includes(email));
const packedBy = x => listChecks.filter(c => c.item_id === x.id).map(c => c.email);
const isTicked = (x, email) => x.list === 'packing' ? packedBy(x).includes(email) : !!x.done;
const LIST_TABS = { packing: 'Packing', todo: 'To-do' };
const SUGGEST = {
  packing: [['Documents', ['Passport', 'Phone & charger', 'Credit cards (no foreign transaction fee)', 'Some pounds in cash', 'Printed or saved copies of bookings']],
    ['Clothes for London in December', ['Warm waterproof coat', 'Layers: sweaters & long sleeves', 'Comfortable waterproof walking shoes', 'Hat, gloves & scarf', 'Something nicer for dinners', 'Pajamas & underwear', 'Socks (extra pairs for wet days)']],
    ['Gear', ['UK plug adapters (Type G)', 'Portable battery pack', 'Compact umbrella', 'Day bag or backpack', 'Reusable water bottle', 'Headphones', 'Gifts for the gift exchange']],
    ['Toiletries & health', ['Toiletries in 100 ml bottles', 'Medications in original packaging', 'Hand warmers', 'Lip balm & lotion']]],
  todo: [['Before you go', ['Get a UK ETA (electronic travel authorisation) for everyone: gov.uk or the UK ETA app', 'Check passports are valid', 'Tell your bank and card companies you’re traveling', 'Set up an international phone plan or eSIM', 'Download Citymapper or TfL Go, and offline Google Maps for London', 'Add a contactless card to your phone wallet (it works as a Tube ticket)', 'Download all tickets in Waypoint (status button → Download everything now)']],
    ['Christmas logistics', ['Plan how to get to Westminster Abbey on Christmas Day (no Tube or buses)', 'Book a taxi for Christmas Day, or plan a walking route', 'Confirm Christmas Eve and Boxing Day opening hours']]] };
function openLists(tab) { if (tab) listTab = tab; $('#listsOv').hidden = false; document.body.classList.add('ovopen'); renderLists(); }
function closeLists() { $('#listsOv').hidden = true; if ($('#plansOv').hidden && $('#bookOv').hidden && $('#albumOv').hidden && $('#pollsOv').hidden && $('#docsOv').hidden) document.body.classList.remove('ovopen'); }
$('#listsOv').addEventListener('click', e => { if (e.target.id === 'listsOv' || e.target.closest('[data-closels]')) closeLists(); });
function renderLists() {
  const t = cur(); if (!t) return closeLists();
  const box = $('#listsBody');
  if (!listsReady) { $('#listsSub').textContent = ''; box.innerHTML = `<div class="empty"><strong>One setup step left</strong>Run <code>supabase/11-lists-people.sql</code> in Supabase’s SQL Editor, then reload.</div>`; return; }
  const pack = listTab === 'packing', mine = me.email;
  const pax = passengers(t).filter(x => x.email), nameOf = e => (pax.find(x => x.email === e)?.name || e.split('@')[0]);
  const first = e => e === mine ? 'Me' : nameOf(e).split(' ')[0];
  const all = lists.filter(x => x.trip_id === t.id && x.list === listTab).sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0) || String(a.created_at).localeCompare(String(b.created_at)));
  const shown = listWho === 'mine' ? all.filter(x => listFor(x, mine)) : all;
  // progress: mine = my ticks; everyone = every person's tick on every item that applies to them
  const people = x => x.private ? [mine] : (assigneesOf(x).length ? assigneesOf(x) : pax.map(p => p.email));
  let doneN = 0, totalN = 0;
  if (listWho === 'mine') { totalN = shown.length; doneN = shown.filter(x => isTicked(x, mine)).length; }
  else for (const x of shown) { if (pack) { const ps = people(x); totalN += ps.length; doneN += ps.filter(e => packedBy(x).includes(e)).length; } else { totalN++; doneN += x.done ? 1 : 0; } }
  $('#listsSub').textContent = `${t.name} · ${listWho === 'mine' ? 'You: ' : 'Everyone: '}${doneN} of ${totalN} ${pack ? 'packed' : 'done'}`;
  $('#listsBar').style.width = totalN ? doneN / totalN * 100 + '%' : '0';
  const label = x => x.private ? 'Only me' : assigneesOf(x).length ? assigneesOf(x).map(first).join(', ') : 'Everyone';
  const groupKey = x => x.private ? '~private' : assigneesOf(x).length ? [...assigneesOf(x)].sort().join('|') : '';
  const groups = {}; for (const x of shown) (groups[groupKey(x)] = groups[groupKey(x)] || []).push(x);
  const order = Object.keys(groups).sort((a, b) => (a === '' ? -1 : b === '' ? 1 : a === '~private' ? -1 : b === '~private' ? 1 : a.localeCompare(b)));
  const gTitle = k => k === '' ? 'Everyone' : k === '~private' ? 'Private · only you can see these' : k.split('|').map(first).join(' & ');
  const chips = (sel, priv, attr) => `<div class="pchips" ${attr}><button type="button" class="pc${!priv && !sel.length ? ' on' : ''}" data-pc="">Everyone</button>${pax.map(p => `<button type="button" class="pc${!priv && sel.includes(p.email) ? ' on' : ''}" data-pc="${esc(p.email)}">${avatar(p.name || p.email, p.email, ' sm')}${esc(p.email === mine ? 'Me' : (p.name || p.email).split(' ')[0])}</button>`).join('')}<button type="button" class="pc lock${priv ? ' on' : ''}" data-pc="~private"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>Private</button></div>`;
  const whoCluster = x => {
    if (!pack || listWho === 'mine') return `<span class="lfor">${esc(label(x))}</span>`;
    const ps = people(x), pb = packedBy(x);
    return `<span class="lppl" title="${esc(ps.map(e => first(e) + (pb.includes(e) ? ' ✓' : '')).join(', '))}">${ps.map(e => `<span class="lp${pb.includes(e) ? ' ok' : ''}">${avatar(nameOf(e), e, ' sm')}</span>`).join('')}<em>${ps.filter(e => pb.includes(e)).length}/${ps.length}</em></span>`;
  };
  const have = new Set(all.map(x => x.text.toLowerCase()));
  const sugg = SUGGEST[listTab].map(([g, xs]) => [g, xs.filter(x => !have.has(x.toLowerCase()))]).filter(([, xs]) => xs.length);
  box.innerHTML = `<div class="lsticky"><div class="lstop"><div class="seg lseg">${Object.entries(LIST_TABS).map(([k, v]) => `<button type="button" data-tab="${k}" class="${listTab === k ? 'on' : ''}">${v}</button>`).join('')}</div>
      <div class="seg lseg2"><button type="button" data-who="mine" class="${listWho === 'mine' ? 'on' : ''}">Mine</button><button type="button" data-who="all" class="${listWho === 'all' ? 'on' : ''}">Everyone</button></div></div>
    <form class="ladd" id="lAdd"><input name="text" maxlength="140" placeholder="${pack ? 'Add something to pack…' : 'Add a to-do…'}" aria-label="New item"><button class="primary" type="submit">Add</button>
      <div class="lforrow"><span>For</span>${chips(listFor_, listPriv, 'id="newFor"')}</div></form></div>
    ${order.length ? order.map(k => `<section class="lgrp"><h3>${k === '~private' ? '<svg viewBox="0 0 24 24" class="lk" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>' : ''}${esc(gTitle(k))}<em>${listWho === 'all' && pack ? (() => { let d = 0, n = 0; for (const x of groups[k]) { const ps = people(x); n += ps.length; d += ps.filter(e => packedBy(x).includes(e)).length; } return `${d}/${n} packed`; })() : `${groups[k].filter(x => isTicked(x, mine)).length}/${groups[k].length}`}</em></h3>
      ${groups[k].map(x => { const me4 = listFor(x, mine), tick = isTicked(x, mine); return `<div class="lrow${tick ? ' done' : ''}${me4 ? '' : ' notme'}">
        <button class="pchk" data-lchk="${esc(x.id)}" role="checkbox" aria-checked="${tick}" aria-label="${esc(x.text)}"${me4 || !pack ? '' : ' disabled title="Not on your list"'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        <span class="ltx">${esc(x.text)}${!pack && x.done && x.done_by && x.done_by !== me.id ? `<em> · ${esc(personName(x.done_by).split(' ')[0])}</em>` : ''}</span>
        ${whoCluster(x)}<button class="lx" data-ledit="${esc(x.id)}" aria-label="Edit ${esc(x.text)}">⋯</button></div>
        ${listEdit === x.id ? `<div class="ledit"><span>For</span>${chips(assigneesOf(x), x.private, `data-editfor="${esc(x.id)}"`)}<button class="ghost sm danger2" data-ldel="${esc(x.id)}">Delete</button></div>` : ''}`; }).join('')}</section>`).join('')
      : `<div class="empty"><strong>${listWho === 'mine' ? 'Nothing on your list yet' : 'Nothing here yet'}</strong>Add items above${sugg.length ? ', or start from the suggestions below' : ''}.</div>`}
    ${sugg.length ? `<details class="lsugg"${all.length ? '' : ' open'}><summary>Suggestions for ${esc(t.place || 'this trip')} in December</summary>${sugg.map(([g, xs]) => `<div class="sg"><b>${esc(g)}</b>${xs.map(x => `<label><input type="checkbox" value="${esc(x)}" checked> ${esc(x)}</label>`).join('')}</div>`).join('')}<button class="ghost" type="button" id="addSugg">Add checked items for everyone</button>${pack ? '<p class="tag" style="margin:6px 0 0;white-space:normal">Each person ticks their own copy as they pack.</p>' : ''}</details>` : ''}`;
  // chip pickers (new item and edit)
  const wire = (el, sel, priv, onChange) => el.querySelectorAll('[data-pc]').forEach(b => b.onclick = () => {
    const v = b.dataset.pc;
    if (v === '~private') { priv = !priv; if (priv) sel = []; }
    else if (v === '') { sel = []; priv = false; }
    else { priv = false; sel = sel.includes(v) ? sel.filter(e => e !== v) : [...sel, v]; if (pax.length && sel.length === pax.length) sel = []; }
    onChange(sel, priv);
  });
  wire($('#newFor'), listFor_, listPriv, (sel, priv) => { listFor_ = sel; listPriv = priv; const v = $('#lAdd').text.value; renderLists(); $('#lAdd').text.value = v; $('#lAdd').text.focus(); });
  box.querySelectorAll('[data-editfor]').forEach(el => { const x = lists.find(y => y.id === el.dataset.editfor);
    wire(el, assigneesOf(x), !!x.private, async (sel, priv) => {
      if (priv && x.created_by !== me.id) return toast('Only the person who added this can make it private');
      const { error } = await sb.from('trip_lists').update({ assignees: sel, private: priv, assignee: null }).eq('id', x.id);
      if (error) return fail(error); Object.assign(x, { assignees: sel, private: priv }); renderLists(); reload(); }); });
  box.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { listTab = b.dataset.tab; listEdit = null; renderLists(); });
  box.querySelectorAll('[data-who]').forEach(b => b.onclick = () => { listWho = b.dataset.who; renderLists(); });
  box.querySelectorAll('[data-ledit]').forEach(b => b.onclick = () => { listEdit = listEdit === b.dataset.ledit ? null : b.dataset.ledit; renderLists(); });
  $('#lAdd').onsubmit = async e => {
    e.preventDefault(); const f = e.target, text = f.text.value.trim(); if (!text) return;
    const { error } = await sb.from('trip_lists').insert({ trip_id: t.id, list: listTab, text, assignees: listPriv ? [] : listFor_, private: listPriv, created_by: me.id, pos: Date.now() / 1e3 });
    if (error) return fail(error); f.text.value = ''; reload(); setTimeout(() => $('#lAdd')?.text.focus(), 300);
  };
  box.querySelectorAll('[data-lchk]').forEach(b => b.onclick = async () => {
    const x = lists.find(y => y.id === b.dataset.lchk); if (!x) return;
    let error;
    if (pack) {
      const on = !packedBy(x).includes(mine);
      if (on) listChecks.push({ item_id: x.id, email: mine }); else listChecks = listChecks.filter(c => !(c.item_id === x.id && c.email === mine));
      renderLists(); render();
      ({ error } = on ? await sb.from('trip_list_checks').insert({ item_id: x.id, email: mine }) : await sb.from('trip_list_checks').delete().eq('item_id', x.id).eq('email', mine));
    } else {
      const done = !x.done; x.done = done; x.done_by = done ? me.id : null; renderLists();
      ({ error } = await sb.from('trip_lists').update({ done, done_by: x.done_by }).eq('id', x.id));
    }
    if (error) { fail(error); reload(); }
  });
  box.querySelectorAll('[data-ldel]').forEach(b => b.onclick = async () => {
    const x = lists.find(y => y.id === b.dataset.ldel); if (!x) return;
    const { error } = await sb.from('trip_lists').delete().eq('id', x.id); if (error) return fail(error);
    listEdit = null; reload(); toast(`Removed “${x.text}”`, async () => { const { id, ...rest } = x; await sb.from('trip_lists').insert({ ...rest, created_by: me.id }); reload(); });
  });
  const as = $('#addSugg'); if (as) as.onclick = async () => {
    const picked = [...box.querySelectorAll('.lsugg input:checked')].map(i => i.value); if (!picked.length) return;
    as.disabled = true; const base = Date.now() / 1e3;
    const { error } = await sb.from('trip_lists').insert(picked.map((text, k) => ({ trip_id: t.id, list: listTab, text, assignees: [], private: false, created_by: me.id, pos: base + k })));
    if (error) { as.disabled = false; return fail(error); }
    toast(`Added ${picked.length} item${picked.length == 1 ? '' : 's'}`); reload();
  };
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
  const prev = l.slice(0, 4).map(i => `<span class="pv" style="${tcol(i.type)}"><i></i>${esc(i.title)}</span>`).join('') + (l.length > 4 ? `<span class="pvmore">+${l.length - 4} more</span>` : '');
  const chev = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const list = timeline(l, d, td);
  return `<details class="dtile${d === td ? ' istoday' : ''}${l.length ? '' : ' empty-day'}" data-day="${esc(d)}"${open ? ' open' : ''}>
    <summary><div class="dhead"><div class="dbadge"><small>${fmt(d,{month:'short'})}</small><b>${fmt(d,{day:'numeric'})}</b></div>
      <div class="dh"><h2>${fmt(d,{weekday:'long'})}${d === td ? ' <span class="pill">Today</span>' : ''}</h2>${title ? `<p class="dtitle">${esc(title)}</p>` : (l.length ? '' : '<p class="dtitle">Free day</p>')}</div>
      <div class="dmeta">${wxChip(d, true)}<span class="dcount">${l.length ? `${l.length} plan${l.length == 1 ? '' : 's'}` : 'Nothing planned'}</span>${span ? `<span class="dspan">${span}</span>` : ''}</div>${chev}</div>
      ${l.length ? `<div class="preview">${prev}</div>` : ''}</summary>
    <div class="dbody">${w ? `<div class="dtools"><button class="link" data-title="${esc(d)}">${title ? 'Rename day' : '+ Name this day'}</button>${w ? ` · <button class="link" data-add="${esc(d)}">+ Add a plan</button>` : ''}${l.some(i => i.lat != null) ? ` · <button class="link" data-mapday="${esc(d)}">View on map</button>` : ''}</div>` : ''}
      ${l.length ? `<ol class="tl">${list}</ol>` : `<p class="free">Nothing planned yet.</p>`}</div>
  </details>`;
}
function emptyBox(h, p, d) { return `<div class="empty"><strong>${h}</strong>${p}${d !== undefined ? `<div style="margin-top:12px"><button class="ghost" data-add="${esc(d)}">+ Add something</button></div>` : ''}</div>`; }
function dayBlock(d, l, td, compact, w) {
  const title = cur()?.titles?.[d] || '';
  const stayLine = (() => { const nb = nightBase(cur(), d); return nb ? `<p class="stayln">${HOUSE}Staying at <b>${esc(homeShort(nb))}</b>${morningBase(cur(), d) && morningBase(cur(), d).name !== nb.name ? ` · moving from ${esc(homeShort(morningBase(cur(), d)))}` : ''}</p>` : ''; })();
  const sub = title ? `<p class="dtitle">${esc(title)}${w ? ` <button class="link" data-title="${esc(d)}">Edit</button>` : ''}</p>` : (w ? `<p class="dtitle"><button class="link" data-title="${esc(d)}">+ Name this day</button></p>` : '');
  const head = `<div class="dhead${d === td ? ' istoday' : ''}"><div class="dbadge"><small>${fmt(d,{month:'short'})}</small><b>${fmt(d,{day:'numeric'})}</b></div><div class="dh"><h2>${fmt(d,{weekday:'long'})}${d === td ? ' <span class="pill">Today</span>' : ''}${wxChip(d)}</h2>${sub}${stayLine}</div>${l.length ? `<span class="dcount">${l.length} plan${l.length == 1 ? '' : 's'}${l.some(i => i.lat != null) ? ` · <a href="#" data-mapday="${esc(d)}">Map</a>` : ''}</span>` : ''}</div>`;
  if (!l.length) return head + (compact ? `<p class="free">Nothing planned${w ? ` · <a href="#" data-add="${esc(d)}">add something</a>` : ''}</p>` : emptyBox('A free day', 'Nothing planned yet.', w ? d : undefined));
  return head + `<ol class="tl">${timeline(l, d, td)}</ol>`;
}
function card(i) {
  const tp = tkey(i.type), t = cur();
  const map = i.place ? `<a class="maplink" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(i.place)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c-4 0-7 3-7 7 0 5 7 13 7 13s7-8 7-13c0-4-3-7-7-7z" fill="currentColor"/></svg>${esc(i.place)}</a>` : '';
  const link = /^https?:\/\//.test(i.link || '') ? `<a href="${esc(i.link)}" target="_blank" rel="noopener">Website</a>` : '';
  const bks = bookings.filter(b => b.item === i.id);
  const hb = i.day && i.lat != null && i.type !== 'flight' && i.type !== 'stay' ? (nightBase(t, i.day) || morningBase(t, i.day)) : null;
  const hk = hb && hb.lat != null ? hav(hb, i) : null;
  const meta = [i.type !== 'stay' && i.type !== 'flight' ? payChip(i, canEdit(t)) : (i.pay ? payChip(i, canEdit(t)) : ''), hk != null && hk >= 0.05 && hk < 300 ? `<span class="tag homedist" title="From ${esc(hb.name)}">${HOUSE}${fmtDist(hk)} from ${esc(homeShort(hb))}</span>` : '', bks.length ? `<span class="tktag" data-book="${esc(bks[0].id)}" role="link"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS.ticket}</svg>${bks.length > 1 ? bks.length + ' tickets' : 'Tickets'}</span>` : '', i.conf ? `<span class="tag">Conf. <b>${esc(i.conf)}</b></span>` : '', parseFloat(i.cost) ? `<span class="tag">${esc(money(parseFloat(i.cost), t?.cur))}</span>` : '', link].filter(Boolean).join('');
  const pu = photoUrl(i.photo);
  return `<li class="it ${tp}${i.done ? ' done' : ''}" style="${tcol(tp)}"><div class="time">${i.start ? esc(t12(i.start)) : ''}${i.end ? `<small>to ${esc(t12(i.end))}</small>` : ''}</div><div class="dot">${svg(tp)}</div><button class="card${pu ? ' hasphoto' : ''}" data-id="${esc(i.id)}"${pu ? ` style="--img:url(&quot;${esc(pu)}&quot;)"` : ''}><span class="tlabel">${esc(ty(tp).label)}${i.done ? ' · Done' : ''}</span><h3>${esc(i.title)}</h3>${map}${i.notes ? `<p>${esc(i.notes)}</p>` : ''}${meta ? `<div class="tags">${meta}</div>` : ''}</button></li>`;
}

let lastListView = null;
$('#vsw').addEventListener('click', e => {
  const b = e.target.closest('[data-vw]'); if (!b) return;
  const to = b.dataset.vw, isList = !['map', 'cal', 'today'].includes(view);
  if (isList) lastListView = view;
  if (to === 'list') view = isList ? view : (lastListView || 'all');
  else { if (to === 'map' && isList && view && view !== 'all' && view !== 'ideas') mapDay = view; view = to; }
  render(); window.scrollTo({ top: 0 });
});

// ── Sheets ─────────────────────────────────────────────────────────
function openSheet(id) { $(id).classList.add('open'); setTimeout(() => $(id).querySelector('input:not([type=radio]):not(:disabled),select:not(:disabled)')?.focus(), 60); }
function closeSheets() { document.querySelectorAll('.scrim').forEach(s => s.classList.remove('open')); }
document.querySelectorAll('[data-close]').forEach(b => b.onclick = closeSheets);
document.querySelectorAll('.scrim').forEach(s => s.addEventListener('click', e => { if (e.target === s) closeSheets(); }));
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (document.querySelector('.scrim.open')) closeSheets(); else if (!$('#lightbox').hidden) closeLight(); else if (!$('#albumOv').hidden) closeAlbum(); else if (!$('#globeOv').hidden) closeGlobe(); else if (!$('#docsOv').hidden) closeDocs(); else if (!$('#pollsOv').hidden) closePolls(); else if (!$('#listsOv').hidden) closeLists(); else if (!$('#bookOv').hidden) closeBookings(); else if (!$('#plansOv').hidden) closePlans(); });

// ── Photos (Supabase Storage bucket "photos": <trip id>/<plan id>-<random>.jpg) ──
const photoUrl = p => p && /^[0-9a-f-]{36}\/[\w.-]+$/i.test(p) ? sb.storage.from('photos').getPublicUrl(p).data.publicUrl : '';
let editPhoto = { file: null, remove: false, url: '' };
function shrinkImage(file, max = 1600) {                    // resize on the device before upload
  return new Promise((ok, no) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      c.toBlob(b => b ? ok(b) : no(new Error('Could not read that image')), 'image/jpeg', .82);
    };
    img.onerror = () => { URL.revokeObjectURL(u); no(new Error('That file isn’t an image this browser can read')); };
    img.src = u;
  });
}
async function savePhoto(itemId, file, oldPath) {
  try {
    const blob = await shrinkImage(file), path = `${curId}/${itemId}-${Date.now().toString(36)}.jpg`;
    const up = await sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
    if (up.error) throw up.error;
    const { error } = await sb.from('items').update({ photo_path: path }).eq('id', itemId);
    if (error) throw error;
    if (oldPath) sb.storage.from('photos').remove([oldPath]);
    const it = items.find(x => x.id === itemId); if (it) it.photo = path;
    toast('Photo added'); reload(); return true;
  } catch (e) { fail(e); return false; }
}
function showPhoto(w) {
  const prev = $('#phPrev'), has = !!editPhoto.url && !editPhoto.remove;
  prev.style.backgroundImage = has ? `url("${editPhoto.url}")` : '';
  prev.classList.toggle('empty', !has);
  prev.textContent = has ? '' : 'No photo yet';
  $('#phPick').hidden = !w; $('#phPickTxt').textContent = has ? 'Change photo' : 'Add a photo';
  $('#phRemove').hidden = !w || !has;
}
$('#phInput').onchange = e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (!/^image\//.test(f.type)) return toast('Choose an image file');
  editPhoto.file = f; editPhoto.remove = false; editPhoto.url = URL.createObjectURL(f); showPhoto(true);
};
$('#phRemove').onclick = () => { editPhoto.file = null; editPhoto.remove = true; showPhoto(true); };
let quickPhotoFor = null;
$('#quickPhoto').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; const it = items.find(x => x.id === quickPhotoFor);
  if (!f || !it) return;
  toast('Uploading photo…'); await savePhoto(it.id, f, it.photo);
};
// tap the chip on a tile → a small menu to set what's needed at the door
function openPayMenu(anchor) {
  const it = items.find(x => x.id === anchor.dataset.pay); if (!it) return;
  const m = $('#payMenu'), opts = [['due'], ['pass'], ['paid'], ['free'], ...(it.pay ? [['', 'Clear']] : [])];
  m.innerHTML = `<p>${esc(it.title)}</p>` + opts.map(([k, lab]) => `<button class="pm ${payCls(k) || 'clear'}${it.pay === k ? ' on' : ''}" data-v="${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${PAYIC[k || 'clear']}</svg>${esc(lab || payLabel(k))}</button>`).join('');
  m.hidden = false;
  const r = anchor.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
  m.style.left = Math.max(8, Math.min(innerWidth - mw - 8, r.left)) + 'px';
  m.style.top = (r.bottom + 6 + mh > innerHeight - 8 ? Math.max(8, r.top - mh - 6) : r.bottom + 6) + 'px';
  m.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { if (b.dataset.v === 'due') return askPP(it, anchor); m.hidden = true; setPay(it, b.dataset.v); });
  m.querySelector('.on')?.focus() || m.querySelector('button').focus();
}
// optional cost per person for "Pay on arrival"
function askPP(it, anchor) {
  const m = $('#payMenu'), t = cur();
  m.innerHTML = `<p>${esc(it.title)}</p><form class="ppform"><label><span class="pph">Cost per person <em>(optional)</em></span><span class="ppin"><i>${esc(t?.cur || '')}</i><input name="pp" inputmode="decimal" placeholder="0.00" value="${esc(it.pay === 'due' && it.pp !== '' ? it.pp : '')}" autocomplete="off"></span></label>
    <div class="acts"><button class="primary sm">Save</button><button type="button" class="ghost sm" data-skip>${it.pp !== '' && it.pay === 'due' ? 'Clear amount' : 'Skip'}</button></div></form>`;
  const f = m.querySelector('form'), r = anchor.getBoundingClientRect(), mh = m.offsetHeight;
  m.style.top = (r.bottom + 6 + mh > innerHeight - 8 ? Math.max(8, r.top - mh - 6) : r.bottom + 6) + 'px';
  f.onsubmit = e => { e.preventDefault(); const v = f.pp.value.replace(/[^0-9.]/g, ''); m.hidden = true; setPay(it, 'due', v && parseFloat(v) ? v : ''); };
  f.querySelector('[data-skip]').onclick = () => { m.hidden = true; setPay(it, 'due', ''); };
  f.pp.focus(); f.pp.select();
}
document.addEventListener('pointerdown', e => { const m = $('#payMenu'); if (!m.hidden && !e.target.closest('#payMenu') && !e.target.closest('[data-pay]')) m.hidden = true; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#payMenu').hidden) { $('#payMenu').hidden = true; e.stopImmediatePropagation(); } else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-pay]')) { e.preventDefault(); e.stopPropagation(); openPayMenu(e.target); } }, true);
async function setPay(it, v, pp) {
  const was = it.pay, wasPP = it.pp;
  if (v !== 'due') pp = it.pp;                                   // keep any amount in case it's switched back
  if (was === v && String(wasPP) === String(pp ?? '')) return;
  it.pay = v; it.pp = pp ?? ''; render(); if (!$('#plansOv').hidden) renderPlans();
  const row = { pay: v || null }; if (v === 'due' && (it.pp !== '' || wasPP !== '')) row.pay_pp = it.pp === '' ? null : Number(it.pp);
  const { error } = await sb.from('items').update(row).eq('id', it.id);
  if (error) { it.pay = was; it.pp = wasPP; render(); return fail(error); }
  toast(v ? `${it.title}: ${payText(it)}` : `${it.title}: cleared`, () => setPay(it, was, wasPP));
}
async function toggleDone(it) {
  if (!canCheck(trips.find(x => x.id === it.trip))) return toast('Ask the organizer for “Can check off” access to tick plans off');
  const was = it.done; it.done = !was; render(); if (!$('#plansOv').hidden) renderPlans();
  const { error } = await sb.from('items').update({ done: it.done }).eq('id', it.id);
  if (error) { it.done = was; render(); return fail(error); }
}


// ── Bookings & tickets (private bucket "tickets": <trip id>/<booking id>/<file>) ──
let bookingsReady = false, bookView = null, bookEditing = null, bookFiles = [], bookNew = [];
const KINDS = { flight:['Flight','plane'], train:['Train','train'], stay:['Stay','bed'], food:['Restaurant','food'], ticket:['Tickets & entry','ticket'], other:['Other','note'] };
const bookRow = r => ({ id:r.id, trip:r.trip_id, item:r.item_id || '', kind:KINDS[r.kind] ? r.kind : 'other', title:r.title, day:r.day || '', time:r.time || '', conf:r.conf || '', notes:r.notes || '', files:Array.isArray(r.files) ? r.files : [] });
const signed = {};
async function signUrls(paths, bucket = 'tickets') {
  const k = p => bucket + ':' + p;
  const need = [...new Set(paths)].filter(p => p && (!signed[k(p)] || signed[k(p)].exp < Date.now() + 60e3));
  for (let n = 0; n < need.length; n += 100) {
    const { data } = await sb.storage.from(bucket).createSignedUrls(need.slice(n, n + 100), 3600);
    for (const d of data || []) if (d.signedUrl) signed[k(d.path)] = { url: d.signedUrl, exp: Date.now() + 3500e3 };
  }
  return Object.fromEntries(paths.map(p => [p, signed[k(p)]?.url || '']));
}
function openBookings(id) { bookView = id || null; $('#bookOv').hidden = false; document.body.classList.add('ovopen'); renderBookings(); }
function closeBookings() { $('#bookOv').hidden = true; bookView = null; if ($('#plansOv').hidden) document.body.classList.remove('ovopen'); }
$('#bookOv').addEventListener('click', e => { if (e.target.id === 'bookOv' || e.target.closest('[data-closebk]')) closeBookings(); });
const whenTxt = b => b.day ? fmt(b.day, {weekday:'short', month:'short', day:'numeric'}) + (b.time ? ' · ' + t12(b.time) : '') : 'No date';
async function renderBookings() {
  const t = cur(); if (!t) return closeBookings();
  const w = canEdit(t), box = $('#bookBody'), list = bookings.filter(b => b.trip === t.id).sort((a, b) => (a.day || '9').localeCompare(b.day || '9') || (a.time || '99').localeCompare(b.time || '99'));
  $('#bookAdd').hidden = !w || !bookingsReady;
  if (!bookingsReady) { $('#bookSub').textContent = ''; box.innerHTML = `<div class="empty"><strong>One setup step left</strong>Run <code>supabase/06-bookings.sql</code> in Supabase’s SQL Editor, then reload.</div>`; return; }
  const b = bookView && list.find(x => x.id === bookView);
  if (b) {                                         // ── one booking, ready to show at the door
    $('#bookSub').textContent = KINDS[b.kind][0];
    const plan = items.find(i => i.id === b.item);
    box.innerHTML = `<div class="bkview"><button class="link" id="bkBack">← All bookings</button>
      <h3 class="bkt">${esc(b.title)}</h3><p class="bkw">${esc(whenTxt(b))}${plan ? ` · for <button class="link" id="bkPlan">${esc(plan.title)}</button>` : ''}</p>
      ${b.conf ? `<div class="bkconf"><span>Confirmation</span><b>${esc(b.conf)}</b><button class="ghost sm" id="bkCopy">Copy</button></div>` : ''}
      ${b.notes ? `<p class="bknotes">${esc(b.notes)}</p>` : ''}
      <div class="bkfiles" id="bkFiles">${b.files.length ? b.files.map(f => `<div class="bkfile" data-path="${esc(f.path)}">${/pdf/i.test(f.type) ? `<div class="bkpdf"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS.note}</svg><span>${esc(f.name || 'Ticket.pdf')}</span><a class="primary btnlink" target="_blank" rel="noopener" data-open="${esc(f.path)}">Open PDF</a></div>` : `<img alt="${esc(f.name || 'Ticket')}" data-img="${esc(f.path)}">`}</div>`).join('') : `<p class="status">No ticket files yet.${w ? ' Tap Edit to add a photo, screenshot or PDF.' : ''}</p>`}</div>
      <p class="tag" style="white-space:normal">Tip: turn your screen brightness up before scanning a QR code. Ticket links need a connection, so screenshot the important ones before you go.</p>
      ${w ? `<div class="acts"><button class="ghost" id="bkEdit">Edit booking</button></div>` : ''}</div>`;
    $('#bkBack').onclick = () => { bookView = null; renderBookings(); };
    const cp = $('#bkCopy'); if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(b.conf); toast('Copied ' + b.conf); } catch (e) { toast(b.conf); } };
    const pl = $('#bkPlan'); if (pl) pl.onclick = () => openItem(plan);
    const ed = $('#bkEdit'); if (ed) ed.onclick = () => openBookForm(b);
    const urls = await ticketLocal(b.files.map(f => f.path));
    if (!navigator.onLine && b.files.some(f => !urls[f.path])) toast('Some ticket files weren’t downloaded before you went offline');
    box.querySelectorAll('[data-img]').forEach(img => { img.src = urls[img.dataset.img]; img.onclick = () => img.classList.toggle('zoom'); });
    box.querySelectorAll('[data-open]').forEach(a => a.href = urls[a.dataset.open]);
    return;
  }
  bookView = null;
  const fromPlans = items.filter(i => i.trip === t.id && i.conf && !bookings.some(x => x.item === i.id));
  const nb = new Set(fromPlans.map(i => i.conf)).size;
  $('#bookSub').textContent = `${t.name} · ${list.length} booking${list.length == 1 ? '' : 's'} · tap one to show its tickets`;
  box.innerHTML = (list.length ? `<div class="bkgrid">${list.map(b => `<button class="bkcard" data-bk="${esc(b.id)}" style="${tcol(b.kind === 'ticket' ? 'activity' : b.kind === 'other' ? 'note' : b.kind === 'train' ? 'transit' : b.kind)}">
      <span class="bki"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[KINDS[b.kind][1]]}</svg></span>
      <span class="bkx"><strong>${esc(b.title)}</strong><em>${esc(whenTxt(b))}</em>${b.conf ? `<em>Conf. <b>${esc(b.conf)}</b></em>` : ''}</span>
      <span class="bkthumbs">${b.files.slice(0, 3).map(f => /pdf/i.test(f.type) ? '<span class="th pdf">PDF</span>' : `<span class="th" data-th="${esc(f.path)}"></span>`).join('')}${b.files.length ? '' : '<span class="nofile">No ticket yet</span>'}</span></button>`).join('')}</div>`
    : `<div class="empty"><strong>No bookings yet</strong>Add flights, hotels, restaurant reservations and attraction tickets, with photos, screenshots or PDFs of the tickets and QR codes.</div>`)
    + (w && fromPlans.length ? `<div class="bkimport"><span>${fromPlans.length} plan${fromPlans.length == 1 ? ' has a' : 's have'} confirmation number${fromPlans.length == 1 ? '' : 's'} but no booking yet: ${fromPlans.slice(0, 4).map(i => esc(i.title)).join(', ')}${fromPlans.length > 4 ? '…' : ''}</span><button class="ghost" id="bkImport">Create ${nb} booking${nb == 1 ? '' : 's'}</button></div>` : '');
  box.querySelectorAll('[data-bk]').forEach(c => c.onclick = () => { bookView = c.dataset.bk; renderBookings(); });
  const im = $('#bkImport'); if (im) im.onclick = async () => {
    im.disabled = true;
    // one booking per confirmation number (e.g. four Delta legs share one)
    const groups = {}; for (const i of fromPlans) (groups[i.conf] = groups[i.conf] || []).push(i);
    const rows = Object.values(groups).map(g => { const i = g[0], flight = g.every(x => x.type === 'flight');
      return { trip_id: t.id, item_id: g.length === 1 ? i.id : null, kind: flight ? 'flight' : i.type === 'food' ? 'food' : i.type === 'stay' ? 'stay' : i.type === 'transit' ? 'train' : 'ticket',
        title: flight && g.length > 1 ? `Flights (${g.length} legs)` : i.title, day: i.day || null, time: i.start || null, conf: i.conf,
        notes: flight && g.length > 1 ? g.map(x => `${x.title} — ${x.day ? fmt(x.day, {month:'short', day:'numeric'}) : ''} ${t12(x.start)}`).join('\n') : null, files: [] }; });
    const { error } = await sb.from('bookings').insert(rows);
    if (error) return fail(error);
    toast(`Created ${rows.length} booking${rows.length == 1 ? '' : 's'}`); reload();
  };
  const ths = [...box.querySelectorAll('[data-th]')];
  if (ths.length) { const urls = await ticketLocal(ths.map(x => x.dataset.th)); ths.forEach(x => { if (urls[x.dataset.th]) x.style.backgroundImage = `url("${urls[x.dataset.th]}")`; }); }
}
$('#bookAdd').onclick = () => openBookForm(null);

function openBookForm(b) {
  const t = cur(), f = $('#bookForm'); bookEditing = b; bookFiles = b ? [...b.files] : []; bookNew = [];
  $('#bookH').textContent = b ? 'Edit booking' : 'Add a booking';
  f.kind.innerHTML = Object.entries(KINDS).map(([k, [l]]) => `<option value="${k}">${l}</option>`).join('');
  f.day.innerHTML = '<option value="">No date</option>' + daysOf(t).map(d => `<option value="${d}">${fmt(d, {weekday:'short', month:'short', day:'numeric'})}</option>`).join('');
  f.item.innerHTML = '<option value="">Not linked to a plan</option>' + items.filter(i => i.trip === t.id).sort((a, x) => (a.day || '9').localeCompare(x.day || '9') || byPos(a, x)).map(i => `<option value="${esc(i.id)}">${i.day ? fmt(i.day, {month:'short', day:'numeric'}) + ' · ' : ''}${esc(i.title)}</option>`).join('');
  f.kind.value = b?.kind || 'ticket'; f.title.value = b?.title || ''; f.day.value = b?.day || ''; f.time.value = b?.time || ''; f.conf.value = b?.conf || ''; f.notes.value = b?.notes || ''; f.item.value = b?.item || '';
  $('#delBook').hidden = !b; renderBookFiles(); openSheet('#bookScrim');
}
$('#bookForm').item.onchange = e => {           // linking a plan fills in blanks from it
  const i = items.find(x => x.id === e.target.value), f = $('#bookForm'); if (!i) return;
  if (!f.title.value) f.title.value = i.title; if (!f.day.value) f.day.value = i.day || ''; if (!f.time.value) f.time.value = i.start || ''; if (!f.conf.value) f.conf.value = i.conf || '';
};
function renderBookFiles() {
  $('#bkFileList').innerHTML = [...bookFiles.map((f, k) => `<div class="bfile"><span>${/pdf/i.test(f.type) ? 'PDF' : 'Image'} · ${esc(f.name || 'file')}</span><button type="button" class="ghost sm" data-rmf="${k}">Remove</button></div>`),
    ...bookNew.map((f, k) => `<div class="bfile new"><span>${/pdf/i.test(f.type) ? 'PDF' : 'Image'} · ${esc(f.name)} <em>(uploads when you save)</em></span><button type="button" class="ghost sm" data-rmn="${k}">Remove</button></div>`)].join('') || '<p class="tag" style="margin:0">No files yet.</p>';
  $('#bkFileList').querySelectorAll('[data-rmf]').forEach(x => x.onclick = () => { bookFiles.splice(+x.dataset.rmf, 1); renderBookFiles(); });
  $('#bkFileList').querySelectorAll('[data-rmn]').forEach(x => x.onclick = () => { bookNew.splice(+x.dataset.rmn, 1); renderBookFiles(); });
}
$('#bkFileIn').onchange = e => {
  for (const f of e.target.files) { if (!/^image\/|pdf$/i.test(f.type)) { toast(f.name + ' isn’t an image or PDF'); continue; } if (f.size > 20e6) { toast(f.name + ' is over 20 MB'); continue; } bookNew.push(f); }
  e.target.value = ''; renderBookFiles();
};
$('#bookForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, t = cur(), was = bookEditing;
  const row = { trip_id: t.id, kind: f.kind.value, title: f.title.value.trim(), day: f.day.value || null, time: f.time.value || null, conf: f.conf.value.trim() || null, notes: f.notes.value.trim() || null, item_id: f.item.value || null };
  if (!row.title) return;
  const btn = f.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = bookNew.length ? 'Uploading…' : 'Saving…';
  try {
    let id = was?.id;
    if (!id) { const r = await sb.from('bookings').insert({ ...row, files: [] }).select('id').single(); if (r.error) throw r.error; id = r.data.id; }
    const files = [...bookFiles];
    for (const file of bookNew) {
      const pdf = /pdf$/i.test(file.type), blob = pdf ? file : (file.size > 1.5e6 ? await shrinkImage(file, 2200) : file);
      const ext = pdf ? 'pdf' : blob.type === 'image/jpeg' ? 'jpg' : (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `${t.id}/${id}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.${ext}`;
      const up = await sb.storage.from('tickets').upload(path, blob, { contentType: pdf ? 'application/pdf' : blob.type || 'image/jpeg' });
      if (up.error) throw up.error;
      files.push({ path, name: file.name.slice(0, 80), type: pdf ? 'application/pdf' : 'image' });
    }
    const gone = (was?.files || []).filter(x => !files.some(y => y.path === x.path)).map(x => x.path);
    const { error } = await sb.from('bookings').update({ ...row, files }).eq('id', id);
    if (error) throw error;
    if (gone.length) sb.storage.from('tickets').remove(gone);
    closeSheets(); toast(was ? 'Booking saved' : 'Booking added'); bookView = id; reload();
    if ($('#bookOv').hidden) openBookings(id);
  } catch (err) { fail(err); } finally { btn.disabled = false; btn.textContent = 'Save'; }
};
$('#delBook').onclick = async () => {
  const b = bookEditing, btn = $('#delBook'); if (!b) return;
  if (btn.dataset.sure !== '1') { btn.dataset.sure = '1'; btn.textContent = 'Tap again to delete'; setTimeout(() => { btn.dataset.sure = ''; btn.textContent = 'Delete'; }, 4000); return; }
  btn.dataset.sure = ''; btn.textContent = 'Delete'; closeSheets();
  const { error } = await sb.from('bookings').delete().eq('id', b.id);
  if (error) return fail(error);
  if (b.files.length) sb.storage.from('tickets').remove(b.files.map(x => x.path));
  bookView = null; toast('Booking deleted'); reload();
};


// ── Trip album: everyone on the trip adds photos; each shows who took it ──
// private bucket "album": <trip id>/<user id>/<photo>.jpg (+ _t.jpg thumbnail)
let folders = [], albumFolder = 'all', albumSel = null;   // albumSel: a Set while picking photos to move
let album = [], albumReady = false, albumLoaded = false, albumSeen = {}, seenDb = false, albumNewIds = new Set(), albumWho = 'all', lightIdx = -1, lightList = [], slideTimer = null;
const pkey = uid => (profById(uid)?.email || (uid === me?.id ? me.email : '') || uid).toLowerCase();
const personName = uid => profById(uid)?.full_name || (uid === me?.id ? me.name : '') || 'A passenger';
async function photoTakenAt(file) {             // EXIF DateTimeOriginal if present, else the file's date
  try {
    const buf = new Uint8Array(await file.slice(0, 196608).arrayBuffer());
    let txt = ''; for (let k = 0; k < buf.length; k++) txt += String.fromCharCode(buf[k]);
    const m = txt.match(/(20\d\d):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/);
    if (m) return new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  } catch (e) {}
  return new Date(file.lastModified || Date.now());
}
// ── New-photo notifications ──
try { Object.assign(albumSeen, JSON.parse(localStorage.getItem('wp.albumSeen') || '{}')); } catch (e) {}
function unreadPhotos(t) {
  if (!t || !me) return [];
  const seen = albumSeen[t.id] || '';
  return album.filter(p => p.trip_id === t.id && p.user_id !== me.id && String(p.created_at) > seen);
}
async function markAlbumSeen(t) {
  const mine = album.filter(p => p.trip_id === t.id);
  if (!mine.length) return;
  const latest = mine.map(p => String(p.created_at)).sort().pop();     // server time of the newest photo, so clocks can't drift
  if ((albumSeen[t.id] || '') >= latest) return;
  albumSeen[t.id] = latest;
  try { localStorage.setItem('wp.albumSeen', JSON.stringify(albumSeen)); } catch (e) {}
  if (seenDb) await sb.from('album_seen').upsert({ user_id: me.id, trip_id: t.id, seen_at: latest });
  render();
}
function announcePhotos(fresh) {
  if (!fresh.length) return;
  const byTrip = {};
  for (const p of fresh) ((byTrip[p.trip_id] = byTrip[p.trip_id] || {})[p.user_id] = (byTrip[p.trip_id][p.user_id] || 0) + 1);
  const [tripId, who] = Object.entries(byTrip)[0], names = Object.entries(who);
  const tr = trips.find(x => x.id === tripId), total = fresh.filter(p => p.trip_id === tripId).length;
  const msg = names.length === 1 ? `${personName(names[0][0]).split(' ')[0]} added ${names[0][1]} photo${names[0][1] == 1 ? '' : 's'}` : `${total} new photos from ${names.length} people`;
  const where = tripId === curId ? ' to the album' : ` to ${tr?.name || 'a trip'}`;
  if (!$('#albumOv').hidden && tripId === curId) { fresh.forEach(p => albumNewIds.add(p.id)); markAlbumSeen(tr); }
  toast(msg + where, () => { if (tripId !== curId) { curId = tripId; view = null; render(); } openAlbum(); }, 'View', 9000);
  if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
    try { new Notification('Waypoint', { body: msg + where, icon: 'icon.svg', tag: 'album-' + tripId }); } catch (e) {}
  }
}
function openAlbum() { const t = cur(); albumNewIds = new Set(unreadPhotos(t).map(p => p.id)); $('#albumOv').hidden = false; document.body.classList.add('ovopen'); renderAlbum(); markAlbumSeen(t); }
function closeAlbum() { albumSel = null; stopSlides(); $('#albumOv').hidden = true; if ($('#plansOv').hidden && $('#bookOv').hidden) document.body.classList.remove('ovopen'); }
$('#albumOv').addEventListener('click', e => { if (e.target.id === 'albumOv' || e.target.closest('[data-closeal]')) closeAlbum(); });
function albumFor(t) {
  return album.filter(p => p.trip_id === t.id).sort((a, b) => String(a.taken_at || a.created_at).localeCompare(String(b.taken_at || b.created_at)));
}
async function renderAlbum() {
  const t = cur(); if (!t) return closeAlbum();
  const box = $('#albumBody'), all = albumFor(t);
  $('#albumAdd').hidden = !albumReady; $('#albumSlides').hidden = !all.length;
  if (!albumReady) { $('#albumSub').textContent = ''; box.innerHTML = `<div class="empty"><strong>One setup step left</strong>Run <code>supabase/07-album.sql</code> in Supabase’s SQL Editor, then reload.</div>`; return; }
  const people = [...new Set(all.map(p => p.user_id))];
  if (albumWho !== 'all' && !people.includes(albumWho)) albumWho = 'all';
  const fs = folders.filter(f => f.trip_id === t.id).sort((a, b) => a.name.localeCompare(b.name));
  if (albumFolder !== 'all' && albumFolder !== 'none' && !fs.some(f => f.id === albumFolder)) albumFolder = 'all';
  const inFolder = p => albumFolder === 'all' || (albumFolder === 'none' ? !p.folder_id || !fs.some(f => f.id === p.folder_id) : p.folder_id === albumFolder);
  const list = (albumWho === 'all' ? all : all.filter(p => p.user_id === albumWho)).filter(inFolder);
  lightList = list;
  $('#albumSub').textContent = `${t.name} · ${all.length} photo${all.length == 1 ? '' : 's'} from ${people.length || 0} ${people.length == 1 ? 'person' : 'people'}`;
  const chips = people.length > 1 || albumWho !== 'all' ? `<div class="afilter"><button class="mchip${albumWho === 'all' ? ' on' : ''}" data-who="all">Everyone</button>${people.map(u => `<button class="mchip who${albumWho === u ? ' on' : ''}" data-who="${esc(u)}">${avatar(personName(u), pkey(u), ' sm')}${esc(personName(u).split(' ')[0])} <span>${all.filter(p => p.user_id === u).length}</span></button>`).join('')}</div>` : '';
  const days = daysOf(t), groups = {};
  for (const [k, p] of list.entries()) { const d = p.day && (days.includes(p.day) ? p.day : 'other') || 'other'; (groups[d] = groups[d] || []).push([k, p]); }
  const order = [...days.filter(d => groups[d]), ...(groups.other ? ['other'] : [])];
  const fcount = id => all.filter(p => id === 'none' ? !p.folder_id || !fs.some(f => f.id === p.folder_id) : p.folder_id === id).length;
  const cur_f = fs.find(f => f.id === albumFolder);
  const fbar = `<div class="afolders" role="group" aria-label="Folders">
      <button class="afold${albumFolder === 'all' ? ' on' : ''}" data-fold="all"><span class="fic" aria-hidden="true">🖼️</span>All photos <em>${all.length}</em></button>
      ${fs.map(f => `<button class="afold${albumFolder === f.id ? ' on' : ''}" data-fold="${esc(f.id)}"><span class="fic" aria-hidden="true">📁</span>${esc(f.name)} <em>${fcount(f.id)}</em></button>`).join('')}
      ${fs.length ? `<button class="afold${albumFolder === 'none' ? ' on' : ''}" data-fold="none"><span class="fic" aria-hidden="true">🗂️</span>Not in a folder <em>${fcount('none')}</em></button>` : ''}
      <button class="afold add" id="fNew"><span class="fic" aria-hidden="true">＋</span>New folder</button>
    </div>
    ${cur_f ? `<div class="afhead"><b>📁 ${esc(cur_f.name)}</b><span><button class="link" id="fRename">Rename</button> · <button class="link danger" id="fDelete">Delete folder</button></span></div>` : ''}
    ${all.length ? `<div class="aselbar">${albumSel ? `<b>${albumSel.size} selected</b><button class="primary sm" id="selMove"${albumSel.size ? '' : ' disabled'}>Move to folder…</button><button class="ghost sm" id="selAll">Select all</button><button class="ghost sm" id="selDone">Cancel</button>`
      : `<button class="ghost sm" id="selStart">Select photos</button><span class="tag">to put them in a folder${albumFolder !== 'all' && albumFolder !== 'none' ? ' · photos you add now go into this folder' : ''}</span>`}</div>` : ''}`;
  box.innerHTML = chips + fbar + (list.length ? order.map(d => `<section class="aday"><h3>${d === 'other' ? 'Before & after the trip' : `${fmt(d, {weekday:'long', month:'long', day:'numeric'})}${t.titles?.[d] ? ` <span>${esc(t.titles[d])}</span>` : ''}`}<em>${groups[d].length}</em></h3>
      <div class="agrid">${groups[d].map(([k, p]) => `<button class="aph${albumNewIds.has(p.id) ? ' isnew' : ''}" data-k="${k}" aria-label="Photo by ${esc(personName(p.user_id))}"><span class="aimg" data-th="${esc(p.thumb || p.path)}"></span>${albumNewIds.has(p.id) ? '<span class="newtag">New</span>' : ''}${avatar(personName(p.user_id), pkey(p.user_id), ' sm by')}${p.caption ? `<span class="acap">${esc(p.caption)}</span>` : ''}</button>`).join('')}</div></section>`).join('')
    : all.length ? `<div class="empty"><strong>Nothing here yet</strong>${cur_f ? `Tap <b>Select photos</b> under <b>All photos</b> to move some into “${esc(cur_f.name)}”, or add new ones while this folder is open.` : 'No photos match.'}</div>`
    : `<div class="empty"><strong>No photos yet</strong>Everyone on the trip can add photos here. Each one shows who took it, and they’re grouped by the day they were taken.</div>`);
  // selected look
  if (albumSel) box.querySelectorAll('.aph').forEach(b => { const p = list[+b.dataset.k]; b.classList.add('picking'); b.classList.toggle('picked', albumSel.has(p.id)); b.setAttribute('aria-pressed', albumSel.has(p.id)); });
  box.querySelectorAll('[data-fold]').forEach(b => b.onclick = () => { albumFolder = b.dataset.fold; renderAlbum(); });
  $('#fNew').onclick = () => newFolder();
  const rn = $('#fRename'); if (rn) rn.onclick = async () => { const name = (prompt('Rename folder', cur_f.name) || '').trim().slice(0, 40); if (!name || name === cur_f.name) return;
    cur_f.name = name; renderAlbum(); const { error } = await sb.from('trip_photo_folders').update({ name }).eq('id', cur_f.id); if (error) { fail(error); reload(); } };
  const dl = $('#fDelete'); if (dl) dl.onclick = async () => {
    if (dl.dataset.sure !== '1') { dl.dataset.sure = '1'; dl.textContent = 'Tap again: photos stay in All photos'; setTimeout(() => { if (dl.isConnected) { dl.dataset.sure = ''; dl.textContent = 'Delete folder'; } }, 4000); return; }
    const { error } = await sb.from('trip_photo_folders').delete().eq('id', cur_f.id); if (error) return fail(error);
    folders = folders.filter(f => f.id !== cur_f.id); album.forEach(p => { if (p.folder_id === cur_f.id) p.folder_id = null; }); albumFolder = 'all'; renderAlbum(); toast(`Deleted “${cur_f.name}”. Its photos are still in All photos.`); };
  const ss = $('#selStart'); if (ss) ss.onclick = () => { albumSel = new Set(); renderAlbum(); };
  const sd = $('#selDone'); if (sd) sd.onclick = () => { albumSel = null; renderAlbum(); };
  const sa = $('#selAll'); if (sa) sa.onclick = () => { list.forEach(p => albumSel.add(p.id)); renderAlbum(); };
  const sm = $('#selMove'); if (sm) sm.onclick = () => folderMenu(sm, [...albumSel]);
  box.querySelectorAll('[data-who]').forEach(b => b.onclick = () => { albumWho = b.dataset.who; renderAlbum(); });
  box.querySelectorAll('.aph').forEach(b => b.onclick = () => { if (albumSel) { const id = list[+b.dataset.k].id; albumSel.has(id) ? albumSel.delete(id) : albumSel.add(id); renderAlbum(); } else openLight(+b.dataset.k); });
  const ths = [...box.querySelectorAll('[data-th]')];
  if (ths.length) { const urls = await signUrls(ths.map(x => x.dataset.th), 'album'); ths.forEach(x => { if (urls[x.dataset.th]) x.style.backgroundImage = `url("${urls[x.dataset.th]}")`; }); }
}
$('#albumIn').onchange = async e => {
  const t = cur(), files = [...e.target.files].filter(f => /^image\//.test(f.type)); e.target.value = '';
  if (!t || !files.length) return;
  const dayOf = d => iso(d);
  let ok = 0;
  for (const [n, f] of files.entries()) {
    toast(`Uploading ${n + 1} of ${files.length}…`);
    try {
      const taken = await photoTakenAt(f), base = `${t.id}/${me.id}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
      const [big, small] = [await shrinkImage(f, 2400), await shrinkImage(f, 520)];
      for (const [path, blob] of [[base + '.jpg', big], [base + '_t.jpg', small]]) {
        const up = await sb.storage.from('album').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
        if (up.error) throw up.error;
      }
      const fid = albumFolder !== 'all' && albumFolder !== 'none' && folders.some(x => x.id === albumFolder) ? albumFolder : null;
      const { error } = await sb.from('trip_photos').insert({ trip_id: t.id, user_id: me.id, path: base + '.jpg', thumb: base + '_t.jpg', taken_at: taken.toISOString(), day: dayOf(taken), ...(fid ? { folder_id: fid } : {}) });
      if (error) throw error;
      ok++;
    } catch (err) { toast(`Couldn’t add ${f.name}: ${err.message || 'try another photo'}`); await new Promise(r => setTimeout(r, 1800)); }
  }
  if (ok) toast(`Added ${ok} photo${ok == 1 ? '' : 's'}`);
  reload();
};
// lightbox
async function openLight(k) {
  lightIdx = k; const p = lightList[k]; if (!p) return;
  const lb = $('#lightbox'); lb.hidden = false;
  const own = p.user_id === me.id, boss = isOwner(cur());
  $('#lbWho').innerHTML = `${avatar(personName(p.user_id), pkey(p.user_id))}<span><b>${esc(personName(p.user_id))}</b><em>${p.taken_at ? new Date(p.taken_at).toLocaleString(undefined, {weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit'}) : ''}</em></span>`;
  $('#lbCount').textContent = `${k + 1} / ${lightList.length}`;
  $('#lbCap').value = p.caption || ''; $('#lbCap').readOnly = !own; $('#lbCap').placeholder = own ? 'Add a caption…' : '';
  $('#lbCap').hidden = !own && !p.caption;
  $('#lbDel').hidden = !(own || boss);
  const fsel = $('#lbFolder'), fs = folders.filter(f => f.trip_id === cur()?.id).sort((a, b) => a.name.localeCompare(b.name));
  fsel.innerHTML = `<option value="">Not in a folder</option>${fs.map(f => `<option value="${esc(f.id)}">📁 ${esc(f.name)}</option>`).join('')}<option value="__new">＋ New folder…</option>`;
  fsel.value = p.folder_id && fs.some(f => f.id === p.folder_id) ? p.folder_id : '';
  const img = $('#lbImg'); img.classList.add('loading');
  const [u, th] = [(await signUrls([p.path], 'album'))[p.path], (await signUrls([p.thumb || p.path], 'album'))[p.thumb || p.path]];
  if (lightIdx !== k) return;
  img.src = th; const full = new Image(); full.onload = () => { if (lightIdx === k) { img.src = u; img.classList.remove('loading'); } }; full.src = u;
  const dl = await sb.storage.from('album').createSignedUrl(p.path, 3600, { download: `waypoint-${(p.taken_at || '').slice(0, 10)}-${personName(p.user_id).split(' ')[0]}.jpg` });
  $('#lbDl').href = dl.data?.signedUrl || u;
  [lightList[k + 1], lightList[k - 1]].forEach(n => n && signUrls([n.path], 'album').then(m => { new Image().src = m[n.path]; }));   // preload neighbours
}
$('#lbFolder').onchange = async e => { const p = lightList[lightIdx]; if (!p) return; let v = e.target.value;
  if (v === '__new') { const f = await newFolder(true); if (!f) { e.target.value = p.folder_id || ''; return; } v = f.id; }
  await movePhotos([p.id], v || null); openLight(lightIdx); };
// folders: make one, show a menu of them, move photos
async function newFolder(quiet) {
  const t = cur(), name = (prompt('Name the folder (e.g. “Christmas Day”, “Best of”, “Food”)') || '').trim().slice(0, 40); if (!name) return null;
  if (folders.some(f => f.trip_id === t.id && f.name.toLowerCase() === name.toLowerCase())) { toast(`There’s already a folder called “${name}”`); return null; }
  const f = { id: uuid(), trip_id: t.id, name, created_by: me.id, created_at: new Date().toISOString() };
  const { error } = await sb.from('trip_photo_folders').insert({ id: f.id, trip_id: t.id, name, created_by: me.id }); if (error) { fail(error); return null; }
  folders.push(f); if (!quiet) { albumFolder = f.id; renderAlbum(); toast(`Made “${name}”. Add photos here, or select some from All photos to move in.`); }
  return f;
}
function folderMenu(anchor, ids) {
  const t = cur(), m = $('#payMenu'), fs = folders.filter(f => f.trip_id === t.id).sort((a, b) => a.name.localeCompare(b.name));
  m.innerHTML = `<p>Move ${ids.length} photo${ids.length == 1 ? '' : 's'} to…</p>` + fs.map(f => `<button class="pm" data-mv="${esc(f.id)}">📁 ${esc(f.name)}</button>`).join('')
    + `<button class="pm" data-mv="__new">＋ New folder…</button><button class="pm clear" data-mv="">Take out of folders</button>`;
  m.hidden = false; const r = anchor.getBoundingClientRect(), mh = m.offsetHeight, mw = m.offsetWidth;
  m.style.left = Math.max(8, Math.min(innerWidth - mw - 8, r.left)) + 'px'; m.style.top = (r.bottom + 6 + mh > innerHeight - 8 ? Math.max(8, r.top - mh - 6) : r.bottom + 6) + 'px';
  m.querySelectorAll('[data-mv]').forEach(b => b.onclick = async () => { m.hidden = true; let v = b.dataset.mv;
    if (v === '__new') { const f = await newFolder(true); if (!f) return; v = f.id; }
    await movePhotos(ids, v || null); albumSel = null; if (v) albumFolder = v; renderAlbum(); });
  m.querySelector('button')?.focus();
}
async function movePhotos(ids, folderId) {
  const ps = album.filter(p => ids.includes(p.id)), was = ps.map(p => [p, p.folder_id]);
  ps.forEach(p => p.folder_id = folderId); render(); if (!$('#albumOv').hidden) renderAlbum();
  let error = null;
  for (const id of ids) { if (error) break; ({ error } = await sb.from('trip_photos').update({ folder_id: folderId }).eq('id', id)); }   // one at a time so it also works offline
  if (error) { was.forEach(([p, f]) => p.folder_id = f); renderAlbum(); return fail(error); }
  const f = folders.find(x => x.id === folderId);
  toast(f ? `Moved ${ids.length} photo${ids.length == 1 ? '' : 's'} to “${f.name}”` : `Took ${ids.length} photo${ids.length == 1 ? '' : 's'} out of folders`);
}
function closeLight() { stopSlides(); $('#lightbox').hidden = true; lightIdx = -1; }
const stepLight = d => { if (!lightList.length) return; openLight((lightIdx + d + lightList.length) % lightList.length); };
$('#lbPrev').onclick = () => { stopSlides(); stepLight(-1); };
$('#lbNext').onclick = () => { stopSlides(); stepLight(1); };
$('#lbClose').onclick = closeLight;
$('#lightbox').addEventListener('click', e => { if (e.target.id === 'lightbox' || e.target.classList.contains('lbstage')) closeLight(); });
document.addEventListener('keydown', e => { if ($('#lightbox').hidden || e.target.id === 'lbCap') return; if (e.key === 'ArrowRight') { stopSlides(); stepLight(1); } if (e.key === 'ArrowLeft') { stopSlides(); stepLight(-1); } });
{ let sx = null; const st = $('#lightbox'); st.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true }); st.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) { stopSlides(); stepLight(dx < 0 ? 1 : -1); } sx = null; }); }
$('#lbCap').onchange = async e => {
  const p = lightList[lightIdx]; if (!p || p.user_id !== me.id) return;
  const caption = e.target.value.trim().slice(0, 200) || null;
  const { error } = await sb.from('trip_photos').update({ caption }).eq('id', p.id);
  if (error) return fail(error); p.caption = caption; toast('Caption saved');
};
$('#lbDel').onclick = async () => {
  const b = $('#lbDel'), p = lightList[lightIdx]; if (!p) return;
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to delete'; setTimeout(() => { b.dataset.sure = ''; b.textContent = 'Delete'; }, 4000); return; }
  b.dataset.sure = ''; b.textContent = 'Delete';
  const { error } = await sb.from('trip_photos').delete().eq('id', p.id);
  if (error) return fail(error);
  sb.storage.from('album').remove([p.path, p.thumb].filter(Boolean));
  album = album.filter(x => x.id !== p.id); closeLight(); toast('Photo deleted'); reload();
};
function stopSlides() { clearInterval(slideTimer); slideTimer = null; $('#lbPlay').textContent = 'Slideshow'; }
$('#lbPlay').onclick = () => { if (slideTimer) return stopSlides(); slideTimer = setInterval(() => stepLight(1), 4000); $('#lbPlay').textContent = 'Pause'; };
$('#albumSlides').onclick = () => { if (!lightList.length) return; openLight(0); $('#lbPlay').click(); };


// ── Archive & My travels (globe) ───────────────────────────────────

async function setArchived(t, on) {
  const { error } = await sb.from('trips').update({ archived_at: on ? new Date().toISOString() : null }).eq('id', t.id);
  if (error) return fail(error);
  t.archived = on ? new Date().toISOString() : null; openArchived = !on ? false : openArchived;
  toast(on ? `“${t.name}” archived · find it in My travels` : `“${t.name}” restored`, on ? () => setArchived(t, false) : null);
  if (on) { openArchived = false; render(); } else render();
  reload(); if (!$('#globeOv').hidden) renderGlobeList();
}
$('#arcTrip').onclick = () => { const t = editing; if (!t) return; closeSheets(); setArchived(t, !t.archived); };
$('#acctTravels').onclick = () => { closeSheets(); openGlobe(); };

const GEO_LIBS = ['https://cdn.jsdelivr.net/npm/d3-array@3.2.4/dist/d3-array.min.js', 'https://cdn.jsdelivr.net/npm/d3-geo@3.1.1/dist/d3-geo.min.js', 'https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js'];
const WORLD = 'https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json', WORLD_LO = 'https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json';
// the map data abbreviates some names and leaves out a few places worth counting
const G_NAMES = { 'Bosnia and Herz.': 'Bosnia and Herzegovina', 'Central African Rep.': 'Central African Republic', 'Dem. Rep. Congo': 'DR Congo', 'Dominican Rep.': 'Dominican Republic', 'Eq. Guinea': 'Equatorial Guinea', 'S. Sudan': 'South Sudan', 'Solomon Is.': 'Solomon Islands', 'W. Sahara': 'Western Sahara', 'Falkland Is.': 'Falkland Islands', 'N. Cyprus': 'Northern Cyprus', 'Marshall Is.': 'Marshall Islands', 'N. Mariana Is.': 'Northern Mariana Islands', 'U.S. Virgin Is.': 'U.S. Virgin Islands', 'Pitcairn Is.': 'Pitcairn Islands', 'Cayman Is.': 'Cayman Islands', 'British Virgin Is.': 'British Virgin Islands', 'Turks and Caicos Is.': 'Turks and Caicos Islands', 'St. Vin. and Gren.': 'St. Vincent and the Grenadines', 'Cook Is.': 'Cook Islands', 'Wallis and Futuna Is.': 'Wallis and Futuna', 'St-Martin': 'Saint Martin', 'St-Barthélemy': 'Saint Barthélemy', 'Fr. Polynesia': 'French Polynesia', 'Faeroe Is.': 'Faroe Islands', 'Antigua and Barb.': 'Antigua and Barbuda', 'eSwatini': 'Eswatini', 'Macedonia': 'North Macedonia', 'Côte d\'Ivoire': 'Ivory Coast' };
const G_SKIP = new Set(['Antarctica', 'Siachen Glacier', 'Ashmore and Cartier Is.', 'Heard I. and McDonald Is.', 'Fr. S. Antarctic Lands', 'Br. Indian Ocean Ter.', 'S. Geo. and the Is.', 'Indian Ocean Ter.']);
// overseas parts drawn as part of a European country get their own name, so tapping France doesn't light up South America
const G_SPLIT = {
  France: ([x, y]) => x < -50 && y < 8 ? 'French Guiana' : x < -61.3 && y > 15.8 ? 'Guadeloupe' : x < -55 && y < 15.8 ? 'Martinique' : x < -55 ? 'Guadeloupe' : x > 50 ? 'Réunion' : x > 40 ? 'Mayotte' : null,
  Netherlands: ([x]) => x < -50 ? 'Caribbean Netherlands' : null,
  Norway: ([x, y]) => y > 74 ? 'Svalbard' : x < 0 ? 'Jan Mayen' : null,
};
let geo = null, gState = { rot: [20, -30], zoom: 1, flat: false, spin: true, hover: null, sel: null }, gRaf = null, tripGeo = {};
const loadJs = src => new Promise((ok, no) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = no; document.head.appendChild(el); });
function geoFeats(w) {
  const feats = [];
  for (const f of topojson.feature(w, w.objects.countries).features) {
    const n0 = f.properties.name; if (G_SKIP.has(n0)) continue;
    const name = G_NAMES[n0] || n0, split = G_SPLIT[n0];
    if (split && f.geometry.type === 'MultiPolygon') {
      const parts = new Map([[name, []]]);
      for (const poly of f.geometry.coordinates) { const k = split(d3.geoCentroid({ type: 'Polygon', coordinates: poly })) || name; if (!parts.has(k)) parts.set(k, []); parts.get(k).push(poly); }
      for (const [k, polys] of parts) if (polys.length) feats.push({ type: 'Feature', properties: { name: k }, geometry: { type: 'MultiPolygon', coordinates: polys } });
    } else feats.push({ ...f, properties: { name } });
  }
  return feats;
}
async function loadGeo() {
  if (geo) return geo;
  for (const u of GEO_LIBS) await loadJs(u);
  // detailed shapes (every island nation) for tapping and counting; the light 110m set keeps the globe smooth while it moves
  const [hi, lo] = await Promise.all([WORLD, WORLD_LO].map(u => fetch(u).then(r => r.json())));
  const feats = geoFeats(hi);
  for (const f of feats) { f.c = d3.geoCentroid(f); f.tiny = d3.geoArea(f) < 1e-4; f.b = d3.geoBounds(f); }
  feats.sort((a, b) => a.properties.name.localeCompare(b.properties.name));
  const loF = geoFeats(lo), loN = new Set(loF.map(f => f.properties.name));
  geo = { feats, lo: [...loF, ...feats.filter(f => !loN.has(f.properties.name))], borders: topojson.mesh(hi, hi.objects.countries, (a, b) => a !== b), bordersLo: topojson.mesh(lo, lo.objects.countries, (a, b) => a !== b), grat: d3.geoGraticule10() };
  return geo;
}
// countries a trip touched, from where its plans are (flights aside)
function tripPlaces(t) {
  const pts = items.filter(i => i.trip === t.id && i.lat != null && i.type !== 'flight');
  const sig = pts.length + ':' + pts.slice(0, 5).map(i => i.lat).join();
  if (tripGeo[t.id]?.sig === sig) return tripGeo[t.id];
  const seen = new Map();
  for (const p of pts) { const key = p.lat.toFixed(1) + ',' + p.lng.toFixed(1); if (seen.has(key)) continue;
    seen.set(key, featAt([p.lng, p.lat])?.properties.name || null); }
  const countries = [...new Set([...seen.values()].filter(Boolean))];
  const c = pts.length ? [median(pts.map(i => i.lng)), median(pts.map(i => i.lat))] : null;
  return tripGeo[t.id] = { sig, countries, center: c };
}
const inB = (b, [x, y]) => y >= b[0][1] - .1 && y <= b[1][1] + .1 && (b[0][0] <= b[1][0] ? x >= b[0][0] - .1 && x <= b[1][0] + .1 : x >= b[0][0] - .1 || x <= b[1][0] + .1);
const featAt = ll => geo.feats.find(f => inB(f.b, ll) && d3.geoContains(f, ll));
// everyone you share a trip with (who has an account), you first
function gPeople() {
  const ids = new Set([me.id]);
  for (const t of trips) { if (t.owner) ids.add(t.owner); for (const m of members.filter(m => m.trip_id === t.id)) { const pr = profByEmail((m.email || '').toLowerCase()); if (pr) ids.add(pr.id); } }
  return [...ids].map(id => { if (id === me.id) return { id, name: me.name || 'Me', key: me.email, email: me.email };
    const pr = profById(id); return pr ? { id, name: pr.full_name || pr.email || 'Traveller', key: (pr.email || '').toLowerCase(), email: (pr.email || '').toLowerCase(), visited: Array.isArray(pr.visited) ? pr.visited : [] } : null; }).filter(Boolean);
}
const firstName = pp => pp.id === me.id ? 'You' : (pp.name || '').split(' ')[0];
const onTrip = (t, pp) => t.owner === pp.id || members.some(m => m.trip_id === t.id && (m.email || '').toLowerCase() === pp.email);
const visitedOf = pp => pp.id === me.id ? myVisited() : new Set([...trips.filter(t => (t.end < today() || t.archived) && onTrip(t, pp)).flatMap(t => tripPlaces(t).countries), ...(pp.visited || [])]);
function gWho() { const w = gState.who; return w === 'group' ? 'group' : w && w !== me.id && gPeople().some(x => x.id === w) ? w : 'me'; }
// what the globe shows: your map, one travel buddy's, or the whole group's
function gView() {
  const who = gWho(), td = today(), past = t => t.end < td || t.archived;
  if (who === 'group') {
    const ppl = gPeople(), cnt = new Map();
    for (const pp of ppl) for (const n of visitedOf(pp)) { if (!cnt.has(n)) cnt.set(n, []); cnt.get(n).push(pp); }
    const up = new Set(trips.filter(t => !past(t)).flatMap(t => tripPlaces(t).countries));
    return { who, ppl, cnt, vis: new Set(cnt.keys()), up, trips, sig: [...cnt].map(([n, a]) => n + a.length).join() + '|' + [...up].join() };
  }
  const person = who === 'me' ? null : gPeople().find(x => x.id === who);
  const vis = person ? visitedOf(person) : myVisited(), tr = person ? trips.filter(t => onTrip(t, person)) : trips;
  const up = new Set(tr.filter(t => !past(t)).flatMap(t => tripPlaces(t).countries));
  return { who, person, vis, up, trips: tr, sig: [...vis].join() + '|' + [...up].join() };
}
// group map: pale red where one of you has been, full red where everyone has
const gShade = (k, total) => { const f = total <= 1 ? 1 : (k - 1) / (total - 1); return `rgb(${Math.round(247 - 27 * f)},${Math.round(176 - 140 * f)},${Math.round(170 - 139 * f)})`; };
const gCol = (v, n, dark) => v.cnt ? (v.cnt.has(n) ? gShade(v.cnt.get(n).length, v.ppl.length) : v.up.has(n) ? '#6f86ff' : null) : v.vis.has(n) ? '#dc241f' : v.up.has(n) ? '#6f86ff' : null;
const gWhoText = (v, n) => v.cnt ? (v.cnt.get(n) || []).map(firstName).join(', ') : '';
const myVisited = () => new Set([...trips.filter(t => t.end < today() || t.archived).flatMap(t => tripPlaces(t).countries), ...(me.visited || [])]);
async function openGlobe() {
  $('#globeOv').hidden = false; document.body.classList.add('ovopen');
  $('#globeStats').innerHTML = '<span class="status">Loading the globe…</span>';
  try { await loadGeo(); } catch (e) { $('#globeStats').innerHTML = '<span class="status">The globe needs a connection the first time it opens.</span>'; return; }
  gState.spin = true; initGlobe(); renderGlobeList();
}
function closeGlobe() { $('#globeOv').hidden = true; cancelAnimationFrame(gRaf); gRaf = null; if ($('#plansOv').hidden && $('#bookOv').hidden && $('#albumOv').hidden && $('#listsOv').hidden) document.body.classList.remove('ovopen'); }
$('#globeOv').addEventListener('click', e => { if (e.target.id === 'globeOv' || e.target.closest('[data-closegl]')) closeGlobe(); });
function gProj(W, H) {
  const p = (gState.flat ? d3.geoNaturalEarth1() : d3.geoOrthographic().clipAngle(90)).precision(2);
  if (gState.flat) { p.fitSize([W - 20, H - 20], { type: 'Sphere' }); p.scale(p.scale() * gState.zoom).translate([W / 2 + (gState.pan?.[0] || 0), H / 2 + (gState.pan?.[1] || 0)]); }
  else p.scale(Math.min(W, H) / 2 * .9 * gState.zoom).translate([W / 2, H / 2]).rotate([gState.rot[0], gState.rot[1]]);
  return p;
}
function drawGlobe() {
  const cv = $('#globeCv'); if (!cv || !geo) return;
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  const dark = matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.dataset.theme !== 'light' || document.documentElement.dataset.theme === 'dark';
  const p = gProj(W, H), path = d3.geoPath(p, c), v = gView(), land = dark ? '#2a3240' : '#f5f3ee';
  // the detailed map is slow to draw, so keep the last one and reuse it while only the hover changes
  const hiRes = !gState.spin && gState.zoom >= 1.4 && performance.now() - gMoved > 180;
  const key = [W, H, dpr, dark, hiRes, gState.flat, gState.zoom, ...gState.rot, ...(gState.pan || []), v.who, v.sig].join('|');
  if (!hiRes || gBase?.key !== key) {
    const base = hiRes ? (gBase?.cv || document.createElement('canvas')) : null, b = base ? base.getContext('2d') : c;
    if (base) { base.width = W * dpr; base.height = H * dpr; b.setTransform(dpr, 0, 0, dpr, 0, 0); }
    const bp = d3.geoPath(p, b);
    b.beginPath(); bp({ type: 'Sphere' }); b.fillStyle = dark ? '#0b1d3a' : '#cfe3f7'; b.fill();
    b.beginPath(); bp(geo.grat); b.strokeStyle = dark ? 'rgba(255,255,255,.07)' : 'rgba(0,25,168,.08)'; b.lineWidth = .7; b.stroke();
    // one path per colour is far quicker than filling 240 countries one by one
    const groups = new Map();
    for (const f of hiRes ? geo.feats : geo.lo) {
      const n = f.properties.name, col = gCol(v, n, dark) || land;
      if (!groups.has(col)) groups.set(col, []); groups.get(col).push(f);
    }
    for (const [col, fs] of groups) { b.beginPath(); for (const f of fs) bp(f); b.fillStyle = col; b.fill(); }
    b.beginPath(); bp(hiRes ? geo.borders : geo.bordersLo); b.strokeStyle = dark ? 'rgba(255,255,255,.25)' : 'rgba(30,40,60,.25)'; b.lineWidth = .6; b.stroke();
    b.beginPath(); bp({ type: 'Sphere' }); b.strokeStyle = dark ? 'rgba(255,255,255,.25)' : 'rgba(0,25,168,.25)'; b.lineWidth = 1.2; b.stroke();
    gBase = base ? { cv: base, key } : gBase;
  }
  if (hiRes) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(gBase.cv, 0, 0); c.restore(); }
  const hf = gState.hover && (hiRes ? geo.feats : geo.lo).find(f => f.properties.name === gState.hover);
  if (hf) { const n = hf.properties.name; c.beginPath(); path(hf); c.fillStyle = gCol(v, n, dark) || land; c.fill(); c.fillStyle = dark ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.1)'; c.fill(); c.strokeStyle = dark ? 'rgba(255,255,255,.4)' : 'rgba(30,40,60,.4)'; c.lineWidth = .8; c.stroke(); }
  const centre = p.invert ? p.invert([W / 2, H / 2]) : null;
  // tiny countries and islands are a few pixels wide, so give each a dot you can see and tap
  gDots = [];
  for (const f of geo.feats) {
    if (!f.tiny || (!gState.flat && centre && d3.geoDistance(f.c, centre) > Math.PI / 2 - .02)) continue;
    const n = f.properties.name, [x, y] = p(f.c), col = gCol(v, n, dark), on = !!col, hv = gState.hover === n;
    c.beginPath(); c.arc(x, y, on || hv ? 4.5 : 3, 0, Math.PI * 2);
    c.fillStyle = col || (dark ? 'rgba(255,255,255,.35)' : 'rgba(30,40,60,.28)'); c.fill();
    if (on || hv) { c.lineWidth = 1.5; c.strokeStyle = dark ? '#0b1d3a' : '#fff'; c.stroke(); }
    gDots.push({ x, y, n });
  }
  // trip pins
  gPins = [];
  for (const t of v.trips) {
    const g = tripPlaces(t); if (!g.center) continue;
    if (!gState.flat && centre && d3.geoDistance(g.center, centre) > Math.PI / 2 - .05) continue;
    const [x, y] = p(g.center), past = t.end < today() || t.archived, sel = gState.sel === t.id;
    c.beginPath(); c.arc(x, y, sel ? 9 : 7, 0, Math.PI * 2); c.fillStyle = past ? '#111827' : '#0019a8'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#fff'; c.stroke();
    if (sel || gState.zoom > 1.6) { c.font = '600 13px Jost, system-ui, sans-serif'; c.fillStyle = dark ? '#fff' : '#111827'; c.strokeStyle = dark ? '#0b1d3a' : '#fff'; c.lineWidth = 4; c.strokeText(t.name, x + 12, y + 4); c.fillText(t.name, x + 12, y + 4); }
    gPins.push({ x, y, t });
  }
}
let gPins = [], gDots = [], gMoved = 0, gSettle = null, gBase = null;
// while the globe moves, draw the light shapes; once it rests, redraw once in full detail
function gBump() { gMoved = performance.now(); clearTimeout(gSettle); gSettle = setTimeout(drawGlobe, 200); }
function initGlobe() {
  const cv = $('#globeCv'), tip = $('#globeTip');
  if (!cv.dataset.wired) {
    cv.dataset.wired = '1';
    new ResizeObserver(drawGlobe).observe(cv);
    let down = null, moved = false;
    const hit = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, p = gProj(cv.clientWidth, cv.clientHeight);
      const pin = gPins.find(q => Math.hypot(q.x - x, q.y - y) < 12); if (pin) return { pin };
      let dot = null, dd = 9; for (const q of gDots) { const d = Math.hypot(q.x - x, q.y - y); if (d < dd) { dd = d; dot = q; } }
      if (dot && dd < 6) return { country: dot.n, x, y };
      const ll = p.invert([x, y]); if (!ll || isNaN(ll[0])) return dot ? { country: dot.n, x, y } : {};
      if (!gState.flat && d3.geoDistance(ll, p.invert([cv.clientWidth / 2, cv.clientHeight / 2])) > Math.PI / 2) return {};
      const f = featAt(ll); return { country: f?.properties.name || dot?.n, x, y }; };
    cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, rot: [...gState.rot], pan: [...(gState.pan || [0, 0])] }; moved = false; gState.spin = false; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      if (down) { const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.hypot(dx, dy) > 4) moved = true;
        if (gState.flat) gState.pan = [down.pan[0] + dx, down.pan[1] + dy];
        else { const k = 70 / (Math.min(cv.clientWidth, cv.clientHeight) / 2 * gState.zoom); gState.rot = [down.rot[0] + dx * k * 2.6, Math.max(-85, Math.min(85, down.rot[1] - dy * k * 2.6))]; }
        gBump(); drawGlobe(); return; }
      const h = hit(e); const name = h.pin ? h.pin.t.name : h.country || null;
      if (name !== tip.dataset.n) { tip.dataset.n = name || ''; const gv = gView(); tip.textContent = name ? (h.pin ? `${name} · ${fmt(h.pin.t.start, {month:'short', year:'numeric'})}` : name + (gv.cnt ? (gWhoText(gv, name) ? ' · ' + gWhoText(gv, name) : '') : gv.vis.has(name) ? ' · visited' : '')) : ''; }
      tip.hidden = !name; if (name) { tip.style.left = (h.pin ? h.pin.x : h.x) + 'px'; tip.style.top = (h.pin ? h.pin.y : h.y) + 'px'; }
      const hv = h.pin ? null : h.country || null; if (hv !== gState.hover) { gState.hover = hv; drawGlobe(); }
      cv.style.cursor = h.pin || h.country ? 'pointer' : 'grab';
    });
    cv.addEventListener('pointerup', e => { const was = down; down = null; if (!was || moved) return; const h = hit(e);
      if (h.pin) { gState.sel = h.pin.t.id; renderGlobeList(); document.querySelector(`[data-gtrip="${h.pin.t.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); drawGlobe(); }
      else if (h.country) { const gv = gView();
        if (gv.who === 'me') toggleVisited(h.country);
        else if (gv.cnt) toast(gWhoText(gv, h.country) ? `${h.country}: ${gWhoText(gv, h.country)}` : `${h.country}: nobody in the group yet`);
        else toast(`${gv.person.name.split(' ')[0]} ${gv.vis.has(h.country) ? 'has been to' : 'hasn’t been to'} ${h.country}`); } });
    cv.addEventListener('pointerleave', () => { $('#globeTip').hidden = true; if (gState.hover) { gState.hover = null; drawGlobe(); } });
    cv.addEventListener('wheel', e => { e.preventDefault(); gState.spin = false; gState.zoom = Math.max(.8, Math.min(8, gState.zoom * (e.deltaY < 0 ? 1.12 : .89))); gBump(); drawGlobe(); }, { passive: false });
    $('#gZoomIn').onclick = () => { gState.spin = false; gState.zoom = Math.min(8, gState.zoom * 1.4); gBump(); drawGlobe(); };
    $('#gZoomOut').onclick = () => { gState.zoom = Math.max(.8, gState.zoom / 1.4); gBump(); drawGlobe(); };
    $('#gFlat').onclick = () => { gState.flat = !gState.flat; gState.pan = [0, 0]; gState.zoom = 1; $('#gFlat').textContent = gState.flat ? 'Globe' : 'Flat map'; drawGlobe(); };
  }
  const tick = () => { if ($('#globeOv').hidden) return; if (gState.spin && !gState.flat && !matchMedia('(prefers-reduced-motion: reduce)').matches) { gState.rot[0] += .12; drawGlobe(); } gRaf = requestAnimationFrame(tick); };
  cancelAnimationFrame(gRaf); drawGlobe(); gRaf = requestAnimationFrame(tick);
}
function flyTo(ll) {
  if (!ll) return; gState.spin = false;
  if (gState.flat) { gState.pan = [0, 0]; drawGlobe(); return; }
  const from = [...gState.rot], to = [-ll[0], -ll[1]], z0 = gState.zoom, z1 = Math.max(z0, 2.2), t0 = performance.now();
  if (to[0] - from[0] > 180) from[0] += 360; if (from[0] - to[0] > 180) from[0] -= 360;
  const step = now => { const k = Math.min(1, (now - t0) / 900), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    gState.rot = [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e]; gState.zoom = z0 + (z1 - z0) * e; gBump(); drawGlobe(); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
async function toggleVisited(name) {
  const fromTrips = trips.filter(t => (t.end < today() || t.archived) && tripPlaces(t).countries.includes(name));
  if (fromTrips.length) return toast(`${name}: visited on ${fromTrips.map(t => t.name).join(', ')}`);
  const had = (me.visited || []).includes(name), next = had ? me.visited.filter(x => x !== name) : [...(me.visited || []), name];
  me.visited = next; drawGlobe(); renderGlobeList();
  const { error } = await sb.from('profiles').update({ visited: next }).eq('id', me.id);
  if (error) { me.visited = had ? [...next, name] : next.filter(x => x !== name); drawGlobe(); renderGlobeList(); return fail(error); }
  toast(had ? `Removed ${name}` : `Marked ${name} as visited`, () => toggleVisited(name));
}
window.__wpGlobe = { get state() { return gState; }, draw: () => drawGlobe(), proj: (w, h) => gProj(w, h), people: () => gPeople(), seed: f => f({ me, profById, gPeople }) };   // test hook
function renderGlobeList() {
  if (!geo) return;
  const v = gView(), td = today(), isPast = t => t.end < td || t.archived, ppl = gPeople();
  // whose map: you, the group, or one person
  $('#globeH').textContent = v.who === 'group' ? 'Group travels' : v.person ? `${v.person.name.split(' ')[0]}’s travels` : 'My travels';
  $('#globeWho').hidden = ppl.length < 2;
  $('#globeWho').innerHTML = ppl.length < 2 ? '' : [`<button class="gwb${v.who === 'me' ? ' on' : ''}" data-who="me">${avatar(me.name || me.email, me.email, ' sm')}Me</button>`, `<button class="gwb grp${v.who === 'group' ? ' on' : ''}" data-who="group"><span class="avs">${ppl.slice(0, 3).map(x => avatar(x.name, x.key, ' sm')).join('')}</span>Everyone</button>`,
    ...ppl.filter(x => x.id !== me.id).map(x => `<button class="gwb${v.who === x.id ? ' on' : ''}" data-who="${esc(x.id)}">${avatar(x.name, x.key, ' sm')}${esc(x.name.split(' ')[0])}</button>`)].join('');
  $('#globeWho').querySelectorAll('[data-who]').forEach(b => b.onclick = () => { gState.who = b.dataset.who; gState.sel = null; renderGlobeList(); drawGlobe(); });
  const legend = v.cnt ? `<span><i style="background:${gShade(1, 3)}"></i>One of you</span><span><i style="background:#dc241f"></i>All of you</span><span><i style="background:#6f86ff"></i>Upcoming</span>` : `<span><i style="background:#dc241f"></i>Visited</span><span><i style="background:#6f86ff"></i>Upcoming</span><span><i class="pinlg"></i>Trip</span>`;
  $('.glegend').innerHTML = legend;
  const L = $('#globeList');
  if (v.cnt) {                                                   // ── the whole group
    const rows = ppl.map(x => ({ x, n: visitedOf(x).size })).sort((a, b) => b.n - a.n), top = rows[0]?.n || 1, all = [...v.cnt].filter(([, a]) => a.length === ppl.length).length;
    $('#globeStats').innerHTML = `<div class="gstat"><b>${v.vis.size}</b><span>countries between you</span></div><div class="gstat"><b>${ppl.length}</b><span>travellers</span></div><div class="gstat"><b>${all}</b><span>everyone’s been to</span></div>`;
    const ctry = [...v.cnt].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
    L.innerHTML = `<h3>Who’s been where</h3>${rows.map(({ x, n }) => `<button class="gperson" data-who="${esc(x.id === me.id ? 'me' : x.id)}">${avatar(x.name, x.key)}<span><b>${esc(x.id === me.id ? (me.name || 'You') + ' (you)' : x.name)}</b><i class="gbar"><i style="width:${Math.max(4, n / top * 100)}%"></i></i></span><em>${n}</em></button>`).join('')}
      <h3>Countries</h3>${ctry.length ? `<div class="gclist">${ctry.map(([n, a]) => `<button class="gcrow" data-flyc="${esc(n)}"><span>${esc(n)}</span><span class="avs">${a.map(x => `<span title="${esc(x.name)}">${avatar(x.name, x.key, ' sm')}</span>`).join('')}</span></button>`).join('')}</div>` : '<p class="tag" style="white-space:normal">No countries marked yet.</p>'}
      <p class="tag" style="white-space:normal;margin-top:8px">Each person marks their own countries on their own map. Tap a person to see theirs.</p>`;
    L.querySelectorAll('[data-who]').forEach(b => b.onclick = () => { gState.who = b.dataset.who; renderGlobeList(); drawGlobe(); });
    L.querySelectorAll('[data-flyc]').forEach(b => b.onclick = () => { const f = geo.feats.find(f => f.properties.name === b.dataset.flyc); if (f) flyTo(f.c); });
    return;
  }
  const tr = v.trips, past = tr.filter(isPast).sort((a, b) => b.start.localeCompare(a.start)), upc = tr.filter(t => !isPast(t)).sort((a, b) => a.start.localeCompare(b.start)), vis = v.vis;
  const daysAway = past.reduce((s, t) => s + daysOf(t).length, 0), pct = Math.round(vis.size / geo.feats.length * 1000) / 10;
  $('#globeStats').innerHTML = `<div class="gstat"><b>${vis.size}</b><span>countr${vis.size == 1 ? 'y' : 'ies'}</span></div><div class="gstat"><b>${past.length}</b><span>trip${past.length == 1 ? '' : 's'} taken</span></div><div class="gstat"><b>${daysAway}</b><span>days away</span></div><div class="gstat"><b>${pct}%</b><span>of the world</span></div>`;
  const row = t => { const g = tripPlaces(t), ph = album.filter(p => p.trip_id === t.id).length, n = items.filter(i => i.trip === t.id && i.day).length, w = canEdit(t);
    return `<div class="gtrip${gState.sel === t.id ? ' sel' : ''}${t.archived ? ' arc' : ''}" data-gtrip="${esc(t.id)}"><button class="gtmain" data-fly="${esc(t.id)}"><b>${esc(t.name)}</b><em>${fmt(t.start, {month:'short', day:'numeric', year:'numeric'})} – ${fmt(t.end, {month:'short', day:'numeric'})}${g.countries.length ? ' · ' + esc(g.countries.join(', ')) : ''}</em><em>${n} plans${ph ? ` · ${ph} photos` : ''}${t.archived ? ' · archived' : ''}</em></button>
      <div class="gtacts">${isPast(t) ? `<button class="ghost sm" data-gwrap="${esc(t.id)}">🎬 Wrapped</button>` : ''}<button class="ghost sm" data-gopen="${esc(t.id)}">Open</button>${w ? `<button class="ghost sm" data-garc="${esc(t.id)}">${t.archived ? 'Restore' : 'Archive'}</button>` : ''}</div></div>`; };
  const mine = !v.person, fromTrips = n => past.some(t => tripPlaces(t).countries.includes(n));
  const manual = (mine ? (me.visited || []) : (v.person.visited || [])).filter(n => !fromTrips(n)).sort();
  const fn = v.person ? v.person.name.split(' ')[0] : '';
  L.innerHTML = `${upc.length ? `<h3>Upcoming & current</h3>${upc.map(row).join('')}` : ''}<h3>Past & archived</h3>${past.length ? past.map(row).join('') : `<p class="tag" style="white-space:normal">${mine ? 'Trips you’ve finished or archived show up here, and their countries light up on the globe.' : `No finished trips with ${esc(fn)} yet.`}</p>`}
    <h3>Also visited</h3>${manual.length ? `<div class="gman">${manual.map(n => mine ? `<button class="pc on" data-unvisit="${esc(n)}">${esc(n)} ×</button>` : `<button class="pc on" data-flyc="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : (mine ? '' : `<p class="tag" style="white-space:normal">${esc(fn)} hasn’t marked any other countries yet.</p>`)}
    ${mine ? `<form class="gadd" id="gAdd"><input id="gAddIn" list="gCountries" placeholder="Add a country or island…" autocomplete="off" aria-label="Add a country you've visited"><button class="ghost sm">Add</button></form>
    <datalist id="gCountries">${geo.feats.map(f => `<option value="${esc(f.properties.name)}">`).join('')}</datalist>
    <p class="tag" style="white-space:normal;margin-top:6px">Tap any country on the globe, or type one above, to mark places you went before Waypoint. Small islands show as dots. People you share a trip with can see your map.</p>` : `<p class="tag" style="white-space:normal;margin-top:6px">This is ${esc(fn)}’s map. Only ${esc(fn)} can change it.</p>`}`;
  L.querySelectorAll('[data-fly]').forEach(b => b.onclick = () => { const t = trips.find(x => x.id === b.dataset.fly); gState.sel = t.id; renderGlobeList(); flyTo(tripPlaces(t).center); });
  L.querySelectorAll('[data-flyc]').forEach(b => b.onclick = () => { const f = geo.feats.find(f => f.properties.name === b.dataset.flyc); if (f) flyTo(f.c); });
  L.querySelectorAll('[data-gwrap]').forEach(b => b.onclick = () => openWrap(trips.find(x => x.id === b.dataset.gwrap)));
  L.querySelectorAll('[data-gopen]').forEach(b => b.onclick = () => { const t = trips.find(x => x.id === b.dataset.gopen); curId = t.id; openArchived = !!t.archived; view = null; closeGlobe(); render(); window.scrollTo({ top: 0 }); });
  L.querySelectorAll('[data-garc]').forEach(b => b.onclick = () => { const t = trips.find(x => x.id === b.dataset.garc); setArchived(t, !t.archived).then(() => { renderGlobeList(); drawGlobe(); }); });
  L.querySelectorAll('[data-unvisit]').forEach(b => b.onclick = () => toggleVisited(b.dataset.unvisit));
  if (mine) $('#gAdd').onsubmit = e => { e.preventDefault(); const q = $('#gAddIn').value.trim().toLowerCase(); if (!q) return;
    const f = geo.feats.find(f => f.properties.name.toLowerCase() === q) || geo.feats.find(f => f.properties.name.toLowerCase().startsWith(q));
    if (!f) return toast(`Couldn't find “${$('#gAddIn').value.trim()}” on the map`);
    const n = f.properties.name; if (!myVisited().has(n)) toggleVisited(n); else toast(`${n} is already marked`);
    flyTo(f.c); };
}

// ── All plans: one compact, clickable list that fits the screen ────
function openPlans() { $('#plansOv').hidden = false; document.body.classList.add('ovopen'); renderPlans(); $('#plansOv').querySelector('[data-closeov]').focus(); }
function closePlans() { $('#plansOv').hidden = true; document.body.classList.remove('ovopen'); }
$('#plansOv').addEventListener('click', e => { if (e.target.id === 'plansOv' || e.target.closest('[data-closeov]')) closePlans(); });
window.addEventListener('resize', () => { if (!$('#plansOv').hidden) fitPlans(); });
function renderPlans() {
  const t = cur(); if (!t) return closePlans();
  const its = items.filter(i => i.trip === t.id), days = daysOf(t), td = today();
  const w = canEdit(t);
  const row = i => { const pu = photoUrl(i.photo); return `<div class="prow${i.done ? ' done' : ''}" style="${tcol(i.type)}">
    <button class="pchk" data-chk="${esc(i.id)}" role="checkbox" aria-checked="${!!i.done}" aria-label="${i.done ? 'Mark not done' : 'Mark done'}: ${esc(i.title)}"${canCheck(t) ? '' : ' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <button class="pmain" data-id="${esc(i.id)}"><span class="pt">${i.start ? esc(t12(i.start)) : ''}</span><span class="pi">${svg(i.type)}</span><span class="pn">${payBadge(i)}${esc(i.title)}</span></button>
    ${w ? `<button class="pcam${pu ? ' has' : ''}" data-cam="${esc(i.id)}" aria-label="${pu ? 'Change' : 'Add'} photo for ${esc(i.title)}"${pu ? ` style="background-image:url(&quot;${esc(pu)}&quot;)"` : ''}>${pu ? '' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/></svg>'}</button>` : '<span></span>'}</div>`; };
  let html = '';
  for (const d of days) {
    const l = its.filter(i => i.day === d).sort(byPos); if (!l.length) continue;
    html += `<section class="pday${d === td ? ' today' : ''}"><h3><b>${fmt(d, {weekday:'short', month:'short', day:'numeric'})}</b>${t.titles?.[d] ? `<span>${esc(t.titles[d])}</span>` : ''}</h3>${l.map(row).join('')}</section>`;
  }
  const ideas = its.filter(i => !i.day).sort(byPos);
  if (ideas.length) html += `<section class="pday"><h3><b>Ideas</b><span>no day yet</span></h3>${ideas.map(row).join('')}</section>`;
  const n = its.filter(i => i.day).length, done = its.filter(i => i.day && i.done).length;
  $('#plansSub').innerHTML = `${esc(t.name)} · <b>${done} of ${n} done</b>${ideas.length ? ` · ${ideas.length} idea${ideas.length == 1 ? '' : 's'}` : ''} · tick the circle when you’ve done it, tap a name to edit`;
  $('#plansBar').style.width = n ? (done / n * 100) + '%' : '0';
  const box = $('#plansList');
  box.innerHTML = html || '<p class="status">No plans yet.</p>';
  box.querySelectorAll('.pmain').forEach(b => b.onclick = () => openItem(items.find(i => i.id === b.dataset.id)));
  box.querySelectorAll('.pchk').forEach(b => b.onclick = () => { const it = items.find(i => i.id === b.dataset.chk); if (it) toggleDone(it); });
  box.querySelectorAll('.pcam').forEach(b => b.onclick = () => { quickPhotoFor = b.dataset.cam; $('#quickPhoto').click(); });
  fitPlans();
}
function fitPlans() {
  const box = $('#plansList');
  if (window.innerWidth <= 700) { box.style.fontSize = '13px'; box.style.columnWidth = ''; return; }   // phones: two columns, scroll
  const fits = () => box.scrollWidth <= box.clientWidth + 1;
  // widest columns that still fit, so names aren't cut short; shrink the text only if needed
  for (const [minCw, minFs] of [[17, 12.5], [12, 10.5]]) {         // first try: readable widths with slightly smaller text
    for (let fs = 15; fs >= minFs; fs -= .5) {
      box.style.fontSize = fs + 'px';
      for (let cw = 30; cw >= minCw; cw -= 1) { box.style.columnWidth = cw + 'em'; if (fits()) return; }
    }
  }
}
function renderTypePick() { $('#typePick').innerHTML = Object.entries(typesOf(cur())).map(([k, v]) => `<label style="--tc:${v.color}"><input type="radio" name="type" value="${esc(k)}">${iconSvg(v.icon)}${esc(v.label)}</label>`).join(''); }

function openItem(i, day) {
  const t = cur(), w = canEdit(t);
  if (!w && !i) return;
  editing = i || null; const f = $('#itemForm');
  $('#itemH').textContent = i ? (w ? 'Edit plan' : 'Plan details') : 'Add to itinerary';
  $('#daySel').innerHTML = '<option value="">Ideas (no day yet)</option>' + daysOf(t).map(d => `<option value="${d}">${fmt(d,{weekday:'short',month:'short',day:'numeric'})}</option>`).join('');
  const v = i || { type:'activity', day: day ?? ((view === 'all' || view === 'ideas') ? '' : view) };
  for (const k of ['title','start','end','place','conf','cost','link','notes']) f[k].value = v[k] ?? '';
  f.day.value = v.day ?? ''; f.done.checked = !!v.done;
  f.pay.innerHTML = `<option value="">Not set</option>` + Object.keys(PAY).map(k => `<option value="${k}">${esc(payLabel(k, t))}</option>`).join(''); f.pay.value = v.pay || ''; f.pp.value = v.pp ?? ''; $('#ppWrap').hidden = f.pay.value !== 'due'; $('#ppCur').textContent = t?.cur || '';
  renderTypePick();
  f.querySelector(`input[name=type][value="${tkey(v.type)}"]`).checked = true;
  $('#delItem').hidden = !i || !w;
  $('#moveBox').hidden = !i || !w;
  editPhoto = { file: null, remove: false, url: photoUrl(v.photo) }; showPhoto(w);
  f.querySelector('[type=submit]').hidden = !w;
  [...f.elements].forEach(el => { if (!el.hasAttribute('data-close')) el.disabled = !w; });
  openSheet('#itemScrim');
}
$('#fab').onclick = () => openItem(null);
$('#itemForm').pay.addEventListener('change', e => { $('#ppWrap').hidden = e.target.value !== 'due'; });

$('#itemForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target;
  const i = { trip:curId, type:f.type.value, title:f.title.value.trim(), day:f.day.value, start:f.start.value, end:f.end.value, place:f.place.value.trim(), conf:f.conf.value.trim(), cost:f.cost.value.replace(/[^0-9.]/g,''), link:f.link.value.trim(), notes:f.notes.value.trim(), done:f.done.checked, pay:f.pay.value, payWas:editing?.pay || '', pp:f.pay.value === 'due' ? f.pp.value.replace(/[^0-9.]/g,'') : (editing?.pp ?? ''), ppWas:editing?.pp !== '' && editing?.pp != null };
  if (!i.title) return;
  const was = editing; closeSheets();
  if (!was || was.day !== i.day || was.start !== i.start) i.pos = slotPos(i.day, i.start, was?.id); else i.pos = was.pos ?? null;
  if (was && was.place === i.place) { i.lat = was.lat; i.lng = was.lng; }
  else if (i.place) { const g = await geocode(i.place); i.lat = g?.lat ?? null; i.lng = g?.lng ?? null; }
  else { i.lat = null; i.lng = null; }
  const ph = editPhoto; i.photo = was?.photo || '';
  if (ph.remove) i.photo = '';
  const q = was ? sb.from('items').update(itemToRow(i)).eq('id', was.id) : sb.from('items').insert(itemToRow(i)).select('id').single();
  const { data: ins, error } = await q;
  if (error) return fail(error);
  const id = was ? was.id : ins.id;
  if (ph.remove && was?.photo) sb.storage.from('photos').remove([was.photo]);
  if (ph.file) { toast('Uploading photo…'); const ok = await savePhoto(id, ph.file, was?.photo); if (!ok) return; }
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
  $('#tripH').textContent = t ? 'Trip settings' : 'New trip';
  tsDraft = t ? JSON.parse(JSON.stringify(typesOf(t))) : null; tsOpenIcon = null; renderTypeEdit();
  lodgeDraft = t ? JSON.parse(JSON.stringify(Array.isArray(t.lodging) && t.lodging.length ? t.lodging : [])) : null; lodgeSuggest = t ? lodgingOf(t).filter(x => x.derived) : []; renderLodgeEdit();
  f.name.value = t?.name || ''; f.place.value = t?.place || ''; f.start.value = t?.start || ''; f.end.value = t?.end || ''; f.cur.value = t ? t.cur : '£'; f.pass.value = t?.pass || '';
  $('#delTrip').hidden = !t || !isOwner(t);
  $('#coverEdit').hidden = !t || !canEdit(t); showCover(t);
  $('#arcTrip').hidden = !t || !canEdit(t); if (t) $('#arcTrip').textContent = t.archived ? 'Restore trip' : 'Archive trip';
  openSheet('#tripScrim');
}
$('#newTrip').onclick = () => openTrip();

let tsDraft = null, tsOpenIcon = null, lodgeDraft = null, lodgeSuggest = [];
function renderLodgeEdit() {
  const box = $('#lodgeEdit'), t = editing;
  if (!lodgeDraft || !t) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  const dayOpts = sel => { const ds = daysOf(t), extra = []; const prev = new Date(parse(t.start)); prev.setDate(prev.getDate() - 1); const nx = new Date(parse(t.end)); nx.setDate(nx.getDate() + 1);
    return [iso(prev), ...ds, iso(nx)].map(d => `<option value="${d}"${d === sel ? ' selected' : ''}>${fmt(d, {weekday:'short', month:'short', day:'numeric'})}</option>`).join(''); };
  box.innerHTML = `<h3>Where you’re staying</h3><p class="tag" style="margin:0;white-space:normal">Add each place you’ll sleep. Each day’s plans then show distances from that day’s home base, and the map starts and ends your route there.</p>
    ${lodgeDraft.map((x, k) => `<div class="lrowe" data-k="${k}"><span class="homeic big">${HOUSE}</span>
      <div class="lfields"><input data-f="name" value="${esc(x.name || '')}" placeholder="Name, e.g. The Grove" maxlength="80" aria-label="Name"><input data-f="address" value="${esc(x.address || '')}" placeholder="Address" maxlength="200" aria-label="Address">
      <div class="row"><label>Check in<select data-f="from">${dayOpts(x.from)}</select></label><label>Check out<select data-f="to">${dayOpts(x.to)}</select></label></div></div>
      <button type="button" class="lx" data-rmlodge="${k}" aria-label="Remove this stay">×</button></div>`).join('')}
    ${!lodgeDraft.length && lodgeSuggest.length ? `<div class="bkimport"><span>Found in your plans: ${lodgeSuggest.map(x => `<b>${esc(x.name)}</b> (${fmt(x.from, {month:'short', day:'numeric'})}–${fmt(x.to, {month:'short', day:'numeric'})})`).join(', ')}. Waypoint is already using these.</span><button type="button" class="ghost" id="lodgeImport">Copy them here to edit</button></div>` : ''}
    <div class="acts" style="margin-top:4px"><button type="button" class="ghost" id="addLodge">+ Add a stay</button></div>`;
  box.querySelectorAll('.lrowe').forEach(r => r.querySelectorAll('[data-f]').forEach(inp => inp.oninput = inp.onchange = () => { const x = lodgeDraft[+r.dataset.k]; x[inp.dataset.f] = inp.value;
    if (inp.dataset.f === 'address') { x.lat = null; x.lng = null; } }));   // a new address needs a new map point
  box.querySelectorAll('[data-rmlodge]').forEach(b => b.onclick = () => { lodgeDraft.splice(+b.dataset.rmlodge, 1); renderLodgeEdit(); });
  const im = $('#lodgeImport'); if (im) im.onclick = () => { lodgeDraft = lodgeSuggest.map(x => ({ id: crypto.randomUUID(), name: x.name, address: x.address, lat: x.lat, lng: x.lng, from: x.from, to: x.to })); renderLodgeEdit(); };
  $('#addLodge').onclick = () => { const last = lodgeDraft[lodgeDraft.length - 1]; lodgeDraft.push({ id: crypto.randomUUID(), name: '', address: '', from: last?.to || t.start, to: t.end }); renderLodgeEdit(); box.querySelector('.lrowe:last-of-type [data-f=name]')?.focus(); };
}
function renderTypeEdit() {
  const box = $('#typeEdit');
  if (!tsDraft) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  const inUse = k => items.some(i => i.trip === editing?.id && i.type === k);
  box.innerHTML = `<h3>Event types</h3><p class="tag" style="margin:0;white-space:normal">Rename a type, pick its colour, or tap its symbol to choose another. Changes apply to everyone on this trip.</p>
    ${Object.entries(tsDraft).map(([k, v]) => `<div class="trow" data-k="${esc(k)}">
      <button type="button" class="ticon" style="--tc:${esc(v.color)}" data-icon="${esc(k)}" aria-label="Change symbol for ${esc(v.label)}">${iconSvg(v.icon)}</button>
      <input class="tname" value="${esc(v.label)}" maxlength="30" aria-label="Name" data-lbl="${esc(k)}">
      <input type="color" value="${esc(v.color)}" aria-label="Colour for ${esc(v.label)}" data-col="${esc(k)}">
      ${DEF_TYPES[k] ? `<button type="button" class="ghost sm" data-reset="${esc(k)}" title="Back to the original">Reset</button>` : `<button type="button" class="ghost sm" data-del="${esc(k)}">${inUse(k) ? 'Delete…' : 'Delete'}</button>`}
      ${tsOpenIcon === k ? `<div class="igrid">${Object.keys(ICONS).map(n => `<button type="button" class="${n === v.icon ? 'on' : ''}" data-pick="${esc(n)}" aria-label="${esc(n)}" style="--tc:${esc(v.color)}">${iconSvg(n)}</button>`).join('')}</div>` : ''}
    </div>`).join('')}
    <div class="acts" style="margin-top:4px"><button type="button" class="ghost" id="addType">+ Add a type</button></div>`;
  box.querySelectorAll('[data-icon]').forEach(b => b.onclick = () => { tsOpenIcon = tsOpenIcon === b.dataset.icon ? null : b.dataset.icon; renderTypeEdit(); });
  box.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { tsDraft[tsOpenIcon].icon = b.dataset.pick; tsOpenIcon = null; renderTypeEdit(); });
  box.querySelectorAll('[data-lbl]').forEach(inp => inp.oninput = () => { tsDraft[inp.dataset.lbl].label = inp.value; });
  box.querySelectorAll('[data-col]').forEach(inp => inp.oninput = () => { tsDraft[inp.dataset.col].color = inp.value; const r = inp.closest('.trow'); r.querySelectorAll('.ticon,.igrid button').forEach(x => x.style.setProperty('--tc', inp.value)); });
  box.querySelectorAll('[data-reset]').forEach(b => b.onclick = () => { tsDraft[b.dataset.reset] = { ...DEF_TYPES[b.dataset.reset] }; renderTypeEdit(); });
  box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    const k = b.dataset.del;
    if (inUse(k) && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Its plans become Notes — tap again'; return; }
    delete tsDraft[k]; renderTypeEdit();
  });
  $('#addType').onclick = () => { const k = 'c' + Date.now().toString(36); tsDraft[k] = { label: 'New type', color: '#0e7490', icon: 'pin' }; tsOpenIcon = k; renderTypeEdit(); const inp = box.querySelector(`[data-lbl="${k}"]`); if (inp) { inp.focus(); inp.select(); } };
}

// cover photo: uploaded straight away to the photos bucket at <trip id>/cover-<random>.jpg
function showCover(t) {
  const u = photoUrl(t?.cover);
  $('#cvPrev').style.backgroundImage = u ? `url("${u}")` : ''; $('#cvPrev').classList.toggle('empty', !u);
  $('#cvPickTxt').textContent = u ? 'Change photo' : 'Choose a photo'; $('#cvRemove').hidden = !u;
}
$('#cvInput').onchange = async e => {
  const file = e.target.files[0], t = editing; e.target.value = ''; if (!file || !t) return;
  toast('Uploading cover photo…');
  try {
    const blob = await shrinkImage(file, 2000), path = `${t.id}/cover-${Date.now().toString(36)}.jpg`;
    const up = await sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' }); if (up.error) throw up.error;
    const { error } = await sb.from('trips').update({ cover_path: path }).eq('id', t.id); if (error) throw error;
    if (t.cover) sb.storage.from('photos').remove([t.cover]);
    t.cover = path; showCover(t); toast('Cover photo set'); reload();
  } catch (err) { fail(err); }
};
$('#cvRemove').onclick = async () => {
  const t = editing; if (!t?.cover) return; const old = t.cover;
  const { error } = await sb.from('trips').update({ cover_path: null }).eq('id', t.id); if (error) return fail(error);
  sb.storage.from('photos').remove([old]); t.cover = ''; showCover(t); toast('Cover photo removed'); reload();
};
$('#tripForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target; let s = f.start.value, en = f.end.value; if (en < s) [s, en] = [en, s];
  const row = { name:f.name.value.trim(), place:f.place.value.trim() || null, start_date:s, end_date:en, cur:f.cur.value.trim(), ...(f.pass.value.trim() || editing?.pass ? { pass_name: f.pass.value.trim() || null } : {}) };
  if (editing && lodgeDraft) {
    const out = [];
    for (const x of lodgeDraft) {
      if (!x.name?.trim() && !x.address?.trim()) continue;
      if (!x.from || !x.to) { toast('Each stay needs a check-in and check-out day'); return; }
      const addr = (x.address || '').trim();
      if (addr && (x.lat == null || x.geoFor !== addr)) { const g = await geocode(addr); x.lat = g?.lat ?? null; x.lng = g?.lng ?? null;
        if (!g) toast(`Couldn’t find “${addr}” on the map. Try adding the postcode.`); }
      if (!addr) { x.lat = null; x.lng = null; }
      out.push({ id: x.id || crypto.randomUUID(), name: (x.name || x.address).trim().slice(0, 80), address: addr, lat: x.lat ?? null, lng: x.lng ?? null, geoFor: x.lat != null ? addr : null, from: x.from < x.to ? x.from : x.to, to: x.from < x.to ? x.to : x.from });
    }
    row.lodging = out.sort((a, b) => a.from.localeCompare(b.from));
    const clash = row.lodging.find((a, k) => row.lodging.some((b, j) => j > k && a.from < b.to && b.from < a.to));
    if (clash) toast(`Two stays overlap around ${fmt(clash.from, { month: 'short', day: 'numeric' })}. Waypoint uses the first one for those nights.`);
  }
  if (editing && tsDraft) { const out = {}; for (const [k, v] of Object.entries(tsDraft)) { if (!v.label?.trim()) continue; out[k] = { label: v.label.trim().slice(0, 30), color: okColor(v.color) || '#6b7280', icon: ICONS[v.icon] ? v.icon : 'pin' }; } row.type_styles = out; }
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
$('#tripSel').onchange = e => { const v = e.target.value; if (v === '__new') { e.target.value = curId; return openTrip(); } if (v === '__travels') { e.target.value = curId; return openGlobe(); } curId = v; view = null; openArchived = !!trips.find(x => x.id === v)?.archived; render(); };

// ── Passengers (trip owner invites; everyone sees the list) ────────
const initials = n => (n || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
// Profile pictures (public bucket "avatars": <user id>/<random>.jpg); initials when there's none
const avatarUrl = p => p && /^[0-9a-f-]{36}\/[\w.-]+$/i.test(p) ? sb.storage.from('avatars').getPublicUrl(p).data.publicUrl : '';
const avatarOf = key => { const k = String(key || '').toLowerCase(); if (me && k === me.email) return me.avatar; return profByEmail(k)?.avatar_path || profById(key)?.avatar_path || ''; };
const avatar = (name, key, cls = '') => { const u = avatarUrl(avatarOf(key));
  return `<span class="av${cls}${u ? ' img' : ''}" style="--h:${hue(key)}${u ? `;background-image:url(&quot;${esc(u)}&quot;)` : ''}" aria-hidden="true">${u ? '' : esc(initials(name))}</span>`; };
function squareImage(file, size = 400) {        // centre-crop to a square, then shrink
  return new Promise((ok, no) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => { const m = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = Math.min(size, m);
      c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      c.toBlob(b => b ? ok(b) : no(new Error('Could not read that image')), 'image/jpeg', .86); };
    img.onerror = () => { URL.revokeObjectURL(u); no(new Error('That file isn’t an image this browser can read')); };
    img.src = u;
  });
}
function showAcctAvatar() {
  const el = $('#acctAv'), u = avatarUrl(me?.avatar);
  el.style.setProperty('--h', hue(me?.email || '')); el.style.backgroundImage = u ? `url("${u}")` : ''; el.classList.toggle('img', !!u);
  el.textContent = u ? '' : initials(me?.name || me?.email); $('#avRm').hidden = !u; $('#avPickTxt').textContent = u ? 'Change photo' : 'Add a photo';
}
$('#avIn').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (!/^image\//.test(f.type)) return toast('Choose an image file');
  try {
    toast('Uploading…');
    const blob = await squareImage(f), path = `${me.id}/${Date.now().toString(36)}.jpg`, old = me.avatar;
    const up = await sb.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
    if (up.error) throw up.error;
    const { error } = await sb.from('profiles').update({ avatar_path: path }).eq('id', me.id);
    if (error) throw error;
    if (old) sb.storage.from('avatars').remove([old]);
    me.avatar = path; const p = profById(me.id); if (p) p.avatar_path = path;
    showAcctAvatar(); setAcct(); render(); toast('Profile picture updated');
  } catch (err) { fail(err); }
};
$('#avRm').onclick = async () => {
  const old = me.avatar; if (!old) return;
  const { error } = await sb.from('profiles').update({ avatar_path: null }).eq('id', me.id);
  if (error) return fail(error);
  sb.storage.from('avatars').remove([old]);
  me.avatar = ''; const p = profById(me.id); if (p) p.avatar_path = null;
  showAcctAvatar(); setAcct(); render(); toast('Profile picture removed');
};
const profById = id => profiles.find(p => p.id === id);
const profByEmail = e => profiles.find(p => (p.email || '').toLowerCase() === e);
// ── Phone notifications (web push) ─────────────────────────────────
// the public half of the notification key comes from the Supabase function (the private half never leaves Supabase)
const NOTIFY_URL = 'https://nkrdezaxxxycdklroeop.supabase.co/functions/v1/notify';
let vapidKey = null;
async function vapidPublic() { if (!vapidKey) { const r = await fetch(NOTIFY_URL); if (!r.ok) throw new Error('Notifications aren’t set up on the server yet'); vapidKey = (await r.json()).publicKey; } return vapidKey; }
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const b64ToBytes = s => { const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
async function pushSub() { if (!pushSupported()) return null; const reg = await navigator.serviceWorker.getRegistration(); return reg ? reg.pushManager.getSubscription() : null; }
async function renderPush() {
  const box = $('#pushBox'); if (!box) return;
  let html;
  if (!pushSupported()) html = isIOS && !isStandalone()
      ? `<p><b>Notifications on this iPhone</b></p><p class="tag">Add Waypoint to your Home Screen first: tap <b>Share</b> → <b>Add to Home Screen</b>, open Waypoint from that icon, then come back here.</p>`
      : `<p><b>Notifications</b></p><p class="tag">This browser can’t show notifications. Try Chrome on Android, or the Home Screen app on iPhone.</p>`;
  else {
    const sub = await pushSub(), perm = Notification.permission;
    html = perm === 'denied'
      ? `<p><b>Notifications are blocked</b></p><p class="tag">Turn them on for Waypoint in your phone’s settings (${isIOS ? 'Settings → Notifications → Waypoint' : 'site settings → Notifications'}), then reopen the app.</p>`
      : `<div class="pushrow"><div><p><b>Notifications on this ${/Android|iPhone|iPad/.test(navigator.userAgent) ? 'phone' : 'device'}</b></p><p class="tag">New votes, vote results and new trip photos.</p></div>
         <button type="button" class="switch${sub ? ' on' : ''}" id="pushToggle" role="switch" aria-checked="${!!sub}" aria-label="Notifications"><i></i></button></div>
         ${sub ? '<button type="button" class="link" id="pushTest">Send me a test</button>' : ''}`;
  }
  box.innerHTML = html;
  const tg = $('#pushToggle'); if (tg) tg.onclick = async () => { tg.disabled = true; try { (await pushSub()) ? await pushOff() : await pushOn(); } catch (e) { fail(e); } tg.disabled = false; renderPush(); };
  const ts = $('#pushTest'); if (ts) ts.onclick = async () => { const reg = await navigator.serviceWorker.getRegistration(); reg?.showNotification('🗳️ Waypoint notifications are on', { body: 'You’ll hear about new votes, results and photos.', icon: 'icon-192.png', badge: 'icon-192.png', tag: 'test' }); };
}
async function pushOn() {
  if (await Notification.requestPermission() !== 'granted') { toast('Notifications weren’t allowed'); return; }
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(await vapidPublic()) });
  const j = sub.toJSON();
  const { error } = await sb.from('push_subscriptions').upsert({ user_id: me.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, ua: navigator.userAgent.slice(0, 200) }, { onConflict: 'endpoint' });
  if (error) { await sub.unsubscribe(); throw error; }
  toast('Notifications are on for this device');
}
async function pushOff(quiet) {
  const sub = await pushSub(); if (!sub) return;
  await sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe(); if (!quiet) toast('Notifications are off for this device');
}
// keep the saved subscription in step if the phone renewed it
async function pushRefresh() { try { const sub = await pushSub(); if (!sub || !me) return; const j = sub.toJSON();
  await sb.from('push_subscriptions').upsert({ user_id: me.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, ua: navigator.userAgent.slice(0, 200) }, { onConflict: 'endpoint' }); } catch (e) {} }

// ── Trip Wrapped: a story-style recap (tap to go on, hold to pause) ──
let wrap = null;
function wrapStats(t) {
  const days = daysOf(t), its = items.filter(i => i.trip === t.id && i.day), done = its.filter(i => i.done).sort((a, b) => a.day.localeCompare(b.day) || byPos(a, b));
  const photos = album.filter(p => p.trip_id === t.id).sort((a, b) => String(a.taken_at || a.created_at).localeCompare(String(b.taken_at || b.created_at)));
  // distance between the places you ticked off each day, from and back to where you stayed
  let km = 0; const perDay = {};
  for (const d of days) {
    const stops = done.filter(i => i.day === d && i.lat != null && i.type !== 'flight'); if (!stops.length) continue;
    const mb = morningBase(t, d), nb = nightBase(t, d), path = [...(mb?.lat != null ? [mb] : []), ...stops, ...(nb?.lat != null ? [nb] : [])];
    let k = 0; for (let n = 1; n < path.length; n++) k += hav(path[n - 1], path[n]); km += k; perDay[d] = k;
  }
  const byType = {}; for (const i of done) byType[tkey(i.type)] = (byType[tkey(i.type)] || 0) + 1;
  const types = Object.entries(byType).filter(([k]) => k !== 'flight' && k !== 'stay').sort((a, b) => b[1] - a[1]);
  const dayCount = d => done.filter(i => i.day === d).length, busiest = [...days].sort((a, b) => dayCount(b) - dayCount(a))[0];
  const photoDay = [...days].sort((a, b) => photos.filter(p => p.day === b).length - photos.filter(p => p.day === a).length)[0];
  const timed = done.filter(i => i.start && i.type !== 'flight' && i.type !== 'stay');
  const early = [...timed].sort((a, b) => a.start.localeCompare(b.start))[0], late = [...timed].sort((a, b) => (b.end || b.start).localeCompare(a.end || a.start))[0];
  const shooters = Object.entries(photos.reduce((m, p) => (m[p.user_id] = (m[p.user_id] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]);
  const decided = polls.filter(p => p.trip_id === t.id && p.closed).map(p => { const os = pollOpts.filter(o => o.poll_id === p.id);
    const win = p.kind === 'rank' ? rankResults(p).leaders : (() => { const n = o => votes.filter(v => v.option_id === o.id).length, top = Math.max(0, ...os.map(n)); return top ? os.filter(o => n(o) === top) : []; })();
    return win.length === 1 ? { q: p.question, a: win[0].label } : null; }).filter(Boolean);
  const spent = done.reduce((s, i) => s + (parseFloat(i.cost) || 0), 0);
  const places = [...new Set(done.filter(i => i.type !== 'flight').map(i => i.title))];
  const countries = tripPlacesSafe(t);
  return { days, its, done, photos, km, perDay, types, busiest, busiestN: dayCount(busiest), photoDay, photoDayN: photos.filter(p => p.day === photoDay).length, early, late, shooters, decided, spent, places, countries };
}
function tripPlacesSafe(t) { try { return geo ? tripPlaces(t).countries : []; } catch (e) { return []; } }
const WTHEMES = ['#0019a8,#6f86ff', '#dc241f,#ff8a65', '#0b6e4f,#2ec4b6', '#5b2bb5,#c084fc', '#111827,#475569', '#b45309,#fbbf24', '#be185d,#f472b6', '#0369a1,#38bdf8'];
async function openWrap(t) {
  if (!t) return;
  const S = wrapStats(t), first = (me.name || '').split(' ')[0];
  const picks = S.photos.length > 24 ? S.photos.filter((_, k) => k % Math.ceil(S.photos.length / 24) === 0).slice(0, 24) : S.photos;
  const pct = S.its.length ? Math.round(S.done.length / S.its.length * 100) : 0, finished = today() > t.end || t.archived;
  const nm = uid => (uid === me.id ? 'You' : personName(uid).split(' ')[0]);
  const slides = [];
  const add = (html, o = {}) => slides.push({ html, dur: o.dur || 6500, bg: o.bg, photos: o.photos, show: o.show });
  add(`<div class="wbig"><p class="wkick">${finished ? 'Your trip, wrapped' : 'Your trip so far'}</p><h1>${esc(t.name)}</h1><p class="wsub">${fmt(t.start, { month: 'long', day: 'numeric' })} – ${fmt(t.end, { month: 'long', day: 'numeric', year: 'numeric' })}${t.place ? ' · ' + esc(t.place) : ''}</p></div>`, { bg: t.cover ? `url("${photoUrl(t.cover)}")` : null, dur: 5000 });
  add(`<div class="wbig"><p class="wkick">${S.days.length} days of adventure</p><div class="wring" style="--p:${pct}"><b>${S.done.length}</b><span>of ${S.its.length} plans</span></div><h2>You ticked off <em>${pct}%</em> of the plan</h2>${pct >= 90 ? '<p class="wsub">Overachievers. Every last one.</p>' : pct >= 60 ? '<p class="wsub">Not bad at all.</p>' : '<p class="wsub">Some things are better left for next time.</p>'}</div>`);
  if (S.km > 1) add(`<div class="wbig"><p class="wkick">On the move</p><h1 class="wnum" data-count="${(S.km * 0.621371).toFixed(1)}">0</h1><h2>miles between your stops</h2><p class="wsub">Between the places you ticked off, as the crow flies${S.perDay[Object.keys(S.perDay).sort((a, b) => S.perDay[b] - S.perDay[a])[0]] ? `. Longest day: ${fmt(Object.keys(S.perDay).sort((a, b) => S.perDay[b] - S.perDay[a])[0], { weekday: 'long', month: 'short', day: 'numeric' })}` : ''}.</p></div>`);
  if (S.types.length) { const top = S.types[0][1];
    add(`<div class="wbig"><p class="wkick">What you got up to</p><h2>Mostly <em>${esc(ty(S.types[0][0]).label.toLowerCase())}</em></h2><div class="wbarsl">${S.types.slice(0, 5).map(([k, n], i) => `<div class="wbr" style="--w:${Math.round(n / top * 100)}%;--d:${i * 0.15}s"><span class="wbi" style="${tcol(k)}">${svg(k)}</span><b>${esc(ty(k).label)}</b><i></i><em>${n}</em></div>`).join('')}</div></div>`); }
  if (S.busiestN > 1) add(`<div class="wbig"><p class="wkick">Your busiest day</p><h1>${fmt(S.busiest, { weekday: 'long' })}</h1><h2>${fmt(S.busiest, { month: 'long', day: 'numeric' })} · ${S.busiestN} things done</h2><ul class="wlist">${S.done.filter(i => i.day === S.busiest).slice(0, 7).map(i => `<li><span style="${tcol(i.type)}">${svg(i.type)}</span>${esc(i.title)}</li>`).join('')}</ul></div>`);
  if (S.early && S.late && S.early.id === S.late.id) S.late = null;
  if (S.early || S.late) add(`<div class="wbig wtwo">${S.early ? `<div><p class="wkick">Earliest start</p><h1>${esc(t12(S.early.start))}</h1><p class="wsub">${esc(S.early.title)}<br>${fmt(S.early.day, { weekday: 'short', month: 'short', day: 'numeric' })}</p></div>` : ''}${S.late ? `<div><p class="wkick">Latest night</p><h1>${esc(t12(S.late.end || S.late.start))}</h1><p class="wsub">${esc(S.late.title)}<br>${fmt(S.late.day, { weekday: 'short', month: 'short', day: 'numeric' })}</p></div>` : ''}</div>`);
  if (S.decided.length) add(`<div class="wbig"><p class="wkick">The group has spoken</p>${S.decided.slice(0, 3).map(d => `<div class="wvote"><span>${esc(d.q)}</span><b>🏆 ${esc(d.a)}</b></div>`).join('')}</div>`);
  if (S.spent > 0) add(`<div class="wbig"><p class="wkick">Money well spent</p><h1 class="wnum" data-count="${Math.round(S.spent)}" data-pre="${esc(t.cur || '£')}">0</h1><h2>on the plans you did</h2><p class="wsub">That’s the costs you added to plans, not the flights and hotel.</p></div>`);
  if (S.photos.length) {
    add(`<div class="wbig"><p class="wkick">Snap happy</p><h1 class="wnum" data-count="${S.photos.length}">0</h1><h2>photos in the album</h2><div class="wshooters">${S.shooters.slice(0, 4).map(([u, n], i) => `<div class="wsh${i === 0 ? ' top' : ''}">${avatar(personName(u), pkey(u))}<b>${esc(nm(u))}</b><em>${n}</em>${i === 0 ? '<span class="wcrown">📸 Trip photographer</span>' : ''}</div>`).join('')}</div></div>`);
    if (S.photoDayN > 2) add(`<div class="wbig"><p class="wkick">Most photographed day</p><h1>${fmt(S.photoDay, { weekday: 'long' })}</h1><h2>${fmt(S.photoDay, { month: 'long', day: 'numeric' })} · ${S.photoDayN} photos${t.titles?.[S.photoDay] ? `<br><span class="wsub">${esc(t.titles[S.photoDay])}</span>` : ''}</h2><div class="wcollage">${S.photos.filter(p => p.day === S.photoDay).slice(0, 6).map(p => `<span data-wph="${esc(p.thumb || p.path)}"></span>`).join('')}</div></div>`);
    add(`<div class="wshow" id="wShow"></div><div class="wshowcap"><p class="wkick">The highlight reel</p></div>`, { dur: Math.min(42000, Math.max(9000, picks.length * 2600)), photos: picks });
  }
  add(`<div class="wbig wscroll"><p class="wkick">Everything you did</p><h2>${S.done.length} plan${S.done.length == 1 ? '' : 's'} ticked off</h2><div class="wdone">${S.days.filter(d => S.done.some(i => i.day === d)).map(d => `<section><h3>${fmt(d, { weekday: 'short', month: 'short', day: 'numeric' })}</h3>${S.done.filter(i => i.day === d).map(i => `<p><span style="${tcol(i.type)}">✓</span>${esc(i.title)}</p>`).join('')}</section>`).join('') || '<p class="wsub">Tick plans off as you go and they’ll show up here.</p>'}</div></div>`, { dur: 14000 });
  add(`<div class="wbig"><p class="wkick">${finished ? 'That’s a wrap' : 'To be continued…'}</p><h1>${esc(t.place || t.name)}</h1><p class="wsub">${S.days.length} days · ${S.done.length} things done · ${S.photos.length} photos${S.countries.length ? ` · ${S.countries.length} countr${S.countries.length == 1 ? 'y' : 'ies'}` : ''}</p>
    <p class="wsub">${finished ? `Thanks for an amazing trip${first ? ', ' + esc(first) : ''}. Where next?` : 'Keep ticking things off. This updates as you go.'}</p>
    <div class="wacts"><button class="wcta" id="wAgain">↻ Watch again</button>${navigator.share ? '<button class="wcta ghost" id="wShare">Share</button>' : ''}<button class="wcta ghost" id="wGlobe">🌍 My travels</button></div></div>`, { dur: 60000 });
  // sign the photo links once, up front
  const need = [...new Set([...picks.map(p => p.path), ...S.photos.filter(p => p.day === S.photoDay).slice(0, 6).map(p => p.thumb || p.path)])];
  const urls = need.length && navigator.onLine ? await signUrls(need, 'album').catch(() => ({})) : {};
  wrap = { t, S, slides, k: 0, urls, timer: null, paused: false, started: 0, left: 0 };
  $('#wTitle').textContent = `🎬 ${t.name}`;
  $('#wBars').innerHTML = slides.map(() => '<span><i></i></span>').join('');
  $('#wrapOv').hidden = false; document.body.classList.add('ovopen');
  wrapGo(0);
}
function wrapGo(k) {
  const W = wrap; if (!W) return; clearTimeout(W.timer); clearInterval(W.showTimer);
  if (k < 0) k = 0; if (k >= W.slides.length) return closeWrap();
  W.k = k; const s = W.slides[k], st = $('#wStage');
  st.style.setProperty('--wbg', s.bg || `linear-gradient(155deg,${WTHEMES[k % WTHEMES.length]})`);
  st.classList.toggle('wcover', !!s.bg);
  st.innerHTML = `<div class="wslide">${s.html}</div>`;
  [...$('#wBars').children].forEach((b, n) => { b.className = n < k ? 'done' : n === k ? 'now' : ''; b.firstChild.style.animationDuration = s.dur + 'ms'; });
  // little touches: counting numbers, photos
  st.querySelectorAll('[data-count]').forEach(el => { const end = parseFloat(el.dataset.count), pre = el.dataset.pre || '', dec = String(el.dataset.count).includes('.') ? 1 : 0, t0 = performance.now();
    const step = now => { const f = Math.min(1, (now - t0) / 1400), v = end * (1 - Math.pow(1 - f, 3)); el.textContent = pre + v.toLocaleString(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec }); if (f < 1 && wrap?.k === k) requestAnimationFrame(step); };
    matchMedia('(prefers-reduced-motion: reduce)').matches ? (el.textContent = pre + end.toLocaleString()) : requestAnimationFrame(step); });
  st.querySelectorAll('[data-wph]').forEach(el => { const u = W.urls[el.dataset.wph]; if (u) el.style.backgroundImage = `url("${u}")`; });
  if (s.photos) { const box = $('#wShow'), ps = s.photos.filter(p => W.urls[p.path]); let n = 0;
    const show = () => { if (!ps.length) { box.innerHTML = '<p class="wsub" style="padding:40px">Photos need a connection to play.</p>'; return; }
      const p = ps[n % ps.length], el = document.createElement('div'); el.className = 'wph' + (n % 2 ? ' alt' : ''); el.style.backgroundImage = `url("${W.urls[p.path]}")`;
      el.innerHTML = `<span class="wphcap">${avatar(personName(p.user_id), pkey(p.user_id), ' sm')}${p.caption ? esc(p.caption) : esc(fmt(p.day || W.t.start, { weekday: 'short', month: 'short', day: 'numeric' }))}</span>`;
      box.appendChild(el); requestAnimationFrame(() => el.classList.add('in')); [...box.children].slice(0, -2).forEach(x => x.remove()); n++; };
    show(); W.showTimer = setInterval(() => { if (!W.paused) show(); }, 2600); }
  const a = $('#wAgain'); if (a) a.onclick = e => { e.stopPropagation(); wrapGo(0); };
  const sh = $('#wShare'); if (sh) sh.onclick = e => { e.stopPropagation(); const S = W.S;
    navigator.share({ title: `${W.t.name}: Wrapped`, text: `${W.t.name} 🎬\n${S.days.length} days · ${S.done.length} things done${S.km > 1 ? ` · ${(S.km * 0.621371).toFixed(0)} miles` : ''} · ${S.photos.length} photos${S.decided[0] ? `\n🏆 ${S.decided[0].q} ${S.decided[0].a}` : ''}\nPlanned with Waypoint` }).catch(() => {}); };
  const g = $('#wGlobe'); if (g) g.onclick = e => { e.stopPropagation(); closeWrap(); openGlobe(); };
  W.started = performance.now(); W.left = s.dur; W.paused = false; $('#wPause').textContent = '❚❚'; $('#wrapOv').classList.remove('paused');
  W.timer = setTimeout(() => wrapGo(k + 1), s.dur);
}
function wrapPause(on) { const W = wrap; if (!W || W.paused === on) return; W.paused = on; $('#wrapOv').classList.toggle('paused', on); $('#wPause').textContent = on ? '▶' : '❚❚';
  if (on) { clearTimeout(W.timer); W.left -= performance.now() - W.started; } else { W.started = performance.now(); W.timer = setTimeout(() => wrapGo(W.k + 1), Math.max(300, W.left)); } }
function closeWrap() { if (wrap) { clearTimeout(wrap.timer); clearInterval(wrap.showTimer); } wrap = null; $('#wrapOv').hidden = true; $('#wStage').innerHTML = '';
  if ($('#plansOv').hidden && $('#bookOv').hidden && $('#albumOv').hidden && $('#pollsOv').hidden && $('#docsOv').hidden) document.body.classList.remove('ovopen'); }
$('#wClose').onclick = closeWrap;
$('#wPause').onclick = () => wrapPause(!wrap?.paused);
$('#wNext').onclick = () => wrap && wrapGo(wrap.k + 1);
$('#wPrev').onclick = () => wrap && wrapGo(wrap.k - 1);
{ let hold = null, held = false; const ov = $('#wrapOv');
  ov.addEventListener('pointerdown', e => { if (e.target.closest('.wtop, .wcta, .wscroll')) return; held = false; hold = setTimeout(() => { held = true; wrapPause(true); }, 280); });
  ov.addEventListener('pointerup', () => { clearTimeout(hold); if (held) { wrapPause(false); setTimeout(() => { held = false; }, 0); } });
  ov.addEventListener('click', e => { if (held) { e.stopPropagation(); e.preventDefault(); } }, true);
  let sy = null; ov.addEventListener('touchstart', e => { sy = e.touches[0].clientY; }, { passive: true });
  ov.addEventListener('touchend', e => { if (sy != null && e.changedTouches[0].clientY - sy > 120) closeWrap(); sy = null; }); }
document.addEventListener('keydown', e => { if (!wrap) return; if (e.key === 'Escape') { closeWrap(); e.stopImmediatePropagation(); } else if (e.key === 'ArrowRight') wrapGo(wrap.k + 1); else if (e.key === 'ArrowLeft') wrapGo(wrap.k - 1); else if (e.key === ' ') { e.preventDefault(); wrapPause(!wrap.paused); } }, true);

// ── Group votes ─────────────────────────────────────────────────────
let polls = [], pollOpts = [], votes = [], pollsReady = false, pollDraft = null, pollAdd = {}, optEdit = null;
const newOpt = (label = '') => ({ label, link: '', note: '', photo: '' });
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
const cleanLink = v => { v = v.trim(); if (!v) return ''; if (!/^https?:\/\//i.test(v)) v = 'https://' + v; return hostOf(v) ? v : ''; };
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const v = Math.random() * 16 | 0; return (c === 'x' ? v : (v & 3 | 8)).toString(16); });
// people on the trip who have an account (they're the ones who can vote)
function voters(t) {
  return passengers(t).filter(x => x.joined).map(x => { const id = x.role === 'owner' ? t.owner : profByEmail(x.email)?.id;
    return id ? { id, name: id === me.id ? (me.name || 'You') : (x.name || x.email.split('@')[0]), key: x.key || x.email } : null; }).filter(Boolean);
}
const personById = (t, id) => voters(t).find(v => v.id === id) || { id, name: profById(id)?.full_name || 'Someone', key: profById(id)?.email || id };
function openPolls() { $('#pollsOv').hidden = false; document.body.classList.add('ovopen'); renderPolls(); }
function closePolls() { $('#pollsOv').hidden = true; pollDraft = null; if ($('#plansOv').hidden && $('#bookOv').hidden && $('#albumOv').hidden && $('#listsOv').hidden) document.body.classList.remove('ovopen'); }
$('#pollsOv').addEventListener('click', e => { if (e.target.id === 'pollsOv' || e.target.closest('[data-closepl]')) closePolls(); });
function renderPolls() {
  const t = cur(), B = $('#pollsBody'); if (!t) return;
  if (!pollsReady) { $('#pollsSub').textContent = ''; B.innerHTML = '<p class="status">Votes need a quick database update before they can be used.</p>'; return; }
  const vs = voters(t), mine = p => votes.filter(v => v.poll_id === p.id && v.user_id === me.id);
  const ps = polls.filter(p => p.trip_id === t.id).sort((a, b) => (a.closed - b.closed) || String(b.created_at).localeCompare(String(a.created_at)));
  const open = ps.filter(p => !p.closed), todo = open.filter(p => !mine(p).length).length;
  $('#pollsSub').textContent = ps.length ? `${open.length} open${todo ? ` · ${todo} waiting for your vote` : ' · you’re all caught up'}` : 'Let everyone weigh in on a decision';
  const firstName = n => String(n || '').split(' ')[0];
  const thumb = o => photoUrl(o.photo_path) ? `<img class="pimg" src="${esc(photoUrl(o.photo_path))}" alt="" loading="lazy">` : '';
  const sideBtns = (o, p) => `${o.link && hostOf(o.link) ? `<a class="plink" href="${esc(o.link)}" target="_blank" rel="noopener" title="Open ${esc(hostOf(o.link))}" aria-label="More about ${esc(o.label)} (opens ${esc(hostOf(o.link))})"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></a>` : ''}
        ${!p.closed ? `<button class="pdel pedit${optEdit === o.id ? ' on' : ''}" data-editopt="${esc(o.id)}" aria-label="Add a picture, link or description to ${esc(o.label)}" aria-expanded="${optEdit === o.id}" title="Picture, link & description"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/></svg></button>` : ''}`;
  // ranked vote: everyone orders the options; 1st choice earns the most points
  const rankCard = p => {
    const R = rankResults(p), who = R.voters, waiting = vs.filter(v => !who.has(v.id));
    const by = personById(t, p.created_by), canManage = p.created_by === me.id || canEdit(t);
    const myIds = myRanking(p), ranked = myIds.map(id => R.os.find(o => o.id === id)).filter(Boolean), pool = R.os.filter(o => !myIds.includes(o.id));
    const top = Math.max(0, ...R.os.map(o => R.score.get(o.id)));
    const arrow = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d === 'up' ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const mineHtml = p.closed ? '' : `<div class="rankme">
        <p class="rlab">Your ranking <span>${ranked.length ? (pool.length ? 'add the rest, or use the arrows to reorder' : 'use the arrows to reorder · saved automatically') : 'tap the options in order, favourite first'}</span></p>
        ${ranked.length ? `<ol class="rlist">${ranked.map((o, i) => `<li><span class="rn">${i + 1}</span>${thumb(o)}<b>${esc(o.label)}</b>
          <button class="rbtn" data-rk="up" data-opt="${esc(o.id)}" data-poll="${esc(p.id)}" ${i === 0 ? 'disabled' : ''} aria-label="Move ${esc(o.label)} up">${arrow('up')}</button>
          <button class="rbtn" data-rk="down" data-opt="${esc(o.id)}" data-poll="${esc(p.id)}" ${i === ranked.length - 1 ? 'disabled' : ''} aria-label="Move ${esc(o.label)} down">${arrow('down')}</button>
          <button class="rbtn rx" data-rk="out" data-opt="${esc(o.id)}" data-poll="${esc(p.id)}" aria-label="Take ${esc(o.label)} out of your ranking">×</button></li>`).join('')}</ol>` : ''}
        ${pool.length ? `<div class="rpool">${pool.map(o => `<button class="rchip" data-rk="add" data-opt="${esc(o.id)}" data-poll="${esc(p.id)}">${thumb(o)}<span>${esc(o.label)}</span><i>${ordinal(ranked.length + 1)}</i></button>`).join('')}</div>` : ''}
      </div>`;
    const rows = R.sorted.map((o, i) => { const sc = R.score.get(o.id), lead = R.leaders.includes(o), pct = top ? Math.round(sc / top * 100) : 0;
      const ppl = R.pv.filter(v => v.option_id === o.id).sort((a, b) => (a.rank ?? 1) - (b.rank ?? 1)).map(v => ({ x: personById(t, v.user_id), r: v.rank ?? 1 }));
      const n = ppl.length;
      return `<div class="popt rrow${lead ? ' lead' : ''}${p.closed ? ' done' : ''}">
        <div class="pvote rbox" aria-label="${esc(o.label)}: ${sc} points">
          <i class="pfill" style="width:${pct}%"></i>
          <span class="rpos">${R.voters.size ? i + 1 : '–'}</span>${thumb(o)}
          <span class="ptx"><b>${p.closed && lead ? '<span class="crown" aria-hidden="true">★</span>' : ''}${esc(o.label)}</b>${o.note ? `<em>${esc(o.note)}</em>` : ''}${o.link && hostOf(o.link) ? `<small class="phost">${esc(hostOf(o.link))}</small>` : ''}</span>
          <span class="pwho">${ppl.map(({ x, r }) => `<span class="rav" title="${esc(x.name)}: ${ordinal(r)} choice">${avatar(x.name, x.key, ' sm')}<i>${r}</i></span>`).join('')}</span>
          <span class="pnum">${sc}<small>pts</small></span>
        </div>${sideBtns(o, p)}
      </div>${optEdit === o.id && !p.closed ? optEditor(o, (o.added_by === me.id || canManage) && !n) : ''}`; }).join('');
    const status = p.closed ? (R.leaders.length === 1 ? `Decided: <b>${esc(R.leaders[0].label)}</b> with ${R.score.get(R.leaders[0].id)} points` : R.leaders.length ? `Tie between ${R.leaders.map(o => `<b>${esc(o.label)}</b>`).join(' and ')}` : 'Closed with no votes')
      : waiting.length ? `Waiting on ${waiting.map(v => esc(v.id === me.id ? 'you' : firstName(v.name))).join(', ')}` : 'Everyone has ranked';
    return `<article class="poll rankpoll${p.closed ? ' closed' : ''}">
      <header><div><h3>${esc(p.question)}</h3><p>${esc(by.id === me.id ? 'You' : firstName(by.name))} asked · rank the options · ${who.size} of ${vs.length} voted</p></div>${p.closed ? '<span class="pbadge2">Closed</span>' : myIds.length ? '<span class="pbadge2 ok">Ranked</span>' : '<span class="pbadge2 go">Your vote</span>'}</header>
      ${mineHtml}
      <div class="rres"><p class="rlab">${p.closed ? 'Final result' : 'Results so far'} <span>1st choice = ${R.N} pts${R.N > 1 ? `, 2nd = ${R.N - 1}` : ''}${R.N > 2 ? ', and so on' : ''}</span></p>
        <div class="popts">${rows || '<p class="tag">No options yet. Add one below.</p>'}</div></div>
      ${p.closed ? '' : `<form class="padd" data-addopt="${esc(p.id)}"><input name="label" maxlength="80" placeholder="Add another option…" value="${esc(pollAdd[p.id] || '')}" autocomplete="off" aria-label="Add another option"><button class="ghost sm">Add</button></form>`}
      <footer><span class="pstat">${status}</span><span class="pacts">
        ${p.closed && R.leaders.length === 1 && canEdit(t) ? `<button class="ghost sm" data-toidea="${esc(R.leaders[0].id)}">Add “${esc(R.leaders[0].label)}” to Ideas</button>` : ''}
        ${canManage ? `<button class="ghost sm" data-closepoll="${esc(p.id)}">${p.closed ? 'Reopen' : 'Close vote'}</button><button class="ghost sm danger" data-delpoll="${esc(p.id)}">Delete</button>` : ''}
      </span></footer></article>`;
  };
  const card = p => {
    if (p.kind === 'rank') return rankCard(p);
    const os = pollOpts.filter(o => o.poll_id === p.id).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
    const pv = votes.filter(v => v.poll_id === p.id), who = new Set(pv.map(v => v.user_id)), my = new Set(mine(p).map(v => v.option_id));
    const count = o => pv.filter(v => v.option_id === o.id).length, top = Math.max(0, ...os.map(count));
    const leaders = top ? os.filter(o => count(o) === top) : [];
    const waiting = vs.filter(v => !who.has(v.id));
    const by = personById(t, p.created_by), canManage = p.created_by === me.id || canEdit(t);
    const rows = os.map(o => { const n = count(o), pct = who.size ? Math.round(n / who.size * 100) : 0, lead = leaders.includes(o), on = my.has(o.id);
      const ppl = pv.filter(v => v.option_id === o.id).map(v => personById(t, v.user_id));
      return `<div class="popt${on ? ' on' : ''}${lead ? ' lead' : ''}${p.closed ? ' done' : ''}">
        <button class="pvote" data-vote="${esc(o.id)}" data-poll="${esc(p.id)}" ${p.closed ? 'disabled' : ''} aria-pressed="${on}" aria-label="${esc(o.label)}: ${n} vote${n == 1 ? '' : 's'}${on ? ', your pick' : ''}">
          <i class="pfill" style="width:${pct}%"></i>
          <span class="pchk ${p.multi ? 'sq' : ''}" aria-hidden="true">${on ? '<svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>' : ''}</span>
          ${photoUrl(o.photo_path) ? `<img class="pimg" src="${esc(photoUrl(o.photo_path))}" alt="" loading="lazy">` : ''}
          <span class="ptx"><b>${p.closed && lead ? '<span class="crown" aria-hidden="true">★</span>' : ''}${esc(o.label)}</b>${o.note ? `<em>${esc(o.note)}</em>` : ''}${o.link && hostOf(o.link) ? `<small class="phost">${esc(hostOf(o.link))}</small>` : ''}</span>
          <span class="pwho">${ppl.map(x => `<span title="${esc(x.name)}">${avatar(x.name, x.key, ' sm')}</span>`).join('')}</span>
          <span class="pnum">${n}</span>
        </button>
        ${o.link && hostOf(o.link) ? `<a class="plink" href="${esc(o.link)}" target="_blank" rel="noopener" title="Open ${esc(hostOf(o.link))}" aria-label="More about ${esc(o.label)} (opens ${esc(hostOf(o.link))})"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></a>` : ''}
        ${!p.closed ? `<button class="pdel pedit${optEdit === o.id ? ' on' : ''}" data-editopt="${esc(o.id)}" aria-label="Add a picture, link or description to ${esc(o.label)}" aria-expanded="${optEdit === o.id}" title="Picture, link & description"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/></svg></button>` : ''}
      </div>${optEdit === o.id && !p.closed ? optEditor(o, (o.added_by === me.id || canManage) && !n) : ''}`; }).join('');
    const status = p.closed ? (leaders.length === 1 ? `Decided: <b>${esc(leaders[0].label)}</b>` : leaders.length ? `Tie between ${leaders.map(o => `<b>${esc(o.label)}</b>`).join(' and ')}` : 'Closed with no votes')
      : waiting.length ? `Waiting on ${waiting.map(v => esc(v.id === me.id ? 'you' : firstName(v.name))).join(', ')}` : 'Everyone has voted';
    return `<article class="poll${p.closed ? ' closed' : ''}">
      <header><div><h3>${esc(p.question)}</h3><p>${esc(by.id === me.id ? 'You' : firstName(by.name))} asked · ${p.multi ? 'pick as many as you like' : 'pick one'} · ${who.size} of ${vs.length} voted</p></div>${p.closed ? '<span class="pbadge2">Closed</span>' : mine(p).length ? '<span class="pbadge2 ok">Voted</span>' : '<span class="pbadge2 go">Your vote</span>'}</header>
      <div class="popts">${rows || '<p class="tag">No options yet. Add one below.</p>'}</div>
      ${p.closed ? '' : `<form class="padd" data-addopt="${esc(p.id)}"><input name="label" maxlength="80" placeholder="Add another option…" value="${esc(pollAdd[p.id] || '')}" autocomplete="off" aria-label="Add another option"><button class="ghost sm">Add</button></form>`}
      <footer><span class="pstat">${status}</span><span class="pacts">
        ${p.closed && leaders.length === 1 && canEdit(t) ? `<button class="ghost sm" data-toidea="${esc(leaders[0].id)}">Add “${esc(leaders[0].label)}” to Ideas</button>` : ''}
        ${canManage && !p.closed ? `<button class="ghost sm" data-torank="${esc(p.id)}" title="Everyone’s current pick counts as their 1st choice until they rank">Switch to ranking</button>` : ''}
        ${canManage ? `<button class="ghost sm" data-closepoll="${esc(p.id)}">${p.closed ? 'Reopen' : 'Close vote'}</button><button class="ghost sm danger" data-delpoll="${esc(p.id)}">Delete</button>` : ''}
      </span></footer></article>`;
  };
  const d = pollDraft;
  const looksLikeChoices = i => /option|choice|ideas?\b|which|where|\bvs\b|\?/i.test(i.title);
  const seeds = items.filter(i => i.trip === t.id && !i.day && (i.notes || '').split('\n').map(x => x.trim()).filter(Boolean).length >= 2)
    .filter(looksLikeChoices).slice(0, 3);
  const form = d ? `<form class="poll pnew" id="pollNew"><h3>Start a vote</h3>
      <label>Question<input name="q" maxlength="120" required placeholder="e.g. Where should we go for our day trip?" value="${esc(d.q)}"></label>
      <div class="pnopts">${d.opts.map((o, k) => { const u = photoUrl(o.photo), has = u || o.link || o.note;
        return `<div class="pnrow">${u ? `<img class="pnthumb" src="${esc(u)}" alt="">` : ''}<input data-o="${k}" maxlength="80" placeholder="Option ${k + 1}${k === 0 ? ' (e.g. Bath)' : k === 1 ? ' (e.g. Oxford)' : ''}" value="${esc(o.label)}" aria-label="Option ${k + 1}">
          <button type="button" class="pdel pedit${d.open === k ? ' on' : has ? ' has' : ''}" data-pe="${k}" aria-expanded="${d.open === k}" aria-label="Picture, link and description for option ${k + 1}" title="Picture, link & description"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/></svg></button>
          ${d.opts.length > 2 ? `<button type="button" class="pdel" data-rmo="${k}" aria-label="Remove option ${k + 1}">×</button>` : ''}</div>
          ${d.open === k ? `<div class="poedit pnedit"><div class="poph">${u ? `<img src="${esc(u)}" alt="">` : '<span aria-hidden="true">🖼️</span>'}<div>
              <label class="ghost btnlink sm">${u ? 'Change picture' : 'Add a picture'}<input type="file" accept="image/*" data-pnpic="${k}" hidden></label>${u ? `<button type="button" class="link" data-pnnopic="${k}">Remove</button>` : ''}</div></div>
            <label><span>Link <span class="opt">(website, tickets, a guide…)</span></span><input data-ol="${k}" inputmode="url" placeholder="e.g. visitbath.co.uk" value="${esc(o.link)}" autocomplete="off"></label>
            <label><span>Description <span class="opt">(optional)</span></span><input data-on="${k}" maxlength="140" placeholder="e.g. Roman Baths + Christmas market, 1h 30 by train" value="${esc(o.note)}" autocomplete="off"></label>
            <div class="poacts"><button type="button" class="ghost sm" data-pe="${k}">Done</button></div></div>` : ''}`; }).join('')}</div>
      <button type="button" class="link" id="pnMore">+ Another option</button>
      <fieldset class="pmode"><legend>How should people vote?</legend>
        ${[['rank', 'Rank them', 'Best when there are several good options'], ['pick', 'Pick one', 'Quick yes-or-no style choice'], ['multi', 'Pick any', 'Choose every option you’d be happy with']].map(([v, l, h]) => `<label class="pm2${(d.mode || 'pick') === v ? ' on' : ''}"><input type="radio" name="mode" value="${v}" ${(d.mode || 'pick') === v ? 'checked' : ''}><b>${l}</b><span>${h}</span></label>`).join('')}
      </fieldset>
      <div class="pnacts"><button class="primary">Start vote</button><button type="button" class="ghost" id="pnCancel">Cancel</button></div></form>`
    : `<button class="pstart" id="pollStart"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>Start a vote</button>${seeds.length ? `<p class="pseeds">Or start from an idea: ${seeds.map(i => `<button class="pc" data-seed="${esc(i.id)}">${esc(i.title)}</button>`).join('')}</p>` : ''}`;
  B.innerHTML = form + (ps.length ? ps.map(card).join('') : (d ? '' : '<p class="pempty">Can’t agree on something? Start a vote. Everyone on the trip can add options and pick their favourite, and you’ll see who chose what.</p>'));
  // ── wiring ──
  $('#pollStart') && ($('#pollStart').onclick = () => { pollDraft = { q: '', opts: [newOpt(), newOpt()], mode: 'rank' }; renderPolls(); $('#pollNew [name=q]').focus(); });
  const F = $('#pollNew');
  if (F) {
    const keep = () => { d.q = F.q.value; d.mode = F.mode.value || 'pick'; F.querySelectorAll('[data-o]').forEach(i => d.opts[+i.dataset.o].label = i.value); F.querySelectorAll('[data-ol]').forEach(i => d.opts[+i.dataset.ol].link = i.value); F.querySelectorAll('[data-on]').forEach(i => d.opts[+i.dataset.on].note = i.value); };
    $('#pnMore').onclick = () => { keep(); d.opts.push(newOpt()); d.open = null; renderPolls(); F.ownerDocument.querySelector(`#pollNew [data-o="${d.opts.length - 1}"]`).focus(); };
    F.querySelectorAll('[data-rmo]').forEach(b => b.onclick = () => { keep(); const [gone] = d.opts.splice(+b.dataset.rmo, 1); if (gone.photo) sb.storage.from('photos').remove([gone.photo]); d.open = null; renderPolls(); });
    F.querySelectorAll('[data-pe]').forEach(b => b.onclick = () => { keep(); const k = +b.dataset.pe; d.open = d.open === k ? null : k; renderPolls(); if (d.open != null) $(`#pollNew [data-ol="${k}"]`)?.focus(); });
    F.querySelectorAll('[data-pnpic]').forEach(i => i.onchange = async () => { keep(); const k = +i.dataset.pnpic, f = i.files[0]; i.value = ''; if (!f) return;
      toast('Uploading picture…');
      try { const blob = await shrinkImage(f, 1200), path = `${t.id}/vote-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.jpg`;
        const up = await sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' }); if (up.error) throw up.error;
        if (d.opts[k].photo) sb.storage.from('photos').remove([d.opts[k].photo]); d.opts[k].photo = path; renderPolls(); toast('Picture added'); } catch (e) { fail(e); } });
    F.querySelectorAll('[data-pnnopic]').forEach(b => b.onclick = () => { keep(); const o = d.opts[+b.dataset.pnnopic]; if (o.photo) sb.storage.from('photos').remove([o.photo]); o.photo = ''; renderPolls(); });
    $('#pnCancel').onclick = () => { const pics = d.opts.map(o => o.photo).filter(Boolean); if (pics.length) sb.storage.from('photos').remove(pics); pollDraft = null; renderPolls(); };
    F.querySelectorAll('[data-o]').forEach(i => i.onkeydown = e => { if (e.key === 'Enter' && +i.dataset.o === d.opts.length - 1 && i.value.trim()) { e.preventDefault(); $('#pnMore').click(); } });
    F.onsubmit = async e => { e.preventDefault(); keep();
      const q = d.q.trim(), seen = new Set(), opts = d.opts.map(o => ({ ...o, label: o.label.trim() })).filter(o => o.label && !seen.has(o.label.toLowerCase()) && seen.add(o.label.toLowerCase()));
      const bad = opts.find(o => o.link.trim() && !cleanLink(o.link)); if (bad) return toast(`The link for “${bad.label}” doesn’t look like a web address`);
      if (!q) return toast('Add a question first');
      if (opts.length < 2) return toast('Add at least two options');
      const id = uuid(), now = Date.now();
      const mode = d.mode || 'pick', multi = mode === 'multi';
      let { error } = await sb.from('trip_polls').insert({ id, trip_id: t.id, question: q, multi, kind: mode === 'rank' ? 'rank' : 'pick', created_by: me.id });
      if (!error) ({ error } = await sb.from('trip_poll_options').insert(opts.map((o, k) => ({ id: uuid(), poll_id: id, trip_id: t.id, label: o.label, link: cleanLink(o.link) || null, note: o.note.trim() || null, photo_path: o.photo || null, added_by: me.id, created_at: new Date(now + k).toISOString() }))));
      if (error) return fail(error);
      pollDraft = null; toast('Vote started. Everyone on the trip can see it now.'); reload();
      polls.push({ id, trip_id: t.id, question: q, multi, kind: mode === 'rank' ? 'rank' : 'pick', closed: false, created_by: me.id, created_at: new Date().toISOString() });
      opts.forEach((o, k) => pollOpts.push({ id: 'tmp' + k, poll_id: id, trip_id: t.id, label: o.label, link: cleanLink(o.link) || null, note: o.note.trim() || null, photo_path: o.photo || null, added_by: me.id, created_at: new Date(now + k).toISOString() }));
      render(); };
  }
  B.querySelectorAll('[data-seed]').forEach(b => b.onclick = () => { const i = items.find(x => x.id === b.dataset.seed);
    const opts = [...new Set(i.notes.split('\n').map(x => x.replace(/^[\s•*\-–\d.)]+/, '').trim()).filter(Boolean))].slice(0, 12);
    pollDraft = { q: /\?$/.test(i.title) ? i.title : `Which should we pick? (${i.title})`, opts: opts.map(label => newOpt(label)), mode: 'rank' };
    if (/day trip/i.test(i.title)) pollDraft.q = 'Where should we go for our day trip?';
    renderPolls(); $('#pollNew [name=q]').select(); });
  B.querySelectorAll('[name=mode]').forEach(r => r.onchange = () => { B.querySelectorAll('.pm2').forEach(l => l.classList.toggle('on', l.contains(r) ? r.checked : false)); });
  B.querySelectorAll('[data-rk]').forEach(b => b.onclick = () => { const p = polls.find(x => x.id === b.dataset.poll), id = b.dataset.opt; if (!p || p.closed) return;
    const ids = myRanking(p), i = ids.indexOf(id);
    if (b.dataset.rk === 'add' && i < 0) ids.push(id);
    else if (b.dataset.rk === 'out' && i >= 0) ids.splice(i, 1);
    else if (b.dataset.rk === 'up' && i > 0) [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]];
    else if (b.dataset.rk === 'down' && i >= 0 && i < ids.length - 1) [ids[i + 1], ids[i]] = [ids[i], ids[i + 1]];
    else return;
    setRank(p, ids, b.dataset.rk, id); });
  B.querySelectorAll('[data-torank]').forEach(b => b.onclick = async () => { const p = polls.find(x => x.id === b.dataset.torank); p.kind = 'rank'; render();
    const { error } = await sb.from('trip_polls').update({ kind: 'rank' }).eq('id', p.id); if (error) { p.kind = 'pick'; render(); return fail(error); }
    toast('Now a ranked vote. Current picks count as 1st choice until people rank.'); });
  B.querySelectorAll('[data-vote]').forEach(b => b.onclick = () => castVote(polls.find(p => p.id === b.dataset.poll), b.dataset.vote));
  B.querySelectorAll('[data-addopt]').forEach(f => { const pid = f.dataset.addopt;
    f.label.oninput = () => { pollAdd[pid] = f.label.value; };
    f.onsubmit = async e => { e.preventDefault(); const label = f.label.value.trim(); if (!label) return;
      if (pollOpts.some(o => o.poll_id === pid && o.label.toLowerCase() === label.toLowerCase())) return toast(`“${label}” is already an option`);
      const row = { id: uuid(), poll_id: pid, trip_id: t.id, label, added_by: me.id };
      pollOpts.push({ ...row, created_at: new Date().toISOString() }); delete pollAdd[pid]; renderPolls();
      const { error } = await sb.from('trip_poll_options').insert(row); if (error) { fail(error); reload(); } }; });
  B.querySelectorAll('[data-editopt]').forEach(b => b.onclick = () => { optEdit = optEdit === b.dataset.editopt ? null : b.dataset.editopt; renderPolls(); B.querySelector(`[data-optform="${optEdit}"] [name=link]`)?.focus(); });
  B.querySelectorAll('[data-optcancel]').forEach(b => b.onclick = () => { optEdit = null; renderPolls(); });
  B.querySelectorAll('[data-optpic]').forEach(i => i.onchange = () => { const o = pollOpts.find(x => x.id === i.dataset.optpic), f = i.files[0]; i.value = ''; if (o && f) setOptPhoto(o, f); });
  B.querySelectorAll('[data-optnopic]').forEach(b => b.onclick = async () => { const o = pollOpts.find(x => x.id === b.dataset.optnopic); const old = o.photo_path;
    const { error } = await sb.from('trip_poll_options').update({ photo_path: null }).eq('id', o.id); if (error) return fail(error);
    sb.storage.from('photos').remove([old]); o.photo_path = null; renderPolls(); });
  B.querySelectorAll('[data-optform]').forEach(f => f.onsubmit = async e => { e.preventDefault(); const o = pollOpts.find(x => x.id === f.dataset.optform);
    const link = cleanLink(f.link.value), note = f.note.value.trim();
    if (f.link.value.trim() && !link) return toast('That link doesn’t look like a web address');
    const was = { link: o.link, note: o.note }; o.link = link || null; o.note = note || null; optEdit = null; renderPolls();
    const { error } = await sb.from('trip_poll_options').update({ link: o.link, note: o.note }).eq('id', o.id);
    if (error) { Object.assign(o, was); renderPolls(); return fail(error); } toast(`Saved “${o.label}”`); });
  B.querySelectorAll('[data-delopt]').forEach(b => b.onclick = async () => { const o = pollOpts.find(x => x.id === b.dataset.delopt); if (!o) return;
    pollOpts = pollOpts.filter(x => x !== o); optEdit = null; renderPolls();
    const { error } = await sb.from('trip_poll_options').delete().eq('id', o.id); if (error) { fail(error); reload(); } else { if (o.photo_path) sb.storage.from('photos').remove([o.photo_path]); toast(`Removed “${o.label}”`); } });
  B.querySelectorAll('[data-closepoll]').forEach(b => b.onclick = async () => { const p = polls.find(x => x.id === b.dataset.closepoll); p.closed = !p.closed; render();
    const { error } = await sb.from('trip_polls').update(p.closed ? { closed: true, closed_by: me.id } : { closed: false }).eq('id', p.id); if (error) { p.closed = !p.closed; render(); return fail(error); }
    toast(p.closed ? 'Vote closed' : 'Vote reopened'); });
  B.querySelectorAll('[data-delpoll]').forEach(b => b.onclick = async () => { const p = polls.find(x => x.id === b.dataset.delpoll);
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to delete'; setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.textContent = 'Delete'; } }, 3500); return; }
    const { error } = await sb.from('trip_polls').delete().eq('id', p.id); if (error) return fail(error);
    polls = polls.filter(x => x !== p); render(); toast('Vote deleted'); });
  B.querySelectorAll('[data-toidea]').forEach(b => b.onclick = async () => { const o = pollOpts.find(x => x.id === b.dataset.toidea);
    let photo = '';    // give the plan its own copy of the picture, so removing one never breaks the other
    if (o.photo_path) { const np = `${t.id}/plan-${Date.now().toString(36)}.jpg`; const cp = await sb.storage.from('photos').copy(o.photo_path, np); if (!cp.error) photo = np; }
    const { error } = await sb.from('items').insert(itemToRow({ trip: t.id, type: 'activity', title: o.label, notes: o.note || '', link: o.link || '', photo, pos: Date.now() / 1e3 }));
    if (error) return fail(error); toast(`Added “${o.label}” to Ideas. Give it a day when you’re ready.`); reload(); });
}
// the little panel under an option: picture, link and a short description
function optEditor(o, canRemove) {
  const u = photoUrl(o.photo_path);
  return `<form class="poedit" data-optform="${esc(o.id)}">
    <div class="poph">${u ? `<img src="${esc(u)}" alt="">` : '<span aria-hidden="true">🖼️</span>'}<div>
      <label class="ghost btnlink sm">${u ? 'Change picture' : 'Add a picture'}<input type="file" accept="image/*" data-optpic="${esc(o.id)}" hidden></label>
      ${u ? `<button type="button" class="link" data-optnopic="${esc(o.id)}">Remove</button>` : ''}</div></div>
    <label><span>Link <span class="opt">(website, tickets, a guide…)</span></span><input name="link" inputmode="url" placeholder="e.g. visitbath.co.uk" value="${esc(o.link || '')}" autocomplete="off"></label>
    <label><span>Description <span class="opt">(optional)</span></span><input name="note" maxlength="140" placeholder="e.g. Roman Baths + Christmas market, 1h 30 by train" value="${esc(o.note || '')}" autocomplete="off"></label>
    <div class="poacts"><button class="primary sm">Save</button><button type="button" class="ghost sm" data-optcancel>Cancel</button>${canRemove ? `<button type="button" class="ghost sm danger" data-delopt="${esc(o.id)}">Remove option</button>` : ''}</div>
  </form>`;
}
async function setOptPhoto(o, file) {
  const t = cur(); toast('Uploading picture…');
  try {
    const blob = await shrinkImage(file, 1200), path = `${o.trip_id || t.id}/vote-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.jpg`;
    const up = await sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' }); if (up.error) throw up.error;
    const old = o.photo_path; const { error } = await sb.from('trip_poll_options').update({ photo_path: path }).eq('id', o.id); if (error) throw error;
    if (old) sb.storage.from('photos').remove([old]);
    o.photo_path = path; renderPolls(); toast('Picture added');
  } catch (e) { fail(e); }
}
const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
// my order for a ranked vote (a pick made before the vote became ranked counts as 1st)
const myRanking = p => votes.filter(v => v.poll_id === p.id && v.user_id === me.id).sort((a, b) => (a.rank ?? 1) - (b.rank ?? 1) || String(a.created_at).localeCompare(String(b.created_at))).map(v => v.option_id);
// points: with N options, a 1st choice is worth N, 2nd N-1 … ties broken by who has more 1st choices
function rankResults(p) {
  const os = pollOpts.filter(o => o.poll_id === p.id).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))), N = os.length;
  const pv = votes.filter(v => v.poll_id === p.id && os.some(o => o.id === v.option_id)), score = new Map(os.map(o => [o.id, 0])), firsts = new Map(os.map(o => [o.id, 0]));
  for (const v of pv) { const r = v.rank ?? 1; score.set(v.option_id, score.get(v.option_id) + Math.max(0, N - r + 1)); if (r === 1) firsts.set(v.option_id, firsts.get(v.option_id) + 1); }
  const sorted = [...os].sort((a, b) => score.get(b.id) - score.get(a.id) || firsts.get(b.id) - firsts.get(a.id) || String(a.created_at).localeCompare(String(b.created_at)));
  const best = sorted[0], leaders = best && score.get(best.id) ? sorted.filter(o => score.get(o.id) === score.get(best.id) && firsts.get(o.id) === firsts.get(best.id)) : [];
  return { os, N, pv, score, firsts, sorted, leaders, voters: new Set(pv.map(v => v.user_id)) };
}
// save my ranking: shown straight away, written a moment later so quick reordering is one save
const rankTimers = {}; let rankChain = Promise.resolve();
function setRank(p, ids, how, optId) {
  votes = votes.filter(v => !(v.poll_id === p.id && v.user_id === me.id));
  ids.forEach((id, i) => votes.push({ option_id: id, poll_id: p.id, trip_id: p.trip_id, user_id: me.id, rank: i + 1, created_at: new Date().toISOString() }));
  render();
  const again = how === 'add' || how === 'out' ? null : $(`#pollsBody [data-rk="${how}"][data-opt="${optId}"]`); if (again && !again.disabled) again.focus();
  clearTimeout(rankTimers[p.id]);
  rankTimers[p.id] = setTimeout(() => { const save = [...ids];
    rankChain = rankChain.then(async () => {
      let { error } = await sb.from('trip_poll_votes').delete().eq('poll_id', p.id).eq('user_id', me.id);
      if (!error && save.length) ({ error } = await sb.from('trip_poll_votes').insert(save.map((id, i) => ({ option_id: id, poll_id: p.id, trip_id: p.trip_id, user_id: me.id, rank: i + 1 }))));
      if (error) { fail(error); reload(); }
    }); }, 700);
}
async function castVote(p, optId) {
  if (!p || p.closed) return;
  const t = cur(), mineV = votes.filter(v => v.poll_id === p.id && v.user_id === me.id), had = mineV.some(v => v.option_id === optId);
  const drop = had ? mineV.filter(v => v.option_id === optId) : p.multi ? [] : mineV;
  votes = votes.filter(v => !drop.includes(v));
  if (!had) votes.push({ option_id: optId, poll_id: p.id, trip_id: t.id, user_id: me.id, created_at: new Date().toISOString() });
  render();
  let error = null;
  for (const v of drop) { if (error) break; ({ error } = await sb.from('trip_poll_votes').delete().eq('option_id', v.option_id).eq('user_id', me.id)); }
  if (!error && !had) ({ error } = await sb.from('trip_poll_votes').insert({ option_id: optId, poll_id: p.id, trip_id: t.id, user_id: me.id }));
  if (error) { fail(error); reload(); }
}
function passengers(t) {
  if (!t) return [];
  const o = profById(t.owner);
  const list = [{ key: (o?.email || (isOwner(t) ? me.email : t.owner)).toLowerCase(), name: o?.full_name || (isOwner(t) ? me.name : 'Trip organizer'), email: o?.email || '', role: 'owner', joined: true }];
  for (const m of members.filter(m => m.trip_id === t.id).sort((a, b) => a.email.localeCompare(b.email))) {
    const p = profByEmail(m.email);
    list.push({ key: m.email, name: p?.full_name || '', email: m.email, role: m.role, joined: !!p });
  }
  return list;
}
const roleLabel = r => r === 'owner' ? 'Organizer' : r === 'editor' ? 'Can edit' : r === 'checker' ? 'Can check off' : 'Can view';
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
  let html = `<div class="plist">${list.map(x => `<div class="mem">${avatar(x.name || x.email, x.key)}<span class="mx"><strong>${esc(x.name || x.email)}${x.key === me.email || x.email === me.email ? ' (you)' : ''}</strong><em>${x.joined ? (x.name ? esc(x.email) : '') : 'Invited · hasn’t joined yet'}</em></span>${own && x.role !== 'owner' ? `<select data-role="${esc(x.email)}" aria-label="Access for ${esc(x.email)}"><option value="viewer"${x.role === 'viewer' ? ' selected' : ''}>Can view</option><option value="checker"${x.role === 'checker' ? ' selected' : ''}>Can check off</option><option value="editor"${x.role === 'editor' ? ' selected' : ''}>Can edit</option></select>${x.joined ? '' : `<button class="ghost sm" type="button" data-resend="${esc(x.email)}">Invite text</button>`}<button class="ghost sm" type="button" data-rm="${esc(x.email)}" aria-label="Remove ${esc(x.email)}">Remove</button>` : `<span class="rl">${roleLabel(x.role)}</span>`}</div>`).join('')}</div>`;
  if (own) html += `<h3>Invite a passenger</h3><p class="tag" style="margin:0;white-space:normal">Add their email. When they create a Waypoint account with that email, this trip shows up for them. Editors can add and change plans.</p>
    <form class="addmem" id="addMem"><input type="email" name="email" required placeholder="friend@example.com" aria-label="Passenger email"><select name="role" aria-label="Access"><option value="editor">Can edit</option><option value="checker">Can check off</option><option value="viewer">Can view</option></select><button class="primary" type="submit">Invite</button></form>
    <dl class="acchelp"><div><dt>Can view</dt><dd>See everything, vote, add photos, documents and list items</dd></div><div><dt>Can check off</dt><dd>All of that, plus tick plans off as done</dd></div><div><dt>Can edit</dt><dd>Change the itinerary, bookings and trip settings</dd></div><div><dt>Organizer (you)</dt><dd>Everything, including who’s on the trip and their access</dd></div></dl>`;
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
