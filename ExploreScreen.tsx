import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Cooks from './Cooks';
import Spotlight from './Spotlight';
import SearchRecipe from './SearchRecipe';
import { MoreToCook, RecipeGrid } from './RecipeGrid';
import { useBlocked } from './blocks';
import { loadShared, Person } from './UserService';
import { useLikes } from './LikesContext';
import { Chip, fullPage, Loading, Notice, screen, T } from './ui';
import { useContentWidth } from './theme';
import { countFilters, Filters, getRecipeIdeas, loadCategory, matchesFilters, noFilters, searchRecipes } from './recipes';
import { CardRecipe, Recipe } from './types';

/** The choices above the grid, and which recipes each one shows. */
const categories: Record<string, Partial<Pick<Recipe, 'category' | 'mealType'>>> = {
  All: {},
  Breakfast: { category: 'Breakfast' },
  Chicken: { category: 'Chicken' },
  Beef: { category: 'Beef' },
  Pork: { category: 'Pork' },
  Lamb: { category: 'Lamb' },
  Seafood: { category: 'Seafood' },
  Pasta: { category: 'Pasta' },
  Vegetarian: { category: 'Vegetarian' },
  Vegan: { category: 'Vegan' },
  Soups: { mealType: 'soup' },
  Salads: { mealType: 'salad' },
  Sides: { category: 'Side' },
  Starters: { category: 'Starter' },
  Desserts: { category: 'Dessert' },
};
const pageOf = 36;

/** Search, browse by kind, and see what everyone is sharing. */
const ExploreScreen = () => {
  const navigation = useNavigation<any>();
  const tag = useRoute().params as { search?: string; at?: number } | undefined;
  const { top } = useSafeAreaInsets();
  const { setCounts } = useLikes();
  const [ideas, setIdeas] = useState<Recipe[]>([]);
  const [shown, setShown] = useState(pageOf); // grows as you scroll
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

  useEffect(() => {
    getRecipeIdeas(0, Infinity).then(setIdeas).catch((error) => console.error('Loading recipe ideas failed:', error));
  }, []);

  /** Shows what a request finds, unless a newer one has started. */
  const show = async (request: Promise<Recipe[]>) => {
    const mine = ++latest.current;
    setFailed(false);
    setFound(null);
    setShown(pageOf);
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
    setShown(pageOf);
    if (name === 'All') latest.current++;
    else show(loadCategory(categories[name]));
  };

  const search = (words = text) => {
    const query = words.trim();
    if (!query && !countFilters(filters)) {
      chooseCategory('All');
      return;
    }
    setMode('search');
    setSearched(query);
    show(searchRecipes(query, filters));
  };

  useEffect(() => {
    // Someone tapped a tag on a post
    if (!tag?.search) return;
    setText(tag.search);
    search(tag.search);
  }, [tag?.at]);

  const blocked = useBlocked();
  // CookMate's own cooks come first in a search too
  const matches = mode === 'search'
    ? (shared ?? []).filter((recipe) => !blocked.has(recipe.uploaderId!) && `${recipe.title} ${recipe.uploaderUsername}`.toLowerCase().includes(searched.toLowerCase()) && matchesFilters(recipe, filters))
    : [];

  const picks = useMemo(() => ideas.filter(({ image }) => image).slice(0, 5), [ideas]);

  const browse = (
    <>
      {picks.length > 0 && <Spotlight recipes={picks} />}
      {!sidePanel && <Cooks cooks={cooks} />}
      {sharedFailed ? <Notice title="Couldn't load recipes" message="Check your connection and try again." action="Try again" onPress={load} />
        : !shared ? <Loading />
        : shared.length === 0 && <Notice title="Nothing uploaded yet" message="Be the first to upload a recipe for everyone on CookMate." action="Upload a recipe" onPress={() => navigation.navigate('UploadRecipeScreen')} />}
      {/* CookMate's own recipes come after everything people have shared */}
      {(shared || sharedFailed) && <RecipeGrid recipes={[...(shared ?? []), ...ideas.filter((recipe) => !picks.includes(recipe))].slice(0, shown)} />}
    </>
  );

  const results = (
    <>
      {mode === 'search' && <T v="h2" style={{ marginBottom: 14 }}>{searched ? `Results for "${searched}"` : 'Results'}</T>}
      {failed ? <Notice title={mode === 'search' ? "Search didn't work" : `Couldn't load ${category.toLowerCase()}`} message="Recipes aren't available right now." action="Try again" onPress={() => (mode === 'search' ? search() : chooseCategory(category))} />
        : !found ? <Loading />
        : found.length + matches.length ? <RecipeGrid recipes={[...matches, ...found].slice(0, shown)} />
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
      <ScrollView
        contentContainerStyle={[fullPage, { paddingTop: 4, paddingBottom: 40 }]}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={100}
        onScroll={({ nativeEvent: { contentOffset, layoutMeasurement, contentSize } }) => {
          // Add more before reaching the end
          const total = mode === 'browse' ? (shared?.length ?? 0) + ideas.length : matches.length + (found?.length ?? 0);
          if (shown < total && contentOffset.y + layoutMeasurement.height * 2 > contentSize.height) setShown(shown + pageOf);
        }}
      >
        <View style={{ flexDirection: 'row', gap: 40 }}>
          <View style={{ flex: 1, minWidth: 0 }}>{mode === 'browse' ? browse : results}</View>
          {sidePanel && cooks.length > 0 && <View style={{ width: 300 }}><Cooks cooks={cooks} column /></View>}
        </View>
      </ScrollView>
    </View>
  );
};

export default ExploreScreen;
