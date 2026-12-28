import React, { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { collection, getDocs } from 'firebase/firestore';
import { auth, firestore } from './firebase';
import Cooks from './Cooks';
import { CardRecipe } from './RecipeCard';
import { RecipeGrid, useRecipeIdeas } from './RecipeGrid';
import { getCooks, Person } from './UserService';
import { fullPage, Header, Loading, Notice, screen } from './ui';
import { useContentWidth } from './theme';

const sharedAt = (recipe: any) => recipe.createdAt?.toMillis?.() ?? 0;

/** Recipes and people on CookMate. */
const ExploreScreen = () => {
  const navigation = useNavigation<any>();
  const [uploads, setUploads] = useState<CardRecipe[] | null>(null);
  const [cooks, setCooks] = useState<Person[]>([]);
  const [failed, setFailed] = useState(false);
  const ideas = useRecipeIdeas();
  const sidePanel = useContentWidth() >= 1000;

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const users = await getDocs(collection(firestore, 'users'));
      setCooks(getCooks(users.docs).slice(0, 8));
      const perUser = await Promise.all(
        users.docs.filter((user) => user.id !== auth.currentUser?.uid).map(async (user) => {
          const recipes = await getDocs(collection(firestore, 'users', user.id, 'uploadedRecipes'));
          return recipes.docs.map((recipe) => ({
            ...(recipe.data() as CardRecipe),
            id: recipe.id,
            uploaderId: user.id,
            uploaderUsername: user.data().username || 'Unknown cook',
          }));
        })
      );
      setUploads(perUser.flat().sort((a, b) => sharedAt(b) - sharedAt(a)));
    } catch (error) {
      console.error('Loading shared recipes failed:', error);
      setFailed(true);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <View style={screen}>
      <Header title="Explore" full />
      <ScrollView contentContainerStyle={[fullPage, { paddingBottom: 40 }]}>
        <View style={{ flexDirection: 'row', gap: 40 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            {!sidePanel && <Cooks cooks={cooks} />}
            {failed ? <Notice title="Couldn't load recipes" message="Check your connection and try again." action="Try again" onPress={load} />
              : !uploads ? <Loading />
              : uploads.length === 0 && <Notice title="Nothing shared yet" message="Be the first to share a recipe with everyone on CookMate." action="Share a recipe" onPress={() => navigation.navigate('UploadRecipeScreen')} />}
            {/* Recipes from Spoonacular fill the page until people have shared plenty */}
            {(uploads || failed) && (
              <RecipeGrid recipes={[...(uploads ?? []), ...((uploads?.length ?? 0) < 24 ? ideas : [])]} />
            )}
          </View>
          {sidePanel && cooks.length > 0 && <View style={{ width: 300 }}><Cooks cooks={cooks} column /></View>}
        </View>
      </ScrollView>
    </View>
  );
};

export default ExploreScreen;
