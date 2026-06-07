import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// Notifications feed. Scaffold: wire to Expo push + a notifications table later.
// Registering the push token happens in profile (PATCH /users/me expoPushToken).
export default function Notifications() {
  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="px-4 pt-4">
        <Text className="font-heading text-3xl text-foreground">alerts</Text>
      </View>
      <View className="flex-1 items-center justify-center px-8">
        <Text className="text-4xl">🔔</Text>
        <Text className="mt-3 text-center font-heading text-lg text-foreground">
          all quiet for now.
        </Text>
        <Text className="mt-1 text-center text-muted">
          we’ll ping you when someone wants your stuff (or ghosts you, rip).
        </Text>
      </View>
    </SafeAreaView>
  );
}
