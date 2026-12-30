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
          <T style={{ width: 34, fontFamily: fonts.heading, fontSize: 38, lineHeight: 36, color: colors.wine }}>{index + 1}</T>
          <T style={{ flex: 1, maxWidth: 620, fontSize: 17, lineHeight: 27 }}>{step}</T>
        </View>
      ))}
    </>
  );

export default Steps;
