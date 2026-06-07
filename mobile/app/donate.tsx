import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useDeathClock } from '../hooks/useDeathClock';
import { colors } from '../constants/theme';

// Donation / death-clock screen. Every $1 = +1 day. For the scaffold this links
// out to the fundraiser; the live clock updates via realtime once a donation is
// recorded by the backend (POST /donations). See docs/agents/realtime.md.
const FUNDRAISER_URL = 'https://www.gofundme.com/'; // TODO: real campaign link

export default function Donate() {
  const router = useRouter();
  const { clock, countdown } = useDeathClock();
  const [busy, setBusy] = useState(false);

  async function openFundraiser() {
    setBusy(true);
    try {
      await Linking.openURL(FUNDRAISER_URL);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-foreground" edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 24 }}>
        <Pressable onPress={() => router.back()} className="mb-6">
          <Text className="text-accent">← never mind</Text>
        </Pressable>

        <Text className="font-heading text-5xl text-accent">
          {countdown.dead ? "it's dead 💀" : `${countdown.d}d ${countdown.h}h ${countdown.m}m`}
        </Text>
        <Text className="mt-2 text-lg text-white">
          {countdown.dead
            ? 'revive it. $1 = 1 more day of free stuff.'
            : 'that’s how long dumped has left. keep it alive.'}
        </Text>

        <View className="mt-8 rounded-2xl bg-white/10 p-5">
          <Text className="font-heading text-xl text-accent">how this works</Text>
          <Text className="mt-2 text-white">
            every $1 anyone donates adds 1 day to the clock. when it hits zero, the lights go out.
            no pressure. (ok a little pressure.)
          </Text>
          <View className="mt-4 flex-row justify-between">
            <Text className="text-white/70">raised so far</Text>
            <Text className="text-white">${clock.totalDonations.toFixed(2)}</Text>
          </View>
          <View className="mt-1 flex-row justify-between">
            <Text className="text-white/70">days bought</Text>
            <Text className="text-white">{clock.totalDays}</Text>
          </View>
        </View>

        <Pressable
          disabled={busy}
          onPress={openFundraiser}
          className="mt-8 items-center rounded-full bg-accent py-4"
        >
          {busy ? (
            <ActivityIndicator color={colors.foreground} />
          ) : (
            <Text className="font-heading text-lg text-foreground">keep dumped alive →</Text>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
