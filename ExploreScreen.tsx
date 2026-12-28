import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Cooks from './Cooks';
import SearchRecipe from './SearchRecipe';
import { MoreToCook, RecipeGrid, useRecipeIdeas } from './RecipeGrid';
import { loadShared, Person } from './UserService';
import { fetchRecipeApi } from './recipeApi';
import { useLikes } from './LikesContext';
import { Chip, fullPage, Loading, Notice, screen, T } from './ui';
import { useContentWidth } from './theme';
import { countFilters, Filters, loadCategory, noFilters, servingRanges, toRecipe } from './recipes';
import { CardRecipe, Recipe } from './types';

/** The choices above the grid, and what each one asks Spoonacular for. */
const categories: Record<string, { type?: string; diet?: string }> = {
  All: {},
  Breakfast: { type: 'breakfast' },
  Mains: { type: 'main course' },
  Soups: { type: 'soup' },
  Salads: { type: 'salad' },
  Snacks: { type: 'snack' },
  Desserts: { type: 'dessert' },
  Vegetarian: { diet: 'vegetarian' },
  Vegan: { diet: 'vegan' },
};

/** Search, browse by kind, and see what everyone is sharing. */
const ExploreScreen = () => {
  const navigation = useNavigation<any>();
  const tag = useRoute().params as { search?: string; at?: number } | undefined;
  const { top } = useSafeAreaInsets();
  const { setCounts } = useLikes();
  const ideas = useRecipeIdeas();
  const [shared, setShared] = useState<CardRecipe[] | null>(null);
  const [cooks, setCooks] = useState<Person[]>([]);
  const [sharedFailed, setSharedFailed] = useState(false);
  const [category, setCategory] = useState('All');
  const [text, setText] = useState('');
  const [filters, setFilters] = useState<Filters>(noFilters);
  const [searched, setSearched] = useState(''); // the words behind the results on screen
  const [found, setFound] = useState<Recipe[] | null>(null); // null while loading
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<'browse' | 'category' | 'search'>('browse');
  const latest = useRef(0);
  const sidePanel = useContentWidth() >= 1000;

  const load = useCallback(async () => {
    setSharedFailed(false);
    try {
      const result = await loadShared();
      setShared(result.recipes);
      setCooks(result.cooks.slice(0, 8));
      setCounts(result.recipes);
    } catch (error) {
      console.error('Loading shared recipes failed:', error);
      setSharedFailed(true);
    }
  }, [setCounts]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  /** Shows what a request finds, unless a newer one has started. */
  const show = async (request: Promise<Recipe[]>) => {
    const mine = ++latest.current;
    setFailed(false);
    setFound(null);
    try {
      const recipes = await request;
      if (mine === latest.current) setFound(recipes);
    } catch (error) {
      console.error('Finding recipes failed:', error);
      if (mine === latest.current) setFailed(true);
    }
  };

  const chooseCategory = (name: string) => {
    setCategory(name);
    setText('');
    setFilters(noFilters);
    setMode(name === 'All' ? 'browse' : 'category');
    if (name === 'All') latest.current++;
    else show(loadCategory(categories[name]));
  };

  const search = (words = text) => {
    const query = words.trim();
    if (!query && !countFilters(filters)) {
      chooseCategory('All');
      return;
    }
    const [minServings, maxServings] = servingRanges[filters.servings] ?? [];
    setMode('search');
    setSearched(query);
    show(
      fetchRecipeApi('/recipes/complexSearch', {
        query,
        number: 24,
        addRecipeInformation: true,
        type: filters.mealType,
        diet: filters.diet,
        maxReadyInMinutes: filters.maxMinutes || undefined,
        minServings,
        maxServings,
      }).then((data) => data.results.map(toRecipe))
    );
  };

  useEffect(() => {
    // Someone tapped a tag on a post
    if (!tag?.search) return;
    setText(tag.search);
    search(tag.search);
  }, [tag?.at]);

  // CookMate's own cooks come first in a search too
  const matches = mode === 'search' && searched && !countFilters(filters)
    ? (shared ?? []).filter(({ title, uploaderUsername }) => `${title} ${uploaderUsername}`.toLowerCase().includes(searched.toLowerCase()))
    : [];

  const browse = (
    <>
      {!sidePanel && <Cooks cooks={cooks} />}
      {sharedFailed ? <Notice title="Couldn't load recipes" message="Check your connection and try again." action="Try again" onPress={load} />
        : !shared ? <Loading />
        : shared.length === 0 && <Notice title="Nothing shared yet" message="Be the first to share a recipe with everyone on CookMate." action="Share a recipe" onPress={() => navigation.navigate('UploadRecipeScreen')} />}
      {/* Recipes from Spoonacular fill the page until people have shared plenty */}
      {(shared || sharedFailed) && <RecipeGrid recipes={[...(shared ?? []), ...((shared?.length ?? 0) < 24 ? ideas : [])]} />}
    </>
  );

  const results = (
    <>
      {mode === 'search' && <T v="h2" style={{ marginBottom: 14 }}>{searched ? `Results for "${searched}"` : 'Results'}</T>}
      {failed ? <Notice title={mode === 'search' ? "Search didn't work" : `Couldn't load ${category.toLowerCase()}`} message="Recipes aren't available right now." action="Try again" onPress={() => (mode === 'search' ? search() : chooseCategory(category))} />
        : !found ? <Loading />
        : found.length + matches.length ? <RecipeGrid recipes={[...matches, ...found]} />
        : (
          <>
            <Notice title="No recipes found" message="Try a shorter name or fewer filters." action="Clear search" onPress={() => chooseCategory('All')} />
            <MoreToCook />
          </>
        )}
    </>
  );

  return (
    <View style={screen}>
      <View style={[fullPage, { paddingTop: top + 16, paddingBottom: 12, gap: 12 }]}>
        <View style={{ maxWidth: 640 }}>
          <SearchRecipe
            placeholder="Search recipes"
            text={text} setText={setText}
            filters={filters} setFilters={setFilters}
            onSearch={() => search()}
            onClear={() => chooseCategory('All')}
          />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          role="radiogroup"
          aria-label="Kind of recipe"
          style={{ marginHorizontal: -22, flexGrow: 0 }}
          contentContainerStyle={{ gap: 8, paddingHorizontal: 22 }}
        >
          {Object.keys(categories).map((name) => (
            <Chip key={name} label={name} on={mode !== 'search' && name === category} onPress={() => chooseCategory(name)} />
          ))}
        </ScrollView>
      </View>
      <ScrollView contentContainerStyle={[fullPage, { paddingTop: 4, paddingBottom: 40 }]} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', gap: 40 }}>
          <View style={{ flex: 1, minWidth: 0 }}>{mode === 'browse' ? browse : results}</View>
          {sidePanel && cooks.length > 0 && <View style={{ width: 300 }}><Cooks cooks={cooks} column /></View>}
        </View>
      </ScrollView>
    </View>
  );
};

export default ExploreScreen;
