import React, { createContext, useContext, useEffect, useState } from 'react';
import { auth, firestore } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, doc, setDoc, deleteDoc, onSnapshot } from 'firebase/firestore';
import { deleteRemoved, withoutRemoved } from './stored';
import { Recipe } from './types';

type FavoritesContextType = {
  favorites: Recipe[];
  userId: string | null;
  addFavorite: (recipe: Recipe) => Promise<void>;
  removeFavorite: (recipeId: number | string) => Promise<void>;
  isFavorite: (recipeId: number | string) => boolean;
};

export const FavoritesContext = createContext<FavoritesContextType>({
  favorites: [],
  userId: null,
  addFavorite: async () => {},
  removeFavorite: async () => {},
  isFavorite: () => false,
});

export const useFavorites = () => useContext(FavoritesContext);

export const FavoritesProvider = ({ children }: { children: React.ReactNode }) => {
  const [favorites, setFavorites] = useState<Recipe[]>([]);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUserId(user.uid);
      } else {
        setUserId(null);
        setFavorites([]);
      }
    });

    return unsubscribeAuth;
  }, []);

  useEffect(() => {
    if (!userId) return;

    const favRef = collection(firestore, 'users', userId, 'favorites');
    const unsubscribeSnapshot = onSnapshot(favRef, (snapshot) => {
      deleteRemoved(snapshot);
      const updatedFavorites = withoutRemoved(snapshot.docs).map((docSnap) => docSnap.data() as Recipe);
      setFavorites(updatedFavorites); // This triggers a re-render in any screen using FavoritesContext
    });

    return () => unsubscribeSnapshot();
  }, [userId]);

  const addFavorite = async (recipe: Recipe) => {
    if (!userId) return;

    const ref = doc(firestore, 'users', userId, 'favorites', recipe.id.toString());
    await setDoc(ref, recipe);
  };

  const removeFavorite = async (recipeId: number | string) => {
    if (!userId) return;

    const ref = doc(firestore, 'users', userId, 'favorites', String(recipeId));
    await deleteDoc(ref);
  };

  const isFavorite = (recipeId: number | string) => {
    return favorites.some((r) => String(r.id) === String(recipeId));
  };

  return (
    <FavoritesContext.Provider value={{ favorites, userId, addFavorite, removeFavorite, isFavorite }}>
      {children}
    </FavoritesContext.Provider>
  );
};
