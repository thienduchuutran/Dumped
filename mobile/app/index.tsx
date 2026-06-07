import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../hooks/useAuth';
import { colors } from '../constants/theme';

// Entry route. Decides where a freshly-opened app lands based on auth +
// verification state. The guard in _layout.tsx backstops deep links.
export default function Index() {
  const { session, profile, loading } = useAuth();

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={colors.accentDark} />
      </View>
    );
  }
  if (!session) return <Redirect href="/welcome" />;
  if (profile && !profile.isVerified) return <Redirect href="/onboarding" />;
  return <Redirect href="/feed" />;
}
