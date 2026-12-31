import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import PeopleList from './PeopleList';
import { matchNames } from './matching';
import { getEveryone, Person } from './UserService';
import { Field, Header, Notice, page, screen } from './ui';

const SearchUserScreen = () => {
  const navigation = useNavigation<any>();
  const [text, setText] = useState('');
  const [everyone, setEveryone] = useState<Person[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setFailed(false);
    getEveryone().then(setEveryone).catch((error) => {
      console.error('Loading people failed:', error);
      setFailed(true);
    });
  }, [attempt]);

  // Without a name to look for, only show people to follow
  const people = everyone && (text.trim() ? matchNames(everyone, text, ({ username }) => username) : everyone.filter(({ followed }) => !followed));

  return (
    <View style={screen}>
      <Header title="Find people" back />
      <View style={[page, { paddingBottom: 10 }]}>
        <Field placeholder="Search by username" left="search" value={text} onChangeText={setText} autoCapitalize="none" autoFocus />
      </View>
      <PeopleList
        people={people}
        failed={failed}
        onRetry={() => setAttempt(attempt + 1)}
        onOpen={({ uid }) => navigation.navigate('UserProfile', { userId: uid })}
        empty={text.trim() ? <Notice title={`No one called "${text.trim()}"`} message="Check the spelling, or try part of the name." /> : <Notice title="You follow everyone" message="New cooks show up here as they join." />}
      />
    </View>
  );
};

export default SearchUserScreen;
