import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../hooks/useAuth';

// The registration gate. "post 3 free things. then you're in." A [1/3][2/3][3/3]
// indicator fills as the user posts. Funny microcopy throughout (frontend.md).
export default function Onboarding() {
  const router = useRouter();
  const { listingCount, profile, signOut } = useAuth();
  const done = Math.min(3, listingCount);

  // If they've actually finished, send them to the feed.
  if (profile?.isVerified) {
    router.replace('/feed');
  }

  return (
    <View className="flex-1 justify-between bg-background px-6 pb-12 pt-24">
      <View>
        <Text className="font-heading text-4xl text-foreground">
          okay so here's the deal.
        </Text>
        <Text className="mt-4 text-lg text-foreground">
          post 3 free things. then you're in. no cap.
        </Text>
        <Text className="mt-2 text-muted">
          stuff you'd otherwise throw out counts. someone wants it. trust.
        </Text>

        <View className="mt-10 flex-row justify-between">
          {[0, 1, 2].map((i) => {
            const filled = i < done;
            return (
              <View
                key={i}
                className={`mx-1 flex-1 items-center rounded-2xl border-2 py-8 ${
                  filled ? 'border-accentDark bg-accent' : 'border-border bg-card'
                }`}
              >
                <Text className="font-heading text-2xl text-foreground">
                  {filled ? '✓' : `${i + 1}/3`}
                </Text>
              </View>
            );
          })}
        </View>

        <Text className="mt-6 text-center text-muted">
          {done === 0 && 'zero down. let’s gooo.'}
          {done === 1 && 'one down. you’re basically a philanthropist now.'}
          {done === 2 && 'one more. so close i can taste it.'}
          {done >= 3 && 'that’s 3. unlocking you...'}
        </Text>
      </View>

      <View>
        <Pressable
          onPress={() => router.push('/post')}
          className="mb-3 items-center rounded-full bg-accent py-4"
        >
          <Text className="font-heading text-lg text-foreground">
            {done === 0 ? 'post my first thing →' : 'post another →'}
          </Text>
        </Pressable>
        <Pressable onPress={signOut} className="items-center py-2">
          <Text className="text-sm text-muted">not now (log out)</Text>
        </Pressable>
      </View>
    </View>
  );
}
