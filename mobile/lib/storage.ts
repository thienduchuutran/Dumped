import AsyncStorage from '@react-native-async-storage/async-storage';

// Thin wrapper over AsyncStorage so the rest of the app has one storage API and
// we can swap to MMKV later without touching callers.
export const storage = {
  async get<T = unknown>(key: string): Promise<T | null> {
    const raw = await AsyncStorage.getItem(key);
    if (raw == null) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return raw as unknown as T;
    }
  },
  async set(key: string, value: unknown): Promise<void> {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  },
  async remove(key: string): Promise<void> {
    await AsyncStorage.removeItem(key);
  },
};
