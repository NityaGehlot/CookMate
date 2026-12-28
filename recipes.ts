import { useNavigation } from '@react-navigation/native';
import { doc, getDoc, getDocs, collection } from 'firebase/firestore';
import { firestore } from './firebase';
import { fetchRecipeApi } from './recipeApi';
import { useFavorites } from './FavoritesContext';
import { showDialog } from './Dialog';
import { isUploadedId } from './recipeIds';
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
});

export const recipeKey = (recipe: Recipe) => `${recipe.uploaderId ?? ''}-${recipe.id}`;

let ideas: Promise<Recipe[]> | undefined;

/** A mix of recipes to browse. Loaded once per visit and shared by every screen, to spare the daily quota. */
export const getRecipeIdeas = (): Promise<Recipe[]> => {
  ideas ??= fetchRecipeApi('/recipes/random', { number: 24 }).then((data) => data.recipes.map(toRecipe));
  ideas.catch(() => { ideas = undefined; }); // Try again next time
  return ideas;
};


/** Recipes of one kind, such as { type: 'dessert' }. */
export const loadCategory = async (category: { type?: string; diet?: string }): Promise<Recipe[]> =>
  (await fetchRecipeApi('/recipes/complexSearch', { number: 24, addRecipeInformation: true, ...category })).results.map(toRecipe);

/** Recipes like one you saved: the same kind of meal, or about the same time to make. */
export const getSuggestions = async (saved: Recipe[]): Promise<Recipe[]> => {
  const liked = saved[Math.floor(Math.random() * saved.length)];
  const minutes = Number(liked.readyInMinutes) || 30;
  const data = await fetchRecipeApi('/recipes/complexSearch', {
    number: 10,
    addRecipeInformation: true,
    ...(liked.mealType && !isUploadedId(liked.id)
      ? { type: liked.mealType.split(',')[0] }
      : { minReadyInMinutes: Math.max(minutes - 10, 1), maxReadyInMinutes: minutes + 10 }),
  });
  const known = new Set(saved.map((r) => String(r.id)));
  return data.results
    .map(toRecipe)
    .filter((r: Recipe) => !known.has(String(r.id)))
    .map((r: Recipe) => ({ ...r, reason: 'MealType', favoriteTitle: liked.title }));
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
    (!f.maxMinutes || Number(recipe.readyInMinutes) <= f.maxMinutes) &&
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
    else showDialog({ title: "Can't open this recipe", message: 'The person who shared it may have deleted it.' });
  };

  /** Saves or unsaves. Returns whether the recipe is now saved, or undefined if it failed. */
  const toggleSaved = async (recipe: Recipe): Promise<boolean | undefined> => {
    const save = !isFavorite(recipe.id);
    try {
      const uploaded = isUploadedId(recipe.id);
      const uploaderId = uploaded && save ? await findUploader(recipe) : undefined;
      if (save) {
        const { id, title, image, servings, readyInMinutes, spoonacularScore, mealType, diets } = recipe;
        await addFavorite({
          id, title,
          image: image || '',
          servings: Number(servings) || 0,
          readyInMinutes: Number(readyInMinutes) || 0,
          spoonacularScore: Number(spoonacularScore) || 0,
          mealType: mealType || '',
          diets: diets || [],
          isUploaded: uploaded,
          ...(uploaderId ? { uploaderId } : {}),
        });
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
