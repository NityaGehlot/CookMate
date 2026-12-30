import React, { useRef } from 'react';
import { Animated, Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useCommentCount } from './Comments';
import PostActions from './PostActions';
import { Avatar, Button, Photo, T } from './ui';
import { colors } from './theme';
import { useLikes } from './LikesContext';
import { recipeFacts, useRecipeActions } from './recipes';
import { CardRecipe } from './types';

type Props = {
  recipe: CardRecipe;
  width: number;
  height: number;
  /** On computers the buttons sit beside the post instead of on it. */
  beside: boolean;
  /** The post on screen. Only it looks up its comments. */
  active: boolean;
  onComment: () => void;
  following: boolean;
  onFollow: () => void;
};

/** One recipe filling the screen, like a post on TikTok or Shorts. Double-tap the photo to like it. */
const FeedPost = ({ recipe, width, height, beside, active, onComment, following, onFollow }: Props) => {
  const navigation = useNavigation<any>();
  const { open } = useRecipeActions();
  const { isLiked, toggleLike } = useLikes();
  const comments = useCommentCount(active ? recipe.id : undefined);
  const lastTap = useRef(0);
  const heart = useRef(new Animated.Value(0)).current;
  const photoHeight = Math.min(width * 1.25, height * 0.68);
  const { uploaderId, uploaderUsername } = recipe;

  const tapPhoto = () => {
    const now = Date.now();
    const double = now - lastTap.current < 320;
    lastTap.current = double ? 0 : now;
    if (!double) return;
    if (!isLiked(recipe)) toggleLike(recipe);
    heart.setValue(0);
    Animated.sequence([
      Animated.spring(heart, { toValue: 1, friction: 4, tension: 120, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(heart, { toValue: 0, duration: 220, delay: 250, useNativeDriver: Platform.OS !== 'web' }),
    ]).start();
  };

  const tags = (recipe.category ? [recipe.category, recipe.area] : [recipe.mealType, ...(Array.isArray(recipe.diets) ? recipe.diets : [])])
    .filter((tag): tag is string => Boolean(tag) && tag !== 'Miscellaneous')
    .slice(0, 3);
  const facts = recipe.favoriteTitle ? `Because you saved ${recipe.favoriteTitle}` : recipeFacts(recipe);

  const actions = (
    <View style={beside ? styles.beside : styles.onPost}>
      {uploaderId && (
        <View>
          <Pressable accessibilityRole="link" accessibilityLabel={`${uploaderUsername}'s profile`} onPress={() => navigation.navigate('UserProfile', { userId: uploaderId })} style={styles.avatar}>
            <Avatar uid={uploaderId} name={uploaderUsername} size={48} />
          </Pressable>
          {!following && (
            <Pressable accessibilityRole="button" accessibilityLabel={`Follow ${uploaderUsername}`} hitSlop={8} onPress={onFollow} style={styles.follow}>
              <Ionicons name="add" size={18} color={colors.white} />
            </Pressable>
          )}
        </View>
      )}
      <PostActions recipe={recipe} comments={comments} onComment={onComment} layout="side" onPhoto={!beside} />
    </View>
  );

  return (
    <View style={{ height, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
      <View style={[styles.post, { width, height: beside ? height - 32 : height, borderRadius: beside ? 20 : 0 }]}>
        {!!recipe.image && <Image source={{ uri: recipe.image }} blurRadius={30} resizeMode="cover" style={[StyleSheet.absoluteFill, { transform: [{ scale: 1.2 }] }]} />}
        <View style={[StyleSheet.absoluteFill, styles.shade]} />

        <Pressable accessibilityLabel={`Photo of ${recipe.title}`} tabIndex={-1} onPress={tapPhoto}>
          <Photo uri={recipe.image} title={recipe.title} size={width * 1.2} style={{ width, height: photoHeight, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }} />
          <View style={[styles.topShade, { pointerEvents: 'none' }]} />
          <Animated.View style={[styles.burst, { opacity: heart, transform: [{ scale: heart }], pointerEvents: 'none' }]}>
            <Ionicons name="heart" size={130} color={colors.coral} />
          </Animated.View>
        </Pressable>

        <View style={[styles.caption, !beside && { paddingRight: 86 }]}>
          <T v="strong" color={colors.white} numberOfLines={1}>
            {uploaderUsername ?? (recipe.credit ? `From ${recipe.credit}` : 'CookMate pick')}
          </T>
          <Pressable accessibilityRole="link" accessibilityLabel={recipe.title} onPress={() => open(recipe)}>
            <T v="h1" color={colors.white} numberOfLines={2} style={styles.title}>{recipe.title}</T>
          </Pressable>
          {facts !== '' && <T v="meta" color={colors.white} numberOfLines={1}>{facts}</T>}
          {tags.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10 }}>
              {tags.map((tag) => (
                <Pressable key={tag} accessibilityRole="link" onPress={() => navigation.navigate('Explore', { search: tag, at: Date.now() })} style={{ minHeight: 30, justifyContent: 'center' }}>
                  <T v="strong" color={colors.white}>#{tag.replace(/\s+/g, '')}</T>
                </Pressable>
              ))}
            </View>
          )}
          <Button label="Cook this" kind="onColor" icon="restaurant" onPress={() => open(recipe)} style={{ marginTop: 10, alignSelf: 'flex-start', minHeight: 46 }} />
        </View>
        {!beside && actions}
      </View>
      {beside && actions}
    </View>
  );
};

const styles = StyleSheet.create({
  post: { overflow: 'hidden', backgroundColor: colors.aubergine },
  shade: { backgroundColor: 'rgba(52, 20, 58, 0.66)' },
  topShade: {
    position: 'absolute', top: 0, left: 0, right: 0, height: 110,
    // Browsers and phones name this style differently
    [Platform.OS === 'web' ? 'backgroundImage' : 'experimental_backgroundImage']: 'linear-gradient(rgba(52, 20, 58, 0.8), rgba(52, 20, 58, 0))',
  } as any,
  burst: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  caption: { flex: 1, justifyContent: 'flex-end', padding: 18, gap: 2 },
  title: { fontSize: 27, lineHeight: 30 },
  onPost: { position: 'absolute', right: 10, bottom: 18, alignItems: 'center', gap: 20 },
  beside: { alignSelf: 'flex-end', paddingBottom: 28, alignItems: 'center', gap: 20 },
  avatar: { borderRadius: 27, borderWidth: 3, borderColor: colors.white, backgroundColor: colors.white },
  follow: {
    position: 'absolute', bottom: -10, alignSelf: 'center', width: 24, height: 24, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.beet,
  },
});

export default FeedPost;
