import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { auth } from './firebase';
import { showSafety } from './Safety';
import { Bounce } from './motion';
import ShareSheet from './ShareSheet';
import { T } from './ui';
import { colors, fonts } from './theme';
import { useLikes } from './LikesContext';
import { useRecipeActions } from './recipes';
import { CardRecipe } from './types';

type Props = {
  recipe: CardRecipe;
  comments?: number;
  onComment: () => void;
  /** 'side' runs down the edge of a feed post, 'row' sits under a recipe's name. */
  layout: 'side' | 'row';
  /** White icons, for on top of a photo or a dark panel. */
  onPhoto?: boolean;
};

const short = (count: number) => (count < 1000 ? String(count) : `${(count / 1000).toFixed(count < 10_000 ? 1 : 0)}K`);

/** Like, comment, save and share, plus reporting or blocking on other people's recipes. */
const PostActions = ({ recipe, comments = 0, onComment, layout, onPhoto }: Props) => {
  const { isLiked, likeCount, toggleLike } = useLikes();
  const { toggleSaved, isFavorite } = useRecipeActions();
  const [sharing, setSharing] = useState(false);
  const { uploaderId } = recipe;
  const liked = isLiked(recipe);
  const saved = isFavorite(recipe.id);
  const likes = likeCount(recipe);

  const actions: { icon: string; label: string; text: string; on?: boolean; tint?: string; onPress: () => void }[] = [
    { icon: liked ? 'heart' : 'heart-outline', label: liked ? 'Unlike' : 'Like', text: likes ? short(likes) : 'Like', on: liked, tint: colors.flame, onPress: () => toggleLike(recipe) },
    { icon: 'chatbubble-ellipses-outline', label: 'Comments', text: comments ? short(comments) : 'Comment', onPress: onComment },
    { icon: saved ? 'bookmark' : 'bookmark-outline', label: saved ? 'Remove from saved' : 'Save recipe', text: saved ? 'Saved' : 'Save', on: saved, tint: colors.sand, onPress: () => toggleSaved(recipe) },
    { icon: 'arrow-redo-outline', label: 'Share', text: 'Share', onPress: () => setSharing(true) },
    ...(uploaderId && uploaderId !== auth.currentUser?.uid ? [{
      icon: 'ellipsis-horizontal', label: 'Report or block', text: 'More',
      onPress: () => showSafety({ kind: 'recipe', id: String(recipe.id), text: recipe.title, ownerId: uploaderId, ownerName: recipe.uploaderUsername || 'this cook' }),
    }] : []),
  ];

  return (
    <View style={layout === 'side' ? styles.side : styles.row}>
      {actions.map(({ icon, label, text, on, tint, onPress }) => (
        <Pressable
          key={text + label}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={on === undefined ? undefined : { selected: on }}
          onPress={onPress}
          style={({ pressed }) => [styles.action, pressed && { transform: [{ scale: 0.88 }] }]}
        >
          <View style={[styles.circle, { backgroundColor: onPhoto ? (layout === 'row' ? colors.wineSoft : 'rgba(24, 28, 28, 0.55)') : layout === 'side' ? colors.ivory : colors.white }]}>
            <Bounce on={on}><Ionicons name={icon as any} size={25} color={on ? (onPhoto || liked && icon === 'heart' ? tint : colors.wine) : onPhoto ? colors.white : colors.ink} /></Bounce>
          </View>
          <T style={styles.count} color={onPhoto ? colors.white : colors.ink}>{text}</T>
        </Pressable>
      ))}
      <ShareSheet recipe={recipe} visible={sharing} onClose={() => setSharing(false)} />
    </View>
  );
};

const styles = StyleSheet.create({
  side: { gap: 14, alignItems: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 12, marginTop: 18 },
  action: { alignItems: 'center', gap: 3, minWidth: 54 },
  circle: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  count: { fontFamily: fonts.strong, fontSize: 13, lineHeight: 17 },
});

export default PostActions;
