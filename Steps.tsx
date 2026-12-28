import React from 'react';
import { View } from 'react-native';
import { T } from './ui';
import { colors, fonts } from './theme';

/** A recipe's steps, in order. */
const Steps = ({ steps }: { steps: string[] }) =>
  steps.length === 0 ? <T color={colors.mute}>No steps listed for this recipe.</T> : (
    <>
      {steps.map((step, index) => (
        <View key={index} style={{ flexDirection: 'row', gap: 14, paddingVertical: 8 }}>
          <T style={{ width: 24, fontFamily: fonts.heading, fontSize: 21, color: colors.beet }}>{index + 1}</T>
          <T style={{ flex: 1, maxWidth: 620 }}>{step}</T>
        </View>
      ))}
    </>
  );

export default Steps;
