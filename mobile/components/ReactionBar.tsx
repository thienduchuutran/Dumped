import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { api } from '../lib/api';
import { REACTIONS } from '../constants/theme';

type Props = {
  listingId: string;
  counts: Record<string, number>;
};

// Emoji reaction strip (💀 🤯 👀 🔥 😭) with optimistic toggle. POST/DELETE go
// through the backend; we update the local count immediately and roll back on
// failure. See docs/agents/frontend.md.
export function ReactionBar({ listingId, counts }: Props) {
  const [local, setLocal] = useState<Record<string, number>>(counts);
  const [mine, setMine] = useState<Record<string, boolean>>({});

  async function toggle(emoji: string) {
    const active = !!mine[emoji];
    // optimistic
    setMine((m) => ({ ...m, [emoji]: !active }));
    setLocal((c) => ({ ...c, [emoji]: Math.max(0, (c[emoji] ?? 0) + (active ? -1 : 1)) }));
    try {
      if (active) {
        await api.delete('/reactions', { data: { listingId, emoji } });
      } else {
        await api.post('/reactions', { listingId, emoji });
      }
    } catch {
      // rollback
      setMine((m) => ({ ...m, [emoji]: active }));
      setLocal((c) => ({ ...c, [emoji]: Math.max(0, (c[emoji] ?? 0) + (active ? 1 : -1)) }));
    }
  }

  return (
    <View className="flex-row flex-wrap gap-2">
      {REACTIONS.map((emoji) => {
        const count = local[emoji] ?? 0;
        const active = !!mine[emoji];
        return (
          <Pressable
            key={emoji}
            onPress={() => toggle(emoji)}
            className={`flex-row items-center rounded-full border px-2.5 py-1 ${
              active ? 'border-accentDark bg-accent' : 'border-border bg-card'
            }`}
          >
            <Text className="text-base">{emoji}</Text>
            {count > 0 && <Text className="ml-1 text-xs text-foreground">{count}</Text>}
          </Pressable>
        );
      })}
    </View>
  );
}
