import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Image, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useFavorites } from './FavoritesContext';
import { firestore } from './firebase';
import { collection, doc, getDocs, runTransaction } from 'firebase/firestore';
import { Recipe, RootStackParamList } from './types';

type RecipeWithUploader = Recipe & { uploaderUsername: string; uploaderId: string };
type NavigationProp = StackNavigationProp<RootStackParamList, 'RecipeDetail'>;

const ExploreScreen = () => {
  const navigation = useNavigation<NavigationProp>();
  const { userId, favorites, addFavorite, removeFavorite } = useFavorites();
  const [uploads, setUploads] = useState<RecipeWithUploader[]>([]);
  const [friendsFavorites, setFriendsFavorites] = useState<Recipe[]>([]); // Unused for now

  useEffect(() => {
    if (!userId) return;
    fetchUploads();
    // fetchFriendsFavorites(); // Optional future use
  }, [userId]);

  const fetchUploads = async () => {
    try {
      const usersRef = collection(firestore, 'users');
      const usersSnapshot = await getDocs(usersRef);
      const allUploads: RecipeWithUploader[] = [];

      for (const userDoc of usersSnapshot.docs) {
        if (userDoc.id === userId) continue;

        const userData = userDoc.data();
        const username = userData.username || 'Unknown';

        const uploadsRef = collection(firestore, 'users', userDoc.id, 'uploadedRecipes');
        const uploadsSnapshot = await getDocs(uploadsRef);

        uploadsSnapshot.forEach((doc) => {
          const recipeData = doc.data() as Recipe;
          allUploads.push({
            ...recipeData,
            id: recipeData.id ?? doc.id,
            uploaderId: userDoc.id,
            uploaderUsername: username,
          });
        });
      }

      console.log("Fetched uploads with usernames:", allUploads);
      setUploads(allUploads);
    } catch (error) {
      console.error("Error fetching uploads: ", error);
    }
  };

  const updateUploadedRecipeLikes = async (
    uploaderId: string,
    recipeId: string | number,
    shouldIncrement: boolean
  ) => {
    const recipeRef = doc(firestore, 'users', uploaderId, 'uploadedRecipes', String(recipeId));
    await runTransaction(firestore, async (transaction) => {
      const snapshot = await transaction.get(recipeRef);
      if (!snapshot.exists()) return;

      const currentLikes = Number(snapshot.data().likes || 0);
      const nextLikes = shouldIncrement ? currentLikes + 1 : Math.max(0, currentLikes - 1);
      transaction.update(recipeRef, { likes: nextLikes });
    });
  };

  const renderRecipeCard = (recipe: RecipeWithUploader) => {
    const isFavorite = favorites.some((fav) => String(fav.id) === String(recipe.id));
    const isUpload = uploads.some((upload) => upload.id === recipe.id);
    const isBoth = isFavorite && isUpload;

    const favoritePayload: Recipe = {
      id: recipe.id,
      title: recipe.title,
      image: recipe.image || '',
      servings: Number(recipe.servings || 0),
      readyInMinutes: Number(recipe.readyInMinutes || 0),
      spoonacularScore: Number(recipe.spoonacularScore || 0),
      mealType: recipe.mealType || 'Uploaded',
      isUploaded: true,
      uploaderId: recipe.uploaderId,
      likes: recipe.likes || 0,
    };

    const handleToggleLike = async () => {
      try {
        if (isFavorite) {
          await removeFavorite(recipe.id);
          await updateUploadedRecipeLikes(recipe.uploaderId, recipe.id, false);
          setUploads((prev) =>
            prev.map((upload) =>
              String(upload.id) === String(recipe.id)
                ? { ...upload, likes: Math.max(0, Number(upload.likes || 0) - 1) }
                : upload
            )
          );
          return;
        }

        await addFavorite(favoritePayload);
        await updateUploadedRecipeLikes(recipe.uploaderId, recipe.id, true);
        setUploads((prev) =>
          prev.map((upload) =>
            String(upload.id) === String(recipe.id)
              ? { ...upload, likes: Number(upload.likes || 0) + 1 }
              : upload
          )
        );
      } catch (error) {
        console.error('Error updating likes for uploaded recipe:', error);
      }
    };

    return (
      <View style={styles.card} key={recipe.id}>
        <Image source={{ uri: recipe.image }} style={styles.recipeImage} />
        <Text style={styles.recipeTitle}>{recipe.title}</Text>
        <Text style={styles.recipeTag}>
          {isBoth ? 'Upload & Favorite' : isFavorite ? 'Favorite' : isUpload ? 'Upload' : ''}
        </Text>
        <Text style={styles.recipeMeta}>
          Uploaded by: <Text style={styles.bold}>{recipe.uploaderUsername}</Text>
        </Text>
        <Text style={styles.recipeMeta}>
          Likes: {recipe.likes || 0} | Prep Time: {recipe.readyInMinutes} mins | Servings: {recipe.servings}
        </Text>
        <View style={styles.actionsRow}>
        <TouchableOpacity
          style={styles.heartButton}
          onPress={handleToggleLike}
        >
          <Ionicons
            name={isFavorite ? 'heart' : 'heart-outline'}
            size={26}
            color={isFavorite ? '#D32F2F' : '#666'}
          />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.button, styles.viewRecipeButton]}
          onPress={() =>
            navigation.navigate('RecipeDetail', {
              id: recipe.id,
              isUploaded: true,
              ownerId: recipe.uploaderId,
            })
          }
        >
          <Text style={styles.buttonText}>View Recipe</Text>
        </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Explore Recipes</Text>
      <FlatList
        data={uploads}
        renderItem={({ item }) => renderRecipeCard(item)}
        keyExtractor={(item, index) => (item?.id ? item.id.toString() : index.toString())}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  card: {
    backgroundColor: '#fff',
    marginBottom: 20,
    padding: 10,
    borderRadius: 8,
    elevation: 3,
  },
  recipeImage: {
    width: '100%',
    height: 200,
    borderRadius: 8,
  },
  recipeTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 10,
  },
  recipeTag: {
    fontSize: 14,
    color: '#888',
    marginVertical: 5,
  },
  recipeMeta: {
    fontSize: 14,
    marginTop: 5,
  },
  bold: {
    fontWeight: 'bold',
  },
  button: {
    flex: 1,
    padding: 10,
    borderRadius: 5,
    alignItems: 'center',
    marginTop: 10,
    marginHorizontal: 4,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  heartButton: {
    padding: 10,
    marginTop: 10,
    marginHorizontal: 4,
    borderRadius: 8,
    backgroundColor: '#F3F3F3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewRecipeButton: {
    backgroundColor: '#6200EE',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
  },
});

export default ExploreScreen;
