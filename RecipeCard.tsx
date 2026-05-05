import React, { useState, useEffect } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { RootStackParamList } from './types';
import { auth, firestore } from './firebase';
import { useFavorites } from './FavoritesContext';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  updateDoc,
} from 'firebase/firestore';

// adding a '?' makes the field optional
type Recipe = {
  uploaderId?: any;
  uploaderUsername?: string;
  isUploaded?: boolean;
  id: number | string;
  title: string;
  image: string;
  readyInMinutes?: number;
  spoonacularScore?: number;
  servings?: number;
  likes?: number;
  mealType?: string;
};

type Props = {
  recipe: Recipe;
  isFavoriteCard?: boolean;
  isHistoryCard?: boolean;
  isUploaded: boolean;
  onRemove?: () => void;
  currentUserId?: string;
  ownerId?: string;
};

type NavigationProp = StackNavigationProp<RootStackParamList, 'RecipeDetail'>;

const RecipeCard = ({ recipe, isHistoryCard, isFavoriteCard, isUploaded, onRemove, ownerId }: Props) => {
  const navigation = useNavigation<NavigationProp>();
  const { addFavorite, removeFavorite, isFavorite } = useFavorites();
  const looksLikeUploadedId = typeof recipe.id === 'string' && !/^\d+$/.test(recipe.id);
  const isUploadedRecipe = Boolean(isUploaded || recipe.isUploaded || recipe.uploaderId || looksLikeUploadedId);
  const [resolvedUploaderId, setResolvedUploaderId] = useState<string | null>(
    recipe.uploaderId ? String(recipe.uploaderId) : null
  );
  const [creatorName, setCreatorName] = useState<string>(recipe.uploaderUsername || '');
  const [likesCount, setLikesCount] = useState(recipe.likes || 0);
  const isFavoritedByCurrentUser = isFavorite(recipe.id);

  useEffect(() => {
    let mounted = true;

    const resolveUploaderForLegacyFavorite = async () => {
      if (!isUploadedRecipe || recipe.uploaderId || !recipe.id) return;

      try {
        // Only search nested uploaded recipes under each user: users/{uid}/uploadedRecipes/{recipeId}
        const usersSnapshot = await getDocs(collection(firestore, 'users'));
        for (const userDoc of usersSnapshot.docs) {
          const uploadedRecipeRef = doc(
            firestore,
            'users',
            userDoc.id,
            'uploadedRecipes',
            String(recipe.id)
          );
          const uploadedRecipeSnap = await getDoc(uploadedRecipeRef);
          if (uploadedRecipeSnap.exists()) {
            if (mounted) {
              setResolvedUploaderId(userDoc.id);
            }
            return;
          }
        }
      } catch (error) {
        console.error('Error resolving uploader for favorite recipe:', error);
      }
    };

    resolveUploaderForLegacyFavorite();

    return () => {
      mounted = false;
    };
  }, [isUploadedRecipe, recipe.id, recipe.uploaderId]);

  useEffect(() => {
    let mounted = true;

    const fetchLikes = async () => {
      const uploader = resolvedUploaderId || (recipe.uploaderId ? String(recipe.uploaderId) : null);
      if (isUploadedRecipe && uploader && recipe.id) {
        try {
          const recipeRef = doc(firestore, `users/${uploader}/uploadedRecipes`, String(recipe.id));
          const docSnap = await getDoc(recipeRef);
          if (docSnap.exists() && mounted) {
            const data = docSnap.data();
            setLikesCount(data.likes || 0);
          }
        } catch (error) {
          console.error('Error fetching likes from Firestore:', error);
        }
      }
    };

    const fetchCreatorName = async () => {
      if (!isFavoriteCard) return;

      if (!isUploadedRecipe) {
        if (mounted) setCreatorName('Spoonacular API');
        return;
      }

      const uploader = resolvedUploaderId || (recipe.uploaderId ? String(recipe.uploaderId) : null);
      if (!uploader) {
        if (mounted) setCreatorName('Unknown User');
        return;
      }

      try {
        const userRef = doc(firestore, 'users', uploader);
        const userSnap = await getDoc(userRef);
        if (mounted) {
          setCreatorName(userSnap.exists() ? userSnap.data().username || 'Unknown User' : 'Unknown User');
        }
      } catch (error) {
        console.error('Error fetching creator username:', error);
        if (mounted) setCreatorName('Unknown User');
      }
    };

    fetchLikes();
    fetchCreatorName();

    return () => {
      mounted = false;
    };
  }, [recipe.uploaderId, recipe.id, isUploadedRecipe, resolvedUploaderId, isFavoriteCard]);

  const handleLike = async () => {
    const uploader = resolvedUploaderId || (recipe.uploaderId ? String(recipe.uploaderId) : null);
    if (!recipe.id || !uploader) return;

    const favoritePayload: Recipe = {
      ...recipe,
      isUploaded: true,
      uploaderId: uploader,
      uploaderUsername: creatorName || recipe.uploaderUsername,
      likes: likesCount,
      spoonacularScore: Number(recipe.spoonacularScore || 0),
      readyInMinutes: Number(recipe.readyInMinutes || 0),
      servings: Number(recipe.servings || 0),
      mealType: recipe.mealType || 'Uploaded',
      image: recipe.image || '',
      title: recipe.title || 'Untitled',
    };

    const increment = !isFavoritedByCurrentUser;
    const newLikesCount = increment ? likesCount + 1 : Math.max(0, likesCount - 1);

    setLikesCount(newLikesCount);

    try {
      if (increment) {
        await addFavorite(favoritePayload as any);
      } else {
        await removeFavorite(recipe.id);
      }

      const recipeRef = doc(firestore, `users/${uploader}/uploadedRecipes`, String(recipe.id));
      await updateDoc(recipeRef, { likes: newLikesCount });
    } catch (error) {
      console.log('Error updating like count in Firestore:', error);
      setLikesCount(likesCount);
      Alert.alert('Error', 'Failed to update like. Please try again.');
    }
  };

  const handleShare = async () => {
    console.log('handleShare function triggered');
    
    if (!auth.currentUser?.uid) {
      Alert.alert("You must be logged in to share recipes.");
      return;
    }
  
    try {
      console.log('Fetching user document...');
      const userDocRef = doc(firestore, `users/${auth.currentUser?.uid}`);
      const userDocSnap = await getDoc(userDocRef);
  
      if (!userDocSnap.exists()) {
        Alert.alert("User not found.");
        return;
      }
  
      const userData = userDocSnap.data();
      const followers: string[] = userData?.followers || []; // Explicitly type followers as an array of strings
      console.log('Followers:', followers);
  
      if (followers.length === 0) {
        Alert.alert("You have no followers to share this with.");
        return;
      }
  
      // Fetch users who you are following
      const following: string[] = userData?.following || []; // Explicitly type following as an array of strings
      console.log('Following:', following);
  
      // Filter mutual followers (users who follow you and whom you follow)
      const mutualFollowers = followers.filter((followerId: string) => following.includes(followerId));
      console.log('Mutual Followers:', mutualFollowers);
  
      if (mutualFollowers.length === 0) {
        Alert.alert("You don't have any mutual followers to share this with.");
        return;
      }
  
      // If we reach this point, we should have mutual followers
      console.log('Presenting alert to share recipe with mutual followers...');
      
      // Present options to share the recipe with one of the mutual followers
      Alert.alert(
        "Share Recipe",
        "Choose a user to share the recipe with",
        [
          { text: "Cancel", style: "cancel" },
          ...mutualFollowers.map((followerId: string) => ({
            text: `Share with ${followerId}`, onPress: () => {
              // Simulate the sharing process here
              console.log(`Sharing recipe ${recipe.title} with ${followerId}`);
  
              // Simulate the recipe being sent (this can be replaced with actual messaging functionality)
              Alert.alert(`Recipe shared with ${followerId}`, `You have successfully shared "${recipe.title}" with ${followerId}.`);
            }
          }))
        ]
      );
    } catch (error) {
      console.error("Error fetching followers or following:", error);
      Alert.alert("An error occurred while fetching your followers.");
    }
  };
  
  const renderInfo = () => {
    return (
      <>
        <Text style={styles.title}>{recipe.title}</Text>
        <Text style={styles.subtitle}>⏱ {recipe.readyInMinutes} mins</Text>
        {isUploadedRecipe ? (
          <>
            <Text style={styles.subtitle}>🍽 Servings: {recipe.servings}</Text>
            <Text style={styles.subtitle}>❤️ {likesCount} likes</Text>
          </>
        ) : (
          <Text style={styles.subtitle}>⭐ {recipe.spoonacularScore?.toString().substring(0,5) ?? 'N/A'}/100</Text>
        )}
        {isFavoriteCard && (
          <Text style={styles.subtitle}>👤 {creatorName || (isUploadedRecipe ? 'Unknown User' : 'Spoonacular API')}</Text>
        )}
      </>
    );
  };

  const renderActionIcon = () => {
    if (isFavoriteCard && onRemove) {
      return (
        <TouchableOpacity onPress={onRemove} style={styles.icon}>
          <Ionicons name="heart-dislike" size={24} color="red" />
        </TouchableOpacity>
      );
    }

    if (isHistoryCard && onRemove) {
      return (
        <TouchableOpacity onPress={onRemove} style={styles.icon}>
          <Ionicons name="trash" size={24} color="gray" />
        </TouchableOpacity>
      );
    }

    if (isUploaded) {
      return (
        <TouchableOpacity onPress={handleLike} style={styles.icon}>
          <Ionicons
            name={isFavoritedByCurrentUser ? 'heart' : 'heart-outline'}
            size={24}
            color={isFavoritedByCurrentUser ? 'red' : 'gray'}
          />
        </TouchableOpacity>
      );
    }

    return null;
  };

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() =>
        navigation.navigate('RecipeDetail', {
          id: recipe.id,
          isUploaded: isUploadedRecipe,
          ownerId: resolvedUploaderId ?? recipe.uploaderId ?? ownerId,
        })
      }
    >
      <Image source={{ uri: recipe.image }} style={styles.image} />
      <View style={styles.info}>{renderInfo()}</View>
      {renderActionIcon()}
      {/* <TouchableOpacity onPress={handleShare} style={styles.icon}>
        <Ionicons name="share-social-outline" size={24} color="blue" />
      </TouchableOpacity> */}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 10,
  },
  image: {
    width: 80,
    height: 80,
    borderRadius: 10,
  },
  info: {
    flex: 1,
    marginLeft: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
  },
  icon: {
    paddingLeft: 8,
  },
});

export default RecipeCard;
