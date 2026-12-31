import {
  createUserWithEmailAndPassword, deleteUser, EmailAuthProvider, reauthenticateWithCredential, updatePassword, verifyBeforeUpdateEmail,
} from 'firebase/auth';
import {
  arrayRemove, collection, deleteDoc, doc, DocumentReference, getDoc, getDocs, increment, query, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { auth, firestore } from './firebase';
import { forgetDevice } from './device';
import { getLibrary } from './library';
import { isLibraryId } from './recipeIds';
import { chatIdWith, getTheirRecipes } from './UserService';

/** Says what went wrong and what to do about it. */
export const accountProblem = (code?: string): string => {
  switch (code) {
    case 'auth/invalid-email':
      return "That email address doesn't look right. Check it for typos.";
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return "That email and password don't match a CookMate account.";
    case 'auth/email-already-in-use':
      return 'That email already has a CookMate account. Log in instead, or reset your password.';
    case 'auth/weak-password':
      return 'Use a password with at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a few minutes, or reset your password.';
    case 'auth/network-request-failed':
      return "Can't reach CookMate. Check your internet connection and try again.";
    default:
      return 'Something went wrong on our side. Try again in a moment.';
  }
};

let signingUp: Promise<unknown> = Promise.resolve();

/** Resolves once any sign-up in progress has finished, so the app doesn't open on a half-made account. */
export const signUpFinished = () => signingUp;

/** Whether someone else has this username. */
export const isTaken = async (username: string) =>
  (await getDocs(query(collection(firestore, 'users'), where('username', '==', username)))).docs.some((user) => user.id !== auth.currentUser?.uid);

/** Makes an account and its profile. Throws { code: 'username-taken' } if someone has that name. */
export const signUp = (username: string, email: string, password: string) => {
  const work = (async () => {
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    try {
      // Only signed-in people can read profiles, so this has to come after making the account
      if (await isTaken(username)) throw { code: 'username-taken' };
      await setDoc(doc(firestore, 'users', user.uid), { username, createdAt: new Date(), followers: [], following: [] });
    } catch (error) {
      await deleteUser(user);
      throw error;
    }
  })();
  signingUp = work.catch(() => {});
  return work;
};

/** Firebase wants the password again before anything important changes. */
const confirmPassword = (password: string) => {
  const user = auth.currentUser!;
  return reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email!, password));
};

export const changePassword = async (current: string, next: string) => {
  await confirmPassword(current);
  await updatePassword(auth.currentUser!, next);
};

/** Emails a link to the new address. The change happens when they open it. */
export const changeEmail = async (current: string, email: string) => {
  await confirmPassword(current);
  await verifyBeforeUpdateEmail(auth.currentUser!, email);
};

const myLists = ['uploadedRecipes', 'favorites', 'history', 'likes', 'groceryList', 'blocked', 'followRequests', 'uploads'];

/** A copy of everything saved in your account, as text for a file. */
export const getMyData = async () => {
  const user = auth.currentUser!;
  const mine = doc(firestore, 'users', user.uid);
  const [profile, ...lists] = await Promise.all([
    getDoc(mine),
    ...myLists.map(async (list) => [list, (await getDocs(collection(mine, list))).docs.map((entry) => ({ ...entry.data(), id: entry.id }))] as const),
  ]);
  const readable = (_: string, value: any) => (typeof value?.seconds === 'number' ? new Date(value.seconds * 1000).toISOString() : value);
  return JSON.stringify({ email: user.email, profile: profile.data(), ...Object.fromEntries(lists) }, readable, 2);
};

/** Does something with every item, a few at a time. */
const forEach = async <V>(items: V[], work: (item: V) => Promise<unknown>) => {
  for (let start = 0; start < items.length; start += 40) await Promise.all(items.slice(start, start + 40).map(work));
};

/**
 * Deletes your account and everything you've put on CookMate. The account itself goes last,
 * so if this stops partway, trying again finishes it.
 */
export const deleteAccount = async (password: string) => {
  await confirmPassword(password);
  const user = auth.currentUser!;
  const myId = user.uid;
  const mine = doc(firestore, 'users', myId);
  const commentsOn = (recipeId: string) => collection(firestore, 'recipes', recipeId, 'comments');
  const removeAll = (refs: DocumentReference[]) => forEach(refs, deleteDoc);

  const others = (await getDocs(collection(firestore, 'users'))).docs.filter((person) => person.id !== myId);
  const owners = new Map<string, string>(); // recipe id to who uploaded it
  await forEach(others, async ({ id }) => (await getTheirRecipes(id, 'uploadedRecipes')).forEach((recipe) => owners.set(recipe.id, id)));
  const idsIn = async (list: string) => (await getDocs(collection(mine, list))).docs.map((entry) => entry.id);
  const [uploads, liked, saved, opened] = await Promise.all(['uploadedRecipes', 'likes', 'favorites', 'history'].map(idsIn));

  // Your recipes, with everyone's comments on them
  await forEach(uploads, async (id) => {
    await removeAll((await getDocs(commentsOn(id))).docs.map((comment) => comment.ref));
    await deleteDoc(doc(mine, 'uploadedRecipes', id));
  });

  // Your comments, which can only be looked up one recipe at a time
  const recipes = new Set([...(await getLibrary()).map((recipe) => String(recipe.id)), ...owners.keys(), ...liked, ...saved, ...opened]);
  await forEach([...recipes], async (id) =>
    removeAll((await getDocs(query(commentsOn(id), where('authorId', '==', myId)))).docs.map((comment) => comment.ref)));

  // Your likes, so other recipes' counts stay right
  await forEach(liked, async (id) => {
    const owner = owners.get(id);
    if (!owner && !isLibraryId(id)) return; // The recipe is gone
    const batch = writeBatch(firestore);
    batch.delete(doc(mine, 'likes', id));
    batch.update(owner ? doc(firestore, 'users', owner, 'uploadedRecipes', id) : doc(firestore, 'recipes', id), { likes: increment(-1) });
    await batch.commit();
  });

  // Your messages, follows and follow requests
  await forEach(others, async (person) => {
    const { followers = [], following = [], private: asks } = person.data();
    const messages = collection(firestore, 'chats', chatIdWith(person.id), 'messages');
    await removeAll((await getDocs(query(messages, where('senderId', '==', myId)))).docs.map((message) => message.ref));
    if (followers.includes(myId) || following.includes(myId)) {
      await updateDoc(person.ref, { followers: arrayRemove(myId), following: arrayRemove(myId) });
    }
    if (asks) await deleteDoc(doc(person.ref, 'followRequests', myId));
  });

  for (const list of myLists) await removeAll((await getDocs(collection(mine, list))).docs.map((entry) => entry.ref));
  await deleteDoc(mine);
  await forgetDevice(myId);
  await deleteUser(user);
};
