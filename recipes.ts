import { useNavigation } from '@react-navigation/native';
import { doc, getDoc, getDocs, collection } from 'firebase/firestore';
import { firestore } from './firebase';
import { useFavorites } from './FavoritesContext';
import { showDialog } from './Dialog';
import { getLibrary, getLibraryRecipe, searchLibrary } from './library';
import { isUploadedId } from './recipeIds';
import { toStored } from './stored';
import { Recipe } from './types';

/** Fills in what an uploaded recipe leaves out. */
export const toRecipe = (r: any): Recipe => ({
  id: r.id,
  title: r.title || 'Untitled',
  image: r.image || '',
  servings: Number(r.servings) || 0,
  readyInMinutes: Number(r.readyInMinutes) || 0,
  mealType: r.mealType || '',
  diets: Array.isArray(r.diets) ? r.diets : [],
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

/** Searches CookMate's own recipes. */
export const searchRecipes = async (query: string, filters: Filters): Promise<Recipe[]> =>
  (await searchLibrary(query)).filter((recipe) => matchesFilters(recipe, filters));

/** "35 min, serves 4" */
export const recipeFacts = (r: { readyInMinutes?: any; servings?: any }) =>
  [Number(r.readyInMinutes) > 0 && `${r.readyInMinutes} min`, Number(r.servings) > 0 && `serves ${r.servings}`]
    .filter(Boolean)
    .join(', ');

const toLines = (text: any): string[] => String(text || '').split('\n').map((line) => line.trim()).filter(Boolean);

/** One step per line, without any numbers people typed. */
export const toSteps = (recipe: any): string[] => toLines(recipe.instructions).map((step) => step.replace(/^\d+[.)]\s+/, ''));

export const toIngredients = (recipe: any): string[] => toLines(recipe.ingredients);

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
    // People who blocked you don't let you look
    const found = await getDoc(doc(firestore, 'users', user.id, 'uploadedRecipes', String(recipe.id))).catch(() => null);
    if (found?.exists()) return user.id;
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
