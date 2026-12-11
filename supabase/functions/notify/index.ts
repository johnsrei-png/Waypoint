// Waypoint push notifications (Supabase Edge Function "notify").
// Database triggers (supabase/19-push.sql) POST here when a vote is started or closed,
// or when photos are added. This works out who's on the trip and sends each of their
// phones a notification, skipping whoever made the change.
//
// No secrets to paste anywhere: the keys live in the private push_config table.
//  - webhook_secret is made by supabase/19-push.sql; the database trigger sends it, this checks it.
//  - the notification (VAPID) key pair is made here the first time the function runs.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
// Deploy with "Verify JWT" turned off: the trigger proves itself with webhook_secret instead,
// and the app fetches the public key with a plain GET.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const env = (k: string) => Deno.env.get(k) ?? "";
// Supabase provides an admin key automatically: the older service-role key, or the newer secret keys
const adminKey = env("SUPABASE_SERVICE_ROLE_KEY") || (() => { try { return Object.values(JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}"))[0] as string; } catch { return ""; } })();
const adminKeyKind = env("SUPABASE_SERVICE_ROLE_KEY") ? "service role key" : adminKey ? "secret key" : "no admin key found";
const db = createClient(env("SUPABASE_URL"), adminKey, { auth: { persistSession: false } });

let cfg: Record<string, string> | null = null;
async function config() {
  if (cfg) return cfg;
  const read = async () => {
    const { data, error } = await db.from("push_config").select("key,value");
    if (error) throw new Error(`can't read push_config (${adminKeyKind}): ${error.message}`);
    return Object.fromEntries((data || []).map((r: Row) => [r.key, r.value]));
  };
  let c = await read();
  if (!c.vapid_public || !c.vapid_private) {
    const k = webpush.generateVAPIDKeys();
    const { error } = await db.from("push_config").upsert([{ key: "vapid_public", value: k.publicKey }, { key: "vapid_private", value: k.privateKey }], { onConflict: "key", ignoreDuplicates: true });
    if (error) throw new Error(`can't save keys (${adminKeyKind}): ${error.message}`);
    c = await read();
  }
  webpush.setVapidDetails("https://tripwaypoint.netlify.app", c.vapid_public, c.vapid_private);
  return cfg = c;
}

type Row = Record<string, any>;
const first = (s?: string | null) => String(s || "Someone").split(" ")[0];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function nameOf(id?: string | null) {
  if (!id) return "Someone";
  const { data } = await db.from("profiles").select("full_name,email").eq("id", id).maybeSingle();
  return first(data?.full_name || data?.email?.split("@")[0]);
}
// everyone on the trip with an account: the organizer plus passengers who've signed up
async function tripPeople(tripId: string): Promise<string[]> {
  const [{ data: trip }, { data: mem }] = await Promise.all([
    db.from("trips").select("owner").eq("id", tripId).maybeSingle(),
    db.from("trip_members").select("email").eq("trip_id", tripId),
  ]);
  const emails = (mem || []).map((m: Row) => String(m.email).toLowerCase());
  const { data: profs } = emails.length ? await db.from("profiles").select("id,email").in("email", emails) : { data: [] };
  return [...new Set([trip?.owner, ...(profs || []).map((p: Row) => p.id)].filter(Boolean))];
}
async function send(tripId: string, skip: string | null, msg: { title: string; body: string; tag: string; url: string }) {
  await config();
  const people = (await tripPeople(tripId)).filter((id) => id !== skip);
  if (!people.length) return 0;
  const { data: subs } = await db.from("push_subscriptions").select("id,endpoint,p256dh,auth").in("user_id", people);
  let sent = 0;
  await Promise.all((subs || []).map(async (s: Row) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg), { TTL: 60 * 60 * 24, urgency: "normal" });
      sent++;
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await db.from("push_subscriptions").delete().eq("id", s.id);   // phone turned them off
      else console.error("push failed", e?.statusCode, e?.body || e?.message);
    }
  }));
  return sent;
}

async function handle(ev: { table: string; type: string; record: Row; old_record?: Row }) {
  const r = ev.record || {}, url = (open: string) => `/?trip=${r.trip_id}&open=${open}`;
  if (ev.table === "trip_polls" && ev.type === "INSERT") {
    // give the starter a moment to save the options before people tap through
    await sleep(3000);
    const who = await nameOf(r.created_by);
    return send(r.trip_id, r.created_by, { title: `🗳️ ${who} started a vote`, body: `${r.question}\nTap to cast your vote.`, tag: `poll-${r.id}`, url: url("votes") });
  }
  if (ev.table === "trip_polls" && ev.type === "UPDATE" && r.closed && !ev.old_record?.closed) {
    const [{ data: opts }, { data: votes }] = await Promise.all([
      db.from("trip_poll_options").select("id,label").eq("poll_id", r.id),
      db.from("trip_poll_votes").select("option_id,rank").eq("poll_id", r.id),
    ]);
    const N = (opts || []).length, ranked = r.kind === "rank", unit = ranked ? "point" : "vote";
    // ranked: 1st choice = N points, 2nd = N-1 …; otherwise one vote each
    const n = (o: Row) => (votes || []).filter((v: Row) => v.option_id === o.id).reduce((s: number, v: Row) => s + (ranked ? Math.max(0, N - (v.rank ?? 1) + 1) : 1), 0);
    const firsts = (o: Row) => (votes || []).filter((v: Row) => v.option_id === o.id && (v.rank ?? 1) === 1).length;
    const top = Math.max(0, ...(opts || []).map(n));
    let win = top ? (opts || []).filter((o: Row) => n(o) === top) : [];
    if (ranked && win.length > 1) { const f = Math.max(...win.map(firsts)); win = win.filter((o: Row) => firsts(o) === f); }
    const body = win.length === 1 ? `The winner is ${win[0].label} (${top} ${unit}${top === 1 ? "" : "s"}).` : win.length ? `It's a tie: ${win.map((o: Row) => o.label).join(" and ")}.` : "It closed with no votes.";
    return send(r.trip_id, r.closed_by || null, { title: `✅ Vote closed: ${r.question}`, body, tag: `poll-${r.id}`, url: url("votes") });
  }
  if (ev.table === "trip_photos" && ev.type === "INSERT") {
    // photos come in batches: wait, then let only the newest photo of the batch send one notification
    await sleep(25000);
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { data: batch } = await db.from("trip_photos").select("id,created_at").eq("trip_id", r.trip_id).eq("user_id", r.user_id).gte("created_at", since).order("created_at", { ascending: false });
    if (!batch?.length || batch[0].id !== r.id) return 0;
    const { data: lastSent } = await db.from("push_log").select("sent_at").eq("key", `photos-${r.trip_id}-${r.user_id}`).maybeSingle();
    const fresh = batch.filter((p: Row) => !lastSent || p.created_at > lastSent.sent_at).length || 1;
    await db.from("push_log").upsert({ key: `photos-${r.trip_id}-${r.user_id}`, sent_at: new Date().toISOString() });
    const who = await nameOf(r.user_id);
    return send(r.trip_id, r.user_id, { title: `📸 ${who} added ${fresh === 1 ? "a photo" : fresh + " photos"}`, body: "Tap to see them in the trip album.", tag: `photos-${r.trip_id}`, url: url("album") });
  }
  return 0;
}

const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type", "content-type": "application/json" };
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  // the app asks for the public key so phones can subscribe (it's public by design)
  if (req.method === "GET") return new Response(JSON.stringify({ publicKey: (await config()).vapid_public }), { headers: { ...cors, "cache-control": "public, max-age=3600" } });
  if (req.method !== "POST") return new Response("ok");
  const c = await config();
  if (!c.webhook_secret || req.headers.get("x-waypoint-secret") !== c.webhook_secret) return new Response("forbidden", { status: 403 });
  const ev = await req.json().catch(() => null);
  if (!ev?.table) return new Response("bad request", { status: 400 });
  // answer the database straight away; the sending carries on in the background
  const work = handle(ev).then((n) => console.log(ev.table, ev.type, "sent", n)).catch((e) => console.error(e));
  // @ts-ignore EdgeRuntime is provided by Supabase
  if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(work); else await work;
  return new Response(JSON.stringify({ ok: true }), { headers: { "content-type": "application/json" } });
});
