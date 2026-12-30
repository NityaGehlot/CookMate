import { useSyncExternalStore } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, deleteField, doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { auth, firestore } from './firebase';
import { rememberPicture } from './pictures';

/** Your own profile. Settings nobody has changed yet are missing from it. */
export type Me = {
  username?: string;
  bio?: string;
  profilePicture?: string;
  followers?: string[];
  following?: string[];
  /** True if people have to ask to follow you. */
  private?: boolean;
  /** False if your saved recipes are hidden from other people. */
  showSaved?: boolean;
  /** False if nobody can message you. */
  messages?: boolean;
  /** False if recipes you open aren't added to your history. */
  keepHistory?: boolean;
};

let me: Me | undefined; // undefined until it loads
let asking: string[] = [];
const listeners = new Set<() => void>();
let stop = () => {};

const changed = () => listeners.forEach((listener) => listener());

onAuthStateChanged(auth, (user) => {
  stop();
  stop = () => {};
  me = undefined;
  asking = [];
  changed();
  if (!user) return;
  const stops = [
    onSnapshot(doc(firestore, 'users', user.uid), (profile) => {
      me = profile.data();
      if (me) rememberPicture(user.uid, me);
      changed();
      // Old versions of CookMate saved your email here, where other people could see it
      if (me && 'email' in me) updateDoc(profile.ref, { email: deleteField() }).catch((error) => console.error('Removing an old email failed:', error));
    }, (error) => console.error('Loading your profile failed:', error)),
    onSnapshot(collection(firestore, 'users', user.uid, 'followRequests'), (requests) => {
      asking = requests.docs.map((request) => request.id);
      changed();
    }, (error) => console.error('Loading follow requests failed:', error)),
  ];
  stop = () => stops.forEach((end) => end());
});

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const readAsking = () => asking;

export const getMe = () => me;

/** Your own profile and settings, kept up to date. */
export const useMe = () => useSyncExternalStore(subscribe, getMe, getMe);

/** Ids of the people asking to follow you. */
export const useFollowRequests = () => useSyncExternalStore(subscribe, readAsking, readAsking);

export const saveMe = (changes: Partial<Pick<Me, 'username' | 'bio' | 'private' | 'showSaved' | 'messages' | 'keepHistory'>>) =>
  setDoc(doc(firestore, 'users', auth.currentUser!.uid), changes, { merge: true });
