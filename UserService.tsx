import { addDoc, collection, doc, getDoc, getDocs, serverTimestamp } from 'firebase/firestore';
import { auth, firestore } from './firebase';
import { User } from './types';

export type Person = { uid: string; username: string; followersCount: number };

const toPerson = (uid: string, data: any): Person => ({
  uid,
  username: data?.username || 'Unknown cook',
  followersCount: data?.followers?.length ?? 0,
});

export const followerText = (count: number) => `${count} ${count === 1 ? 'follower' : 'followers'}`;

export const searchUsersByPartialUsername = async (input: string): Promise<Person[]> => {
  const normalizedInput = input.trim().toLowerCase();
  const snapshot = await getDocs(collection(firestore, 'users'));
  return snapshot.docs
    .filter((user) => user.id !== auth.currentUser?.uid)
    .filter((user) => (user.data() as User).username?.toLowerCase().includes(normalizedInput))
    .map((user) => toPerson(user.id, user.data()));
};

export const getPeople = async (ids: string[] = []): Promise<Person[]> => {
  const users = await Promise.all(ids.map((id) => getDoc(doc(firestore, 'users', id))));
  return users.filter((user) => user.exists()).map((user) => toPerson(user.id, user.data()));
};

/** People who follow the signed-in user and are followed back. Only they can be messaged. */
export const getFriends = async (): Promise<Person[]> => {
  const me = await getDoc(doc(firestore, 'users', auth.currentUser!.uid));
  const followers: string[] = me.data()?.followers || [];
  const following: string[] = me.data()?.following || [];
  return getPeople(followers.filter((id) => following.includes(id)));
};

export const chatIdWith = (otherId: string) => {
  const myId = auth.currentUser?.uid ?? '';
  return myId > otherId ? `${myId}_${otherId}` : `${otherId}_${myId}`;
};

export type SharedRecipe = { id: string | number; title: string; ownerId?: string };

export const sendMessage = (otherId: string, text: string, recipe?: SharedRecipe) =>
  addDoc(collection(firestore, 'chats', chatIdWith(otherId), 'messages'), {
    text,
    senderId: auth.currentUser!.uid,
    receiverId: otherId,
    createdAt: serverTimestamp(),
    ...(recipe ? { recipe } : {}),
  });
