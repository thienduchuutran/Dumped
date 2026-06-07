import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import type { FeedListing } from '../hooks/useFeed';
import { ReactionBar } from './ReactionBar';

// Relative "time ago" without pulling in a date lib.
function timeAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

// Feed card: photo, title, poster + give_score badge, time-ago, category pill,
// reactions. ⚡ Drop Zone badge if is_drop_zone. "X people want this" in danger
// when claimCount > 1, to create urgency. See docs/agents/frontend.md.
export function ListingCard({ listing }: { listing: FeedListing }) {
  const router = useRouter();

  return (
    <Pressable
      onPress={() => router.push(`/listing/${listing.id}`)}
      className="mb-3 overflow-hidden rounded-2xl border border-border bg-card"
    >
      {listing.imageUrl ? (
        <Image source={{ uri: listing.imageUrl }} style={{ width: '100%', height: 220 }} contentFit="cover" transition={150} />
      ) : (
        <View className="h-[220px] items-center justify-center bg-background">
          <Text className="text-muted">no pic, trust me bro</Text>
        </View>
      )}

      <View className="p-3">
        <View className="mb-1 flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            {listing.isDropZone && (
              <View className="rounded-full bg-accent px-2 py-0.5">
                <Text className="text-[11px] font-semibold text-foreground">⚡ Drop Zone</Text>
              </View>
            )}
            <View className="rounded-full border border-border px-2 py-0.5">
              <Text className="text-[11px] capitalize text-muted">{listing.category}</Text>
            </View>
          </View>
          <Text className="text-[11px] text-muted">{timeAgo(listing.createdAt)}</Text>
        </View>

        <Text className="font-heading text-lg text-foreground" numberOfLines={2}>
          {listing.title}
        </Text>

        <View className="mb-2 mt-1 flex-row items-center justify-between">
          <Text className="text-xs text-muted">
            @{listing.poster?.username ?? 'someone'}{' '}
            <Text className="text-foreground">· 🎁 {listing.poster?.giveScore ?? 0}</Text>
          </Text>
          {listing.claimCount > 1 && (
            <Text className="text-xs font-semibold text-danger">
              {listing.claimCount} people want this
            </Text>
          )}
        </View>

        <ReactionBar listingId={listing.id} counts={listing.reactionCounts} />
      </View>
    </Pressable>
  );
}
