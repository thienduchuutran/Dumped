import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// Client-side Supabase: anon key only (RLS-constrained). Used for auth +
// realtime. REST data access goes through lib/api.ts -> backend.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

if (!url || !anonKey) {
  console.warn('[supabase] missing EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY — auth will not work.');
}

export const supabase = createClient(url, anonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false, // not a web redirect flow
  },
});
