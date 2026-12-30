import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleProp, View, ViewStyle } from 'react-native';

/** Browsers can't hand animations to the phone's graphics thread. */
export const native = Platform.OS !== 'web';
/** Quick to start and slow to settle. Everything in CookMate moves this way. */
export const ease = Easing.bezier(0.22, 1, 0.36, 1);

// Some people ask their phone or computer for less motion
let calm = Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const listeners = new Set<() => void>();
const setCalm = (next: boolean) => {
  calm = next;
  listeners.forEach((listener) => listener());
};
AccessibilityInfo.isReduceMotionEnabled().then(setCalm).catch(() => {});
AccessibilityInfo.addEventListener('reduceMotionChanged', setCalm);
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const read = () => calm;

/** True if this person wants less motion. Things should then just be where they end up. */
export const useCalm = () => useSyncExternalStore(subscribe, read, read);

/** Goes from 0 to 1 the first time `on` is true. */
export const useArrival = (on = true, duration = 900, delay = 0) => {
  const still = useCalm();
  const value = useRef(new Animated.Value(still ? 1 : 0)).current;
  const arrived = useRef(false);
  useEffect(() => {
    if (!on || arrived.current) return;
    arrived.current = true;
    if (still) {
      value.setValue(1);
      return;
    }
    Animated.timing(value, { toValue: 1, duration, delay, easing: ease, useNativeDriver: native }).start();
  }, [on, still]);
  return value;
};

type RiseProps = { children: React.ReactNode; on?: boolean; delay?: number; /** At least as tall as what's inside. */ by?: number; style?: StyleProp<ViewStyle> };

/** Words that come up from behind an edge, like a title card. */
export const Rise = ({ children, on, delay, by = 90, style }: RiseProps) => {
  const arrival = useArrival(on, 1000, delay);
  return (
    <View style={[{ overflow: 'hidden' }, style]}>
      <Animated.View style={{ transform: [{ translateY: arrival.interpolate({ inputRange: [0, 1], outputRange: [by, 0] }) }] }}>
        {children}
      </Animated.View>
    </View>
  );
};

/** A photo that starts a little too close and settles into its frame. */
export const Settle = ({ children, on, style }: { children: React.ReactNode; on?: boolean; style?: StyleProp<ViewStyle> }) => {
  const arrival = useArrival(on, 1800);
  return (
    <Animated.View style={[style, { transform: [{ scale: arrival.interpolate({ inputRange: [0, 1], outputRange: [1.12, 1] }) }] }]}>
      {children}
    </Animated.View>
  );
};

/** For popups: they grow into place. */
export const Pop = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => {
  const arrival = useArrival(true, 320);
  return (
    <Animated.View style={[style, { transform: [{ scale: arrival.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }]}>
      {children}
    </Animated.View>
  );
};

/** A quick bounce when something like a heart gets switched on. */
export const Bounce = ({ on, children }: { on?: boolean; children: React.ReactNode }) => {
  const still = useCalm();
  const scale = useRef(new Animated.Value(1)).current;
  const before = useRef(on);
  useEffect(() => {
    if (on && !before.current && !still) {
      scale.setValue(0.6);
      Animated.spring(scale, { toValue: 1, friction: 3, tension: 160, useNativeDriver: native }).start();
    }
    before.current = on;
  }, [on]);
  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>;
};

/** Slides to wherever `position` says, starting there without moving. */
export const useSlide = (position: number) => {
  const still = useCalm();
  const [value] = useState(() => new Animated.Value(position));
  useEffect(() => {
    if (still) value.setValue(position);
    else Animated.timing(value, { toValue: position, duration: 380, easing: ease, useNativeDriver: native }).start();
  }, [position, still]);
  return value;
};

/** Lets the browser smooth out hover changes. Phones have no hover, so they ignore it. */
export const smooth = (what: string, milliseconds = 300): any =>
  Platform.OS === 'web' ? { transitionProperty: what, transitionDuration: `${milliseconds}ms`, transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)' } : null;
