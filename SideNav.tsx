import React, { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, firestore } from './firebase';
import { smooth } from './motion';
import { usePicture } from './pictures';
import { getPeople, Person } from './UserService';
import { Avatar, T } from './ui';
import { colors, fonts, sideNav, useWindowWidth, radius } from './theme';

type Item = { label: string; screen: string; tab?: boolean; icon: string };

const items: Item[] = [
  { label: 'Home', screen: 'Home', tab: true, icon: 'home' },
  { label: 'Explore', screen: 'Explore', tab: true, icon: 'compass' },
  { label: 'Messages', screen: 'MessagesScreen', icon: 'chatbubble' },
  { label: 'Groceries', screen: 'Groceries', tab: true, icon: 'cart' },
  { label: 'Saved', screen: 'Favorite', icon: 'bookmark' },
  { label: 'History', screen: 'History', icon: 'time' },
  { label: 'Profile', screen: 'Profile', tab: true, icon: 'person' },
];

type Props = {
  /** The screen being shown. */
  current?: string;
  onGo: (screen: string, options?: { tab?: boolean; params?: object }) => void;
};

/** The menu down the left side on computers. It narrows to icons on smaller windows. */
const SideNav = ({ current, onGo }: Props) => {
  const full = useWindowWidth() >= sideNav.fullFrom;
  const [following, setFollowing] = useState<Person[]>([]);
  const uid = auth.currentUser?.uid;
  const picture = usePicture(uid);

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      doc(firestore, 'users', uid),
      (me) => {
        getPeople((me.data()?.following ?? []).slice(0, 12)).then(setFollowing).catch(() => {});
      },
      (error) => console.error('Loading who you follow failed:', error)
    );
  }, [uid]);

  return (
    <View role="navigation" style={[styles.side, { width: full ? sideNav.full : sideNav.icons }]}>
      <ScrollView contentContainerStyle={{ paddingVertical: 22, paddingHorizontal: 12 }} showsVerticalScrollIndicator={false}>
        <View style={[styles.brand, !full && styles.centered]}>
          <Image source={require('./assets/images/CookMateLogo.png')} style={{ width: 32, height: 36, tintColor: colors.flame }} resizeMode="contain" />
          {full && <T v="h2" color={colors.white} style={{ fontSize: 32, lineHeight: 36 }}>CookMate</T>}
        </View>

        {items.map(({ label, screen, tab, icon }) => {
          const on = current === screen || (screen === 'MessagesScreen' && current === 'MessageScreen');
          return (
            <Pressable
              key={screen}
              role="link"
              accessibilityLabel={label}
              aria-current={on ? 'page' : undefined}
              onPress={() => onGo(screen, { tab })}
              style={({ hovered }: any) => [styles.item, !full && styles.centered, hovered && { backgroundColor: colors.wineSoft }]}
            >
              {screen === 'Profile' && picture
                ? <View style={[styles.me, on && { borderColor: colors.flame }]}><Avatar uid={uid} size={26} /></View>
                : <Ionicons name={(on ? icon : `${icon}-outline`) as any} size={26} color={on ? colors.flame : colors.white} />}
              {full && (
                <View>
                  <T color={colors.white} style={{ fontFamily: on ? fonts.strong : fonts.body }}>{label}</T>
                  <View style={[styles.dash, smooth('transform', 400), { transform: [{ scaleX: on ? 1 : 0 }] }]} />
                </View>
              )}
            </Pressable>
          );
        })}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Upload a recipe"
          onPress={() => onGo('UploadRecipeScreen')}
          style={({ pressed }) => [styles.share, pressed && { opacity: 0.8 }]}
        >
          <Ionicons name="add" size={24} color={colors.ink} />
          {full && <T color={colors.ink} style={{ fontFamily: fonts.title }}>Upload a recipe</T>}
        </Pressable>

        {following.length > 0 && (
          <View style={styles.following}>
            {full && <T v="strong" color={colors.sand} style={{ paddingHorizontal: 12, marginBottom: 4 }}>Following</T>}
            {following.map(({ uid: id, username }) => (
              <Pressable
                key={id}
                role="link"
                accessibilityLabel={`${username}'s profile`}
                onPress={() => onGo('UserProfile', { params: { userId: id } })}
                style={({ hovered }: any) => [styles.item, !full && styles.centered, hovered && { backgroundColor: colors.wineSoft }]}
              >
                <Avatar uid={id} name={username} size={30} />
                {full && <T color={colors.white} numberOfLines={1} style={{ flex: 1 }}>{username}</T>}
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  side: { backgroundColor: colors.wine },
  dash: { position: 'absolute', left: 0, bottom: -4, width: 22, height: 2, backgroundColor: colors.flame, transformOrigin: 'left' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, marginBottom: 20 },
  centered: { justifyContent: 'center', paddingHorizontal: 0 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 48, paddingHorizontal: 12, borderRadius: radius },
  me: { margin: -4, padding: 2, borderRadius: 17, borderWidth: 2, borderColor: 'transparent' },
  share: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    minHeight: 50, marginTop: 14, borderRadius: radius, backgroundColor: colors.flame,
  },
  following: { marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.wineSoft },
});

export default SideNav;
