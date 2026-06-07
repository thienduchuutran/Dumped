import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../hooks/useAuth';
import { VerificationGate } from '../../components/VerificationGate';

export default function Profile() {
  const { profile, listingCount, signOut } = useAuth();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="p-6">
        <View className="mb-6 flex-row items-center">
          <View className="mr-4 h-16 w-16 items-center justify-center rounded-full bg-accent">
            <Text className="font-heading text-2xl text-foreground">
              {(profile?.username ?? '?').slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <View>
            <Text className="font-heading text-2xl text-foreground">
              @{profile?.username ?? 'you'}
            </Text>
            <Text className="text-muted">
              {profile?.isVerified ? 'verified dumper ✅' : 'not verified yet'}
            </Text>
          </View>
        </View>

        <View className="mb-6 flex-row gap-3">
          <Stat label="given away" value={profile?.giveScore ?? 0} />
          <Stat label="karma" value={profile?.karma ?? 0} />
          <Stat label="posted" value={listingCount} />
        </View>

        {/* Example of gating a feature behind verification. */}
        <VerificationGate>
          <View className="rounded-2xl border border-border bg-card p-4">
            <Text className="font-heading text-lg text-foreground">your claims</Text>
            <Text className="mt-1 text-muted">stuff you’re trying to grab shows up here.</Text>
          </View>
        </VerificationGate>

        <Pressable onPress={signOut} className="mt-8 items-center py-3">
          <Text className="text-danger">log out</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View className="flex-1 items-center rounded-2xl border border-border bg-card py-4">
      <Text className="font-heading text-2xl text-foreground">{value}</Text>
      <Text className="text-xs text-muted">{label}</Text>
    </View>
  );
}
