import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { api } from '../../lib/api';
import { supabase } from '../../lib/supabase';
import { storage } from '../../lib/storage';
import { PENDING_CAMPUS_KEY, PENDING_USERNAME_KEY, suggestUsername } from '../../lib/profile';
import { colors } from '../../constants/theme';

// Signup with .edu validation. We check the domain against a campus BEFORE
// creating the account, then create the Supabase auth user and stash the
// campus + username so the profile row can be created on first load.
// See docs/agents/auth.md.
export default function Signup() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function onSubmit() {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      // 1) .edu gate — server decides which campus (or rejects).
      const { data } = await api.post('/auth/verify-email', { email });
      const campusId = data.campus.id as string;
      const username = suggestUsername(email);
      await storage.set(PENDING_CAMPUS_KEY, campusId);
      await storage.set(PENDING_USERNAME_KEY, username);

      // 2) Create the auth user.
      const { data: signUp, error: authErr } = await supabase.auth.signUp({ email, password });
      if (authErr) throw new Error(authErr.message);

      // 3) If email confirmation is on, there's no session yet.
      if (!signUp.session) {
        setInfo(`nice — you're a ${data.campus.name} student. check your email to confirm, then come back.`);
        return;
      }
      // Session exists -> guard will route to onboarding once the profile loads.
      router.replace('/onboarding');
    } catch (e) {
      setError(e instanceof Error ? e.message : "that didn't work lol. try again?");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="flex-1 justify-center bg-background px-6">
      <Text className="font-heading text-4xl text-foreground">let's get you in</Text>
      <Text className="mb-8 mt-2 text-muted">use your school email. yes it has to be .edu.</Text>

      <TextInput
        placeholder="you@students.yourschool.edu"
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        className="mb-3 rounded-xl border border-border bg-card px-4 py-3 text-foreground"
      />
      <TextInput
        placeholder="a password (make it good)"
        placeholderTextColor={colors.muted}
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        className="mb-4 rounded-xl border border-border bg-card px-4 py-3 text-foreground"
      />

      {error && <Text className="mb-3 text-danger">{error}</Text>}
      {info && <Text className="mb-3 text-foreground">{info}</Text>}

      <Pressable
        disabled={busy || !email || !password}
        onPress={onSubmit}
        className={`items-center rounded-full py-4 ${busy || !email || !password ? 'bg-border' : 'bg-accent'}`}
      >
        {busy ? <ActivityIndicator color={colors.foreground} /> : <Text className="font-heading text-lg text-foreground">continue →</Text>}
      </Pressable>
    </View>
  );
}
