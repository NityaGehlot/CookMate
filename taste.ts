import { useEffect, useMemo, useState } from 'react';
import { getLibrary } from './library';
import { placeName, roots, Term } from './matching';
import { useMemory } from './device';
import { useFavorites } from './FavoritesContext';
import { useHistory } from './HistoryContext';
import { useLikes } from './LikesContext';
import { CardRecipe, Recipe } from './types';

/** What someone likes to cook, worked out on their device from what they save, like and open. */
export type Taste = {
  /** True until there's something to go on. */
  empty: boolean;
  /** How well a recipe fits, from about -1 to 1. */
  score: (recipe: Recipe) => number;
  /** How well something to search for fits, from 0 to 1. */
  scoreTerm: (term: Term) => number;
  /** The true reason a recipe fits, like "Because you saved Beef stew". */
  why: (recipe: Recipe) => string | undefined;
  /** Every recipe that counts. */
  ids: string[];
};

/** Saving says the most and opening the least, like on Instagram's Explore page. */
const counts = { saved: 3, liked: 2, opened: 1 };
const said = { saved: 'Because you saved', liked: 'Because you liked', opened: 'Because you looked at' };
type Sign = { recipe: Recipe; how: keyof typeof counts };

/** Words in a name that say nothing about the food. */
const vague = new Set(roots('easy quick best simple homemade style traditional classic new big sweet spicy hot fresh baked roast fried creamy grilled'));
const names = new WeakMap<Recipe, string[]>();
const named = (recipe: Recipe) => {
  if (!names.has(recipe)) names.set(recipe, roots(recipe.title).filter((word) => word.length > 2 && !vague.has(word)));
  return names.get(recipe)!;
};
const kindOf = (recipe: Recipe) => (recipe.category && recipe.category !== 'Miscellaneous' ? recipe.category : recipe.mealType?.split(',')[0]);

/** What counts about a recipe, and how much each part does. */
const features = (recipe: Recipe): [string, number][] => [
  ...(kindOf(recipe) ? [[`kind ${kindOf(recipe)!.toLowerCase()}`, 1] as [string, number]] : []),
  ...(recipe.area ? [[`place ${recipe.area}`, 0.7] as [string, number]] : []),
  ...named(recipe).map((word) => [`word ${word}`, 0.5] as [string, number]),
];

const makeTaste = (signs: Sign[], hidden: Recipe[], topics: string[]): Taste => {
  const weights = new Map<string, number>();
  const add = (recipe: Recipe, amount: number) => features(recipe).forEach(([feature]) => weights.set(feature, (weights.get(feature) ?? 0) + amount));
  signs.forEach(({ recipe, how }) => add(recipe, counts[how]));
  topics.forEach((topic) => weights.set(`kind ${topic.toLowerCase()}`, (weights.get(`kind ${topic.toLowerCase()}`) ?? 0) + 6));
  hidden.forEach((recipe) => add(recipe, -1.5));
  const strongest = Math.max(4, ...weights.values());
  const chosen = new Set(topics.map((topic) => topic.toLowerCase()));
  const words = new Map<string, number>(); // for searches
  weights.forEach((weight, feature) => {
    const [, ...rest] = feature.split(' ');
    roots(`${rest.join(' ')} ${feature.startsWith('place') ? placeName(rest.join(' ')) : ''}`).forEach((word) => words.set(word, Math.max(words.get(word) ?? 0, weight / strongest)));
  });

  return {
    empty: !signs.length && !topics.length,
    ids: signs.map(({ recipe }) => String(recipe.id)),
    score: (recipe) => {
      const sum = features(recipe).reduce((total, [feature, share]) => total + (share * (weights.get(feature) ?? 0)) / strongest, 0);
      return Math.max(-1, Math.min(1, sum / 1.7));
    },
    scoreTerm: ({ roots: parts }) => parts.reduce((total, word) => total + Math.max(0, words.get(word) ?? 0), 0) / parts.length,
    why: (recipe) => {
      const mine = named(recipe);
      let best: { sign: Sign; points: number } | undefined;
      signs.forEach((sign) => {
        if (String(sign.recipe.id) === String(recipe.id)) return;
        const alike = named(sign.recipe).filter((word) => mine.includes(word)).length;
        const kind = kindOf(recipe) && kindOf(recipe) === kindOf(sign.recipe) ? 1 : 0;
        const place = recipe.area && recipe.area === sign.recipe.area ? 1 : 0;
        // It takes more than one thing in common to give this as the reason
        const points = alike + kind + place < 2 ? 0 : alike + kind + place + counts[sign.how] / 4;
        if (points > (best?.points ?? 0)) best = { sign, points };
      });
      if (best) return `${said[best.sign.how]} ${best.sign.recipe.title}`;
      const kind = kindOf(recipe);
      return kind && chosen.has(kind.toLowerCase()) ? `Because you like ${kind.toLowerCase()}` : undefined;
    },
  };
};

/** Your taste, kept up to date as you save, like and open recipes. */
export const useTaste = (): Taste => {
  const { favorites } = useFavorites();
  const { liked } = useLikes();
  const { history } = useHistory();
  const { hidden, topics, ignored } = useMemory();
  const [library, setLibrary] = useState<Map<string, Recipe>>(new Map());

  useEffect(() => {
    getLibrary().then((recipes) => setLibrary(new Map(recipes.map((recipe) => [String(recipe.id), recipe])))).catch(() => {});
  }, []);

  return useMemo(() => {
    const skip = new Set([...ignored, ...hidden]);
    const signs = new Map<string, Sign>(); // the strongest thing you did with each recipe
    const add = (id: string, how: Sign['how'], stored?: Recipe) => {
      const recipe = library.get(id) ?? stored;
      if (recipe && !skip.has(id) && !signs.has(id)) signs.set(id, { recipe, how });
    };
    favorites.forEach((recipe) => add(String(recipe.id), 'saved', recipe));
    liked.forEach((id) => add(id, 'liked'));
    history.forEach((recipe) => add(String(recipe.id), 'opened', recipe));
    return makeTaste([...signs.values()], hidden.flatMap((id) => library.get(id) ?? []), topics);
  }, [favorites, liked, history, hidden, topics, ignored, library]);
};

const keyOf = (recipe: CardRecipe) => `${recipe.uploaderId ?? ''}-${recipe.id}`;

/** Takes the best recipe that isn't from the same cook, or the same kind or place, as the one before. */
const spread = (ranked: CardRecipe[], before?: CardRecipe) => {
  const left = [...ranked];
  const result: CardRecipe[] = [];
  let last = before;
  while (left.length) {
    let at = left.slice(0, 15).findIndex((next) => !last || (
      (!next.uploaderId || next.uploaderId !== last.uploaderId)
      && (!kindOf(next) || kindOf(next) !== kindOf(last))
      && (!next.area || next.area !== last.area)
    ));
    if (at < 0) at = 0;
    last = left.splice(at, 1)[0];
    result.push(last);
  }
  return result;
};

type Feed = {
  /** What people on CookMate uploaded, newest first. */
  shared: CardRecipe[];
  /** CookMate's own recipes, in this visit's order. */
  library: Recipe[];
  taste: Taste;
  seen: string[];
  following?: string[];
  /** The start of the feed, which has to stay as it is. */
  keep?: CardRecipe[];
};

/**
 * The order of the For You page. New uploads take turns with recipes that fit your taste, one in five
 * is something different, and what you've already seen goes to the end.
 */
export const arrangeFeed = ({ shared, library, taste, seen, following = [], keep = [] }: Feed): CardRecipe[] => {
  const kept = new Set(keep.map(keyOf));
  const known = new Set(seen);
  const fresh = <R extends CardRecipe>(recipes: R[]) => recipes.filter((recipe) => !kept.has(keyOf(recipe)) && !known.has(String(recipe.id)));
  const best = <R extends CardRecipe>(recipes: R[], points: (recipe: R, at: number) => number) =>
    recipes.map((recipe, at) => ({ recipe, points: points(recipe, at) })).sort((a, b) => b.points - a.points).map(({ recipe }) => recipe);

  const uploads = best(fresh(shared), (recipe, at) => 1 - at / Math.max(1, shared.length) + (following.includes(recipe.uploaderId!) ? 0.5 : 0) + 0.6 * taste.score(recipe));
  const fits = best(fresh(library), (recipe, at) => taste.score(recipe) + 0.4 * (1 - at / library.length));
  const mixed: CardRecipe[] = [];
  const order = new Map(library.map((recipe, at) => [recipe, at]));
  const different = taste.empty ? [] : fits.splice(Math.ceil(fits.length * 0.8)).sort((a, b) => order.get(a)! - order.get(b)!);
  while (uploads.length || fits.length || different.length) {
    const upload = uploads.shift();
    if (upload) mixed.push(upload);
    const next = mixed.length % 5 === 4 ? different.shift() ?? fits.shift() : fits.shift() ?? different.shift();
    if (next) mixed.push(next);
  }
  // Longest ago first
  const when = new Map(seen.map((id, at) => [id, at]));
  const again = [...shared, ...library].filter((recipe) => !kept.has(keyOf(recipe)) && known.has(String(recipe.id)))
    .sort((a, b) => when.get(String(a.id))! - when.get(String(b.id))!);
  return [...keep, ...spread(mixed, keep[keep.length - 1]), ...again].map((recipe) => (kept.has(keyOf(recipe)) ? recipe : { ...recipe, why: taste.why(recipe) }));
};
