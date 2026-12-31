import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { auth } from './firebase';
import { showSafety } from './Safety';
import { hideRecipe, showAgain } from './device';
import { showToast } from './Dialog';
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

/** Like, comment, save and share, plus a menu to hide, report or block on recipes that aren't yours. */
const PostActions = ({ recipe, comments = 0, onComment, layout, onPhoto }: Props) => {
  const { isLiked, likeCount, toggleLike } = useLikes();
  const { toggleSaved, isFavorite } = useRecipeActions();
  const [sharing, setSharing] = useState(false);
  const { uploaderId } = recipe;
  const liked = isLiked(recipe);
  const saved = isFavorite(recipe.id);
  const likes = likeCount(recipe);

  const actions: { icon: string; label: string; text: string; on?: boolean; tint?: string; onPress: () => void }[] = [
    { icon: liked ? 'heart' : 'heart-outline', label: liked ? 'Unlike' : 'Like', text: likes ? short(likes) : 'Like', on: liked, tint: colors.coral, onPress: () => toggleLike(recipe) },
    { icon: 'chatbubble-ellipses-outline', label: 'Comments', text: comments ? short(comments) : 'Comment', onPress: onComment },
    { icon: saved ? 'bookmark' : 'bookmark-outline', label: saved ? 'Remove from saved' : 'Save recipe', text: saved ? 'Saved' : 'Save', on: saved, tint: '#FFC94A', onPress: () => toggleSaved(recipe) },
    { icon: 'arrow-redo-outline', label: 'Share', text: 'Share', onPress: () => setSharing(true) },
    ...(uploaderId !== auth.currentUser?.uid ? [{
      icon: 'ellipsis-horizontal', label: 'More options', text: 'More',
      onPress: () => showSafety({
        kind: 'recipe', id: String(recipe.id), text: recipe.title, ownerId: uploaderId ?? '', ownerName: uploaderId ? recipe.uploaderUsername || 'this cook' : 'CookMate',
        onHide: () => {
          hideRecipe(recipe.id);
          showToast("You'll see fewer recipes like this", { label: 'Undo', onPress: () => showAgain(recipe.id) });
        },
      }),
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
          <View style={[styles.circle, { backgroundColor: onPhoto ? (layout === 'row' ? colors.aubergineSoft : 'rgba(52, 20, 58, 0.55)') : layout === 'side' ? colors.petal : colors.page }]}>
            <Ionicons name={icon as any} size={25} color={on ? (onPhoto ? tint : colors.accent) : onPhoto ? colors.white : colors.ink} />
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
