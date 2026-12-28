import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import PeopleList from './PeopleList';
import { getFriends, Person } from './UserService';
import { Header, Notice, screen } from './ui';

const MessagesScreen = () => {
  const navigation = useNavigation<any>();
  const [friends, setFriends] = useState<Person[] | null>(null);
  const [failed, setFailed] = useState(false);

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

  return (
    <View style={screen}>
      <Header title="Messages" back />
      <PeopleList
        people={friends}
        failed={failed}
        onRetry={load}
        onOpen={({ uid, username }) => navigation.navigate('MessageScreen', { userId: uid, username })}
        empty={<Notice title="No friends to message yet" message="You can message people who follow you back." action="Find people" onPress={() => navigation.navigate('SearchUserScreen')} />}
      />
    </View>
  );
};

export default MessagesScreen;
