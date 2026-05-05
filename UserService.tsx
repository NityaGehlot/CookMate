import { collection, getDocs } from 'firebase/firestore';
import { firestore } from './firebase';
import { User } from './types'; // Import User type

export const searchUsersByPartialUsername = async (input: string) => {
  const normalizedInput = input.toLowerCase();
  const usersRef = collection(firestore, 'users');
  const snapshot = await getDocs(usersRef);

  const matches = snapshot.docs
    .map(doc => {
      const data = doc.data() as User; // Cast doc.data() to User
      return { uid: doc.id, ...data }; // Keep `uid` from doc.id and spread other data
    })
    .filter((user: User) =>
      user.username?.toLowerCase().includes(normalizedInput)
    );

  return matches;
};
