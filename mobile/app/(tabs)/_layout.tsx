import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { colors } from '../../constants/theme';

// Bottom tab bar. Emoji icons keep the scaffold dependency-free; swap for a
// real icon set later.
function icon(emoji: string) {
  return ({ focused }: { focused: boolean }) => (
    <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.45 }}>{emoji}</Text>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.foreground,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
      }}
    >
      <Tabs.Screen name="feed" options={{ title: 'feed', tabBarIcon: icon('🗑️') }} />
      <Tabs.Screen name="post" options={{ title: 'post', tabBarIcon: icon('➕') }} />
      <Tabs.Screen name="notifications" options={{ title: 'alerts', tabBarIcon: icon('🔔') }} />
      <Tabs.Screen name="profile" options={{ title: 'me', tabBarIcon: icon('👤') }} />
    </Tabs>
  );
}
