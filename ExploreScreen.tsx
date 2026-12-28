import React, { useCallback, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { collection, getDocs } from 'firebase/firestore';
import { auth, firestore } from './firebase';
import RecipeCard from './RecipeCard';
import { Button, Header, Loading, Notice, page, screen } from './ui';
import { Recipe } from './types';

/** Recipes other CookMate people have shared. */
const ExploreScreen = () => {
  const navigation = useNavigation<any>();
  const [uploads, setUploads] = useState<(Recipe & { uploaderUsername: string })[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const users = await getDocs(collection(firestore, 'users'));
      const perUser = await Promise.all(
        users.docs.filter((user) => user.id !== auth.currentUser?.uid).map(async (user) => {
          const recipes = await getDocs(collection(firestore, 'users', user.id, 'uploadedRecipes'));
          return recipes.docs.map((recipe) => ({
            ...(recipe.data() as Recipe),
            id: recipe.id,
            uploaderId: user.id,
            uploaderUsername: user.data().username || 'Unknown cook',
          }));
        })
      );
      setUploads(perUser.flat());
    } catch (error) {
      console.error('Loading shared recipes failed:', error);
      setFailed(true);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <View style={screen}>
      <Header title="Explore" right={<Button label="Share yours" kind="quiet" onPress={() => navigation.navigate('UploadRecipeScreen')} />} />
      <FlatList
        data={uploads ?? []}
        keyExtractor={(item) => `${item.uploaderId}-${item.id}`}
        renderItem={({ item }) => <RecipeCard recipe={item} />}
        contentContainerStyle={[page, { paddingBottom: 40 }]}
        ListEmptyComponent={
          failed ? <Notice title="Couldn't load recipes" message="Check your connection and try again." action="Try again" onPress={load} />
            : !uploads ? <Loading />
            : <Notice title="Nothing shared yet" message="Be the first to share a recipe with everyone on CookMate." action="Share a recipe" onPress={() => navigation.navigate('UploadRecipeScreen')} />
        }
      />
    </View>
  );
};

export default ExploreScreen;
