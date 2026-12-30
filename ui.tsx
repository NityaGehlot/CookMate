import React, { useState } from 'react';
import {
  ActivityIndicator, Animated, Image, Pressable, StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextProps, View, ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dishPicture } from './dish';
import Tablecloth from './Tablecloth';
import { ease, native, smooth, useCalm, useSlide } from './motion';
import { usePicture } from './pictures';
import { colors, fonts, radius } from './theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

type TProps = TextProps & { v?: 'h1' | 'h2' | 'h3' | 'body' | 'strong' | 'meta'; color?: string };

/** All text in the app. */
export const T = ({ v = 'body', color = colors.ink, style, ...props }: TProps) => (
  <Text role={v === 'h1' || v === 'h2' ? 'heading' : undefined} {...props} style={[type[v], { color }, style]} />
);

type ButtonProps = {
  label: string;
  /** What screen readers say, for buttons with only an icon. */
  name?: string;
  onPress?: () => void;
  kind?: 'primary' | 'quiet' | 'danger' | 'flame' | 'onColor';
  icon?: IconName;
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

const buttonColors = {
  primary: [colors.wine, colors.white],
  quiet: [colors.ivory, colors.wine],
  danger: [colors.danger, colors.white],
  flame: [colors.flame, colors.ink],
  onColor: [colors.white, colors.wine],
};

export const Button = ({ label, name, onPress, kind = 'primary', icon, busy, disabled, style }: ButtonProps) => {
  const [background, text] = buttonColors[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name ?? label}
      disabled={busy || disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button, { backgroundColor: background, opacity: disabled ? 0.45 : pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }, smooth('transform, opacity', 180), style,
      ]}
    >
      {busy ? <ActivityIndicator color={text} /> : (
        <>
          {icon && <Ionicons name={icon} size={20} color={text} />}
          {label !== '' && <Text style={[styles.buttonText, { color: text }]}>{label}</Text>}
        </>
      )}
    </Pressable>
  );
};

type IconButtonProps = {
  icon: IconName;
  label: string;
  onPress: () => void;
  color?: string;
  background?: string;
  selected?: boolean;
};

export const IconButton = ({ icon, label, onPress, color = colors.ink, background, selected }: IconButtonProps) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={selected === undefined ? undefined : { selected }}
    onPress={onPress}
    style={({ pressed }) => [styles.iconButton, { backgroundColor: background, opacity: pressed ? 0.6 : 1 }]}
  >
    <Ionicons name={icon} size={24} color={color} />
  </Pressable>
);

type FieldProps = TextInputProps & {
  ref?: React.Ref<TextInput>; label?: string; dark?: boolean; right?: React.ReactNode; left?: IconName; fieldColor?: string };

/** A text field. `label` shows above it; without one the placeholder names it. */
export const Field = ({ label, dark, right, left, fieldColor, style, multiline, ...props }: FieldProps) => {
  const [focused, setFocused] = useState(false);
  return (
    <View>
      {label && <T v="strong" style={{ marginBottom: 6 }}>{label}</T>}
      <View
        style={[
          styles.field,
          { backgroundColor: fieldColor ?? (dark ? colors.wineSoft : colors.ivory) },
          multiline && { alignItems: 'flex-start' },
          focused && { borderColor: dark || fieldColor ? colors.flame : colors.wine },
        ]}
      >
        {left && <Ionicons name={left} size={22} color={colors.mute} style={{ marginRight: 10 }} />}
        <TextInput
          accessibilityLabel={label ?? props.placeholder}
          placeholderTextColor={dark ? colors.sand : colors.mute}
          multiline={multiline}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...props}
          style={[styles.input, { color: dark ? colors.white : colors.ink }, multiline && styles.multiline, style]}
        />
        {right}
      </View>
    </View>
  );
};

/** Recipe sites offer several sizes of each photo; ask for the one we show. */
const sized = (uri: string, size: number) => {
  if (uri.startsWith('https://www.themealdb.com/images/media/meals/')) return size > 450 ? uri : `${uri}/${size > 200 ? 'large' : 'small'}`;
  return size > 200 ? uri.replace(/-\d+x\d+(\.\w+)$/, '-636x393$1') : uri;
};

const seen = new Set<string>(); // photos that have loaded before show right away

/** A dish photo that fills whatever shape it's given. It fades in once it has loaded. */
export const Photo = ({ uri, title, size = 400, style }: { uri?: string; title?: string; /** About how wide it shows. */ size?: number; style?: any }) => {
  const [failed, setFailed] = useState<string>();
  const calm = useCalm();
  const [shown] = useState(() => new Animated.Value(!uri || seen.has(uri) ? 1 : 0));
  if (!uri || failed === uri) {
    if (title) {
      return (
        <Tablecloth title={title} check={size > 450 ? 36 : 22} style={style}>
          {(width, height) => <Plate title={title} size={Math.min(width, height) * 0.68} />}
        </Tablecloth>
      );
    }
    return (
      <View style={[styles.emptyPlate, style]}>
        <Ionicons name="restaurant-outline" size={40} color={colors.mute} />
      </View>
    );
  }
  return (
    <View style={[{ backgroundColor: colors.ivory, overflow: 'hidden' }, style]}>
      <Animated.Image
        source={{ uri: sized(uri, size) }}
        onLoad={() => {
          Animated.timing(shown, { toValue: 1, duration: calm || seen.has(uri) ? 0 : 500, easing: ease, useNativeDriver: native }).start();
          seen.add(uri);
        }}
        onError={() => setFailed(uri)}
        resizeMode="cover"
        style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', opacity: shown }]}
        accessibilityIgnoresInvertColors
      />
    </View>
  );
};

/** CookMate's signature: the main dish on a page is shown on a round plate. */
export const Plate = ({ uri, title, size, style }: { uri?: string; title?: string; size: number; style?: any }) => {
  const [failed, setFailed] = useState<string>();
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if ((!uri || failed === uri) && title) {
    return (
      <View style={[shape, styles.dish, style]}>
        <View style={[StyleSheet.absoluteFill, { margin: size * 0.1, borderRadius: size / 2, borderWidth: Math.max(1, size * 0.008), borderColor: colors.line }]} />
        <Text aria-hidden style={{ fontSize: size * 0.42, lineHeight: size * 0.54 }}>{dishPicture(title)}</Text>
      </View>
    );
  }
  if (!uri || failed === uri) {
    return (
      <View style={[shape, styles.emptyPlate, style]}>
        <Ionicons name="restaurant-outline" size={size * 0.35} color={colors.mute} />
      </View>
    );
  }
  return (
    <Image
      source={{ uri: sized(uri, size) }}
      onError={() => setFailed(uri)}
      style={[shape, { backgroundColor: colors.line }, style]}
      accessibilityIgnoresInvertColors
    />
  );
};

/** Someone's profile picture, or their first letter if they haven't added one. */
export const Avatar = ({ uid, name, size = 52 }: { uid?: string; name?: string; size?: number }) => {
  const picture = usePicture(uid);
  return picture ? <Plate uri={picture} size={size} /> : (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={{ fontFamily: fonts.heading, fontSize: size * 0.42, color: colors.wine }}>
        {name?.charAt(0).toUpperCase() || '?'}
      </Text>
    </View>
  );
};

export const UserRow = ({ uid, name, detail, chosen, onPress }: { uid: string; name: string; detail?: string; chosen?: boolean; onPress: () => void }) => (
  <Pressable
    accessibilityRole="button"
    onPress={onPress}
    style={({ pressed }) => [styles.userRow, chosen && styles.chosenRow, pressed && { opacity: 0.6 }]}
  >
    <Avatar uid={uid} name={name} />
    <View style={{ flex: 1 }}>
      <T v="h3">{name}</T>
      {detail && <T v="meta" color={colors.mute}>{detail}</T>}
    </View>
    <Ionicons name="chevron-forward" size={20} color={colors.mute} />
  </Pressable>
);

/** Two to four choices, one selected. */
export const Segments = <K extends string>({ options, value, onChange }: {
  options: { key: K; label: string }[]; value: K; onChange: (key: K) => void;
}) => {
  const [width, setWidth] = useState(0);
  const at = useSlide(options.findIndex(({ key }) => key === value));
  const each = (width - 8) / options.length;
  return (
  <View style={styles.segments} role="tablist" onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
    {width > 0 && <Animated.View style={[styles.chosenSegment, { width: each, transform: [{ translateX: Animated.multiply(at, each) }] }]} />}
    {options.map(({ key, label }) => (
      <Pressable
        key={key}
        role="tab"
        aria-selected={key === value}
        onPress={() => onChange(key)}
        style={styles.segment}
      >
        <T v="strong" color={key === value ? colors.wine : colors.mute}>{label}</T>
      </Pressable>
    ))}
  </View>
  );
};

export const Chip = ({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) => (
  <Pressable
    role="radio"
    aria-checked={on}
    onPress={onPress}
    style={({ hovered }: any) => [styles.chip, smooth('background-color', 200), hovered && { backgroundColor: colors.line }, on && { backgroundColor: colors.wine }]}
  >
    <T v="strong" color={on ? colors.white : colors.ink}>{label}</T>
  </Pressable>
);

export const CheckRow = ({ label, on, onPress, strike }: { label: string; on: boolean; onPress: () => void; strike?: boolean }) => (
  <Pressable role="checkbox" aria-checked={on} aria-label={label} onPress={onPress} style={styles.checkRow}>
    <View style={[styles.checkBox, on && { backgroundColor: colors.leaf, borderColor: colors.leaf }]}>
      {on && <Ionicons name="checkmark" size={17} color={colors.white} />}
    </View>
    <T
      style={[{ flex: 1 }, strike && on && { textDecorationLine: 'line-through' }]}
      color={strike && on ? colors.mute : colors.ink}
    >
      {label}
    </T>
  </Pressable>
);

/** What a list shows when it's empty or couldn't load: what happened, and what to do. */
export const Notice = ({ title, message, action, onPress }: {
  title: string; message: string; action?: string; onPress?: () => void;
}) => (
  <View style={styles.notice}>
    <T v="h3">{title}</T>
    <T color={colors.mute} style={{ marginTop: 4 }}>{message}</T>
    {action && <Button label={action} kind="quiet" onPress={onPress} style={{ marginTop: 16, alignSelf: 'flex-start' }} />}
  </View>
);

export const Loading = ({ color = colors.wine }: { color?: string }) => (
  <ActivityIndicator accessibilityLabel="Loading" size="large" color={color} style={{ margin: 40 }} />
);

/** Page title, with a back button on screens opened from another one. */
export const Header = ({ title, back, right, full }: { title: string; back?: boolean; right?: React.ReactNode; full?: boolean }) => {
  const navigation = useNavigation<any>();
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.header, full && fullPage, { paddingTop: top + 22 }]}>
      {back && (
        <View style={{ marginLeft: -10 }}>
          <IconButton
            icon="chevron-back"
            label="Back"
            onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main'))}
          />
        </View>
      )}
      <T v="h1" style={{ flex: 1 }} numberOfLines={1}>{title}</T>
      {right}
    </View>
  );
};

/** Keeps content a readable width on big screens. */
export const page: ViewStyle = { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 22 };
/** For pages of photos, which can use the whole window. */
export const fullPage: ViewStyle = { width: '100%', maxWidth: 1560, alignSelf: 'center', paddingHorizontal: 22 };
export const screen: ViewStyle = { flex: 1, backgroundColor: colors.white };

const type = StyleSheet.create({
  h1: { fontFamily: fonts.heading, fontSize: 42, lineHeight: 46, letterSpacing: -0.4 },
  h2: { fontFamily: fonts.heading, fontSize: 29, lineHeight: 34 },
  h3: { fontFamily: fonts.title, fontSize: 17, lineHeight: 23 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  strong: { fontFamily: fonts.strong, fontSize: 15, lineHeight: 21 },
  meta: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
});

const styles = StyleSheet.create({
  button: {
    minHeight: 50, borderRadius: radius, paddingHorizontal: 22, flexDirection: 'row', gap: 8,
    alignItems: 'center', justifyContent: 'center',
  },
  buttonText: { fontFamily: fonts.title, fontSize: 16 },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  field: { flexDirection: 'row', alignItems: 'center', minHeight: 52, borderRadius: radius, paddingLeft: 14, paddingRight: 4, borderWidth: 2, borderColor: 'transparent' },
  input: { flex: 1, minWidth: 0, minHeight: 44, fontFamily: fonts.body, fontSize: 16, paddingHorizontal: 4, outlineStyle: 'none' as any },
  multiline: { minHeight: 130, paddingVertical: 14, textAlignVertical: 'top' },
  dish: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white, boxShadow: '0 6px 18px rgba(24, 28, 28, 0.22)' },
  emptyPlate: { backgroundColor: colors.ivory, alignItems: 'center', justifyContent: 'center' },
  avatar: { backgroundColor: colors.ivory, alignItems: 'center', justifyContent: 'center' },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 },
  chosenRow: { backgroundColor: colors.ivory, borderRadius: radius, marginHorizontal: -10, paddingHorizontal: 10 },
  segments: { flexDirection: 'row', width: '100%', maxWidth: 560, padding: 4, borderRadius: radius, backgroundColor: colors.ivory },
  chosenSegment: { position: 'absolute', left: 4, top: 4, bottom: 4, borderRadius: radius - 2, backgroundColor: colors.white },
  segment: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 42, justifyContent: 'center', paddingHorizontal: 16, borderRadius: radius, backgroundColor: colors.ivory },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46, paddingVertical: 6 },
  checkBox: {
    width: 24, height: 24, borderRadius: 8, borderWidth: 2, borderColor: '#A39A8B', backgroundColor: colors.white,
    alignItems: 'center', justifyContent: 'center',
  },
  notice: { paddingVertical: 24 },
  header: { ...page, flexDirection: 'row', alignItems: 'center', gap: 4, paddingBottom: 16 },
});
