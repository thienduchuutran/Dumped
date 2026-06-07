import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../lib/api';
import { useAuth } from '../../hooks/useAuth';
import { ReactionBar } from '../../components/ReactionBar';
import { colors } from '../../constants/theme';
import type { FeedListing } from '../../hooks/useFeed';

export default function ListingDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { profile } = useAuth();
  const [listing, setListing] = useState<FeedListing | null>(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .get(`/listings/${id}`)
      .then(({ data }) => active && setListing(data))
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  async function claim() {
    if (!profile?.isVerified) {
      setError('post 3 free things first, then you can claim stuff.');
      return;
    }
    setClaiming(true);
    setError(null);
    try {
      await api.post('/claims', { listingId: id });
      setClaimed(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "couldn't claim that. try again?");
    } finally {
      setClaiming(false);
    }
  }

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={colors.accentDark} />
      </View>
    );
  }
  if (!listing) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-8">
        <Text className="text-center text-muted">{error ?? "can't find that listing. it might be gone lol."}</Text>
      </View>
    );
  }

  const isOwner = listing.poster?.id === profile?.id;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        {listing.imageUrl ? (
          <Image source={{ uri: listing.imageUrl }} style={{ width: '100%', height: 320 }} contentFit="cover" />
        ) : (
          <View className="h-[320px] items-center justify-center bg-card">
            <Text className="text-muted">no pic, trust me bro</Text>
          </View>
        )}

        <View className="p-4">
          <Pressable onPress={() => router.back()} className="mb-3">
            <Text className="text-muted">← back to the chaos</Text>
          </Pressable>

          <View className="mb-2 flex-row items-center gap-2">
            {listing.isDropZone && (
              <View className="rounded-full bg-accent px-2 py-0.5">
                <Text className="text-[11px] font-semibold text-foreground">⚡ Drop Zone</Text>
              </View>
            )}
            <View className="rounded-full border border-border px-2 py-0.5">
              <Text className="text-[11px] capitalize text-muted">{listing.category}</Text>
            </View>
            {listing.condition && (
              <Text className="text-[11px] text-muted">· {listing.condition.replace('_', ' ')}</Text>
            )}
          </View>

          <Text className="font-heading text-2xl text-foreground">{listing.title}</Text>
          <Text className="mt-1 text-muted">
            @{listing.poster?.username ?? 'someone'} · 🎁 {listing.poster?.giveScore ?? 0} given away
          </Text>

          {listing.description ? (
            <Text className="mt-4 text-foreground">{listing.description}</Text>
          ) : null}

          {listing.claimCount > 1 && (
            <Text className="mt-4 font-semibold text-danger">
              👀 {listing.claimCount} people want this — move fast.
            </Text>
          )}

          <View className="mt-5">
            <ReactionBar listingId={listing.id} counts={listing.reactionCounts} />
          </View>

          {error && <Text className="mt-4 text-danger">{error}</Text>}
        </View>
      </ScrollView>

      {/* sticky claim CTA */}
      {!isOwner && (
        <View className="absolute bottom-0 left-0 right-0 border-t border-border bg-card p-4">
          <Pressable
            disabled={claiming || claimed}
            onPress={claim}
            className={`items-center rounded-full py-4 ${claimed ? 'bg-border' : 'bg-accent'}`}
          >
            {claiming ? (
              <ActivityIndicator color={colors.foreground} />
            ) : (
              <Text className="font-heading text-lg text-foreground">
                {claimed ? "you're in line ✅" : 'claim it (it’s free!)'}
              </Text>
            )}
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}
