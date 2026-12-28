import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { deleteDoc, doc, getDoc } from 'firebase/firestore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { auth, firestore } from './firebase';
import { fetchRecipeApi } from './recipeApi';
import { useHistory } from './HistoryContext';
import { showDialog, showToast } from './Dialog';
import { Button, fullPage, IconButton, Loading, Notice, page, Plate, screen, T } from './ui';
import Comments, { CommentSheet, useComments } from './Comments';
import Ingredients from './Ingredients';
import Steps from './Steps';
import PostActions from './PostActions';
import { useLikes } from './LikesContext';
import { MoreToCook } from './RecipeGrid';
import { colors, useContentWidth, useWide } from './theme';
import { recipeFacts, toIngredients, toRecipe, toSteps } from './recipes';
import { RootStackParamList } from './types';

const commentsWidth = 384;

const RecipeDetailScreen = () => {
  const { id, isUploaded = false, ownerId, recommendedReason, favoriteTitle } =
    useRoute<RouteProp<RootStackParamList, 'RecipeDetail'>>().params;
  const navigation = useNavigation<any>();
  const [recipe, setRecipe] = useState<any>(null);
  const [ownerName, setOwnerName] = useState('');
  const [failed, setFailed] = useState(false);
  const { addToHistory } = useHistory();
  const { setCounts, loadCount } = useLikes();
  const { top } = useSafeAreaInsets();
  const [commentsOpen, setCommentsOpen] = useState(false);
  const { comments, failed: commentsFailed } = useComments(id);
  // On computers the comments open beside the recipe and push it over
  const computer = useWide();
  const width = useContentWidth() - (computer && commentsOpen ? commentsWidth : 0);
  const wide = computer && width >= 700;

  const myId = auth.currentUser?.uid;
  const recipeOwnerId = isUploaded ? ownerId || myId : undefined;
  const isMine = Boolean(recipeOwnerId && recipeOwnerId === myId);

  const load = async () => {
    setFailed(false);
    setRecipe(null);
    try {
      if (recipeOwnerId) {
        const found = await getDoc(doc(firestore, 'users', recipeOwnerId, 'uploadedRecipes', String(id)));
        if (!found.exists()) throw new Error('Uploaded recipe not found');
        const data = found.data();
        setCounts([{ id, likes: data.likes }]);
        setRecipe({ ...data, readyInMinutes: Number(data.readyInMinutes ?? data.prepTime ?? 0) });
        const owner = await getDoc(doc(firestore, 'users', recipeOwnerId)).catch(() => null);
        setOwnerName(owner?.data()?.username || '');
      } else {
        const data = await fetchRecipeApi(`/recipes/${id}/information`);
        setRecipe(data);
        loadCount({ id });
        addToHistory(toRecipe(data));
      }
    } catch (error) {
      console.error('Loading a recipe failed:', error);
      setFailed(true);
    }
  };

  useEffect(() => { load(); }, [id]);

  const goBack = () => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main'));

  if (!recipe) {
    return (
      <View style={[screen, { paddingTop: top + 22 }]}>
        <View style={page}>
          <View style={{ marginLeft: -10 }}><IconButton icon="chevron-back" label="Back" onPress={goBack} /></View>
          {failed
            ? <Notice title="Couldn't load this recipe" message="It may have been deleted, or recipes aren't available right now." action="Try again" onPress={load} />
            : <Loading />}
        </View>
      </View>
    );
  }

  const ingredients = toIngredients(recipe);
  const steps = toSteps(recipe);
  const summary = {
    ...toRecipe({ ...recipe, id }),
    isUploaded,
    uploaderId: recipeOwnerId,
  };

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

  const score = Math.round(Number(recipe.spoonacularScore) || 0);
  const facts = [recipeFacts(recipe), score > 0 && `rated ${score} out of 100`].filter(Boolean).join(', ');
  const plate = wide ? Math.min(width * 0.42, 560) : Math.min(width * 1.1, 480);

  const commentProps = { recipeId: id, isMine, comments, failed: commentsFailed, onClose: () => setCommentsOpen(false) };

  const controls = (
    <View style={[styles.controls, { top: top + 20 }]}>
      <IconButton icon="chevron-back" label="Back" background={colors.white} onPress={goBack} />
    </View>
  );

  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.petal }}>
      <View style={{ flex: 1, minWidth: 0 }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={wide ? styles.wide : undefined}>
          <View style={wide ? [{ width: plate }, styles.follows] : { height: plate * 0.7, alignItems: 'center', overflow: 'visible' }}>
            <Plate uri={recipe.image} size={plate} style={wide ? { marginTop: 90 } : { marginTop: -plate * 0.3 }} />
          </View>

          <View style={wide ? { flex: 1, paddingTop: 90 } : [page, { paddingTop: 22 }]}>
            <T v="h1" style={wide && { fontSize: 48, lineHeight: 50, letterSpacing: -1 }}>{recipe.title}</T>
            {facts !== '' && <T v="strong" color={colors.mute} style={{ marginTop: 8 }}>{facts}</T>}
            {isUploaded && (
              <Pressable
                accessibilityRole="link"
                disabled={isMine}
                onPress={() => navigation.navigate('UserProfile', { userId: recipeOwnerId })}
              >
                <T v="strong" color={colors.mute}>
                  Shared by <T v="strong" color={isMine ? colors.mute : colors.beet}>{isMine ? 'you' : ownerName || 'a CookMate cook'}</T>
                </T>
              </Pressable>
            )}
            {recommendedReason && favoriteTitle && (
              <T color={colors.mute} style={{ marginTop: 8 }}>Suggested because you liked {favoriteTitle}.</T>
            )}

            <PostActions recipe={summary} comments={comments?.length} onComment={() => setCommentsOpen((open) => !open)} layout="row" />

            <T v="h2" style={styles.section}>Ingredients</T>
            <Ingredients key={String(id)} ingredients={ingredients} stretch={!wide} />

            <T v="h2" style={styles.section}>Steps</T>
            <Steps steps={steps} />

            {isMine && (
              <Button label="Delete recipe" kind="danger" icon="trash-outline" onPress={confirmDelete} style={{ marginTop: 32, alignSelf: 'flex-start' }} />
            )}
          </View>
        </View>
        <MoreToCook skip={id} style={fullPage} />
      </ScrollView>
      {controls}
      </View>

      {computer
        ? commentsOpen && <View style={styles.comments} role="complementary" aria-label="Comments"><Comments {...commentProps} /></View>
        : <CommentSheet visible={commentsOpen} {...commentProps} />}
    </View>
  );
};

const styles = StyleSheet.create({
  controls: { position: 'absolute', left: 20 },
  wide: { flexDirection: 'row', gap: 64, width: '100%', maxWidth: 1360, alignSelf: 'center', paddingHorizontal: 48 },
  // The plate stays in view while the steps scroll past it
  follows: Platform.OS === 'web' ? { position: 'sticky' as any, top: 0, alignSelf: 'flex-start' } : {},
  comments: { width: commentsWidth, backgroundColor: colors.white, borderLeftWidth: 2, borderLeftColor: colors.line },
  section: { marginTop: 28, marginBottom: 8 },
});

export default RecipeDetailScreen;
