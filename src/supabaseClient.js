import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const CONFIG_KEY = "together-budget:supabase-config";

export function getSupabaseConfig() {
  try {
    return JSON.parse(localStorage.getItem(CONFIG_KEY) || "{}");
  } catch {
    return {};
  }
}

export function saveSupabaseConfig(config) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

export function getSupabaseClient() {
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) return null;
  return createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    },
    realtime: {
      params: { eventsPerSecond: 4 }
    }
  });
}
