import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import RecipeCard from './RecipeCard';
import SearchRecipe from './SearchRecipe';
import { fetchRecipeApi } from './recipeApi';
import { useFavorites } from './FavoritesContext';
import { Button, HeartButton, Loading, Notice, Plate, T } from './ui';
import { colors, useWide } from './theme';
import { countFilters, Filters, isUploadedId, noFilters, servingRanges, toRecipe, useRecipeActions } from './recipes';
import { Recipe } from './types';

/** Long names get smaller type so they fit beside the plate. */
const titleSize = (title: string, wide: boolean) => {
  const longest = Math.max(...title.split(/\s+/).map((word) => word.length));
  if (wide) return title.length > 45 ? 46 : title.length > 26 || longest > 12 ? 60 : 80;
  return title.length > 45 || longest > 12 ? 24 : title.length > 24 || longest > 9 ? 29 : 40;
};

const HomeScreen = () => {
  const [pick, setPick] = useState<Recipe | null>(null);
  const [pickFailed, setPickFailed] = useState(false);
  const [suggested, setSuggested] = useState<Recipe[]>([]);
  const [text, setText] = useState('');
  const [filters, setFilters] = useState<Filters>(noFilters);
  const [results, setResults] = useState<Recipe[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const latestSearch = useRef(0);
  const suggestedOnce = useRef(false);
  const { favorites } = useFavorites();
  const { open, toggleSaved, isFavorite } = useRecipeActions();
  const { top } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = useWide();

  const loadPick = async () => {
    setPickFailed(false);
    setPick(null);
    try {
      const data = await fetchRecipeApi('/recipes/random', { number: 1 });
      setPick(toRecipe(data.recipes[0]));
    } catch (error) {
      console.error("Loading today's pick failed:", error);
      setPickFailed(true);
    }
  };

  /** Recipes like one you saved: the same kind of meal, or about the same time to make. */
  const loadSuggested = async () => {
    const liked = favorites[Math.floor(Math.random() * favorites.length)];
    const minutes = Number(liked.readyInMinutes) || 30;
    try {
      const data = await fetchRecipeApi('/recipes/complexSearch', {
        number: 10,
        addRecipeInformation: true,
        ...(liked.mealType && !isUploadedId(liked.id)
          ? { type: liked.mealType.split(',')[0] }
          : { minReadyInMinutes: Math.max(minutes - 10, 1), maxReadyInMinutes: minutes + 10 }),
      });
      const saved = new Set(favorites.map((r) => String(r.id)));
      setSuggested(
        data.results
          .map(toRecipe)
          .filter((r: Recipe) => !saved.has(String(r.id)))
          .sort(() => Math.random() - 0.5)
          .map((r: Recipe) => ({ ...r, reason: 'MealType', favoriteTitle: liked.title }))
      );
    } catch (error) {
      console.error('Loading suggestions failed:', error);
    }
  };

  useEffect(() => { loadPick(); }, []);

  useEffect(() => {
    // Saved recipes arrive a moment after the screen opens
    if (favorites.length === 0 || suggestedOnce.current) return;
    suggestedOnce.current = true;
    loadSuggested();
  }, [favorites]);

  const search = async () => {
    if (!text.trim() && !countFilters(filters)) {
      setResults(null);
      return;
    }
    const thisSearch = ++latestSearch.current;
    setSearching(true);
    setSearchFailed(false);
    setResults([]);
    const [minServings, maxServings] = servingRanges[filters.servings] ?? [];
    try {
      const data = await fetchRecipeApi('/recipes/complexSearch', {
        query: text.trim(),
        number: 10,
        addRecipeInformation: true,
        type: filters.mealType,
        diet: filters.diet,
        maxReadyInMinutes: filters.maxMinutes || undefined,
        minServings,
        maxServings,
      });
      if (thisSearch === latestSearch.current) setResults(data.results.map(toRecipe));
    } catch (error) {
      console.error('Search failed:', error);
      if (thisSearch === latestSearch.current) setSearchFailed(true);
    } finally {
      if (thisSearch === latestSearch.current) setSearching(false);
    }
  };

  const clearSearch = () => {
    latestSearch.current++;
    setFilters(noFilters);
    setResults(null);
    setSearching(false);
  };

  const plate = wide ? Math.min(width * 0.42, 620) : Math.min(width * 0.8, 340);
  const gutter = wide ? 48 : 22;
  const size = pick ? titleSize(pick.title, wide) : 0;

  return (
    <ScrollView style={{ backgroundColor: colors.white }} contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <View style={[styles.hero, { paddingTop: top + (wide ? 34 : 22), paddingHorizontal: gutter }]}>
        {results === null && pick && (
          <Plate
            uri={pick.image}
            size={plate}
            style={wide ? { position: 'absolute', right: 28, top: -50 } : { position: 'absolute', right: -plate * 0.34, top: top + 92 }}
          />
        )}
        <View style={wide ? styles.top : undefined}>
          {wide && <T v="h1" color={colors.white}>CookMate</T>}
          <View style={wide && { flex: 1 }}>
            <SearchRecipe
              placeholder="Search recipes"
              text={text}
              setText={setText}
              filters={filters}
              setFilters={setFilters}
              onSearch={search}
              onClear={clearSearch}
              fieldColor={colors.white}
            />
          </View>
        </View>

        {results === null && (
          <View style={[styles.pick, { minHeight: wide ? 380 : 340, width: pick ? (wide ? '50%' : '60%') : '100%' }]}>
            {pick ? (
              <>
                <T v="h1" color={colors.white} style={{ fontSize: size, lineHeight: size * 0.98, letterSpacing: -size / 50 }}>
                  {pick.title}
                </T>
                <T v="strong" color={colors.white} style={{ marginTop: 12, marginBottom: 16 }}>
                  Today's pick{pick.readyInMinutes ? `${wide ? ', ready in ' : '\n'}${pick.readyInMinutes} min` : ''}
                </T>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Button label="Cook this" kind="onColor" onPress={() => open(pick)} />
                  <HeartButton on={isFavorite(pick.id)} background={colors.white} onPress={() => toggleSaved(pick)} />
                </View>
              </>
            ) : pickFailed ? (
              <>
                <T v="h2" color={colors.white}>Couldn't load today's pick</T>
                <T color={colors.white} style={{ marginTop: 4, marginBottom: 16 }}>Recipes aren't available right now. Try again in a minute.</T>
                <Button label="Try again" kind="onColor" onPress={loadPick} style={{ alignSelf: 'flex-start' }} />
              </>
            ) : (
              <Loading color={colors.white} />
            )}
          </View>
        )}
      </View>

      <View style={{ paddingHorizontal: gutter, paddingTop: 22 }}>
        {results !== null ? (
          <>
            <T v="h2">{text.trim() ? `Results for "${text.trim()}"` : 'Results'}</T>
            {searching ? <Loading /> : searchFailed ? (
              <Notice title="Search didn't work" message="Recipes aren't available right now." action="Try again" onPress={search} />
            ) : results.length === 0 ? (
              <Notice title="No recipes found" message="Try a shorter name or fewer filters." action="Clear search" onPress={() => { setText(''); clearSearch(); }} />
            ) : (
              <RecipeGrid recipes={results} wide={wide} />
            )}
          </>
        ) : suggested.length > 0 ? (
          <>
            <T v="h2">Because you liked {suggested[0].favoriteTitle}</T>
            <RecipeGrid
              recipes={suggested.slice(0, wide ? 6 : 4)}
              wide={wide}
              // A saved suggestion makes room for the next one
              onSaved={(id) => setSuggested((prev) => prev.filter((r) => r.id !== id))}
            />
          </>
        ) : favorites.length === 0 ? (
          <Notice title="Suggestions start with your favorites" message="Save a recipe you like with the heart, and we'll suggest more like it here." />
        ) : null}
      </View>
    </ScrollView>
  );
};

const RecipeGrid = ({ recipes, wide, onSaved }: { recipes: Recipe[]; wide: boolean; onSaved?: (id: Recipe['id']) => void }) => {
  const columns = useWindowDimensions().width >= 1300 ? 3 : 2;
  return (
    <View style={[styles.grid, wide && { flexDirection: 'row', flexWrap: 'wrap' }]}>
      {recipes.map((recipe) => (
        <View key={recipe.id} style={wide && { width: `${100 / columns}%`, paddingRight: 32 }}>
          <RecipeCard recipe={recipe} onSaved={() => onSaved?.(recipe.id)} />
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  hero: { overflow: 'hidden', backgroundColor: colors.beet, paddingBottom: 26 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 28, width: '54%', maxWidth: 720 },
  pick: { justifyContent: 'flex-end' },
  grid: { marginTop: 6 },
});

export default HomeScreen;
