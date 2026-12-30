import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { recipeFacts, useRecipeActions } from './recipes';
import { native, Rise, Settle, useArrival, useCalm } from './motion';
import { Button, IconButton, Photo, T } from './ui';
import { colors, radius, useContentWidth } from './theme';
import { Recipe } from './types';

const each = 6500;

/** A few recipes taking turns, big. It waits while someone is pointing at it, and can be paused. */
const Spotlight = ({ recipes }: { recipes: Recipe[] }) => {
  const { open } = useRecipeActions();
  const width = useContentWidth();
  const side = width >= 760;
  const calm = useCalm();
  const focused = useIsFocused();
  const [index, setIndex] = useState(0);
  const [before, setBefore] = useState<number>(); // stays underneath while the next photo fades in
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;
  const reached = useRef(0);
  const playing = !paused && !held && !calm && focused;

  const go = (next: number) => {
    reached.current = 0;
    progress.setValue(0);
    setBefore(index);
    setIndex((next + recipes.length) % recipes.length);
  };

  useEffect(() => {
    if (!playing) return;
    const run = Animated.timing(progress, { toValue: 1, duration: each * (1 - reached.current), easing: Easing.linear, useNativeDriver: native });
    run.start(({ finished }) => { if (finished) go(index + 1); });
    // Carries on from here after a pause
    return () => progress.stopAnimation((value) => { reached.current = value < 1 ? value : 0; });
  }, [playing, index]);

  const recipe = recipes[index];
  const facts = recipeFacts(recipe) || [recipe.area, recipe.category !== 'Miscellaneous' && recipe.category].filter(Boolean).join(', ');
  const hold = Platform.OS === 'web' ? { onPointerEnter: () => setHeld(true), onPointerLeave: () => setHeld(false), onFocus: (event: any) => { if (event.target.matches(':focus-visible')) setHeld(true); }, onBlur: () => setHeld(false) } : {};

  return (
    <View role="region" aria-label="Recipes to try" style={[styles.box, side ? { height: 420 } : { height: 380 }]} {...hold}>
      <View style={[styles.photos, side && { left: '42%' }]}>
        {before !== undefined && before !== index && <Photo uri={recipes[before].image} title={recipes[before].title} size={700} style={StyleSheet.absoluteFill} />}
        <FadeIn key={index}><Photo uri={recipe.image} title={recipe.title} size={700} style={StyleSheet.absoluteFill} /></FadeIn>
        {!side && <View style={[StyleSheet.absoluteFill, styles.shade]} />}
      </View>

      <View style={[styles.words, side ? { width: '42%', padding: 36 } : { width: '100%', padding: 20 }]}>
        <View key={index} style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Rise by={side ? 170 : 90}>
            <T v="h1" color={colors.white} numberOfLines={side ? 3 : 2} style={[{ paddingBottom: 6 }, side && { fontSize: 52, lineHeight: 54 }]}>{recipe.title}</T>
          </Rise>
          {facts !== '' && <Rise by={30} delay={140}><T color={side ? colors.sand : colors.white} numberOfLines={1}>{facts}</T></Rise>}
        </View>
        <View style={styles.controls}>
          <Button label="See recipe" name={`See ${recipe.title}`} kind="flame" onPress={() => open(recipe)} style={{ minHeight: 46, marginRight: 'auto' }} />
          {!calm && <IconButton icon={paused ? 'play' : 'pause'} label={paused ? 'Play' : 'Pause'} color={colors.white} onPress={() => { setPaused(!paused); setHeld(false); }} />}
          <IconButton icon="arrow-back" label="Last recipe" color={colors.white} onPress={() => go(index - 1)} />
          <IconButton icon="arrow-forward" label="Another recipe" color={colors.white} onPress={() => go(index + 1)} />
        </View>
        <View style={styles.bars} aria-hidden>
          {recipes.map(({ id }, bar) => (
            <View key={id} style={styles.bar}>
              {bar < index || (calm && bar === index) ? <View style={styles.done} />
                : bar === index && <Animated.View style={[styles.done, { transformOrigin: 'left', transform: [{ scaleX: progress }] }]} />}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
};

const FadeIn = ({ children }: { children: React.ReactNode }) => (
  <Animated.View style={[StyleSheet.absoluteFill, { opacity: useArrival(true, 1100) }]}>
    <Settle style={StyleSheet.absoluteFill}>{children}</Settle>
  </Animated.View>
);

const styles = StyleSheet.create({
  box: { marginBottom: 32, borderRadius: radius, overflow: 'hidden', backgroundColor: colors.wine },
  photos: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  shade: { [Platform.OS === 'web' ? 'backgroundImage' : 'experimental_backgroundImage']: 'linear-gradient(rgba(24, 28, 28, 0.1), rgba(24, 28, 28, 0.86))' } as any,
  words: { flex: 1 },
  controls: { flexDirection: 'row', alignItems: 'center', marginTop: 18 },
  bars: { flexDirection: 'row', gap: 6, marginTop: 16 },
  bar: { flex: 1, height: 3, backgroundColor: 'rgba(255, 255, 255, 0.28)' },
  done: { width: '100%', height: 3, backgroundColor: colors.flame },
});

export default Spotlight;
