import { useSyncExternalStore } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { arrayRemove, collection, deleteDoc, doc, onSnapshot, serverTimestamp, writeBatch } from 'firebase/firestore';
import { auth, firestore } from './firebase';

/** Everyone you've blocked: user id to username. A new Map each time it changes. */
let blocked: ReadonlyMap<string, string> = new Map();
const listeners = new Set<() => void>();
let stop = () => {};

const change = (next: ReadonlyMap<string, string>) => {
  blocked = next;
  listeners.forEach((listener) => listener());
};

onAuthStateChanged(auth, (user) => {
  stop();
  stop = () => {};
  change(new Map());
  if (!user) return;
  stop = onSnapshot(
    collection(firestore, 'users', user.uid, 'blocked'),
    (snapshot) => change(new Map(snapshot.docs.map((entry) => [entry.id, entry.data().username]))),
    (error) => console.error("Loading who you've blocked failed:", error)
  );
});

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const read = () => blocked;

/** Who you've blocked, kept up to date. Lists leave these people out. */
export const useBlocked = () => useSyncExternalStore(subscribe, read, read);

/** Also makes you stop following each other. The database rules keep them away from you after this. */
export const blockPerson = async (otherId: string, username: string) => {
  const myId = auth.currentUser!.uid;
  const batch = writeBatch(firestore);
  batch.set(doc(firestore, 'users', myId, 'blocked', otherId), { username, createdAt: serverTimestamp() });
  batch.update(doc(firestore, 'users', myId), { following: arrayRemove(otherId), followers: arrayRemove(otherId) });
  batch.update(doc(firestore, 'users', otherId), { following: arrayRemove(myId), followers: arrayRemove(myId) });
  await batch.commit();
  // Neither of you is still asking to follow the other
  await Promise.all([
    deleteDoc(doc(firestore, 'users', myId, 'followRequests', otherId)),
    deleteDoc(doc(firestore, 'users', otherId, 'followRequests', myId)),
  ]).catch((error) => console.error('Clearing follow requests failed:', error));
};

export const unblockPerson = (otherId: string) => deleteDoc(doc(firestore, 'users', auth.currentUser!.uid, 'blocked', otherId));
