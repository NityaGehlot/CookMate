import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { clothColor } from './dish';
import { colors } from './theme';

type Props = {
  title: string;
  /** Size of one check. */
  check?: number;
  style?: any;
  /** What sits on the cloth, given the room there is. */
  children?: (width: number, height: number) => React.ReactNode;
};

/** A gingham tablecloth, woven the real way: see-through stripes that darken where they cross. */
const Tablecloth = ({ title, check = 34, style, children }: Props) => {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const thread = { position: 'absolute' as const, backgroundColor: clothColor(title), opacity: 0.26 };
  const stripes = (length: number) => Array.from({ length: Math.ceil(length / check / 2) }, (_, index) => index * check * 2);
  return (
    <View onLayout={(event) => setSize(event.nativeEvent.layout)} style={[styles.cloth, style]}>
      <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
        {stripes(width).map((left) => <View key={`v${left}`} style={[thread, { left, width: check, top: 0, bottom: 0 }]} />)}
        {stripes(height).map((top) => <View key={`h${top}`} style={[thread, { top, height: check, left: 0, right: 0 }]} />)}
      </View>
      {width > 0 && children?.(width, height)}
    </View>
  );
};

const styles = StyleSheet.create({
  cloth: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
});

export default Tablecloth;
