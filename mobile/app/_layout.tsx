import '../global.css';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Slot, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { ensureProfile, countMyListings } from '../lib/profile';
import { AuthContext, type Profile } from '../hooks/useAuth';

const VERIFY_THRESHOLD = 3;

export default function RootLayout() {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [listingCount, setListingCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) {
      setProfile(null);
      setListingCount(0);
      return;
    }
    const p = await ensureProfile(s);
    setProfile(p);
    if (p) setListingCount(await countMyListings(p.id));
  }, []);

  // Boot: read existing session, then subscribe to auth changes.
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await loadProfile(data.session);
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, s) => {
      setSession(s);
      await loadProfile(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    setSession(data.session);
    await loadProfile(data.session);
  }, [loadProfile]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const remainingToUnlock = profile?.isVerified
    ? 0
    : Math.max(0, VERIFY_THRESHOLD - listingCount);

  const value = useMemo(
    () => ({ session, profile, listingCount, loading, remainingToUnlock, refresh, signOut }),
    [session, profile, listingCount, loading, remainingToUnlock, refresh, signOut]
  );

  useAuthGuard({ session, profile, loading });

  return (
    <AuthContext.Provider value={value}>
      <StatusBar style="dark" />
      <View className="flex-1 bg-background">
        <Slot />
      </View>
    </AuthContext.Provider>
  );
}

// Redirects based on auth + verification state. Logged-out users are pushed to
// the (auth) group; logged-in users land in tabs, except unverified users who
// are routed to onboarding until they clear the 3-listing gate.
function useAuthGuard({
  session,
  profile,
  loading,
}: {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
}) {
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const inAuthGroup = segments[0] === '(auth)';
    const onOnboarding = segments[1] === 'onboarding';

    if (!session && !inAuthGroup) {
      router.replace('/welcome');
      return;
    }
    if (session && inAuthGroup && !onOnboarding) {
      if (profile && !profile.isVerified) router.replace('/onboarding');
      else router.replace('/feed');
    }
  }, [session, profile, loading, segments, router]);
}
