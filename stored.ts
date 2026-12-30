import { DocumentData, QuerySnapshot, writeBatch } from 'firebase/firestore';
import { firestore } from './firebase';
import { isRemovedId } from './recipeIds';
import { Recipe } from './types';

/** What to keep in someone's Saved or History. The rest is loaded when they open it. */
export const toStored = (recipe: Recipe): Recipe => ({
  id: recipe.id,
  title: recipe.title,
  image: recipe.image || '',
  servings: Number(recipe.servings) || 0,
  readyInMinutes: Number(recipe.readyInMinutes) || 0,
  mealType: recipe.mealType || '',
  diets: recipe.diets || [],
});

/** Leaves out recipes CookMate no longer has, which came from Spoonacular. */
export const withoutRemoved = (saved: QuerySnapshot<DocumentData>) => saved.docs.filter((entry) => !isRemovedId(entry.id));

let deleting: Promise<unknown> = Promise.resolve();

/** Deletes recipes CookMate no longer has from your own Saved or History. */
export const deleteRemoved = (saved: QuerySnapshot<DocumentData>) => {
  const removed = saved.docs.filter((entry) => isRemovedId(entry.id));
  if (!removed.length) return;
  // Each list is deleted in one go, one list at a time
  deleting = deleting.then(() => {
    const batch = writeBatch(firestore);
    removed.forEach((entry) => batch.delete(entry.ref));
    return batch.commit();
  }).catch((error) => console.error('Deleting old recipes failed:', error));
};
