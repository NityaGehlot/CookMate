import { DocumentData, QuerySnapshot, writeBatch } from 'firebase/firestore';
import { firestore } from './firebase';
import { isSpoonacularId } from './recipeIds';
import { Recipe } from './types';

/**
 * What to keep in someone's Saved or History. Spoonacular's terms only allow keeping
 * a recipe's id, name and photo link, so the rest is loaded again when it's opened.
 */
export const toStored = (recipe: Recipe): Recipe => {
  const keep = !isSpoonacularId(recipe.id);
  return {
    id: recipe.id,
    title: recipe.title,
    image: recipe.image || '',
    servings: keep ? Number(recipe.servings) || 0 : 0,
    readyInMinutes: keep ? Number(recipe.readyInMinutes) || 0 : 0,
    spoonacularScore: 0,
    mealType: keep ? recipe.mealType || '' : '',
    diets: keep ? recipe.diets || [] : [],
  };
};

let tidying: Promise<unknown> = Promise.resolve();

/** Earlier versions kept more of Spoonacular's recipes than its terms allow. This removes the extra. */
export const trimStored = (saved: QuerySnapshot<DocumentData>) => {
  const old = saved.docs.filter((entry) => {
    const { readyInMinutes, servings, spoonacularScore, mealType, diets, ingredients, instructions } = entry.data();
    return isSpoonacularId(entry.id) && (readyInMinutes || servings || spoonacularScore || mealType || diets?.length || ingredients || instructions);
  });
  if (!old.length) return;
  // Saved together, one list at a time
  tidying = tidying.then(() => {
    const batch = writeBatch(firestore);
    old.forEach((entry) => batch.set(entry.ref, toStored({ ...(entry.data() as Recipe), id: entry.id })));
    return batch.commit();
  }).catch((error) => console.error('Tidying saved recipes failed:', error));
};
