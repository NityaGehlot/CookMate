import { Platform } from 'react-native';
import { Recipe } from './types';

const SITE = 'https://nityagehlot.github.io/CookMate/';

/** A web address that opens CookMate on one recipe. */
export const recipeLink = ({ id, uploaderId }: Pick<Recipe, 'id' | 'uploaderId'>) => {
  const site = Platform.OS === 'web' ? window.location.origin + window.location.pathname : SITE;
  return `${site}?recipe=${encodeURIComponent(id)}${uploaderId ? `&cook=${encodeURIComponent(uploaderId)}` : ''}`;
};

/** The recipe in the address someone followed here, once. */
export const takeLinkedRecipe = () => {
  if (Platform.OS !== 'web') return undefined;
  const params = new URLSearchParams(window.location.search);
  const id = params.get('recipe');
  if (!id || !/^[\w-]+$/.test(id)) return undefined;
  const ownerId = params.get('cook');
  window.history.replaceState(window.history.state, '', window.location.pathname);
  return ownerId && /^[\w-]+$/.test(ownerId) ? { id, isUploaded: true, ownerId } : { id };
};
