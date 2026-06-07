import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

// Landing screen. App name + tagline + the one CTA. Brand voice: unhinged-kind.
export default function Welcome() {
  const router = useRouter();
  return (
    <View className="flex-1 justify-between bg-accent px-6 pb-12 pt-24">
      <View>
        <Text className="font-heading text-6xl text-foreground">dumped.</Text>
        <Text className="mt-3 text-lg text-foreground">
          free stuff from people on your campus. pickup only. zero dollars. zero shame.
        </Text>
      </View>

      <View>
        <Text className="mb-4 text-sm text-foreground/70">
          built by broke students, for broke students.
        </Text>
        <Pressable
          onPress={() => router.push('/signup')}
          className="items-center rounded-full bg-foreground py-4"
        >
          <Text className="font-heading text-lg text-accent">get my free stuff →</Text>
        </Pressable>
      </View>
    </View>
  );
}
