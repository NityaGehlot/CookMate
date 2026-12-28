import React, { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { deleteDoc, doc, getDoc } from 'firebase/firestore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addIngredientsToGroceryList, auth, firestore } from './firebase';
import { fetchRecipeApi } from './recipeApi';
import { useHistory } from './HistoryContext';
import { showDialog, showToast } from './Dialog';
import { Button, CheckRow, fullPage, HeartButton, IconButton, Loading, Notice, page, Plate, screen, T, UserRow } from './ui';
import Comments, { CommentSheet, useComments } from './Comments';
import { MoreToCook } from './RecipeGrid';
import { colors, fonts, useContentWidth, useWide } from './theme';
import { recipeFacts, toIngredients, toRecipe, toSteps, useRecipeActions } from './recipes';
import { getFriends, Person, sendMessage } from './UserService';
import { RootStackParamList } from './types';

const commentsWidth = 384;

const RecipeDetailScreen = () => {
  const { id, isUploaded = false, ownerId, recommendedReason, favoriteTitle } =
    useRoute<RouteProp<RootStackParamList, 'RecipeDetail'>>().params;
  const navigation = useNavigation<any>();
  const [recipe, setRecipe] = useState<any>(null);
  const [ownerName, setOwnerName] = useState('');
  const [failed, setFailed] = useState(false);
  const [checked, setChecked] = useState<number[]>([]);
  const [adding, setAdding] = useState(false);
  const [friends, setFriends] = useState<Person[] | null>(null);
  const { addToHistory } = useHistory();
  const { toggleSaved, isFavorite } = useRecipeActions();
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
        setRecipe({ ...data, readyInMinutes: Number(data.readyInMinutes ?? data.prepTime ?? 0) });
        const owner = await getDoc(doc(firestore, 'users', recipeOwnerId)).catch(() => null);
        setOwnerName(owner?.data()?.username || '');
      } else {
        const data = await fetchRecipeApi(`/recipes/${id}/information`);
        setRecipe(data);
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
  const chosen = checked.length ? ingredients.filter((_, index) => checked.includes(index)) : ingredients;
  const summary = {
    ...toRecipe({ ...recipe, id }),
    isUploaded,
    uploaderId: recipeOwnerId,
  };

  const handleHeart = async () => {
    const saved = await toggleSaved(summary);
    if (saved === undefined || !isUploaded) return;
    setRecipe((prev: any) => ({ ...prev, likes: Math.max(0, Number(prev.likes || 0) + (saved ? 1 : -1)) }));
  };

  const addToGroceries = async () => {
    setAdding(true);
    try {
      await addIngredientsToGroceryList(myId!, chosen);
      setChecked([]);
      showToast(`${chosen.length} ${chosen.length === 1 ? 'item' : 'items'} added to groceries`, {
        label: 'View',
        onPress: () => navigation.navigate('Main', { screen: 'Groceries' }),
      });
    } catch (error) {
      console.error('Adding groceries failed:', error);
      showDialog({ title: "Couldn't add to groceries", message: 'Check your connection and try again.' });
    } finally {
      setAdding(false);
    }
  };

  const openShare = async () => {
    try {
      const people = await getFriends();
      if (people.length) setFriends(people);
      else {
        showDialog({
          title: 'No friends to share with yet',
          message: 'You can send recipes to people who follow you back.',
          actions: [{ label: 'Not now', kind: 'quiet' }, { label: 'Find people', onPress: () => navigation.navigate('SearchUserScreen') }],
        });
      }
    } catch (error) {
      console.error('Loading friends failed:', error);
      showDialog({ title: "Couldn't load your friends", message: 'Check your connection and try again.' });
    }
  };

  const shareWith = async (person: Person) => {
    setFriends(null);
    try {
      await sendMessage(person.uid, `Try this: ${recipe.title}`, {
        id, title: recipe.title, ...(recipeOwnerId ? { ownerId: recipeOwnerId } : {}),
      });
      showToast(`Sent to ${person.username}`);
    } catch (error) {
      console.error('Sharing failed:', error);
      showDialog({ title: "Couldn't send this recipe", message: 'Check your connection and try again.' });
    }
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
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <IconButton icon="paper-plane-outline" label="Send to a friend" background={colors.white} onPress={openShare} />
        <HeartButton on={isFavorite(id)} background={colors.white} onPress={handleHeart} />
      </View>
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
                  {recipe.likes > 0 ? `, ${recipe.likes} ${recipe.likes === 1 ? 'like' : 'likes'}` : ''}
                </T>
              </Pressable>
            )}
            {recommendedReason && favoriteTitle && (
              <T color={colors.mute} style={{ marginTop: 8 }}>Suggested because you liked {favoriteTitle}.</T>
            )}

            <Button
              label={comments?.length ? `${comments.length} ${comments.length === 1 ? 'comment' : 'comments'}` : 'Comment'}
              icon="chatbubble-outline"
              kind="onColor"
              onPress={() => setCommentsOpen((open) => !open)}
              style={{ marginTop: 16, alignSelf: 'flex-start' }}
            />

            <T v="h2" style={styles.section}>Ingredients</T>
            {ingredients.length === 0 ? <T color={colors.mute}>No ingredients listed.</T> : (
              <>
                {ingredients.map((ingredient, index) => (
                  <CheckRow
                    key={index}
                    label={ingredient}
                    on={checked.includes(index)}
                    onPress={() => setChecked((prev) => (prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]))}
                  />
                ))}
                <Button
                  label={checked.length ? `Add ${checked.length} to groceries` : 'Add all to groceries'}
                  icon="cart-outline"
                  busy={adding}
                  onPress={addToGroceries}
                  style={{ marginTop: 14, alignSelf: wide ? 'flex-start' : 'stretch' }}
                />
              </>
            )}

            <T v="h2" style={styles.section}>Steps</T>
            {steps.length === 0 ? <T color={colors.mute}>No steps listed for this recipe.</T> : steps.map((step, index) => (
              <View key={index} style={styles.step}>
                <T style={styles.stepNumber}>{index + 1}</T>
                <T style={{ flex: 1, maxWidth: 620 }}>{step}</T>
              </View>
            ))}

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

      <Modal visible={friends !== null} transparent animationType="fade" onRequestClose={() => setFriends(null)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close" tabIndex={-1} onPress={() => setFriends(null)} />
          <View style={styles.sheet} role="dialog" aria-label="Send to a friend">
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <T v="h2" style={{ flex: 1 }}>Send to a friend</T>
              <IconButton icon="close" label="Close" onPress={() => setFriends(null)} />
            </View>
            <ScrollView>
              {friends?.map((person) => <UserRow key={person.uid} name={person.username} onPress={() => shareWith(person)} />)}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  controls: { position: 'absolute', left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between' },
  wide: { flexDirection: 'row', gap: 64, width: '100%', maxWidth: 1360, alignSelf: 'center', paddingHorizontal: 48 },
  // The plate stays in view while the steps scroll past it
  follows: Platform.OS === 'web' ? { position: 'sticky' as any, top: 0, alignSelf: 'flex-start' } : {},
  comments: { width: commentsWidth, backgroundColor: colors.white, borderLeftWidth: 2, borderLeftColor: colors.line },
  section: { marginTop: 28, marginBottom: 8 },
  step: { flexDirection: 'row', gap: 14, paddingVertical: 8 },
  stepNumber: { width: 24, fontFamily: fonts.heading, fontSize: 21, color: colors.beet },
  backdrop: { flex: 1, padding: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(52, 20, 58, 0.6)' },
  sheet: { width: '100%', maxWidth: 420, maxHeight: '80%', padding: 22, borderRadius: 22, backgroundColor: colors.white },
});

export default RecipeDetailScreen;
