import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

const clientCache = new Map<string, SupabaseClient>();

/**
 * Returns a Supabase client scoped by `x-room-code` header so RLS policies
 * isolate queries and mutations strictly to the active room code.
 */
export function getRoomSupabaseClient(roomCode: string): SupabaseClient | null {
  if (!isSupabaseConfigured || !supabaseUrl || !supabaseAnonKey) {
    return null;
  }

  const normalized = roomCode.trim().toLowerCase();
  const cached = clientCache.get(normalized);
  if (cached) return cached;

  const client = createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        'x-room-code': normalized,
      },
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  });

  clientCache.set(normalized, client);
  return client;
}
