// Waypoint → Supabase connection.
// Find both values in Supabase: Project Settings → API.
// Use the Publishable key (sb_publishable_...) or the legacy anon key.
// It is safe to commit: row level security in
// supabase/schema.sql decides who can read or change each trip.
window.WAYPOINT_CONFIG = {
  supabaseUrl: "https://nkrdezaxxxycdklroeop.supabase.co",      // e.g. "https://abcdefghijklm.supabase.co"
  supabaseAnonKey: "sb_publishable_EUfqGbDUB1_92iXOXacMBg_agUXFHLC"   // sb_publishable_... key
};
