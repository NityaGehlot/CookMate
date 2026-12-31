import React, { useEffect, useState } from 'react';
import { FlatList, Linking, ScrollView, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { addDoc, collection, writeBatch, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { auth, firestore } from './firebase';
import { showDialog } from './Dialog';
import { RecipeLine } from './RecipeCard';
import { useRecipeIdeas } from './RecipeGrid';
import { useFavorites } from './FavoritesContext';
import { getIngredientNames } from './library';
import { matchNames, plain } from './matching';
import { Button, CheckRow, Field, Header, IconButton, Loading, Notice, page, Pill, screen, T } from './ui';
import { colors, useContentWidth } from './theme';

/** Google Maps searches near wherever the person is. */
const findStore = () => Linking.openURL('https://www.google.com/maps/search/?api=1&query=grocery+stores+near+me');

type Item = { id: string; ingredient: string; checked: boolean };

const GroceryListScreen = () => {
  const navigation = useNavigation<any>();
  const [items, setItems] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [newItem, setNewItem] = useState('');
  const [names, setNames] = useState<string[]>([]);
  useEffect(() => { getIngredientNames().then(setNames).catch(() => {}); }, []); // only for suggestions
  const { favorites } = useFavorites();
  const ideas = useRecipeIdeas();
  const sidePanel = useContentWidth() >= 1000;
  const path = `users/${auth.currentUser?.uid}/groceryList`;

  useEffect(
    () =>
      onSnapshot(
        collection(firestore, path),
        (snapshot) => {
          setFailed(false);
          setItems(
            snapshot.docs.map((item) => ({
              id: item.id,
              ingredient: item.data().ingredient,
              checked: item.data().checked || false,
            })),
          );
        },
        (error) => {
          console.error('Loading groceries failed:', error);
          setFailed(true);
        },
      ),
    [path],
  );

  const run = async (title: string, change: () => Promise<unknown>) => {
    try {
      await change();
    } catch (error) {
      console.error(title, error);
      showDialog({ title, message: 'Check your connection and try again.' });
    }
  };

  const typed = plain(newItem);
  const have = new Set((items ?? []).map(({ ingredient }) => plain(ingredient)));
  const suggestions = typed.length < 2 ? [] : matchNames(names, newItem, (name) => name).filter((name) => plain(name) !== typed && !have.has(plain(name))).slice(0, 5);

  const add = (item = newItem) => {
    const ingredient = item.trim();
    if (!ingredient) return;
    setNewItem('');
    run(`Couldn't add ${ingredient}`, () => addDoc(collection(firestore, path), { ingredient, checked: false }));
  };

  const remove = (list: Item[]) =>
    run("Couldn't clear your list", () => {
      const batch = writeBatch(firestore);
      list.forEach((item) => batch.delete(doc(firestore, path, item.id)));
      return batch.commit();
    });

  const done = items?.filter((item) => item.checked) ?? [];
  // Things still to buy come first
  const sorted = [...(items ?? [])].sort((a, b) => Number(a.checked) - Number(b.checked));

  return (
    <View style={[screen, { flexDirection: 'row' }]}>
      <View style={{ flex: 1 }}>
        <Header title="Groceries" right={<Button label="Find a store" icon="location-outline" kind="quiet" onPress={findStore} />} />
        <FlatList
          data={sorted}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[page, { paddingBottom: 40 }]}
          ListHeaderComponent={
            <View style={{ marginBottom: 10 }}>
              <Field
                placeholder="Add an item"
                value={newItem}
                onChangeText={setNewItem}
                onSubmitEditing={() => add()}
                submitBehavior="submit"
                returnKeyType="done"
                right={<IconButton icon="add-circle" label="Add item" color={colors.accent} onPress={() => add()} />}
              />
              {suggestions.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                  {suggestions.map((name) => <Pill key={name} icon="add" label={name} name={`Add ${name}`} onPress={() => add(name)} />)}
                </View>
              )}
            </View>
          }
          renderItem={({ item }) => (
            <CheckRow
              strike
              label={item.ingredient}
              on={item.checked}
              onPress={() => run("Couldn't update your list", () => updateDoc(doc(firestore, path, item.id), { checked: !item.checked }))}
            />
          )}
          ListEmptyComponent={
            failed ? (
              <Notice title="Couldn't load your groceries" message="Check your connection, then reopen CookMate." />
            ) : !items ? (
              <Loading />
            ) : (
              <Notice
                title="Your list is empty"
                message="Add items here, or open a recipe and add its ingredients."
                action="Find a recipe"
                onPress={() => navigation.navigate('Home')}
              />
            )
          }
          ListFooterComponent={
            items?.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 20 }}>
                {done.length > 0 && <Button label={`Clear ${done.length} checked`} kind="quiet" onPress={() => remove(done)} />}
                <Button
                  label="Clear all"
                  kind="quiet"
                  onPress={() =>
                    showDialog({
                      title: 'Clear your whole list?',
                      message: `All ${items.length} items will be removed, including any you haven't checked off.`,
                      actions: [
                        { label: 'Keep list', kind: 'quiet' },
                        { label: 'Clear all', kind: 'danger', onPress: () => remove(items) },
                      ],
                    })
                  }
                />
              </View>
            ) : null
          }
        />
      </View>
      {sidePanel && (
        <ScrollView style={{ maxWidth: 380, backgroundColor: colors.petal }} contentContainerStyle={{ padding: 28 }}>
          <T v="h2">Shop for a recipe</T>
          <T color={colors.mute} style={{ marginBottom: 12 }}>
            Open one to add its ingredients to your list.
          </T>
          {[...favorites, ...ideas.filter((idea) => !favorites.some(({ id }) => String(id) === String(idea.id)))]
            .slice(0, 9)
            .map((recipe) => (
              <RecipeLine key={recipe.id} recipe={recipe} />
            ))}
        </ScrollView>
      )}
    </View>
  );
};

export default GroceryListScreen;
