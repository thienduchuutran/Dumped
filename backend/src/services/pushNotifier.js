import { Expo } from 'expo-server-sdk';

// Sends Expo push notifications. Best-effort by design: a push failure must
// never fail the request that triggered it — we log and move on.
// See docs/agents/backend.md.
const expo = new Expo(
  process.env.EXPO_ACCESS_TOKEN ? { accessToken: process.env.EXPO_ACCESS_TOKEN } : undefined
);

/**
 * Send a push notification to one or more Expo push tokens.
 * @param {string|string[]} tokens - Expo push token(s)
 * @param {{ title: string, body: string, data?: object }} payload
 */
export async function sendPush(tokens, { title, body, data = {} }) {
  try {
    const list = (Array.isArray(tokens) ? tokens : [tokens]).filter((t) => Expo.isExpoPushToken(t));
    if (list.length === 0) return;

    const messages = list.map((to) => ({ to, sound: 'default', title, body, data }));
    const chunks = expo.chunkPushNotifications(messages);

    for (const chunk of chunks) {
      try {
        await expo.sendPushNotificationsAsync(chunk);
      } catch (err) {
        console.error('[push] chunk send failed:', err);
      }
    }
  } catch (err) {
    console.error('[push] send threw:', err);
  }
}
