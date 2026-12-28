import { createUserWithEmailAndPassword, deleteUser } from 'firebase/auth';
import { collection, doc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { auth, firestore } from './firebase';

let signingUp: Promise<unknown> = Promise.resolve();

/** Resolves once any sign-up in progress has finished, so the app doesn't open on a half-made account. */
export const signUpFinished = () => signingUp;

/** Makes an account and its profile. Throws { code: 'username-taken' } if someone has that name. */
export const signUp = (username: string, email: string, password: string) => {
  const work = (async () => {
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    try {
      // Only signed-in people can read profiles, so this has to come after making the account
      const taken = await getDocs(query(collection(firestore, 'users'), where('username', '==', username)));
      if (!taken.empty) throw { code: 'username-taken' };
      await setDoc(doc(firestore, 'users', user.uid), { username, createdAt: new Date(), followers: [], following: [] });
    } catch (error) {
      await deleteUser(user);
      throw error;
    }
  })();
  signingUp = work.catch(() => {});
  return work;
};
