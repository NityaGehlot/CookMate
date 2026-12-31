import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Cooks from './Cooks';
import { useMemory } from './device';
import { getIngredientNames, getLibrary, getLibraryIndex } from './library';
import { findRecipes, Found, Index, makeIndex, matchNames, relatedTerms } from './matching';
import { arrangeFeed, useTaste } from './taste';
import { useSearchBox } from './useSearchBox';
import { MoreToCook, RecipeGrid } from './RecipeGrid';
import { useBlocked } from './blocks';
import { followerText, loadShared, Person } from './UserService';
import { useLikes } from './LikesContext';
import { Chip, fullPage, Loading, Notice, Pill, screen, Segments, T, UserRow } from './ui';
import { colors, useContentWidth, useWide } from './theme';
import { countFilters, Filters, loadCategory, matchesFilters, noFilters } from './recipes';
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
  const tag = useRoute().params as { search?: string; /** Only recipes of this kind. */ tag?: boolean; typing?: boolean; at?: number } | undefined;
  const { top } = useSafeAreaInsets();
  const { setCounts } = useLikes();
  const [library, setLibrary] = useState<Recipe[]>([]);
  const [grid, setGrid] = useState<CardRecipe[]>([]); // everything to browse, in order
  const [index, setIndex] = useState<Index | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [shown, setShown] = useState(pageOf); // grows as you scroll
  const [shared, setShared] = useState<CardRecipe[] | null>(null);
  const [cooks, setCooks] = useState<Person[]>([]);
  const [sharedFailed, setSharedFailed] = useState(false);
  const [category, setCategory] = useState('All');
  const [text, setText] = useState('');
  const [filters, setFilters] = useState<Filters>(noFilters);
  const [searched, setSearched] = useState({ words: '', tag: false }); // what's behind the results on screen
  const [found, setFound] = useState<Found | null>(null); // null while loading
  const [related, setRelated] = useState<string[]>([]);
  const [results, setResults] = useState<'recipes' | 'cooks'>('recipes');
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<'browse' | 'category' | 'search'>('browse');
  const latest = useRef(0);
  const taste = useTaste();
  const { hidden } = useMemory();
  const blocked = useBlocked();
  const wide = useWide();
  const sidePanel = useContentWidth() >= 1000;

  const load = useCallback(async () => {
    setSharedFailed(false);
    try {
      const result = await loadShared();
      setShared(result.recipes);
      setCooks(result.cooks.slice(0, 8));
      setPeople(result.people);
      setCounts(result.recipes);
    } catch (error) {
      console.error('Loading shared recipes failed:', error);
      setSharedFailed(true);
    }
  }, [setCounts]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  useEffect(() => {
    getLibrary().then(setLibrary).catch((error) => console.error('Loading recipes failed:', error));
  }, []);

  // Everything people uploaded, to notice when it's changed and not just loaded again
  const uploads = shared?.map(({ id, uploaderId, title }) => `${uploaderId} ${id} ${title}`).join() ?? '';

  // Stays put while you look around, so going back to it doesn't shuffle everything
  useEffect(() => {
    if (shared || sharedFailed) setGrid(arrangeFeed({ shared: shared ?? [], library, taste, seen: [] }));
  }, [library, uploads, shared === null, sharedFailed]);

  const withUploads = useRef<{ uploads: string; index: Promise<Index> } | null>(null);
  /** CookMate's own recipes and everyone's uploads, ready to search. */
  const getIndex = useCallback((): Promise<Index> => {
    if (!shared?.length) return getLibraryIndex();
    if (withUploads.current?.uploads !== uploads) {
      const made = Promise.all([getLibrary(), getIngredientNames()]).then(([recipes, names]) => makeIndex([...shared, ...recipes], names));
      made.catch(() => { withUploads.current = null; });
      withUploads.current = { uploads, index: made };
    }
    return withUploads.current!.index;
  }, [uploads]);
  const prepare = useCallback(() => {
    getIndex().then(setIndex).catch((error) => console.error('Getting search ready failed:', error));
  }, [getIndex]);

  /** Shows what a request finds, unless a newer one has started. */
  const show = async (request: Promise<Found>, words = '', tag = false, again = false) => {
    const mine = ++latest.current;
    setFailed(false);
    if (!again) {
      setFound(null);
      setRelated([]);
      setShown(pageOf);
    }
    try {
      const next = await request;
      if (mine !== latest.current) return;
      setFound(next);
      if (words && next.recipes.length) {
        const all = await getIndex();
        if (mine === latest.current) setRelated(relatedTerms(all, next.fixed ?? words, next.recipes, 8).map((term) => term.text));
      } else if (words && !tag && matchNames(people, words, ({ username }) => username).length) setResults('cooks');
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
    else show(loadCategory(categories[name]).then((recipes) => ({ recipes })));
  };

  const search = (words: string, tag = false, /** The same search, with new recipes to look through. */ again = false) => {
    const query = words.trim();
    if (!query && !countFilters(filters)) {
      chooseCategory('All');
      return;
    }
    setMode('search');
    setSearched({ words: query, tag });
    if (!again) setResults('recipes');
    show(getIndex().then((all) => {
      const next = findRecipes(all, query, { prefer: (recipe) => taste.score(recipe) + (recipe.uploaderId ? 1 : 0), tag });
      return { ...next, recipes: next.recipes.filter((recipe) => matchesFilters(recipe, filters)) };
    }), query, tag, again);
  };
  // Uploads can arrive after someone has already searched
  useEffect(() => { if (mode === 'search') search(searched.words, searched.tag, true); }, [uploads]);
  const searchFor = (words: string) => { setText(words); search(words); };

  const { box, panel, open: typing, close, start } = useSearchBox({
    text, setText, filters, setFilters, index, taste,
    people: people.filter(({ uid }) => !blocked.has(uid)),
    onSearch: (words) => search(words), onOpen: prepare, onClear: () => chooseCategory('All'),
  });
  // Someone shared something new while the box was open
  useEffect(() => { if (typing) prepare(); }, [prepare]);

  useEffect(() => {
    if (tag?.typing) start();
    // Someone tapped a tag on a post
    if (!tag?.search) return;
    setText(tag.search);
    search(tag.search, tag.tag);
  }, [tag?.at]);

  const allowed = (recipe: CardRecipe) => !recipe.uploaderId || !blocked.has(recipe.uploaderId);
  const recipes = (found?.recipes ?? []).filter(allowed);
  const toBrowse = grid.filter((recipe) => allowed(recipe) && !hidden.includes(String(recipe.id)));
  const cooksFound = mode === 'search' && searched.words && !searched.tag
    ? matchNames(people.filter(({ uid }) => !blocked.has(uid)), searched.words, ({ username }) => username) : [];

  const browse = (
    <>
      {!sidePanel && <Cooks cooks={cooks} />}
      {sharedFailed ? <Notice title="Couldn't load recipes" message="Check your connection and try again." action="Try again" onPress={load} />
        : !shared ? <Loading />
        : shared.length === 0 && <Notice title="Nothing uploaded yet" message="Be the first to upload a recipe for everyone on CookMate." action="Upload a recipe" onPress={() => navigation.navigate('UploadRecipeScreen')} />}
      {(shared || sharedFailed) && <RecipeGrid recipes={toBrowse.slice(0, shown)} />}
    </>
  );

  const { words } = searched;
  const heading = mode === 'search' && (
    <View style={{ marginBottom: 16, gap: 4 }}>
      <T v="h2">{searched.tag ? `#${words.replace(/\s+/g, '')}` : found?.fixed ? `Showing results for "${found.fixed}"` : words ? `Results for "${words}"` : 'Results'}</T>
      {searched.tag && found && <T color={colors.mute}>{recipes.length === 1 ? '1 recipe' : `${recipes.length} recipes`}</T>}
      {found?.fixed && <T color={colors.mute}>Nothing matched "{words}", so we checked the spelling.</T>}
      {found?.close && recipes.length > 0 && <T color={colors.mute}>No recipe matches every word, so these match some of them.</T>}
      {cooksFound.length > 0 && (
        <View style={{ maxWidth: 420, marginTop: 8 }}>
          <Segments value={results} onChange={setResults} options={[{ key: 'recipes', label: 'Recipes' }, { key: 'cooks', label: `Cooks (${cooksFound.length})` }]} />
        </View>
      )}
    </View>
  );
  const showCooks = mode === 'search' && results === 'cooks' && cooksFound.length > 0;

  const answers = (
    <>
      {heading}
      {showCooks ? cooksFound.map((cook) => (
        <UserRow key={cook.uid} uid={cook.uid} name={cook.username} detail={cook.reason ?? followerText(cook.followersCount)} onPress={() => navigation.navigate('UserProfile', { userId: cook.uid })} />
      )) : (
        <>
          {mode === 'search' && related.length > 0 && (
            <View role="region" aria-label="Related searches" style={{ marginBottom: 20 }}>
              <T v="strong" color={colors.mute} style={{ marginBottom: 8 }}>Related searches</T>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {related.map((term) => <Pill key={term} icon="search" label={term} name={`Search for ${term}`} onPress={() => searchFor(term)} />)}
              </ScrollView>
            </View>
          )}
          {failed ? <Notice title={mode === 'search' ? "Search didn't work" : `Couldn't load ${category.toLowerCase()}`} message="Recipes aren't available right now." action="Try again" onPress={() => (mode === 'search' ? search(words, searched.tag) : chooseCategory(category))} />
            : !found ? <Loading />
            : recipes.length ? <RecipeGrid recipes={recipes.slice(0, shown)} />
            : (
              <>
                <Notice title="No recipes found" message="Try a shorter name or fewer filters." action="Clear search" onPress={() => chooseCategory('All')} />
                <MoreToCook />
              </>
            )}
        </>
      )}
    </>
  );

  const replaced = typing && !wide; // phones show suggestions instead of the page
  return (
    <View style={screen}>
      <View style={[fullPage, { paddingTop: top + 16, paddingBottom: 12, gap: 12, zIndex: 2, pointerEvents: 'box-none' }]}>
        <View style={{ maxWidth: 640, zIndex: 2 }}>
          {box}
          {wide && panel}
        </View>
        {!replaced && <ScrollView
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
        </ScrollView>}
      </View>
      {wide && typing && <Pressable accessibilityLabel="Close suggestions" tabIndex={-1} onPress={close} style={[StyleSheet.absoluteFill, { zIndex: 1, cursor: 'auto' as any }]} />}
      {replaced && <View style={{ flex: 1 }}>{panel}</View>}
      <ScrollView
        style={replaced && { display: 'none' }}
        contentContainerStyle={[fullPage, { paddingTop: 4, paddingBottom: 40 }]}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={100}
        onScroll={({ nativeEvent: { contentOffset, layoutMeasurement, contentSize } }) => {
          // Add more before reaching the end
          const total = mode === 'browse' ? toBrowse.length : recipes.length;
          if (shown < total && contentOffset.y + layoutMeasurement.height * 2 > contentSize.height) setShown(shown + pageOf);
        }}
      >
        <View style={{ flexDirection: 'row', gap: 40 }}>
          <View style={{ flex: 1, minWidth: 0 }}>{mode === 'browse' ? browse : answers}</View>
          {sidePanel && cooks.length > 0 && <View style={{ width: 300 }}><Cooks cooks={cooks} column /></View>}
        </View>
      </ScrollView>
    </View>
  );
};

export default ExploreScreen;
