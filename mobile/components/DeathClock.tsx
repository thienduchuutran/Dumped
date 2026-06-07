import { useEffect, useRef } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useDeathClock } from '../hooks/useDeathClock';

// Live countdown banner pinned atop the feed. Subscribes to the `death-clock`
// realtime channel via useDeathClock. When a donation extends the clock the
// number visibly ticks up with a brief highlight. Tap -> donation screen.
// See docs/agents/realtime.md.
export function DeathClock() {
  const router = useRouter();
  const { countdown, justExtended } = useDeathClock();
  const highlight = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!justExtended) return;
    Animated.sequence([
      Animated.timing(highlight, { toValue: 1, duration: 150, useNativeDriver: false }),
      Animated.timing(highlight, { toValue: 0, duration: 1200, useNativeDriver: false }),
    ]).start();
  }, [justExtended, highlight]);

  const bg = highlight.interpolate({
    inputRange: [0, 1],
    outputRange: ['#111111', '#C8F135'],
  });
  const fg = highlight.interpolate({
    inputRange: [0, 1],
    outputRange: ['#C8F135', '#111111'],
  });

  const label = countdown.dead
    ? '💀 the app is dead. donate to revive it.'
    : `💀 App dies in ${countdown.d}d ${countdown.h}h ${countdown.m}m`;

  return (
    <Pressable onPress={() => router.push('/donate')}>
      <Animated.View style={{ backgroundColor: bg }} className="px-4 py-3">
        <Animated.Text style={{ color: fg }} className="text-center font-mono text-base">
          {label}
        </Animated.Text>
        <Animated.Text style={{ color: fg }} className="text-center text-[11px] opacity-70">
          tap to add time →
        </Animated.Text>
      </Animated.View>
    </Pressable>
  );
}
