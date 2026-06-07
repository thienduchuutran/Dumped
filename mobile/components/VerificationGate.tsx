import { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../hooks/useAuth';

// Wrap any feature that requires verification. If the user hasn't cleared the
// 3-listing gate, render the prompt instead of the children. Source of truth is
// useAuth() (is_verified + listing count). See docs/agents/auth.md.
export function VerificationGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { profile, remainingToUnlock } = useAuth();

  if (profile?.isVerified) return <>{children}</>;

  const n = remainingToUnlock || 3;
  return (
    <View className="m-4 items-center rounded-2xl border border-border bg-card p-6">
      <Text className="mb-2 text-4xl">🔒</Text>
      <Text className="text-center font-heading text-lg text-foreground">
        Post {n} more free thing{n === 1 ? '' : 's'} to unlock this.
      </Text>
      <Text className="mb-4 mt-1 text-center text-sm text-muted">
        almost there. don't be shy.
      </Text>
      <Pressable
        onPress={() => router.push('/post')}
        className="rounded-full bg-accent px-6 py-3"
      >
        <Text className="font-semibold text-foreground">post something →</Text>
      </Pressable>
    </View>
  );
}
