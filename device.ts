import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';
import { getMe } from './me';

/** What CookMate remembers about you on this device only. It's never sent anywhere. */
export type Memory = {
  /** Your last searches, newest first. */
  searches: string[];
  /** Recipes the feed has already shown you, oldest first. */
  seen: string[];
  /** Recipes you're not interested in. */
  hidden: string[];
  /** Food you said you like, such as "Seafood". */
  topics: string[];
  /** Recipes that stopped counting when you started your recommendations over. */
  ignored: string[];
};

const nothing: Memory = { searches: [], seen: [], hidden: [], topics: [], ignored: [] };
const listeners = new Set<() => void>();
let memory = nothing;
let uid: string | undefined;
let ready: Promise<void> = Promise.resolve();

const nameFor = (id: string) => `cookmate-memory-${id}`;
const show = (next: Memory) => {
  memory = next;
  listeners.forEach((listener) => listener());
};

onAuthStateChanged(auth, (user) => {
  uid = user?.uid;
  show(nothing);
  if (!user) return;
  ready = AsyncStorage.getItem(nameFor(user.uid))
    .then((saved) => { if (saved && uid === user.uid) show({ ...nothing, ...JSON.parse(saved) }); })
    .catch((error) => console.error("Loading this device's memory failed:", error));
});

const change = (changes: Partial<Memory>) => {
  show({ ...memory, ...changes });
  // Private windows can refuse storage. It still works until the app closes.
  if (uid) AsyncStorage.setItem(nameFor(uid), JSON.stringify(memory)).catch(() => {});
};

/** Resolves once what was saved has loaded. */
export const memoryReady = () => ready;
export const getMemory = () => memory;
export const useMemory = () => useSyncExternalStore((listener) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}, getMemory, getMemory);

const without = (list: string[], item: string) => list.filter((other) => other.toLowerCase() !== item.toLowerCase());

/** Pausing your history pauses this too. */
export const rememberSearch = (text: string) => {
  const search = text.trim().slice(0, 80);
  if (search && getMe()?.keepHistory !== false) change({ searches: [search, ...without(memory.searches, search)].slice(0, 20) });
};
export const forgetSearch = (text: string) => change({ searches: without(memory.searches, text) });
export const forgetSearches = () => change({ searches: [] });

export const markSeen = (id: number | string) => change({ seen: [...without(memory.seen, String(id)), String(id)].slice(-600) });

export const hideRecipe = (id: number | string) => change({ hidden: [...without(memory.hidden, String(id)), String(id)] });
export const showAgain = (id: number | string) => change({ hidden: without(memory.hidden, String(id)) });

export const setTopic = (topic: string, on: boolean) => change({ topics: on ? [...without(memory.topics, topic), topic] : without(memory.topics, topic) });

/** Starts recommendations over. Your saves, likes and history stay, but stop counting. */
export const startOver = (ids: string[]) => change({ ignored: ids, hidden: [], topics: [], seen: [] });

/** For when an account is deleted. */
export const forgetDevice = async (id: string) => {
  if (id === uid) show(nothing);
  await AsyncStorage.removeItem(nameFor(id)).catch(() => {});
};
