import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Avatar, Button, T } from './ui';
import { useBlocked } from './blocks';
import { showDialog } from './Dialog';
import { colors, radius } from './theme';
import { followerText, Person, setFollowing } from './UserService';

/** People to follow: a column beside the page on computers, a row to swipe on phones. */
const Cooks = ({ cooks, column, onChange }: { cooks: Person[]; column?: boolean; onChange?: (uid: string, on: boolean) => void }) => {
  const navigation = useNavigation<any>();
  const [followed, setFollowed] = useState<string[]>([]);

  const toggle = async ({ uid, username }: Person) => {
    const follow = !followed.includes(uid);
    try {
      await setFollowing(uid, follow);
      setFollowed((prev) => (follow ? [...prev, uid] : prev.filter((id) => id !== uid)));
      onChange?.(uid, follow);
    } catch (error) {
      console.error('Following failed:', error);
      showDialog({ title: `Couldn't ${follow ? 'follow' : 'unfollow'} ${username}`, message: 'Check your connection and try again.' });
    }
  };

  const blocked = useBlocked();
  const shown = cooks.filter(({ uid }) => !blocked.has(uid));
  const list = shown.map((cook) => {
    const on = followed.includes(cook.uid);
    return (
      <View
        key={cook.uid}
        style={column
          ? { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }
          : { width: 132, alignItems: 'center', gap: 10, padding: 14, borderRadius: radius, backgroundColor: colors.ivory }}
      >
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={cook.username}
          onPress={() => navigation.navigate('UserProfile', { userId: cook.uid })}
          style={column ? { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 } : { alignItems: 'center', gap: 6 }}
        >
          <View style={!column && { borderRadius: 40, backgroundColor: colors.white }}>
            <Avatar uid={cook.uid} name={cook.username} size={column ? 44 : 60} />
          </View>
          <View style={column ? { flex: 1 } : { alignItems: 'center' }}>
            <T v="strong" numberOfLines={1}>{cook.username}</T>
            <T v="meta" color={colors.mute}>{followerText(cook.followersCount)}</T>
          </View>
        </Pressable>
        <Button
          label={on ? 'Following' : 'Follow'}
          kind={on ? (column ? 'quiet' : 'onColor') : 'primary'}
          onPress={() => toggle(cook)}
          style={{ minHeight: 40, paddingHorizontal: 14, alignSelf: column ? 'center' : 'stretch' }}
        />
      </View>
    );
  });

  if (!shown.length) return null;
  return (
    <View style={{ marginBottom: 26 }}>
      <T v="h2" style={{ marginBottom: 10 }}>Cooks to follow</T>
      {column ? list : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>{list}</ScrollView>}
    </View>
  );
};

export default Cooks;
