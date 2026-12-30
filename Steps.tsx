import React from 'react';
import { View } from 'react-native';
import { T } from './ui';
import { colors, fonts } from './theme';

/** A recipe's steps, in order. */
const Steps = ({ steps }: { steps: string[] }) =>
  steps.length === 0 ? <T color={colors.mute}>No steps listed for this recipe.</T> : (
    <>
      {steps.map((step, index) => (
        <View key={index} style={{ flexDirection: 'row', gap: 14, paddingVertical: 10 }}>
          <T style={{ width: 30, fontFamily: fonts.heading, fontSize: 28, lineHeight: 30, color: colors.accent }}>{index + 1}</T>
          <T style={{ flex: 1, maxWidth: 620, fontSize: 18, lineHeight: 28 }}>{step}</T>
        </View>
      ))}
    </>
  );

export default Steps;
