import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, doc, getDoc, increment, onSnapshot, serverTimestamp, writeBatch } from 'firebase/firestore';
import { auth, firestore } from './firebase';
import { showDialog } from './Dialog';
import { isUploadedId } from './recipeIds';
import { Recipe } from './types';

type Likeable = Pick<Recipe, 'id' | 'uploaderId' | 'likes'>;

type LikesContextType = {
  /** Ids of every recipe you like. */
  liked: ReadonlySet<string>;
  isLiked: (recipe: Likeable) => boolean;
  likeCount: (recipe: Likeable) => number;
  toggleLike: (recipe: Likeable) => Promise<void>;
  /** Uses the counts that came with freshly loaded recipes. */
  setCounts: (recipes: Likeable[]) => void;
  /** Looks up how many people like a recipe that nobody here shared. */
  loadCount: (recipe: Likeable) => void;
};

const LikesContext = createContext<LikesContextType>({ liked: new Set<string>() } as unknown as LikesContextType);
export const useLikes = () => useContext(LikesContext);

/** Shared recipes carry their own count. The rest keep it in `recipes`. */
const counterOf = ({ id, uploaderId }: Likeable) =>
  uploaderId ? doc(firestore, 'users', uploaderId, 'uploadedRecipes', String(id)) : doc(firestore, 'recipes', String(id));

export const LikesProvider = ({ children }: { children: React.ReactNode }) => {
  const [uid, setUid] = useState<string>();
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [counts, setCountsState] = useState<Record<string, number>>({});

  useEffect(() => onAuthStateChanged(auth, (user) => setUid(user?.uid)), []);

  useEffect(() => {
    setLiked(new Set());
    if (!uid) return;
    return onSnapshot(
      collection(firestore, 'users', uid, 'likes'),
      (snapshot) => setLiked(new Set(snapshot.docs.map((like) => like.id))),
      (error) => console.error('Loading your likes failed:', error)
    );
  }, [uid]);

  const setCounts = useCallback((recipes: Likeable[]) => {
    setCountsState((prev) => ({ ...prev, ...Object.fromEntries(recipes.map((r) => [String(r.id), Number(r.likes) || 0])) }));
  }, []);

  const loadCount = useCallback((recipe: Likeable) => {
    if (isUploadedId(recipe.id)) return;
    getDoc(counterOf(recipe))
      .then((counter) => setCounts([{ id: recipe.id, likes: counter.data()?.likes ?? 0 }]))
      .catch((error) => console.error('Loading a like count failed:', error));
  }, [setCounts]);

  const value = useMemo<LikesContextType>(() => {
    const isLiked = ({ id }: Likeable) => liked.has(String(id));
    const likeCount = ({ id, likes }: Likeable) => Math.max(0, counts[String(id)] ?? (Number(likes) || 0));

    const toggleLike = async (recipe: Likeable) => {
      if (!uid) return;
      const id = String(recipe.id);
      const like = !isLiked(recipe);
      const before = likeCount(recipe);
      setCountsState((prev) => ({ ...prev, [id]: Math.max(0, before + (like ? 1 : -1)) }));
      const mine = doc(firestore, 'users', uid, 'likes', id);
      // Both change together, and the database rules check that they match
      const batch = writeBatch(firestore);
      if (like) batch.set(mine, { createdAt: serverTimestamp() });
      else batch.delete(mine);
      if (recipe.uploaderId) batch.update(counterOf(recipe), { likes: increment(like ? 1 : -1) });
      else batch.set(counterOf(recipe), { likes: increment(like ? 1 : -1) }, { merge: true });
      try {
        await batch.commit();
      } catch (error) {
        console.error('Liking a recipe failed:', error);
        setCountsState((prev) => ({ ...prev, [id]: before }));
        showDialog({ title: like ? "Couldn't like this recipe" : "Couldn't remove your like", message: 'Check your connection and try again.' });
      }
    };

    return { liked, isLiked, likeCount, toggleLike, setCounts, loadCount };
  }, [uid, liked, counts, setCounts, loadCount]);

  return <LikesContext.Provider value={value}>{children}</LikesContext.Provider>;
};
