import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Avatar, HeartButton, IconButton, Photo, Plate, T } from './ui';
import { colors } from './theme';
import { isUploadedId, recipeFacts, useRecipeActions } from './recipes';
import { Recipe } from './types';

export type CardRecipe = Recipe & { uploaderUsername?: string };

type Props = {
  recipe: CardRecipe;
  onSaved?: () => void;
  /** Shows a remove button instead of the heart. */
  onRemove?: () => void;
};

/** One recipe in a grid: its photo, name, time and servings, and who shared it. */
const RecipeCard = ({ recipe, onSaved, onRemove }: Props) => {
  const navigation = useNavigation<any>();
  const { open, toggleSaved, isFavorite } = useRecipeActions();
  const [likesChange, setLikesChange] = useState(0);
  const likes = Math.max(0, (recipe.likes || 0) + likesChange);

  const handleHeart = async () => {
    const saved = await toggleSaved(recipe);
    if (saved === undefined) return;
    setLikesChange((change) => change + (saved ? 1 : -1));
    if (saved) onSaved?.();
  };

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={recipe.title}
        onPress={() => open(recipe)}
        style={({ pressed }) => pressed && { opacity: 0.7 }}
      >
        <Photo uri={recipe.image} style={styles.photo} />
        <T v="h3" numberOfLines={2} style={{ marginTop: 10 }}>{recipe.title}</T>
        <T v="meta" color={colors.mute}>{recipeFacts(recipe)}</T>
      </Pressable>
      {recipe.uploaderUsername && (
        <Pressable
          accessibilityRole="link"
          onPress={() => navigation.navigate('UserProfile', { userId: recipe.uploaderId })}
          style={styles.cook}
        >
          <Avatar name={recipe.uploaderUsername} size={26} />
          <T v="meta" numberOfLines={1} style={{ flexShrink: 1 }}>By {recipe.uploaderUsername}</T>
        </Pressable>
      )}
      {isUploadedId(recipe.id) && likes > 0 && (
        <T v="meta" color={colors.mute}>{likes} {likes === 1 ? 'like' : 'likes'}</T>
      )}
      <View style={styles.corner}>
        {onRemove
          ? <IconButton icon="close" label={`Remove ${recipe.title}`} background={colors.white} onPress={onRemove} />
          : <HeartButton on={isFavorite(recipe.id)} background={colors.white} onPress={handleHeart} />}
      </View>
    </View>
  );
};

/** A recipe as a single line, for side panels. */
export const RecipeLine = ({ recipe }: { recipe: Recipe }) => {
  const { open } = useRecipeActions();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => open(recipe)}
      style={({ pressed }) => [styles.line, pressed && { opacity: 0.6 }]}
    >
      <Plate uri={recipe.image} size={60} />
      <View style={{ flex: 1 }}>
        <T v="strong" numberOfLines={2}>{recipe.title}</T>
        <T v="meta" color={colors.mute}>{recipeFacts(recipe)}</T>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  photo: { width: '100%', aspectRatio: 4 / 5, borderRadius: 18 },
  cook: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36 },
  corner: { position: 'absolute', top: 8, right: 8 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8 },
});

export default RecipeCard;
