import { auth } from './firebase';

// CookMate's backend (backend/), which holds the Spoonacular key. Set in .env.
const API_URL = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/+$/, '');

type Params = Record<string, string | number | boolean | undefined>;

/** Asks the backend for a Spoonacular path such as '/recipes/random'. Throws if the request fails. */
export const fetchRecipeApi = async (path: string, params: Params = {}): Promise<any> => {
  if (!API_URL) throw new Error('EXPO_PUBLIC_API_URL is not set (see docs/hosting.md)');

  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
    .join('&');
  const token = await auth.currentUser?.getIdToken();

  const response = await fetch(`${API_URL}${path}${query ? `?${query}` : ''}`, {
    headers: { Authorization: `Bearer ${token ?? ''}` },
  });
  if (!response.ok) throw new Error(`Recipe request failed (${response.status})`);
  return response.json();
};

/** The free server sleeps when unused. Calling it as the app opens gives it time to wake up. */
export const wakeRecipeApi = () => {
  if (API_URL) fetch(API_URL).catch(() => {});
};
