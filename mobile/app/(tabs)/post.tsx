import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { api, uploadImage } from '../../lib/api';
import { useAuth } from '../../hooks/useAuth';
import { CATEGORIES, CONDITIONS, colors } from '../../constants/theme';

// Create a listing. Picks images, uploads them directly to R2 via presigned
// URLs (never through our backend), then POSTs the listing with the keys.
// Posting your 3rd unlocks the account — we refresh auth after success.
export default function Post() {
  const router = useRouter();
  const { refresh, remainingToUnlock } = useAuth();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('other');
  const [condition, setCondition] = useState<(typeof CONDITIONS)[number]>('good');
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pickImage() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
      allowsMultipleSelection: true,
      selectionLimit: 8,
    });
    if (!res.canceled) {
      setImages((prev) => [...prev, ...res.assets.map((a) => a.uri)].slice(0, 8));
    }
  }

  async function submit() {
    setError(null);
    if (!title.trim()) {
      setError('gotta give it a name at least.');
      return;
    }
    setBusy(true);
    try {
      // Upload each image to R2 first; collect the keys.
      const imageKeys: string[] = [];
      for (const uri of images) {
        const ext = uri.split('.').pop()?.toLowerCase();
        const contentType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
        imageKeys.push(await uploadImage(uri, contentType));
      }

      await api.post('/listings', {
        title: title.trim(),
        description: description.trim() || undefined,
        category,
        condition,
        imageKeys,
      });

      await refresh(); // updates listing count + may flip is_verified
      router.replace('/feed');
    } catch (e) {
      setError(e instanceof Error ? e.message : "couldn't post that. try again?");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
        <Text className="font-heading text-3xl text-foreground">give something away</Text>
        {remainingToUnlock > 0 && (
          <Text className="mb-4 mt-1 text-muted">
            {remainingToUnlock} more to unlock the whole app. let’s go.
          </Text>
        )}

        {/* photos */}
        <View className="mb-4 mt-4 flex-row flex-wrap gap-2">
          {images.map((uri) => (
            <Image key={uri} source={{ uri }} style={{ width: 80, height: 80, borderRadius: 12 }} />
          ))}
          {images.length < 8 && (
            <Pressable
              onPress={pickImage}
              className="h-20 w-20 items-center justify-center rounded-xl border-2 border-dashed border-border"
            >
              <Text className="text-2xl text-muted">＋</Text>
            </Pressable>
          )}
        </View>

        <TextInput
          placeholder="what is it? (be honest lol)"
          placeholderTextColor={colors.muted}
          value={title}
          onChangeText={setTitle}
          className="mb-3 rounded-xl border border-border bg-card px-4 py-3 text-foreground"
        />
        <TextInput
          placeholder="any details? condition, pickup spot, whatever."
          placeholderTextColor={colors.muted}
          value={description}
          onChangeText={setDescription}
          multiline
          className="mb-4 h-24 rounded-xl border border-border bg-card px-4 py-3 text-foreground"
        />

        <Text className="mb-2 text-sm text-muted">category</Text>
        <View className="mb-4 flex-row flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Pressable
              key={c}
              onPress={() => setCategory(c)}
              className={`rounded-full border px-3 py-1.5 ${
                category === c ? 'border-accentDark bg-accent' : 'border-border bg-card'
              }`}
            >
              <Text className="capitalize text-foreground">{c}</Text>
            </Pressable>
          ))}
        </View>

        <Text className="mb-2 text-sm text-muted">condition</Text>
        <View className="mb-6 flex-row flex-wrap gap-2">
          {CONDITIONS.map((c) => (
            <Pressable
              key={c}
              onPress={() => setCondition(c)}
              className={`rounded-full border px-3 py-1.5 ${
                condition === c ? 'border-accentDark bg-accent' : 'border-border bg-card'
              }`}
            >
              <Text className="text-foreground">{c.replace('_', ' ')}</Text>
            </Pressable>
          ))}
        </View>

        {error && <Text className="mb-3 text-danger">{error}</Text>}

        <Pressable
          disabled={busy}
          onPress={submit}
          className={`items-center rounded-full py-4 ${busy ? 'bg-border' : 'bg-accent'}`}
        >
          {busy ? (
            <ActivityIndicator color={colors.foreground} />
          ) : (
            <Text className="font-heading text-lg text-foreground">dump it →</Text>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
