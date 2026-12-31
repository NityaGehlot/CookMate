import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Avatar, Button, T } from './ui';
import { useBlocked } from './blocks';
import { showDialog } from './Dialog';
import { colors } from './theme';
import { followerText, haveAskedToFollow, Person, setFollowing, stopAskingToFollow } from './UserService';

/** People to follow: a column beside the page on computers, a row to swipe on phones. */
const Cooks = ({ cooks, column, onChange }: { cooks: Person[]; column?: boolean; onChange?: (uid: string, on: boolean) => void }) => {
  const navigation = useNavigation<any>();
  const [followed, setFollowed] = useState<string[]>([]);
  const [asked, setAsked] = useState<string[]>([]); // to follow private accounts

  const privateIds = cooks.filter(({ isPrivate }) => isPrivate).map(({ uid }) => uid).join();
  useEffect(() => {
    if (!privateIds) return;
    const ids = privateIds.split(',');
    Promise.all(ids.map(haveAskedToFollow))
      .then((answers) => setAsked(ids.filter((_, index) => answers[index])))
      .catch((error) => console.error('Loading follow requests failed:', error));
  }, [privateIds]);

  const toggle = async ({ uid, username }: Person) => {
    const follow = !followed.includes(uid);
    try {
      if (asked.includes(uid)) {
        await stopAskingToFollow(uid);
        setAsked((prev) => prev.filter((id) => id !== uid));
        return;
      }
      if (await setFollowing(uid, follow) === 'asked') {
        setAsked((prev) => [...prev, uid]);
        return;
      }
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
    const waiting = asked.includes(cook.uid);
    const on = waiting || followed.includes(cook.uid);
    return (
      <View
        key={cook.uid}
        style={column
          ? { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }
          : { width: 132, alignItems: 'center', gap: 10, padding: 14, borderRadius: 18, backgroundColor: colors.petal }}
      >
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={cook.username}
          onPress={() => navigation.navigate('UserProfile', { userId: cook.uid })}
          style={column ? { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 } : { alignItems: 'center', gap: 6 }}
        >
          <View style={!column && { borderRadius: 40, backgroundColor: colors.page }}>
            <Avatar uid={cook.uid} name={cook.username} size={column ? 44 : 60} />
          </View>
          <View style={column ? { flex: 1 } : { alignItems: 'center' }}>
            <T v="strong" numberOfLines={1}>{cook.username}</T>
            <T v="meta" color={colors.mute} numberOfLines={2} style={!column && { textAlign: 'center' }}>{cook.reason ?? followerText(cook.followersCount)}</T>
          </View>
        </Pressable>
        <Button
          label={waiting ? 'Requested' : on ? 'Following' : 'Follow'}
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
