import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Avatar, T } from './ui';
import { colors, useWide } from './theme';

type Count = { label: string; value: number; onPress?: () => void };

/** The top of a profile: picture, name and counts. */
export const ProfileTop = ({
  name,
  uid,
  onChangePicture,
  counts,
  children,
}: {
  name: string;
  uid: string;
  /** On your own profile, tapping the picture changes it. */
  onChangePicture?: () => void;
  counts: Count[];
  children?: React.ReactNode;
}) => {
  const wide = useWide();
  return (
    <View style={{ marginBottom: wide ? 32 : 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: wide ? 36 : 18 }}>
        <Pressable disabled={!onChangePicture} accessibilityLabel={onChangePicture && 'Change your profile photo'} tabIndex={-1} onPress={onChangePicture}>
          <Avatar uid={uid} name={name} size={wide ? 164 : 88} />
          {onChangePicture && <View style={[styles.camera, wide && { right: 8, bottom: 8 }]}><Ionicons name="camera" size={18} color={colors.white} /></View>}
        </Pressable>
        <View style={{ flex: 1 }}>
          <T v={wide ? 'h1' : 'h2'} numberOfLines={1}>
            {name}
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 }}>
            {counts.map(({ label, value, onPress }) => (
              <Pressable
                key={label}
                disabled={!onPress}
                accessibilityRole={onPress ? 'link' : undefined}
                onPress={onPress}
                style={{ minHeight: 40, justifyContent: 'center' }}
              >
                <T v="meta" color={colors.mute}>
                  <T v="strong">{value}</T> {label}
                </T>
              </Pressable>
            ))}
          </View>
          {wide && children}
        </View>
      </View>
      {!wide && children}
    </View>
  );
};

const styles = StyleSheet.create({
  camera: {
    position: 'absolute', right: -2, bottom: -2, width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: colors.white,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.beet,
  },
});
