import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { T } from './ui';
import { colors, fonts, useWide } from './theme';

const icons: Record<string, [string, string]> = {
  Home: ['home', 'home-outline'],
  Explore: ['compass', 'compass-outline'],
  Groceries: ['cart', 'cart-outline'],
  Profile: ['person', 'person-outline'],
};

/** Tabs along the bottom on phones, and down the left side on computers. */
export const NavigationBar = ({ state, navigation }: BottomTabBarProps) => {
  const wide = useWide();
  const insets = useSafeAreaInsets();

  return (
    <View
      role="navigation"
      style={wide ? styles.side : [styles.bottom, { paddingBottom: Math.max(insets.bottom, 10) }]}
    >
      {wide && (
        <View style={styles.brand}>
          <Image source={require('./assets/images/CookMateLogo.png')} style={styles.logo} resizeMode="contain" />
          <T v="h2">CookMate</T>
        </View>
      )}
      {state.routes.map((route, index) => {
        const on = state.index === index;
        const color = on ? colors.beet : colors.mute;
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
            style={wide ? [styles.sideItem, on && { backgroundColor: colors.petal }] : styles.bottomItem}
          >
            <Ionicons name={icons[route.name][on ? 0 : 1] as any} size={25} color={color} />
            <T v={wide ? 'body' : 'meta'} color={color} style={{ fontFamily: fonts.strong }}>{route.name}</T>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  bottom: {
    flexDirection: 'row', paddingTop: 10, backgroundColor: colors.white, borderTopWidth: 2, borderTopColor: colors.petal,
  },
  bottomItem: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  side: { width: 230, paddingHorizontal: 18, paddingTop: 28, gap: 4, backgroundColor: colors.white },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, marginBottom: 24 },
  logo: { width: 38, height: 42 },
  sideItem: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 50, paddingHorizontal: 14, borderRadius: 14 },
});
