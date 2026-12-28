import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import PeopleList from './PeopleList';
import { getAllCooks, Person, searchUsersByPartialUsername } from './UserService';
import { Field, Header, Notice, page, screen } from './ui';

const SearchUserScreen = () => {
  const navigation = useNavigation<any>();
  const [text, setText] = useState('');
  const [people, setPeople] = useState<Person[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setFailed(false);
    let current = true;
    setPeople(null);
    // Wait for a pause in typing before searching
    const timer = setTimeout(async () => {
      try {
        const found = text.trim() ? await searchUsersByPartialUsername(text) : await getAllCooks();
        if (current) setPeople(found);
      } catch (error) {
        console.error('Searching people failed:', error);
        if (current) setFailed(true);
      }
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [text, attempt]);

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
