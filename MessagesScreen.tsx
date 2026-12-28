import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import Chat from './Chat';
import PeopleList from './PeopleList';
import { getFriends, Person } from './UserService';
import { Header, Notice, screen, T } from './ui';
import { colors, useWide } from './theme';
import { RootStackParamList } from './types';

/** Your chats. On computers the open chat sits beside the list. */
const MessagesScreen = () => {
  const navigation = useNavigation<any>();
  const opened = useRoute<RouteProp<RootStackParamList, 'MessageScreen'>>().params;
  const wide = useWide();
  const [friends, setFriends] = useState<Person[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [chosen, setChosen] = useState(opened);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setFriends(await getFriends());
    } catch (error) {
      console.error('Loading friends failed:', error);
      setFailed(true);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const list = (
    <>
      <Header title="Messages" back={!wide} />
      <PeopleList
        people={friends}
        failed={failed}
        onRetry={load}
        chosen={wide ? chosen?.userId : undefined}
        onOpen={({ uid, username }) =>
          wide ? setChosen({ userId: uid, username }) : navigation.navigate('MessageScreen', { userId: uid, username })}
        empty={<Notice title="No friends to message yet" message="You can message people who follow you back." action="Find people" onPress={() => navigation.navigate('SearchUserScreen')} />}
      />
    </>
  );

  if (!wide) return <View style={screen}>{list}</View>;
  return (
    <View style={[screen, { flexDirection: 'row' }]}>
      <View style={styles.list}>{list}</View>
      <View style={{ flex: 1 }}>
        {chosen ? <Chat key={chosen.userId} {...chosen} /> : (
          <View style={styles.none}>
            <T v="h2">Pick a friend to chat with</T>
            <T color={colors.mute}>Recipes you send each other show up here too.</T>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  list: { width: 340, borderRightWidth: 2, borderRightColor: colors.petal },
  none: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 40, backgroundColor: colors.petal },
});

export default MessagesScreen;
