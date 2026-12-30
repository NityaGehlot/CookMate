import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { auth } from './firebase';
import { usePicture } from './pictures';
import { Avatar, T } from './ui';
import { colors, fonts, useWide } from './theme';

const icons: Record<string, [string, string]> = {
  Home: ['home', 'home-outline'],
  Explore: ['compass', 'compass-outline'],
  Groceries: ['cart', 'cart-outline'],
  Profile: ['person', 'person-outline'],
};

/** The bar along the bottom on phones, with a button in the middle for sharing. Computers get SideNav. */
export const NavigationBar = ({ state, navigation }: BottomTabBarProps) => {
  const insets = useSafeAreaInsets();
  const wide = useWide();
  const uid = auth.currentUser?.uid;
  const picture = usePicture(uid);

  const tabs = state.routes.map((route, index) => {
    const on = state.index === index;
    const color = on ? colors.accent : colors.mute;
    return (
      <Pressable
        key={route.key}
        role="link"
        accessibilityLabel={route.name}
        aria-current={on ? 'page' : undefined}
        onPress={() => {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!on && !event.defaultPrevented) navigation.navigate(route.name);
        }}
        style={styles.item}
      >
        {route.name === 'Profile' && picture
          ? <View style={[styles.me, on && { borderColor: colors.accent }]}><Avatar uid={uid} size={21} /></View>
          : <Ionicons name={icons[route.name][on ? 0 : 1] as any} size={25} color={color} />}
        <T v="meta" color={color} style={styles.label}>{route.name}</T>
      </Pressable>
    );
  });

  if (wide) return null;
  return (
    <View role="navigation" style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View style={styles.items}>
        {tabs.slice(0, 2)}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Upload a recipe"
          onPress={() => navigation.navigate('UploadRecipeScreen')}
          style={({ pressed }) => [styles.item, pressed && { opacity: 0.7 }]}
        >
          <View style={styles.share}>
            <Ionicons name="add" size={28} color={colors.white} />
          </View>
        </Pressable>
        {tabs.slice(2)}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: { paddingTop: 8, backgroundColor: colors.page, borderTopWidth: 2, borderTopColor: colors.petal },
  items: { flexDirection: 'row', width: '100%', maxWidth: 620, alignSelf: 'center' },
  item: { flex: 1, minHeight: 50, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.strong, fontSize: 12, lineHeight: 17 },
  me: { marginVertical: -1, padding: 1, borderRadius: 14, borderWidth: 2, borderColor: 'transparent' },
  share: { width: 54, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.beet },
});
