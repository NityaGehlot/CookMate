import { useEffect, useSyncExternalStore } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { firestore } from './firebase';

/** Everyone's profile picture seen so far, by user id. An empty string means they have none. */
const pictures = new Map<string, string>();
const loading = new Set<string>();
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

/** Keeps the picture from a profile that was just loaded, so it isn't loaded again. */
export const rememberPicture = (uid: string, profile?: { profilePicture?: unknown }) => {
  const saved = profile?.profilePicture;
  // Only pictures stored in the profile itself. A web address could track whoever sees it.
  const picture = typeof saved === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(saved) ? saved : '';
  if (pictures.get(uid) === picture) return;
  pictures.set(uid, picture);
  listeners.forEach((listener) => listener());
};

/** Someone's profile picture, if they have one. Changes everywhere as soon as it's replaced. */
export const usePicture = (uid?: string) => {
  const read = () => (uid ? pictures.get(uid) : undefined);
  const picture = useSyncExternalStore(subscribe, read, read);

  useEffect(() => {
    if (!uid || pictures.has(uid) || loading.has(uid)) return;
    loading.add(uid);
    getDoc(doc(firestore, 'users', uid))
      .then((profile) => rememberPicture(uid, profile.data()))
      .catch((error) => console.error('Loading a profile picture failed:', error))
      .finally(() => loading.delete(uid));
  }, [uid]);

  return picture || undefined;
};
