/* Configure with the project's public URL and anon/publishable key. Never use service_role here. */
const SUPABASE_URL = '';
const SUPABASE_ANON_KEY = '';

window.cempraSupabase = null;
window.cempraSupabaseConfigured = false;

if (SUPABASE_URL && SUPABASE_ANON_KEY && window.supabase) {
  window.cempraSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  window.cempraSupabaseConfigured = true;
}
