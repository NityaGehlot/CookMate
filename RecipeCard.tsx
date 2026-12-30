import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Avatar, IconButton, Photo, Plate, T } from './ui';
import { colors, fonts, radius } from './theme';
import { smooth, useCalm } from './motion';
import { useLikes } from './LikesContext';
import { recipeFacts, useRecipeActions } from './recipes';
import { CardRecipe, Recipe } from './types';

type Props = {
  recipe: CardRecipe;
  /** Shows a remove button on the photo. */
  onRemove?: () => void;
};

/** One recipe in a grid: a tall photo with its likes on it, then its name and cook. */
const RecipeCard = ({ recipe, onRemove }: Props) => {
  const navigation = useNavigation<any>();
  const { open } = useRecipeActions();
  const { likeCount } = useLikes();
  const likes = likeCount(recipe);
  const minutes = Number(recipe.readyInMinutes);
  const calm = useCalm();

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={recipe.title}
        onPress={() => open(recipe)}
        style={({ pressed }) => pressed && { opacity: 0.7 }}
      >
        {({ hovered }: any) => (<>
        <View style={styles.photo}>
          <Photo uri={recipe.image} title={recipe.title} style={[StyleSheet.absoluteFill, smooth('transform', 700), hovered && !calm && { transform: [{ scale: 1.06 }] }]} />
          <View style={styles.badges}>
            {likes > 0 && <Badge icon="heart" text={String(likes)} label={`${likes} ${likes === 1 ? 'like' : 'likes'}`} />}
            {minutes > 0 && <Badge icon="time-outline" text={`${minutes} min`} />}
          </View>
        </View>
        <T v="strong" numberOfLines={2} style={{ marginTop: 10 }}>{recipe.title}</T>
        <View style={[styles.dash, smooth('transform', 400), { transform: [{ scaleX: hovered ? 1 : 0 }] }]} />
        </>)}
      </Pressable>
      {recipe.uploaderUsername && (
        <Pressable
          accessibilityRole="link"
          onPress={() => navigation.navigate('UserProfile', { userId: recipe.uploaderId })}
          style={styles.cook}
        >
          <Avatar uid={recipe.uploaderId} name={recipe.uploaderUsername} size={24} />
          <T v="meta" color={colors.mute} numberOfLines={1} style={{ flexShrink: 1 }}>{recipe.uploaderUsername}</T>
        </Pressable>
      )}
      {onRemove && (
        <View style={styles.corner}>
          <IconButton icon="close" label={`Remove ${recipe.title}`} background={colors.white} onPress={onRemove} />
        </View>
      )}
    </View>
  );
};

const Badge = ({ icon, text, label }: { icon: 'heart' | 'time-outline'; text: string; label?: string }) => (
  <View style={styles.badge} aria-label={label}>
    <Ionicons name={icon} size={15} color={colors.white} />
    <T color={colors.white} style={{ fontFamily: fonts.strong, fontSize: 13, lineHeight: 18 }}>{text}</T>
  </View>
);

/** A recipe as a single line, for side panels. */
export const RecipeLine = ({ recipe }: { recipe: Recipe }) => {
  const { open } = useRecipeActions();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => open(recipe)}
      style={({ pressed }) => [styles.line, pressed && { opacity: 0.6 }]}
    >
      <Plate uri={recipe.image} title={recipe.title} size={60} />
      <View style={{ flex: 1 }}>
        <T v="strong" numberOfLines={2}>{recipe.title}</T>
        <T v="meta" color={colors.mute}>{recipeFacts(recipe)}</T>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  photo: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius, overflow: 'hidden' },
  dash: { width: 24, height: 2, marginTop: 5, backgroundColor: colors.flame, transformOrigin: 'left' },
  badges: { position: 'absolute', left: 8, bottom: 8, flexDirection: 'row', gap: 6 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 14, backgroundColor: 'rgba(24, 28, 28, 0.72)' },
  cook: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36 },
  corner: { position: 'absolute', top: 8, right: 8 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8 },
});

export default RecipeCard;
