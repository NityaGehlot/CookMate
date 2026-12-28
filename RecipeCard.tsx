import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { HeartButton, IconButton, Plate, T } from './ui';
import { colors, useWide } from './theme';
import { isUploadedId, recipeFacts, useRecipeActions } from './recipes';
import { Recipe } from './types';

type Props = {
  recipe: Recipe & { uploaderUsername?: string };
  onSaved?: () => void;
  /** Shows a remove button instead of the heart. */
  onRemove?: () => void;
};

/** One recipe in a list: its plate, name, time and servings. */
const RecipeCard = ({ recipe, onSaved, onRemove }: Props) => {
  const { open, toggleSaved, isFavorite } = useRecipeActions();
  const [likesChange, setLikesChange] = useState(0);
  const wide = useWide();
  const likes = Math.max(0, (recipe.likes || 0) + likesChange);

  const handleHeart = async () => {
    const saved = await toggleSaved(recipe);
    if (saved === undefined) return;
    setLikesChange((change) => change + (saved ? 1 : -1));
    if (saved) onSaved?.();
  };

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={recipe.title}
        onPress={() => open(recipe)}
        style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}
      >
        <Plate uri={recipe.image} size={wide ? 108 : 80} />
        <View style={{ flex: 1 }}>
          <T v="h3" numberOfLines={2}>{recipe.title}</T>
          <T v="meta" color={colors.mute}>{recipeFacts(recipe)}</T>
          {recipe.uploaderUsername && <T v="meta" color={colors.mute}>By {recipe.uploaderUsername}</T>}
          {isUploadedId(recipe.id) && likes > 0 && (
            <T v="meta" color={colors.mute}>{likes} {likes === 1 ? 'like' : 'likes'}</T>
          )}
        </View>
      </Pressable>
      {onRemove
        ? <IconButton icon="close" label={`Remove ${recipe.title}`} color={colors.mute} onPress={onRemove} />
        : <HeartButton on={isFavorite(recipe.id)} onPress={handleHeart} />}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9 },
  link: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 16 },
});

export default RecipeCard;
