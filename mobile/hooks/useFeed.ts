import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';

export type FeedListing = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  condition: string | null;
  isDropZone: boolean;
  viewCount: number;
  shareCount: number;
  chaosScore: number;
  createdAt: string;
  imageUrl: string | null;
  reactionCounts: Record<string, number>;
  claimCount: number;
  poster: { id: string; username: string; giveScore: number } | null;
};

type FeedParams = { category?: string; dropZoneOnly?: boolean };

// Infinite-scroll feed. Tracks items + cursor; exposes loadMore / refresh.
export function useFeed(params: FeedParams = {}) {
  const [items, setItems] = useState<FeedListing[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const fetchPage = useCallback(
    async (nextCursor: string | null, replace: boolean) => {
      setError(null);
      try {
        const { data } = await api.get('/feed', {
          params: {
            cursor: nextCursor ?? undefined,
            category: params.category,
            drop_zone_only: params.dropZoneOnly ? 'true' : undefined,
          },
        });
        const page = data as { items: FeedListing[]; nextCursor: string | null };
        setItems((prev) => (replace ? page.items : [...prev, ...page.items]));
        setCursor(page.nextCursor);
        setHasMore(!!page.nextCursor);
      } catch (e) {
        setError(e instanceof Error ? e.message : "couldn't load the feed rn.");
      }
    },
    [params.category, params.dropZoneOnly]
  );

  // Initial load + reload when filters change.
  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPage(null, true).finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [fetchPage]);

  const loadMore = useCallback(() => {
    if (loading || refreshing || !hasMore || !cursor) return;
    fetchPage(cursor, false);
  }, [loading, refreshing, hasMore, cursor, fetchPage]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await fetchPage(null, true);
    setRefreshing(false);
  }, [fetchPage]);

  return { items, loading, refreshing, error, hasMore, loadMore, refresh };
}
