import React from 'react';
import { Pressable, View } from 'react-native';
import { Avatar, T } from './ui';
import { colors, useWide } from './theme';

type Count = { label: string; value: number; onPress?: () => void };

/** The top of a profile: picture, name and counts. */
export const ProfileTop = ({
  name,
  picture,
  counts,
  children,
}: {
  name: string;
  picture?: string;
  counts: Count[];
  children?: React.ReactNode;
}) => {
  const wide = useWide();
  return (
    <View style={{ marginBottom: wide ? 32 : 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: wide ? 36 : 18 }}>
        <Avatar name={name} uri={picture} size={wide ? 164 : 88} />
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
