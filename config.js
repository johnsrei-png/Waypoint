// Waypoint → Supabase connection.
// Find both values in Supabase: Project Settings → API.
// The anon (public) key is safe to commit: row level security in
// supabase/schema.sql decides who can read or change each trip.
window.WAYPOINT_CONFIG = {
  supabaseUrl: "",      // e.g. "https://abcdefghijklm.supabase.co"
  supabaseAnonKey: ""   // the long "anon public" key
};
