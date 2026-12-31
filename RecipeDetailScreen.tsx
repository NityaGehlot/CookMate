import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { collection, deleteDoc, doc, getDoc, getDocs } from 'firebase/firestore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { auth, firestore } from './firebase';
import { useBlocked } from './blocks';
import { unblock } from './SettingsPages';
import { useHistory } from './HistoryContext';
import { showDialog, showToast } from './Dialog';
import { Avatar, Button, fullPage, Header, IconButton, Loading, Notice, page, Plate, screen, T } from './ui';
import Comments, { CommentSheet, useComments } from './Comments';
import Ingredients from './Ingredients';
import Steps from './Steps';
import PostActions from './PostActions';
import { useLikes } from './LikesContext';
import { MoreLikeThis, RecipeGrid } from './RecipeGrid';
import Tablecloth from './Tablecloth';
import { setFollowing } from './UserService';
import { colors, useContentWidth, useWide } from './theme';
import { getLibraryRecipe } from './library';
import { isLibraryId, isRemovedId } from './recipeIds';
import { toStored } from './stored';
import { toIngredients, toRecipe, toSteps } from './recipes';
import { CardRecipe, RootStackParamList } from './types';

const RecipeDetailScreen = () => {
  const { id, isUploaded = false, ownerId, why } =
    useRoute<RouteProp<RootStackParamList, 'RecipeDetail'>>().params;
  const navigation = useNavigation<any>();
  const [recipe, setRecipe] = useState<any>(null);
  const [ownerName, setOwnerName] = useState('');
  const [following, setFollowingState] = useState(true); // until we know, don't offer to follow
  const [others, setOthers] = useState<CardRecipe[]>([]); // more from the same cook
  const [failed, setFailed] = useState(false);
  const { addToHistory } = useHistory();
  const { setCounts, loadCount } = useLikes();
  const { top } = useSafeAreaInsets();
  const [commentsOpen, setCommentsOpen] = useState(false);
  const { comments, failed: commentsFailed } = useComments(id);
  const [writeRequests, setWriteRequests] = useState(0);
  // Computers show the comments on the page. Phones slide them up.
  const wide = useWide();
  const width = useContentWidth();
  const threeColumns = wide && width >= 1080;

  const myId = auth.currentUser?.uid;
  const recipeOwnerId = isUploaded ? ownerId || myId : undefined;
  const isMine = Boolean(recipeOwnerId && recipeOwnerId === myId);

  const load = async () => {
    setFailed(false);
    setRecipe(null);
    setOthers([]);
    try {
      if (recipeOwnerId) {
        const found = await getDoc(doc(firestore, 'users', recipeOwnerId, 'uploadedRecipes', String(id)));
        if (!found.exists()) throw new Error('Uploaded recipe not found');
        const data = found.data();
        setCounts([{ id, likes: data.likes }]);
        setRecipe({ ...data, readyInMinutes: Number(data.readyInMinutes ?? data.prepTime ?? 0) });
        const owner = await getDoc(doc(firestore, 'users', recipeOwnerId)).catch(() => null);
        const name = owner?.data()?.username || '';
        setOwnerName(name);
        setFollowingState(!owner?.exists() || (owner.data().followers ?? []).includes(myId));
        getDocs(collection(firestore, 'users', recipeOwnerId, 'uploadedRecipes'))
          .then((shared) => setOthers(shared.docs.map((other) => ({ ...(other.data() as CardRecipe), id: other.id, uploaderId: recipeOwnerId, uploaderUsername: name }))))
          .catch((error) => console.error("Loading a cook's other recipes failed:", error));
      } else {
        const found = await getLibraryRecipe(id);
        if (!found) throw new Error('Recipe not in our file');
        setRecipe(found);
        loadCount({ id });
        addToHistory(toStored(found));
      }
    } catch (error) {
      console.error('Loading a recipe failed:', error);
      setFailed(true);
    }
  };

  const blocked = useBlocked();
  const removed = isRemovedId(id); // someone followed an old link
  useEffect(() => { if (!removed) load(); }, [id]);

  const goBack = () => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main'));

  if (recipeOwnerId && blocked.has(recipeOwnerId)) {
    const name = blocked.get(recipeOwnerId)!;
    return (
      <View style={screen}>
        <Header title="Recipe" back />
        <View style={page}><Notice title={`You blocked ${name}`} message="Unblock them to see their recipes." action="Unblock" onPress={() => unblock(recipeOwnerId, name)} /></View>
      </View>
    );
  }

  if (!recipe) {
    return (
      <View style={[screen, { paddingTop: top + 22 }]}>
        <View style={page}>
          <View style={{ marginLeft: -10 }}><IconButton icon="chevron-back" label="Back" onPress={goBack} /></View>
          {removed
            ? <Notice title="This recipe isn't on CookMate anymore" message="There are plenty of others to cook." action="Find a recipe" onPress={() => navigation.navigate('Main', { screen: 'Explore' })} />
            : failed
            ? <Notice title="Couldn't load this recipe" message="It may have been deleted, or recipes aren't available right now." action="Try again" onPress={load} />
            : <Loading />}
        </View>
      </View>
    );
  }

  const ingredients = toIngredients(recipe);
  const alsoTheirs = others.filter((other) => String(other.id) !== String(id));
  const steps = toSteps(recipe);
  const summary: CardRecipe = isLibraryId(id) ? recipe : { ...toRecipe({ ...recipe, id }), isUploaded, uploaderId: recipeOwnerId, uploaderUsername: ownerName };

  const confirmDelete = () =>
    showDialog({
      title: 'Delete this recipe?',
      message: `${recipe.title} will be deleted for good. You can't undo this.`,
      actions: [
        { label: 'Keep it', kind: 'quiet' },
        {
          label: 'Delete',
          kind: 'danger',
          onPress: async () => {
            try {
              await deleteDoc(doc(firestore, 'users', recipeOwnerId!, 'uploadedRecipes', String(id)));
              showToast('Recipe deleted');
              goBack();
            } catch (error) {
              console.error('Deleting a recipe failed:', error);
              showDialog({ title: "Couldn't delete this recipe", message: 'Check your connection and try again.' });
            }
          },
        },
      ],
    });

  const follow = async () => {
    setFollowingState(true);
    try {
      if (await setFollowing(recipeOwnerId!, true) === 'asked') showToast(`You asked to follow ${ownerName || 'this cook'}`);
    } catch (error) {
      console.error('Following failed:', error);
      setFollowingState(false);
      showDialog({ title: `Couldn't follow ${ownerName || 'this cook'}`, message: 'Check your connection and try again.' });
    }
  };

  const minutes = Number(recipe.readyInMinutes) || 0;
  const servings = Number(recipe.servings) || 0;
  const facts = ([
    ['time-outline', minutes > 0 && `${minutes} min`],
    ['people-outline', servings > 0 && `Serves ${servings}`],
    ['restaurant-outline', recipe.category !== 'Miscellaneous' && recipe.category],
    ['earth-outline', recipe.area],
  ] as const).filter(([, text]) => text);

  const commentProps = { recipeId: id, isMine, comments, failed: commentsFailed, onClose: () => setCommentsOpen(false) };
  const writeComment = () => (wide ? setWriteRequests((count) => count + 1) : setCommentsOpen(true));

  const dish = (
    <Tablecloth title={recipe.title} check={wide ? 40 : 30} style={wide ? { width: '46%' } : { height: Math.min(width * 0.86, 420) }}>
      {(clothWidth, clothHeight) => {
        const size = Math.min(clothWidth, clothHeight) * 0.84;
        return recipe.image
          ? <View style={[styles.rim, { borderRadius: size / 2 }]}><Plate uri={recipe.image} title={recipe.title} size={size - 24} /></View>
          : <Plate title={recipe.title} size={size} />;
      }}
    </Tablecloth>
  );

  const about = (
    <View style={[styles.about, wide ? { flex: 1, paddingHorizontal: 52, paddingVertical: 40 } : { padding: 22, paddingBottom: 28 }]}>
      <T v="h1" color={colors.white} style={wide && { fontSize: 52, lineHeight: 54, letterSpacing: -1 }}>{recipe.title}</T>
      {isUploaded ? (
        <View style={styles.cook}>
          <Pressable
            accessibilityRole="link"
            disabled={isMine}
            onPress={() => navigation.navigate('UserProfile', { userId: recipeOwnerId })}
            style={[styles.cook, { marginTop: 0, flexShrink: 1 }]}
          >
            <Avatar uid={recipeOwnerId} name={isMine ? 'You' : ownerName} size={44} />
            <T v="strong" color={colors.white} style={{ flexShrink: 1 }}>Uploaded by {isMine ? 'you' : ownerName || 'a CookMate cook'}</T>
          </Pressable>
          {!isMine && !following && <Button label="Follow" kind="onColor" onPress={follow} style={{ minHeight: 44 }} />}
        </View>
      ) : !!summary.credit && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, marginTop: 6 }}>
          <WebLink label={`From ${summary.credit}`} url={summary.creditUrl} />
          {summary.originalUrl && <WebLink label="Original recipe" url={summary.originalUrl} />}
        </View>
      )}
      {why && <T color={colors.white} style={{ marginTop: 10 }}>{why}</T>}
      {facts.length > 0 && (
        <View style={styles.facts}>
          {facts.map(([icon, text]) => (
            <View key={icon} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name={icon} size={22} color={colors.coral} />
              <T v="strong" color={colors.white}>{text}</T>
            </View>
          ))}
        </View>
      )}
      <PostActions recipe={summary} comments={comments?.length} onComment={writeComment} layout="row" onPhoto />
      {summary.videoUrl && <Button label="Watch video" icon="logo-youtube" kind="onColor" onPress={() => Linking.openURL(summary.videoUrl!)} style={{ marginTop: 22, alignSelf: 'flex-start' }} />}
    </View>
  );

  // Stays in reach on phones, and scrolls away with the dish on computers
  const back = (
    <View style={[styles.back, { top: top + 20 }]}>
      <IconButton icon="chevron-back" label="Back" background={colors.page} onPress={goBack} />
    </View>
  );

  const commentsBox = wide && (
    <View style={[styles.comments, threeColumns ? { width: 340 } : { height: 340, marginTop: 20 }]} role="complementary" aria-label="Comments">
      {/* Fills the box without stretching it, so a long thread scrolls */}
      <View style={StyleSheet.absoluteFill}>
        <T v="h2" style={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 6 }}>Comments</T>
        <Comments {...commentProps} embedded writeRequests={writeRequests} />
      </View>
    </View>
  );

  return (
    <View style={screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={wide && { flexDirection: 'row', minHeight: 460 }}>
          {dish}
          {about}
        </View>

        <View style={[wide ? fullPage : page, { paddingTop: wide ? 32 : 22 }]}>
          <View style={wide && { flexDirection: 'row', gap: 20 }}>
            <View style={[styles.ingredients, wide && { width: threeColumns ? 330 : 300 }]}>
              <T v="h2" style={{ marginBottom: 8 }}>Ingredients</T>
              <Ingredients key={String(id)} ingredients={ingredients} stretch />
            </View>

            <View style={wide ? [styles.steps, { flex: 1, minWidth: 0 }] : { marginTop: 28 }}>
              <T v="h2" style={{ marginBottom: 8 }}>Steps</T>
              <Steps steps={steps} />
              {isMine && (
                <Button label="Delete recipe" kind="danger" icon="trash-outline" onPress={confirmDelete} style={{ marginTop: 28, alignSelf: 'flex-start' }} />
              )}
            </View>
            {threeColumns && commentsBox}
          </View>
          {!threeColumns && commentsBox}
        </View>
        {!isMine && alsoTheirs.length > 0 && (
          <View style={[fullPage, { marginTop: 40 }]}>
            <T v="h2" style={{ marginBottom: 16 }}>More from {ownerName || 'this cook'}</T>
            <RecipeGrid recipes={alsoTheirs} rows={1} />
          </View>
        )}
        <MoreLikeThis recipe={summary} style={fullPage} />
        {wide && back}
      </ScrollView>

      {!wide && back}
      {!wide && <CommentSheet visible={commentsOpen} {...commentProps} />}
    </View>
  );
};

/** Opens another site, or is plain text if we don't have its address. */
const WebLink = ({ label, url }: { label: string; url?: string }) => (
  <Pressable accessibilityRole="link" disabled={!url} onPress={() => Linking.openURL(url!)} style={{ minHeight: 40, justifyContent: 'center' }}>
    <T v="strong" color={colors.white} style={url && { textDecorationLine: 'underline' }}>{label}</T>
  </Pressable>
);

const styles = StyleSheet.create({
  back: { position: 'absolute', left: 20, borderRadius: 22, boxShadow: '0 2px 10px rgba(52, 20, 58, 0.3)' },
  rim: { padding: 12, backgroundColor: colors.white, boxShadow: '0 10px 30px rgba(52, 20, 58, 0.28)' },
  about: { justifyContent: 'center', backgroundColor: colors.aubergine },
  cook: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, rowGap: 8, marginTop: 18 },
  ingredients: { padding: 20, borderRadius: 22, backgroundColor: colors.petal },
  steps: { padding: 20, borderRadius: 22, borderWidth: 2, borderColor: colors.line },
  comments: { minHeight: 320, maxHeight: 520, borderRadius: 22, borderWidth: 2, borderColor: colors.line, overflow: 'hidden' },
});

export default RecipeDetailScreen;
