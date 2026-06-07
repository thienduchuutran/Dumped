import axios from 'axios';
import { supabase } from './supabase';

// Single axios instance pointed at the backend. An interceptor attaches the
// current Supabase access token on every request, so we never cache tokens by
// hand (see docs/agents/frontend.md). Always use this for REST — never raw fetch.
const baseURL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

export const api = axios.create({
  baseURL,
  timeout: 15000,
});

api.interceptors.request.use(async (config) => {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Normalize backend error shape ({ error: { message } }) into a thrown Error
// whose message is the brand-voiced copy, so screens can show err.message safely.
api.interceptors.response.use(
  (res) => res,
  (error) => {
    const msg =
      error?.response?.data?.error?.message ??
      "that didn't work lol. try again?";
    return Promise.reject(new Error(msg));
  }
);

// Upload bytes directly to R2 using a presigned PUT URL. The image NEVER goes
// through our backend (docs/agents/storage.md). Returns the stored r2Key.
export async function uploadImage(localUri: string, contentType: string): Promise<string> {
  const filename = localUri.split('/').pop() ?? 'photo.jpg';
  const { data } = await api.get('/images/presign', { params: { filename, contentType } });
  const { uploadUrl, r2Key } = data as { uploadUrl: string; r2Key: string; publicUrl: string };

  const blob = await (await fetch(localUri)).blob();
  // Raw PUT, same Content-Type we presigned with (mismatches break the signature).
  const put = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: blob,
  });
  if (!put.ok) throw new Error("couldn't upload that pic. try again?");

  return r2Key;
}
