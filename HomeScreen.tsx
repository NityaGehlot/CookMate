import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Comments, { CommentSheet, useComments } from './Comments';
import Cooks from './Cooks';
import FeedPost from './FeedPost';
import Ingredients from './Ingredients';
import Steps from './Steps';
import { showDialog } from './Dialog';
import { Button, IconButton, Loading, Notice, Segments, T } from './ui';
import { colors, fonts, useContentWidth, useWide, radius } from './theme';
import { auth } from './firebase';
import { useFavorites } from './FavoritesContext';
import { useLikes } from './LikesContext';
import { getRecipeIdeas, getSuggestions, recipeKey, toIngredients, toSteps } from './recipes';
import { useSlide } from './motion';
import { useBlocked } from './blocks';
import { loadShared, Person, setFollowing } from './UserService';
import { CardRecipe } from './types';

type Tab = 'forYou' | 'following';

/** Adds recipes after the ones already seen, alternating them with what was coming up. */
const mixIn = (feed: CardRecipe[], incoming: CardRecipe[], seen: number) => {
  const known = new Set(feed.map(recipeKey));
  const fresh = incoming.filter((recipe) => !known.has(recipeKey(recipe)));
  const upNext = feed.slice(seen);
  const mixed: CardRecipe[] = [];
  for (let i = 0; i < Math.max(upNext.length, fresh.length); i++) {
    if (fresh[i]) mixed.push(fresh[i]);
    if (upNext[i]) mixed.push(upNext[i]);
  }
  return [...feed.slice(0, seen), ...mixed];
};

/** The feed: one recipe at a time, from cooks on CookMate and from its own recipe file. */
const HomeScreen = () => {
  const navigation = useNavigation<any>();
  const focused = useIsFocused();
  const { top } = useSafeAreaInsets();
  const { favorites } = useFavorites();
  const { setCounts, loadCount } = useLikes();
  const [tab, setTab] = useState<Tab>('forYou');
  const [forYou, setForYou] = useState<CardRecipe[]>([]);
  const [shared, setShared] = useState<CardRecipe[] | null>(null);
  const [cooks, setCooks] = useState<Person[]>([]);
  const [followed, setFollowed] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [height, setHeight] = useState(0);
  const [active, setActive] = useState(0);
  const [panel, setPanel] = useState<'recipe' | 'comments'>('recipe');
  const [commentsOpen, setCommentsOpen] = useState(false);
  const list = useRef<ScrollView>(null);
  const seen = useRef(0); // how many For You posts must stay where they are
  const nextIdea = useRef(24); // how far through CookMate's own recipes the feed is
  const suggestedOnce = useRef(false);

  const computer = useWide();
  const contentWidth = useContentWidth();
  const sidePanel = contentWidth >= 1040;
  const feedWidth = contentWidth - (sidePanel ? 384 : 0);
  const postWidth = computer ? Math.min((height - 32) * 0.62, feedWidth - 220, 600) : contentWidth;

  const [tabCenters, setTabCenters] = useState<Partial<Record<Tab, number>>>({});
  const blocked = useBlocked();
  const feed = (tab === 'forYou' ? forYou : (shared ?? []).filter(({ uploaderId }) => followed.includes(uploaderId!)))
    .filter(({ uploaderId }) => !uploaderId || !blocked.has(uploaderId));
  // Blocking someone can leave fewer posts than where you'd scrolled to
  useEffect(() => { if (feed.length && active >= feed.length) setActive(feed.length - 1); }, [active, feed.length]);
  const recipe = feed[active] as CardRecipe | undefined;

  const add = useCallback((recipes: CardRecipe[]) => setForYou((prev) => mixIn(prev, recipes, prev.length ? seen.current + 1 : 0)), []);

  const load = useCallback(async () => {
    setLoading(true);
    await Promise.all([
      loadShared().then((found) => {
        setShared(found.recipes);
        setCooks(found.cooks);
        setFollowed(found.following);
        setCounts(found.recipes);
        add(found.recipes);
      }).catch((error) => {
        console.error('Loading shared recipes failed:', error);
        setShared([]);
      }),
      getRecipeIdeas().then(add).catch((error) => console.error('Loading recipe ideas failed:', error)),
    ]);
    setLoading(false);
  }, [add, setCounts]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    // Saved recipes arrive a moment after the screen opens
    if (!favorites.length || suggestedOnce.current) return;
    suggestedOnce.current = true;
    getSuggestions(favorites).then(add).catch((error) => console.error('Loading suggestions failed:', error));
  }, [favorites, add]);

  useEffect(() => {
    if (tab !== 'forYou') return;
    seen.current = active;
    if (loading || !forYou.length || active < forYou.length - 4) return;
    nextIdea.current += 24;
    getRecipeIdeas(nextIdea.current - 24)
      .then((found) => setForYou((prev) => mixIn(prev, found, prev.length)))
      .catch((error) => console.error('Loading more recipes failed:', error));
  }, [active, tab, forYou.length, loading]);

  useEffect(() => { if (recipe) loadCount(recipe); }, [recipe && recipeKey(recipe), loadCount]);

  const goTo = useCallback((index: number, animated = true) => {
    if (index >= 0 && index < feed.length) list.current?.scrollTo({ y: index * height, animated });
  }, [feed.length, height]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !focused) return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest('input, textarea, [role="dialog"]')) return;
      const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
      if (!step) return;
      event.preventDefault();
      goTo(active + step);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focused, active, goTo]);

  const changeTab = (next: Tab) => {
    setTab(next);
    setActive(0);
    list.current?.scrollTo({ y: 0, animated: false });
  };

  const follow = async (cook: string, name = 'this cook') => {
    setFollowed((prev) => [...prev, cook]);
    try {
      await setFollowing(cook, true);
    } catch (error) {
      console.error('Following failed:', error);
      setFollowed((prev) => prev.filter((id) => id !== cook));
      showDialog({ title: `Couldn't follow ${name}`, message: 'Check your connection and try again.' });
    }
  };

  const waiting = tab === 'forYou' ? loading : !shared;
  const onPhoto = feed.length > 0;

  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: computer ? colors.white : colors.ink }}>
      <View style={{ flex: 1, minWidth: 0 }} onLayout={(event) => setHeight(Math.round(event.nativeEvent.layout.height))}>
        {height > 0 && feed.length > 0 && (
          <ScrollView
            key={tab}
            ref={list}
            pagingEnabled
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={50}
            onScroll={(event) => setActive(Math.max(0, Math.min(feed.length - 1, Math.round(event.nativeEvent.contentOffset.y / height))))}
          >
            {feed.map((item, index) => (
              <View key={recipeKey(item)} style={{ height }} aria-hidden={index !== active}>
                {Math.abs(index - active) <= 2 && (
                  <FeedPost
                    recipe={item}
                    width={postWidth}
                    height={height}
                    beside={computer}
                    active={index === active}
                    onComment={() => (sidePanel ? setPanel('comments') : setCommentsOpen(true))}
                    following={followed.includes(item.uploaderId ?? '')}
                    onFollow={() => follow(item.uploaderId!, item.uploaderUsername)}
                  />
                )}
              </View>
            ))}
          </ScrollView>
        )}

        {feed.length === 0 && (
          <ScrollView contentContainerStyle={[styles.empty, { paddingTop: top + 90 }]}>
            {waiting ? <Loading color={computer ? colors.wine : colors.white} /> : (
              <View style={styles.emptyCard}>
                {tab === 'following' ? (
                  <>
                    <Notice title="Nothing here yet" message="Follow some cooks, and the recipes they upload show up here." action="Find people" onPress={() => navigation.navigate('SearchUserScreen')} />
                    <Cooks cooks={cooks.slice(0, 5)} column onChange={(id, on) => setFollowed((prev) => (on ? [...prev, id] : prev.filter((other) => other !== id)))} />
                  </>
                ) : <Notice title="Couldn't load your feed" message="Recipes aren't available right now. Try again in a minute." action="Try again" onPress={load} />}
              </View>
            )}
          </ScrollView>
        )}

        <View style={[styles.tabs, { top: top + (computer ? 28 : 12), pointerEvents: 'box-none' }]}>
          <View role="tablist" style={{ flexDirection: 'row', gap: 22 }}>
            {([['following', 'Following'], ['forYou', 'For You']] as [Tab, string][]).map(([key, label]) => {
              const color = onPhoto || !computer ? colors.white : colors.ink;
              return (
                <Pressable
                  key={key} role="tab" aria-selected={tab === key} onPress={() => changeTab(key)} style={styles.tab}
                  onLayout={({ nativeEvent: { layout } }) => setTabCenters((prev) => ({ ...prev, [key]: layout.x + layout.width / 2 }))}
                >
                  <T color={color} style={{ fontFamily: fonts.title, fontSize: 18, opacity: tab === key ? 1 : 0.75 }}>{label}</T>
                </Pressable>
              );
            })}
            {tabCenters[tab] !== undefined && <Underline at={tabCenters[tab]!} />}
          </View>
          {!computer && (
            <View style={styles.search}><IconButton icon="search" label="Search recipes" color={colors.white} onPress={() => navigation.navigate('Explore')} /></View>
          )}
        </View>

        {computer && feed.length > 0 && (
          <View style={styles.arrows}>
            <Button label="" kind="quiet" icon="chevron-up" name="Previous recipe" disabled={active === 0} onPress={() => goTo(active - 1)} style={styles.arrow} />
            <Button label="" kind="quiet" icon="chevron-down" name="Next recipe" disabled={active >= feed.length - 1} onPress={() => goTo(active + 1)} style={styles.arrow} />
          </View>
        )}
      </View>

      {recipe && <FeedComments key={recipeKey(recipe)} recipe={recipe} sidePanel={sidePanel} panel={panel} setPanel={setPanel} open={commentsOpen} onClose={() => setCommentsOpen(false)} />}
    </View>
  );
};

/** The line under the chosen tab. It slides across when you switch. */
const Underline = ({ at }: { at: number }) => <Animated.View style={[styles.underline, { transform: [{ translateX: useSlide(at - 14) }] }]} />;

type FeedCommentsProps = {
  recipe: CardRecipe; sidePanel: boolean; panel: 'recipe' | 'comments'; setPanel: (panel: 'recipe' | 'comments') => void; open: boolean; onClose: () => void;
};

/** The recipe on screen: beside the feed on computers, or its comments sliding up on phones. */
const FeedComments = ({ recipe, sidePanel, panel, setPanel, open, onClose }: FeedCommentsProps) => {
  const comments = useComments(recipe.id);
  const props = { ...comments, recipeId: recipe.id, isMine: recipe.uploaderId === auth.currentUser?.uid, onClose };
  const ingredients = toIngredients(recipe);
  if (!sidePanel) return <CommentSheet visible={open} {...props} />;
  const count = comments.comments?.length;
  return (
    <View style={styles.panel} role="complementary" aria-label="About this recipe">
      <View style={{ padding: 16, paddingBottom: 4 }}>
        <Segments value={panel} onChange={setPanel} options={[{ key: 'recipe', label: 'Recipe' }, { key: 'comments', label: count ? `Comments (${count})` : 'Comments' }]} />
      </View>
      {panel === 'comments' ? <Comments {...props} embedded /> : (
        <ScrollView contentContainerStyle={{ padding: 20 }}>
          <T v="h2" style={{ marginBottom: 10 }}>{recipe.title}</T>
          {ingredients.length ? (
            <>
              <Ingredients ingredients={ingredients} stretch />
              <T v="h2" style={{ marginTop: 26, marginBottom: 8 }}>Steps</T>
              <Steps steps={toSteps(recipe)} />
            </>
          ) : <T color={colors.mute}>Choose Cook this to see the ingredients and steps.</T>}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  tabs: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  tab: { minHeight: 44, alignItems: 'center', justifyContent: 'center', gap: 4 },
  underline: { position: 'absolute', left: 0, bottom: 4, width: 28, height: 3, backgroundColor: colors.flame },
  search: { position: 'absolute', right: 8, top: 0 },
  arrows: { position: 'absolute', right: 20, top: '50%', marginTop: -56, gap: 12 },
  arrow: { width: 50, paddingHorizontal: 0, borderRadius: 25 },
  empty: { flexGrow: 1, alignItems: 'center', padding: 22 },
  emptyCard: { width: '100%', maxWidth: 460, paddingHorizontal: 22, borderRadius: radius, backgroundColor: colors.white },
  panel: { width: 384, borderLeftWidth: 2, borderLeftColor: colors.ivory, backgroundColor: colors.white },
});

export default HomeScreen;
