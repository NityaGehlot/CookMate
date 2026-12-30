import React, { useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { auth } from './firebase';
import { useSlide } from './motion';
import { usePicture } from './pictures';
import { Avatar, T } from './ui';
import { colors, fonts, radius, useWide } from './theme';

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

  // The upload button takes the middle place
  const slot = useSlide(state.index < 2 ? state.index : state.index + 1);
  const [width, setWidth] = useState(0);

  const tabs = state.routes.map((route, index) => {
    const on = state.index === index;
    const color = on ? colors.wine : colors.mute;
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
          ? <View style={[styles.me, on && { borderColor: colors.wine }]}><Avatar uid={uid} size={21} /></View>
          : <Ionicons name={icons[route.name][on ? 0 : 1] as any} size={25} color={color} />}
        <T v="meta" color={color} style={styles.label}>{route.name}</T>
      </Pressable>
    );
  });

  if (wide) return null;
  return (
    <View role="navigation" style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View style={styles.items} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 && <Animated.View style={[styles.dash, { transform: [{ translateX: Animated.add(Animated.multiply(slot, width / 5), width / 10 - 12) }] }]} />}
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
  bar: { paddingTop: 8, backgroundColor: colors.white, borderTopWidth: 2, borderTopColor: colors.ivory },
  items: { flexDirection: 'row', width: '100%', maxWidth: 620, alignSelf: 'center' },
  item: { flex: 1, minHeight: 50, alignItems: 'center', justifyContent: 'center' },
  dash: { position: 'absolute', top: -8, left: 0, width: 24, height: 3, backgroundColor: colors.flame },
  label: { fontFamily: fonts.strong, fontSize: 12, lineHeight: 17 },
  me: { marginVertical: -1, padding: 1, borderRadius: 14, borderWidth: 2, borderColor: 'transparent' },
  share: { width: 54, height: 38, borderRadius: radius, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.wine },
});
