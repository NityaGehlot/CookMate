import React, { createContext, useContext, useEffect, useState } from 'react';
import { auth, firestore } from './firebase'; // Adjust this import if needed
import { onAuthStateChanged } from 'firebase/auth';
import { collection, doc, setDoc, deleteDoc, getDocs } from 'firebase/firestore';
import { getMe } from './me';
import { deleteRemoved, withoutRemoved } from './stored';
import { Recipe } from './types'; // Correct shared type

type HistoryContextType = {
  history: Recipe[];
  addToHistory: (recipe: Recipe) => void;
  removeHistory: (recipeId: number | string) => void;
  isInHistory: (recipeId: number | string) => boolean;
  clearHistory: () => Promise<void>;
};

export const HistoryContext = createContext<HistoryContextType>({
  history: [],
  addToHistory: () => {},
  removeHistory: () => {},
  isInHistory: () => false,
  clearHistory: async () => {},
});

export const useHistory = () => useContext(HistoryContext);

export const HistoryProvider = ({ children }: { children: React.ReactNode }) => {
  const [history, setHistory] = useState<Recipe[]>([]);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUserId(user.uid);
        loadHistory(user.uid); // Load history when the user logs in
      } else {
        setUserId(null);
        setHistory([]); // Clear history when the user logs out
      }
    });

    return unsubscribe; // Cleanup on component unmount
  }, []);

  // Load history from Firestore
  const loadHistory = async (uid: string) => {
    const historyRef = collection(firestore, 'users', uid, 'history');
    const snapshot = await getDocs(historyRef);
    deleteRemoved(snapshot);
    const fetchedHistory = withoutRemoved(snapshot.docs).map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        title: data.title,
        image: data.image,
        readyInMinutes: data.readyInMinutes,
        mealType: data.mealType,
        diets: data.diets ?? [],
        timestamp: data.timestamp,
        servings: data.servings ?? 0,
      } as unknown as Recipe;
    });

    setHistory(fetchedHistory);
  };

  // Add a recipe to history
  const addToHistory = async (recipe: Recipe) => {
    if (!userId || getMe()?.keepHistory === false) return; // Not logged in, or history is paused

    const ref = doc(firestore, 'users', userId, 'history', recipe.id.toString());
    await setDoc(ref, recipe); // Save recipe to Firestore history
    setHistory(prev => {
      const alreadyExists = prev.some(r => String(r.id) === String(recipe.id)); // Check if already in history
      if (alreadyExists) return prev; // Do not add again if already in history
      return [recipe, ...prev]; // Add new recipe to history state
    });
  };

  // Remove a recipe from history
  const removeHistory = async (recipeId: number | string) => {
    if (!userId) return; // Ensure user is logged in

    const ref = doc(firestore, 'users', userId, 'history', recipeId.toString());
    await deleteDoc(ref); // Delete recipe from Firestore history
    setHistory(prev => prev.filter(r => String(r.id) !== String(recipeId))); // Remove from local state
    loadHistory(userId!); // Re-fetch the history to ensure synchronization with Firestore
  };

  const clearHistory = async () => {
    if (!userId) return;
    const saved = await getDocs(collection(firestore, 'users', userId, 'history'));
    await Promise.all(saved.docs.map((entry) => deleteDoc(entry.ref)));
    setHistory([]);
  };

  // Check if a recipe is in history
  const isInHistory = (recipeId: number | string) => {
    return history.some(r => String(r.id) === String(recipeId)); // Check if the recipe is in history
  };

  return (
    <HistoryContext.Provider value={{ history, addToHistory, removeHistory, isInHistory, clearHistory }}>
      {children}
    </HistoryContext.Provider>
  );
};
