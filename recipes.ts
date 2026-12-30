import { useNavigation } from '@react-navigation/native';
import { doc, getDoc, getDocs, collection } from 'firebase/firestore';
import { firestore } from './firebase';
import { fetchRecipeApi } from './recipeApi';
import { useFavorites } from './FavoritesContext';
import { showDialog } from './Dialog';
import { getLibrary, getLibraryRecipe, searchLibrary } from './library';
import { isUploadedId } from './recipeIds';
import { toStored } from './stored';
import { Recipe } from './types';

/** Turns a Spoonacular recipe into the shape the app uses. */
export const toRecipe = (r: any): Recipe => ({
  id: r.id,
  title: r.title || 'Untitled',
  image: r.image || '',
  servings: Number(r.servings) || 0,
  readyInMinutes: Number(r.readyInMinutes) || 0,
  spoonacularScore: Math.round(Number(r.spoonacularScore) || 0),
  mealType: r.dishTypes?.[0] || '',
  diets: Array.isArray(r.diets) ? r.diets : [],
  // Firestore refuses undefined, so these are left out when missing
  ...(r.extendedIngredients ? { ingredients: toIngredients(r).join('\n'), instructions: toSteps(r).join('\n') } : {}),
  ...(r.sourceName ? { credit: r.sourceName } : {}),
  ...(r.sourceUrl ? { creditUrl: r.sourceUrl } : {}),
});

export const recipeKey = (recipe: Recipe) => `${recipe.uploaderId ?? ''}-${recipe.id}`;

/** The next few of CookMate's own recipes to browse. Every screen sees the same order until the app is reopened. */
export const getRecipeIdeas = async (start = 0, count = 24): Promise<Recipe[]> => (await getLibrary()).slice(start, start + count);

/** CookMate's own recipes of one kind. */
export const loadCategory = async (kind: Partial<Pick<Recipe, 'category' | 'mealType'>>): Promise<Recipe[]> =>
  (await getLibrary()).filter((r) => (!kind.category || r.category === kind.category) && (!kind.mealType || r.mealType === kind.mealType));

/** Recipes like one you saved. */
export const getSuggestions = async (saved: Recipe[]): Promise<Recipe[]> => {
  const liked = saved[Math.floor(Math.random() * saved.length)];
  const category = (await getLibraryRecipe(liked.id))?.category;
  const mealType = liked.mealType?.split(',')[0].toLowerCase();
  if (!category && !mealType) return [];
  const known = new Set(saved.map((r) => String(r.id)));
  return (await loadCategory(category ? { category } : { mealType }))
    .filter((r) => !known.has(String(r.id)))
    .slice(-10) // The start of the list is already in the feed
    .map((r) => ({ ...r, reason: 'MealType', favoriteTitle: liked.title }));
};

/** Enough of CookMate's own recipes that a search doesn't need Spoonacular's limited requests. */
const plenty = 12;

/** Searches CookMate's own recipes, then asks Spoonacular if there aren't many or the filters need it. */
export const searchRecipes = async (query: string, filters: Filters): Promise<Recipe[]> => {
  const own = (await searchLibrary(query)).filter((recipe) => matchesFilters(recipe, filters));
  if (own.length >= plenty) return own;
  const [minServings, maxServings] = servingRanges[filters.servings] ?? [];
  try {
    const data = await fetchRecipeApi('/recipes/complexSearch', {
      query,
      number: 24,
      addRecipeInformation: true,
      type: filters.mealType,
      diet: filters.diet,
      maxReadyInMinutes: filters.maxMinutes || undefined,
      minServings,
      maxServings,
    });
    return [...own, ...data.results.map(toRecipe)];
  } catch (error) {
    if (!own.length) throw error;
    console.warn('Spoonacular is unavailable, so only our own recipes are shown:', error);
    return own;
  }
};

/** "35 min, serves 4" */
export const recipeFacts = (r: { readyInMinutes?: any; servings?: any }) =>
  [Number(r.readyInMinutes) > 0 && `${r.readyInMinutes} min`, Number(r.servings) > 0 && `serves ${r.servings}`]
    .filter(Boolean)
    .join(', ');

/** Spoonacular sends instructions as steps, HTML or plain text, and uploads are plain text. */
export const toSteps = (recipe: any): string[] => {
  const analyzed = (recipe.analyzedInstructions || []).flatMap((part: any) => (part.steps || []).map((s: any) => s.step));
  if (analyzed.length) return analyzed;
  return String(recipe.instructions || '')
    .replace(/<\/(li|p)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .split('\n')
    .map((step) => step.trim().replace(/^\d+[.)]\s+/, ''))
    .filter(Boolean);
};

export const toIngredients = (recipe: any): string[] =>
  recipe.extendedIngredients
    ? recipe.extendedIngredients.map((i: any) => i.original)
    : String(recipe.ingredients || '').split('\n').map((i) => i.trim()).filter(Boolean);

export type Filters = { mealType: string; diet: string; maxMinutes: number; servings: string };
export const noFilters: Filters = { mealType: '', diet: '', maxMinutes: 0, servings: '' };

/** Smallest and largest number of servings for each choice in the filter. */
export const servingRanges: Record<string, [number, number]> = { '1 to 2': [1, 2], '3 to 4': [3, 4], '5 or more': [5, 100] };

export const countFilters = (f: Filters) => Object.values(f).filter(Boolean).length;

export const matchesFilters = (recipe: Recipe, f: Filters) => {
  const [min, max] = servingRanges[f.servings] ?? [0, Infinity];
  const lower = (s: string) => s.toLowerCase();
  return (
    (!f.mealType || lower(recipe.mealType || '') === f.mealType) &&
    (!f.diet || (Array.isArray(recipe.diets) && recipe.diets.some((d: string) => lower(d) === f.diet))) &&
    // Recipes that don't say how long they take can't match a time
    (!f.maxMinutes || (Number(recipe.readyInMinutes) > 0 && Number(recipe.readyInMinutes) <= f.maxMinutes)) &&
    (!f.servings || (Number(recipe.servings) >= min && Number(recipe.servings) <= max))
  );
};

/** Older saved recipes don't say who uploaded them, so look for the person who has it. */
const findUploader = async (recipe: Recipe): Promise<string | undefined> => {
  if (recipe.uploaderId) return recipe.uploaderId;
  const users = await getDocs(collection(firestore, 'users'));
  for (const user of users.docs) {
    const found = await getDoc(doc(firestore, 'users', user.id, 'uploadedRecipes', String(recipe.id)));
    if (found.exists()) return user.id;
  }
};

/** Opening and saving recipes, the same way from every screen. */
export const useRecipeActions = () => {
  const navigation = useNavigation<any>();
  const { addFavorite, removeFavorite, isFavorite } = useFavorites();

  const open = async (recipe: Recipe) => {
    if (!isUploadedId(recipe.id)) {
      navigation.navigate('RecipeDetail', { id: recipe.id, recommendedReason: recipe.reason, favoriteTitle: recipe.favoriteTitle });
      return;
    }
    const ownerId = await findUploader(recipe).catch(() => undefined);
    if (ownerId) navigation.navigate('RecipeDetail', { id: recipe.id, isUploaded: true, ownerId });
    else showDialog({ title: "Can't open this recipe", message: 'The person who uploaded it may have deleted it.' });
  };

  /** Saves or unsaves. Returns whether the recipe is now saved, or undefined if it failed. */
  const toggleSaved = async (recipe: Recipe): Promise<boolean | undefined> => {
    const save = !isFavorite(recipe.id);
    try {
      const uploaded = isUploadedId(recipe.id);
      const uploaderId = uploaded && save ? await findUploader(recipe) : undefined;
      if (save) {
        await addFavorite({ ...toStored(recipe), isUploaded: uploaded, ...(uploaderId ? { uploaderId } : {}) });
      } else {
        await removeFavorite(recipe.id);
      }
      return save;
    } catch (error) {
      console.error('Saving a recipe failed:', error);
      showDialog({
        title: save ? "Couldn't save this recipe" : "Couldn't remove this recipe",
        message: 'Check your connection and try again.',
      });
    }
  };

  return { open, toggleSaved, isFavorite };
};
