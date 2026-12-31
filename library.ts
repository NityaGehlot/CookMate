import { Index, makeIndex } from './matching';
import { Recipe } from './types';

type Saved = { id: string; title: string; image: string; category: string; area: string; ingredients: string; instructions: string; video?: string; source?: string };

/** The app's own kinds of meal, for the categories that say so. */
const mealTypes: Record<string, string> = {
  Breakfast: 'breakfast', Dessert: 'dessert', Side: 'side dish', Starter: 'appetizer',
  Beef: 'main course', Chicken: 'main course', Goat: 'main course', Lamb: 'main course', Pasta: 'main course', Pork: 'main course', Seafood: 'main course',
};
const diets: Record<string, string[]> = { Vegetarian: ['vegetarian'], Vegan: ['vegan', 'vegetarian'] };

const toRecipe = ({ video, source, ...recipe }: Saved): Recipe => ({
  ...recipe,
  mealType: /\b(soup|broth|chowder)\b/i.test(recipe.title) ? 'soup' : /\bsalad\b/i.test(recipe.title) ? 'salad' : mealTypes[recipe.category] ?? '',
  diets: diets[recipe.category] ?? [],
  // TheMealDB doesn't say how long recipes take or how many they serve
  servings: 0,
  readyInMinutes: 0,
  credit: 'TheMealDB',
  creditUrl: `https://www.themealdb.com/meal/${recipe.id.slice(1)}`,
  ...(video ? { videoUrl: `https://www.youtube.com/watch?v=${video}` } : {}),
  ...(source ? { originalUrl: source } : {}),
});

const shuffle = <V>(items: V[]) => {
  const mixed = [...items];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  return mixed;
};

let library: Promise<Recipe[]> | undefined;

/** CookMate's own recipes, from data/recipes.json, in a new order each visit. */
export const getLibrary = (): Promise<Recipe[]> => {
  // Loaded separately so it doesn't slow down opening the app
  library ??= import('./data/recipes.json').then((file) => shuffle((file.default as Saved[]).map(toRecipe)));
  library.catch(() => { library = undefined; }); // Try again next time
  return library;
};

export const getLibraryRecipe = async (id: number | string) => (await getLibrary()).find((recipe) => recipe.id === String(id));

let index: Promise<Index> | undefined;

/** CookMate's own recipes, ready to search. */
export const getLibraryIndex = (): Promise<Index> => {
  index ??= Promise.all([getLibrary(), getIngredientNames()]).then(([recipes, names]) => makeIndex(recipes, names));
  index.catch(() => { index = undefined; });
  return index;
};

/** Everyday names for ingredients, most used first. */
export const getIngredientNames = () => import('./data/ingredients.json').then((file) => file.default as string[]);
