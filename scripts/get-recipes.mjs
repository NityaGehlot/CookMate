// Downloads TheMealDB's recipes into data/recipes.json, which the app reads instead of calling an API,
// and the names of the ingredients they use into data/ingredients.json, for suggestions while typing.
// Run it now and then to pick up new recipes:  node scripts/get-recipes.mjs
// Uses their free development key unless THEMEALDB_KEY is set. Never commit a private key.
import { writeFile } from 'node:fs/promises';

const API = `https://www.themealdb.com/api/json/v1/${process.env.THEMEALDB_KEY || '1'}`;
const clean = (text) => (text || '').replace(/\s+/g, ' ').trim();

/** Their steps mix real steps with lines like "step 1", "2." and checkbox symbols. */
const toSteps = (instructions) => {
  const lines = (instructions || '')
    .split(/[\r\n]+/)
    .map((line) => clean(line.replace(/[▢\u200b]/g, '')).replace(/^(step\s*)?\d+\s*[.):-]\s+/i, ''))
    .filter((line) => line && !/^(step\s*)?\d+\s*[.):]?$/i.test(line) && !/^(instructions|directions|method):?$/i.test(line));
  // A few recipes are one long paragraph
  return lines.length === 1 && lines[0].length > 300 ? lines[0].split(/(?<=[a-z)][.!])\s+(?=[A-Z])/) : lines;
};

const toRecipe = (meal) => {
  const ingredients = [];
  for (let n = 1; n <= 20; n++) {
    const name = clean(meal[`strIngredient${n}`]);
    if (name) ingredients.push(clean(`${meal[`strMeasure${n}`] || ''} ${name}`));
  }
  const video = (meal.strYoutube || '').match(/youtube\.com\/watch\?v=([\w-]{11})/)?.[1];
  const source = /^https?:\/\//.test(meal.strSource || '') ? meal.strSource.trim() : '';
  return {
    id: `m${meal.idMeal}`,
    title: clean(meal.strMeal),
    image: meal.strMealThumb || '',
    category: clean(meal.strCategory),
    area: clean(meal.strArea || meal.strCountry),
    ingredients: ingredients.join('\n'),
    instructions: toSteps(meal.strInstructions).join('\n'),
    ...(video ? { video } : {}),
    ...(source ? { source } : {}),
  };
};

const meals = new Map();
for (const letter of 'abcdefghijklmnopqrstuvwxyz0123456789') {
  const response = await fetch(`${API}/search.php?f=${letter}`);
  if (!response.ok) throw new Error(`TheMealDB answered ${response.status} for "${letter}"`);
  const { meals: found } = await response.json();
  if (Array.isArray(found)) found.forEach((meal) => meals.set(meal.idMeal, toRecipe(meal)));
  await new Promise((resolve) => setTimeout(resolve, 500)); // Go easy on their server
}

const recipes = [...meals.values()]
  // A few entries are tests or unfinished
  .filter((recipe) => recipe.title && recipe.image && recipe.ingredients && recipe.instructions.length >= 40)
  .sort((a, b) => a.id.localeCompare(b.id));
if (recipes.length < 500) throw new Error(`Only found ${recipes.length} recipes, so the old file was kept`);
await writeFile(new URL('../data/recipes.json', import.meta.url), `[\n${recipes.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`);
console.log(`Saved ${recipes.length} recipes`);

const plain = (text) => ` ${text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `;
const lists = recipes.map((recipe) => plain(recipe.ingredients.replaceAll('\n', ' , ')));
const response = await fetch(`${API}/list.php?i=list`);
if (!response.ok) throw new Error(`TheMealDB answered ${response.status} for its ingredients`);
const names = new Map(); // without the s on the end, so "Egg" and "Eggs" are one
for (const { strIngredient } of (await response.json()).meals) {
  const name = clean(strIngredient).toLowerCase();
  if (/,|\b(chopped|minced|beaten|diced|sliced|grated|shredded|crushed|freshly|ground|dried|free-range|all purpose)\b/.test(name)) continue;
  const uses = lists.filter((list) => list.includes(plain(name))).length;
  const key = plain(name).trim().replace(/(o)es$|s$/, '$1');
  if (uses >= 3 && uses > (names.get(key)?.uses ?? 0)) names.set(key, { name, uses });
}
const ingredients = [...names.values()].sort((a, b) => b.uses - a.uses).map(({ name }) => name);
await writeFile(new URL('../data/ingredients.json', import.meta.url), `${JSON.stringify(ingredients)}\n`);
console.log(`Saved ${ingredients.length} ingredients`);
