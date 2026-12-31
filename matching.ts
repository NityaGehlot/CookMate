import { Recipe } from './types';

/**
 * Finding recipes by name, kind, place and ingredient, on the device. Copes with plurals, accents,
 * unfinished words and spelling mistakes. Nothing here talks to the internet.
 */

/** Different words for the same thing. The first is the one TheMealDB uses most. */
const sameThing = [
  ['coriander', 'cilantro'], ['chilli', 'chili', 'chillie', 'chilie'], ['aubergine', 'eggplant'], ['courgette', 'zucchini'], ['prawn', 'shrimp'],
  ['yogurt', 'yoghurt'], ['chickpea', 'garbanzo'], ['barbecue', 'bbq', 'barbeque'], ['doughnut', 'donut'], ['vegetarian', 'veggie'],
  ['beetroot', 'beet'], ['rocket', 'arugula'], ['lasagne', 'lasagna'],
];
const same = new Map(sameThing.flatMap(([main, ...others]) => others.map((other) => [other, main] as [string, string])));

/** How people say where food is from, for the places TheMealDB names some other way, and the other way round. */
const places: Record<string, string> = {
  'United States': 'American', France: 'French', Netherlands: 'Dutch', Norway: 'Norwegian', Cambodia: 'Cambodian', India: 'Indian', Colombia: 'Colombian',
  Albania: 'Albanian', Brazil: 'Brazilian', Argentina: 'Argentinian', Venezuela: 'Venezuelan', Bulgaria: 'Bulgarian', Chile: 'Chilean', Denmark: 'Danish',
  Afghanistan: 'Afghan', Belgium: 'Belgian', Cuba: 'Cuban', Estonia: 'Estonian', Slovakia: 'Slovak', Laos: 'Lao', Armenia: 'Armenian', Austria: 'Austrian',
  Bangladesh: 'Bangladeshi', Angola: 'Angolan',
};
const countries: Record<string, string> = {
  British: 'Britain England English', Spanish: 'Spain', Thai: 'Thailand', Vietnamese: 'Vietnam', Jamaican: 'Jamaica', Chinese: 'China', Polish: 'Poland',
  Canadian: 'Canada', Italian: 'Italy', Australian: 'Australia', Japanese: 'Japan', Greek: 'Greece', Irish: 'Ireland', Malaysian: 'Malaysia', Egyptian: 'Egypt',
  Portuguese: 'Portugal', Croatian: 'Croatia', Filipino: 'Philippines', Russian: 'Russia', Ukrainian: 'Ukraine', Mexican: 'Mexico', Moroccan: 'Morocco',
  Kenyan: 'Kenya', Tunisian: 'Tunisia', Syrian: 'Syria', Algerian: 'Algeria',
};
/** "Italian" or "French", for a recipe's `area`. */
export const placeName = (area = '') => places[area] ?? area;

const small = new Set(['and', 'with', 'the', 'a', 'an', 'of', 'in', 'for', 'to', 'on', 'or', 'recipe', 'recipes', 'de', 'la', 'le', 'al', 'el']);

export const plain = (text: string) =>
  text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[\s!-/:-@[-`{-~‘“”–—…·]+/g, ' ').trim();

/** The same for "tomato" and "tomatoes", or "berry" and "berries". Not always a real word. */
const root = (word: string) => {
  const base = word.length < 4 ? word
    : /[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ie`
    : /oes$/.test(word) ? word.slice(0, -2)
    : /(sh|ch|x|ss)es$/.test(word) ? word.slice(0, -2)
    : /[^su]s$/.test(word) ? word.slice(0, -1) : word;
  return same.get(base) ?? same.get(word) ?? base;
};

const wordsIn = (text: string) => plain(text).split(' ').filter(Boolean);
/** The words that matter, ready to compare. */
export const roots = (text: string) => wordsIn(text).filter((word) => !small.has(word)).map(root);

type Entry = { recipe: Recipe; title: Set<string>; kind: Set<string>; food: Set<string>; name: string };
export type Term = { text: string; roots: string[]; kind: 'dish' | 'kind' | 'place' | 'food' | 'mix'; found: Set<number> };
export type Index = { entries: Entry[]; words: Map<string, { count: number; shown: string }>; terms: Term[] };

const toEntry = (recipe: Recipe): Entry => ({
  recipe,
  name: roots(recipe.title).join(' '),
  title: new Set(roots(recipe.title)),
  kind: new Set(roots([
    recipe.category === 'Miscellaneous' ? '' : recipe.category, recipe.area, placeName(recipe.area), countries[recipe.area ?? ''], recipe.mealType,
    ...(Array.isArray(recipe.diets) ? recipe.diets : []), (recipe as { uploaderUsername?: string }).uploaderUsername,
  ].filter(Boolean).join(' '))),
  food: new Set(roots(recipe.ingredients ?? '')),
});

/** Prepares recipes for searching. Pass ingredient names to have them suggested too. */
export const makeIndex = (recipes: Recipe[], ingredients: string[] = []): Index => {
  const entries = recipes.map(toEntry);
  const words: Index['words'] = new Map();
  entries.forEach(({ recipe, title, kind, food }) => {
    new Set([...title, ...kind, ...food]).forEach((word) => {
      const known = words.get(word);
      if (known) known.count++;
      else words.set(word, { count: 1, shown: '' });
    });
    wordsIn(`${recipe.title} ${recipe.category ?? ''} ${placeName(recipe.area)} ${countries[recipe.area ?? ''] ?? ''} ${recipe.mealType} ${recipe.ingredients ?? ''}`)
      .forEach((word) => { const known = words.get(root(word)); if (known && !known.shown) known.shown = word; });
  });

  const terms = new Map<string, Term>();
  const addTerm = (text: string, kind: Term['kind'], at: number) => {
    const key = roots(text);
    const term = terms.get(key.join(' ')) ?? { text, roots: key, kind, found: new Set() };
    term.found.add(at);
    terms.set(key.join(' '), term);
  };
  // Names of recipes come in every mix of capitals
  const proper = new Map([...recipes.map(({ area }) => placeName(area)), 'Christmas', 'Danish'].filter(Boolean).map((name) => [name.toLowerCase(), name]));
  const category = (name: string) => ({ Dessert: 'desserts', Side: 'side dishes', Starter: 'starters' })[name] ?? name.toLowerCase();
  entries.forEach(({ recipe }, at) => {
    const kind = recipe.category && recipe.category !== 'Miscellaneous' ? category(recipe.category) : '';
    const place = placeName(recipe.area);
    if (kind) addTerm(kind, 'kind', at);
    if (place) addTerm(place, 'place', at);
    if (kind && place) addTerm(`${place} ${kind}`, 'mix', at);
    // Every run of one to three words in the name, not crossing commas and brackets
    recipe.title.toLowerCase().replace(/[’]/g, "'").split(/[,()&|:;/!?."“”–—]+/).forEach((part) => {
      const run = part.split(/\s+/).filter(Boolean);
      for (let start = 0; start < run.length; start++) {
        for (let length = 1; length <= 3 && start + length <= run.length; length++) {
          const ends = [run[start], run[start + length - 1]];
          if (ends.some((word) => small.has(word) || word.length < 3 || /\d/.test(word))) continue;
          addTerm(run.slice(start, start + length).map((word) => proper.get(word) ?? word).join(' '), 'dish', at);
        }
      }
    });
  });
  const listed = new Map(ingredients.map((name) => [roots(name).join(' '), name]));
  listed.forEach((name, key) => {
    if (terms.has(key)) return; // already a dish or a kind of food
    const parts = key.split(' ');
    entries.forEach(({ food }, at) => { if (parts.every((part) => food.has(part))) addTerm(name, 'food', at); });
  });
  return { entries, words, terms: [...terms.values()].filter(({ found, roots: { length } }) => found.size >= (length === 1 ? 3 : 2)) };
};

/** How many letters to change, add, remove or swap to turn one word into another. Stops counting past `most`. */
const mistakes = (a: string, b: string, most: number) => {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let before: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = last;
    last = row;
  }
  return last[b.length];
};
const allowed = (word: string) => (word.length < 4 ? 0 : word.length < 8 ? 1 : 2);

/** The known word someone probably meant. Common words win. */
const meant = (word: string, words: Index['words'], unfinished: boolean) => {
  const most = allowed(word);
  let best: { word: string; off: number; count: number } | undefined;
  if (!most) return undefined;
  words.forEach(({ count }, known) => {
    if (known[0] !== word[0] || known.length < 3) return;
    let off = mistakes(word, known, most);
    if (unfinished && word.length > 4) off = Math.min(off, mistakes(word, known.slice(0, word.length), most), mistakes(word, known.slice(0, word.length + 1), most));
    if (off <= most && (!best || off < best.off || (off === best.off && count > best.count))) best = { word: known, off, count };
  });
  return (best as { word: string } | undefined)?.word;
};

/** Which known words a typed word stands for, and the right spelling if it was a mistake. */
const understand = (typed: string, { words }: Index): { found: Set<string>; fixed?: string } => {
  const word = root(typed);
  if (words.has(word)) return { found: new Set([word]) };
  const starts = [...words.keys()].filter((known) => known.startsWith(typed) || known.startsWith(word));
  same.forEach((main, other) => { if (typed.length > 2 && other.startsWith(typed) && words.has(main)) starts.push(main); });
  if (starts.length && typed.length > 1) return { found: new Set(starts) };
  const guess = meant(word, words, false) ?? meant(typed, words, false);
  return guess ? { found: new Set([guess]), fixed: words.get(guess)!.shown || guess } : { found: new Set() };
};

export type Found = {
  recipes: Recipe[];
  /** What we searched for instead, if something was misspelled. */
  fixed?: string;
  /** No recipe has every word, so these have some of them. */
  close?: boolean;
};

/** Best matches first: the name, then the kind of food or place, then ingredients. `prefer` settles near ties. */
export const findRecipes = (index: Index, text: string, { prefer = () => 0, tag }: { prefer?: (recipe: Recipe) => number; /** Only look at the kind of food and place. */ tag?: boolean } = {}): Found => {
  const all = wordsIn(text);
  const important = all.filter((word) => !small.has(word));
  let typed = important.length ? important : all;
  // "cheese cake" is also "cheesecake"
  const joined = typed.join('');
  if (typed.length === 2 && index.words.has(root(joined))) typed = [joined];
  if (!typed.length) return { recipes: index.entries.map(({ recipe }) => recipe) };
  const asked = typed.map((word) => ({ word, ...understand(word, index) }));
  const name = asked.map(({ found, word }) => (found.size === 1 ? [...found][0] : root(word))).join(' ');
  const has = (place: Set<string>, found: Set<string>) => { for (const word of found) if (place.has(word)) return true; return false; };

  const scored = index.entries.map((entry) => {
    let points = 0;
    let matched = 0;
    asked.forEach(({ found }) => {
      const most = tag ? (has(entry.kind, found) ? 8 : 0) : has(entry.title, found) ? 10 : has(entry.kind, found) ? 8 : has(entry.food, found) ? 3 : 0;
      points += most;
      if (most) matched++;
    });
    if (!matched) return { entry, points, matched };
    if (!tag && ` ${entry.name} `.includes(` ${name} `)) points += entry.name === name ? 30 : entry.name.startsWith(name) ? 9 : 6;
    return { entry, points: points + Math.max(-2, Math.min(2, prefer(entry.recipe))), matched };
  });
  const most = Math.max(0, ...scored.map(({ matched }) => matched));
  const fixed = asked.some((word) => word.fixed) ? asked.map((word) => word.fixed ?? word.word).join(' ') : undefined;
  return {
    recipes: most ? scored.filter(({ matched }) => matched === most).sort((a, b) => b.points - a.points).map(({ entry }) => entry.recipe) : [],
    ...(fixed && most ? { fixed } : {}),
    ...(most && most < asked.length ? { close: true } : {}),
  };
};

/** Searches to offer while someone types. Each one finds something. */
export const suggestTerms = (index: Index, text: string, count: number, prefer: (term: Term) => number = () => 0): Term[] => {
  const typed = wordsIn(text);
  if (!typed.length) return [];
  const start = plain(text);
  const look = (words: string[]) => index.terms
    .filter(({ text: term, roots: known }) => {
      const shown = wordsIn(term);
      return words.every((word, i) => shown.some((other) => other.startsWith(word)) || ((i < words.length - 1 || word.length > 3) && known.includes(root(word)))
        // "shrim" finds prawns too
        || (word.length > 2 && [...same].some(([other, main]) => other.startsWith(word) && known.includes(main))));
    })
    .map((term) => {
      const name = plain(term.text);
      const place = name === start ? 6 : name.startsWith(words.join(' ')) ? 4 : wordsIn(term.text)[0].startsWith(words[0]) ? 2 : 0;
      return { term, points: place + Math.log2(term.found.size) * (term.kind !== 'food' ? 1 : term.roots.length > 1 ? 0.3 : 0.6) + (term.kind === 'food' ? 0 : 2) + Math.min(2, prefer(term)) };
    })
    .sort((a, b) => b.points - a.points)
    .slice(0, count)
    .map(({ term }) => term);
  const found = look(typed);
  if (found.length) return found;
  // Fix the spelling and look again
  let changed = false;
  const fixed = typed.map((word, i) => {
    if (index.words.has(root(word))) return word;
    const guess = meant(word, index.words, i === typed.length - 1);
    if (!guess) return word;
    changed = true;
    return plain(index.words.get(guess)!.shown || guess);
  });
  return changed ? look(fixed) : [];
};

/** Other searches that fit these results. */
export const relatedTerms = (index: Index, text: string, results: Recipe[], count: number): Term[] => {
  const asked = new Set(roots(text));
  const top = new Set(results.slice(0, 60).map(({ id }) => String(id)));
  const at = new Set(index.entries.flatMap(({ recipe }, i) => (top.has(String(recipe.id)) ? [i] : [])));
  const chosen: Term[] = [];
  const ranked = index.terms
    .filter((term) => !term.roots.every((word) => asked.has(word)) && term.kind !== 'food')
    .map((term) => ({ term, both: [...term.found].filter((i) => at.has(i)).length }))
    .filter(({ both }) => both >= 2)
    .map(({ term, both }) => ({ term, points: (term.roots.some((word) => asked.has(word)) ? 3 : 0) + (2 * both) / Math.sqrt(term.found.size) / Math.sqrt(at.size) + Math.log2(both) / 3 }))
    .sort((a, b) => b.points - a.points);
  for (const { term } of ranked) {
    if (chosen.length === count) break;
    // "chicken curry" and "curry chicken" are enough alike
    if (!chosen.some((other) => other.roots.every((word) => term.roots.includes(word)) || term.roots.every((word) => other.roots.includes(word)))) chosen.push(term);
  }
  return chosen;
};

/** The most similar recipes: the same words in the name, kind of food, place and ingredients. */
export const similarRecipes = (index: Index, recipe: Recipe, count: number): Recipe[] => {
  const mine = toEntry(recipe);
  const shared = (a: Set<string>, b: Set<string>) => { let both = 0; a.forEach((word) => { if (b.has(word)) both++; }); return both; };
  return index.entries
    .filter((entry) => String(entry.recipe.id) !== String(recipe.id))
    .map((entry) => ({
      entry,
      points: 2 * shared(mine.title, entry.title) + 1.5 * shared(mine.kind, entry.kind) + (6 * shared(mine.food, entry.food)) / (mine.food.size + entry.food.size + 1),
    }))
    .sort((a, b) => b.points - a.points)
    .slice(0, count)
    .map(({ entry }) => entry.recipe);
};

/** Names that fit what's typed: starting with it first, then containing it, then close spellings. */
export const matchNames = <P>(items: P[], text: string, nameOf: (item: P) => string): P[] => {
  const typed = plain(text).replace(/ /g, '');
  if (!typed) return items;
  const place = (item: P) => {
    const words = plain(nameOf(item));
    const name = words.replace(/ /g, '');
    if (name === typed) return 0;
    if (name.startsWith(typed)) return 1;
    if (words.split(' ').some((word) => word.startsWith(typed))) return 2;
    if (name.includes(typed)) return 3;
    return allowed(typed) && name[0] === typed[0] && mistakes(typed, name, allowed(typed)) <= allowed(typed) ? 4 : 9;
  };
  return items.map((item) => ({ item, at: place(item) })).filter(({ at }) => at < 9).sort((a, b) => a.at - b.at).map(({ item }) => item);
};
