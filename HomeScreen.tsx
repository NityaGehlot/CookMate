import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Comments, { CommentSheet, useComments } from './Comments';
import Cooks from './Cooks';
import FeedPost from './FeedPost';
import Ingredients from './Ingredients';
import Steps from './Steps';
import { showDialog, showToast } from './Dialog';
import { Button, IconButton, Loading, Notice, Segments, T } from './ui';
import { colors, fonts, useContentWidth, useWide } from './theme';
import { auth } from './firebase';
import { getMemory, markSeen, memoryReady, useMemory } from './device';
import { getLibrary } from './library';
import { arrangeFeed, useTaste } from './taste';
import { useLikes } from './LikesContext';
import { recipeKey, toIngredients, toSteps } from './recipes';
import { useBlocked } from './blocks';
import { loadShared, Person, setFollowing } from './UserService';
import { CardRecipe, Recipe } from './types';

type Tab = 'forYou' | 'following';

/** The feed: one recipe at a time, from cooks on CookMate and from its own recipe file. */
const HomeScreen = () => {
  const navigation = useNavigation<any>();
  const focused = useIsFocused();
  const { top } = useSafeAreaInsets();
  const taste = useTaste();
  const { hidden } = useMemory();
  const { setCounts, loadCount } = useLikes();
  const [tab, setTab] = useState<Tab>('forYou');
  const [library, setLibrary] = useState<Recipe[]>([]);
  const [forYou, setForYou] = useState<CardRecipe[]>([]); // every recipe, in order
  const [length, setLength] = useState(24); // how much of it is on the page so far
  const [shared, setShared] = useState<CardRecipe[] | null>(null);
  const [cooks, setCooks] = useState<Person[]>([]);
  const [followed, setFollowed] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [height, setHeight] = useState(0);
  const [active, setActive] = useState(0);
  const [panel, setPanel] = useState<'recipe' | 'comments'>('recipe');
  const [commentsOpen, setCommentsOpen] = useState(false);
  const list = useRef<ScrollView>(null);
  const reached = useRef(-1); // how far down For You you are. Posts up to the next one stay where they are.

  const computer = useWide();
  const contentWidth = useContentWidth();
  const sidePanel = contentWidth >= 1040;
  const feedWidth = contentWidth - (sidePanel ? 384 : 0);
  const postWidth = computer ? Math.min((height - 32) * 0.62, feedWidth - 220, 600) : contentWidth;

  const blocked = useBlocked();
  const feed = (tab === 'forYou' ? forYou.slice(0, length) : (shared ?? []).filter(({ uploaderId }) => followed.includes(uploaderId!)))
    .filter(({ id, uploaderId }) => (!uploaderId || !blocked.has(uploaderId)) && !hidden.includes(String(id)));
  // Blocking someone can leave fewer posts than where you'd scrolled to
  useEffect(() => { if (feed.length && active >= feed.length) setActive(feed.length - 1); }, [active, feed.length]);
  const recipe = feed[active] as CardRecipe | undefined;

  const load = useCallback(async () => {
    setLoading(true);
    await Promise.all([
      loadShared().then((found) => {
        setShared(found.recipes);
        setCooks(found.cooks);
        setFollowed(found.following);
        setCounts(found.recipes);
      }).catch((error) => {
        console.error('Loading shared recipes failed:', error);
        setShared([]);
      }),
      memoryReady().then(getLibrary).then(setLibrary).catch((error) => console.error('Loading recipes failed:', error)),
    ]);
    setLoading(false);
  }, [setCounts]);

  useEffect(() => { load(); }, [load]);

  // What's coming up changes as you save, like and open things
  useEffect(() => {
    if (!library.length && !shared?.length) return;
    setForYou((prev) => arrangeFeed({
      shared: shared ?? [], library, taste, seen: getMemory().seen, following: followed,
      keep: prev.slice(0, reached.current < 0 ? 0 : reached.current + 2),
    }));
    // Following someone from the feed shouldn't reshuffle it
  }, [library, shared, taste]);

  useEffect(() => {
    if (tab !== 'forYou' || !recipe) return;
    // Its place in the whole list, counting anything hidden
    reached.current = Math.max(reached.current, forYou.findIndex((other) => recipeKey(other) === recipeKey(recipe)));
    if (active >= feed.length - 4) setLength((prev) => (prev < forYou.length ? prev + 24 : prev));
    if (!focused) return;
    const timer = setTimeout(() => markSeen(recipe.id), 1500); // not just scrolled past
    return () => clearTimeout(timer);
  }, [active, tab, focused, recipe && recipeKey(recipe), feed.length, forYou.length]);

  useEffect(() => { if (recipe) loadCount(recipe); }, [recipe && recipeKey(recipe), loadCount]);

  const goTo = useCallback((index: number, animated = true) => {
    if (index >= 0 && index < feed.length) list.current?.scrollTo({ y: index * height, animated });
  }, [feed.length, height]);

  // Undoing "Not interested" goes back to that recipe. Browsers would stay on the one after it.
  const wasHidden = useRef(hidden);
  useEffect(() => {
    const back = wasHidden.current.find((id) => !hidden.includes(id));
    wasHidden.current = hidden;
    const index = back ? feed.findIndex(({ id }) => String(id) === back) : -1;
    if (index < 0 || !focused) return;
    const timer = setTimeout(() => goTo(index, false), 60); // once it's on the page
    return () => clearTimeout(timer);
  }, [hidden]);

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
      if (await setFollowing(cook, true) === 'asked') showToast(`You asked to follow ${name}`);
    } catch (error) {
      console.error('Following failed:', error);
      setFollowed((prev) => prev.filter((id) => id !== cook));
      showDialog({ title: `Couldn't follow ${name}`, message: 'Check your connection and try again.' });
    }
  };

  const waiting = tab === 'forYou' ? loading : !shared;
  const onPhoto = feed.length > 0;

  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: computer ? colors.page : colors.aubergine }}>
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
            {waiting ? <Loading color={computer ? colors.accent : colors.white} /> : (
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
                <Pressable key={key} role="tab" aria-selected={tab === key} onPress={() => changeTab(key)} style={styles.tab}>
                  <T color={color} style={{ fontFamily: fonts.title, fontSize: 18, opacity: tab === key ? 1 : 0.75 }}>{label}</T>
                  <View style={[styles.underline, tab === key && { backgroundColor: color }]} />
                </Pressable>
              );
            })}
          </View>
          {!computer && (
            <View style={styles.search}><IconButton icon="search" label="Search recipes" color={colors.white} onPress={() => navigation.navigate('Explore', { typing: true, at: Date.now() })} /></View>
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
  underline: { width: 28, height: 3, borderRadius: 2 },
  search: { position: 'absolute', right: 8, top: 0 },
  arrows: { position: 'absolute', right: 20, top: '50%', marginTop: -56, gap: 12 },
  arrow: { width: 50, paddingHorizontal: 0, borderRadius: 25 },
  empty: { flexGrow: 1, alignItems: 'center', padding: 22 },
  emptyCard: { width: '100%', maxWidth: 460, paddingHorizontal: 22, borderRadius: 22, backgroundColor: colors.page },
  panel: { width: 384, borderLeftWidth: 2, borderLeftColor: colors.petal, backgroundColor: colors.page },
});

export default HomeScreen;
