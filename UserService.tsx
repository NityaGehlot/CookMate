import { addDoc, arrayRemove, arrayUnion, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { auth, firestore } from './firebase';
import { rememberPicture } from './pictures';
import { CardRecipe } from './types';

export type Person = {
  uid: string; username: string; followersCount: number;
  /** People have to ask before they can follow them. */
  isPrivate: boolean;
  /** False if they've turned messages off. */
  takesMessages: boolean;
  /** Why you might know them, like "Followed by Ana". */
  reason?: string;
  followed?: boolean;
};

const toPerson = (uid: string, data: any): Person => {
  rememberPicture(uid, data);
  return {
    uid,
    username: data?.username || 'Unknown cook',
    followersCount: data?.followers?.length ?? 0,
    isPrivate: Boolean(data?.private),
    takesMessages: data?.messages !== false,
  };
};

export const followerText = (count: number) => `${count} ${count === 1 ? 'follower' : 'followers'}`;

type Users = { id: string; data: () => any }[];

/** Everyone else: people who follow you first, then people your friends follow, then the most followed. */
export const sortPeople = (users: Users): Person[] => {
  const myId = auth.currentUser?.uid ?? '';
  const others = users.filter((user) => user.id !== myId && user.data().username);
  const iFollow = others.filter((user) => (user.data().followers ?? []).includes(myId));
  return others
    .map((user) => {
      const data = user.data();
      const followsYou = (data.following ?? []).includes(myId);
      const mutual = iFollow.filter(({ id }) => id !== user.id && (data.followers ?? []).includes(id)).map((friend) => friend.data().username);
      const more = mutual.length - 1;
      const reason = followsYou ? 'Follows you' : mutual.length ? `Followed by ${mutual[0]}${more ? ` and ${more} ${more === 1 ? 'other' : 'others'}` : ''}` : undefined;
      return { person: { ...toPerson(user.id, data), followed: iFollow.includes(user), reason }, points: (followsYou ? 1000 : 0) + mutual.length * 10 };
    })
    .sort((a, b) => b.points - a.points || b.person.followersCount - a.person.followersCount)
    .map(({ person }) => person);
};

export const getEveryone = async () => sortPeople((await getDocs(collection(firestore, 'users'))).docs);

/** Your request to follow a private account. */
const myRequest = (otherId: string) => doc(firestore, 'users', otherId, 'followRequests', auth.currentUser!.uid);
export const haveAskedToFollow = async (otherId: string) => (await getDoc(myRequest(otherId))).exists();
export const stopAskingToFollow = (otherId: string) => deleteDoc(myRequest(otherId));

/** Follows someone, or asks to if their account is private. Says which happened. */
export const setFollowing = async (otherId: string, follow: boolean): Promise<'done' | 'asked'> => {
  const myId = auth.currentUser!.uid;
  if (follow && (await getDoc(doc(firestore, 'users', otherId))).data()?.private) {
    if (!(await haveAskedToFollow(otherId))) await setDoc(myRequest(otherId), { createdAt: serverTimestamp() });
    return 'asked';
  }
  const change = follow ? arrayUnion : arrayRemove;
  // Both or neither, so nobody follows someone who doesn't have them as a follower
  const batch = writeBatch(firestore);
  batch.update(doc(firestore, 'users', myId), { following: change(otherId) });
  batch.update(doc(firestore, 'users', otherId), { followers: change(myId) });
  await batch.commit();
  return 'done';
};

/** Lets someone who asked follow you. */
export const acceptFollower = (otherId: string) => {
  const myId = auth.currentUser!.uid;
  const batch = writeBatch(firestore);
  batch.update(doc(firestore, 'users', myId), { followers: arrayUnion(otherId) });
  batch.update(doc(firestore, 'users', otherId), { following: arrayUnion(myId) });
  batch.delete(doc(firestore, 'users', myId, 'followRequests', otherId));
  return batch.commit();
};

export const declineFollower = (otherId: string) =>
  deleteDoc(doc(firestore, 'users', auth.currentUser!.uid, 'followRequests', otherId));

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

/** Someone's own recipes or saved ones. Empty if they've blocked you, or don't let you see them. */
export const getTheirRecipes = async (userId: string, list: 'uploadedRecipes' | 'favorites') => {
  try {
    return (await getDocs(collection(firestore, 'users', userId, list))).docs;
  } catch (error: any) {
    if (error.code === 'permission-denied') return [];
    throw error;
  }
};

const sharedAt = (recipe: any) => recipe.createdAt?.toMillis?.() ?? 0;

/** Everything other people have shared, newest first, plus everyone here, who you follow and who you could. */
export const loadShared = async (): Promise<{ recipes: CardRecipe[]; cooks: Person[]; people: Person[]; following: string[] }> => {
  const myId = auth.currentUser?.uid ?? '';
  const others = (await getDocs(collection(firestore, 'users'))).docs.filter((user) => user.id !== myId);
  others.forEach((user) => rememberPicture(user.id, user.data()));
  const perUser = await Promise.all(
    others.map(async (user) => {
      const recipes = await getTheirRecipes(user.id, 'uploadedRecipes');
      return recipes.map((recipe) => ({
        ...(recipe.data() as CardRecipe),
        id: recipe.id,
        uploaderId: user.id,
        uploaderUsername: user.data().username || 'Unknown cook',
      }));
    })
  );
  const people = sortPeople(others);
  return {
    recipes: perUser.flat().sort((a, b) => sharedAt(b) - sharedAt(a)),
    people,
    cooks: people.filter(({ followed }) => !followed),
    following: others.filter((user) => (user.data().followers ?? []).includes(myId)).map((user) => user.id),
  };
};
