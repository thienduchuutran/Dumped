import { ActivityIndicator, FlatList, RefreshControl, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFeed } from '../../hooks/useFeed';
import { ListingCard } from '../../components/ListingCard';
import { DeathClock } from '../../components/DeathClock';
import { DropZoneBanner } from '../../components/DropZoneBanner';
import { colors } from '../../constants/theme';

// The main chaos feed. DeathClock banner is always pinned at the top.
export default function Feed() {
  const { items, loading, refreshing, error, loadMore, refresh } = useFeed();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <DeathClock />
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ListingCard listing={item} />}
        contentContainerStyle={{ padding: 12, paddingBottom: 32 }}
        ListHeaderComponent={<DropZoneBanner />}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accentDark} />
        }
        ListEmptyComponent={
          loading ? (
            <View className="items-center py-24">
              <ActivityIndicator color={colors.accentDark} />
              <Text className="mt-3 text-muted">finding free stuff near you...</Text>
            </View>
          ) : (
            <View className="items-center px-8 py-24">
              <Text className="text-center font-heading text-xl text-foreground">
                nothing here yet.
              </Text>
              <Text className="mt-2 text-center text-muted">
                be the change. post your stuff.
              </Text>
            </View>
          )
        }
      />
      {error && (
        <View className="absolute bottom-4 left-4 right-4 rounded-xl bg-danger px-4 py-3">
          <Text className="text-center text-white">{error}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}
