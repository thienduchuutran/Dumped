import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { api } from '../lib/api';

type DZStatus = { active: boolean; secondsRemaining: number };

function fmt(s: number): string {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

// Shows only while a Drop Zone window is active, with a live countdown. Polls
// /dropzone/status (windows are short, polling is fine here). See frontend.md.
export function DropZoneBanner() {
  const [status, setStatus] = useState<DZStatus | null>(null);
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    let active = true;
    const load = () =>
      api
        .get('/dropzone/status')
        .then(({ data }) => {
          if (!active) return;
          setStatus(data);
          setRemaining(data.secondsRemaining);
        })
        .catch(() => {});
    load();
    const poll = setInterval(load, 30000);
    return () => {
      active = false;
      clearInterval(poll);
    };
  }, []);

  useEffect(() => {
    if (!status?.active) return;
    const id = setInterval(() => setRemaining((r) => Math.max(0, r - 1)), 1000);
    return () => clearInterval(id);
  }, [status?.active]);

  if (!status?.active) return null;

  return (
    <View className="mx-3 mb-3 flex-row items-center justify-between rounded-xl bg-accent px-4 py-3">
      <Text className="font-heading text-foreground">⚡ DROP ZONE IS LIVE</Text>
      <Text className="font-mono text-foreground">{fmt(remaining)} left</Text>
    </View>
  );
}
