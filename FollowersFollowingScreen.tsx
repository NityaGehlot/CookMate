import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import PeopleList from './PeopleList';
import { getPeople, Person } from './UserService';
import { Header, Notice, page, screen, Segments } from './ui';
import { RootStackParamList } from './types';

const FollowersFollowingScreen = () => {
  const navigation = useNavigation<any>();
  const { followers, following, show = 'followers' } = useRoute<RouteProp<RootStackParamList, 'FollowersFollowing'>>().params;
  const [section, setSection] = useState<'followers' | 'following'>(show);
  const [people, setPeople] = useState<Person[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setPeople(null);
    setFailed(false);
    getPeople(section === 'followers' ? followers : following)
      .then((found) => { if (current) setPeople(found); })
      .catch((error) => {
        console.error('Loading people failed:', error);
        if (current) setFailed(true);
      });
    return () => { current = false; };
  }, [section, attempt]);

  return (
    <View style={screen}>
      <Header title="People" back />
      <View style={[page, { paddingBottom: 10 }]}>
        <Segments
          value={section}
          onChange={setSection}
          options={[{ key: 'following', label: 'Following' }, { key: 'followers', label: 'Followers' }]}
        />
      </View>
      <PeopleList
        people={people}
        failed={failed}
        onRetry={() => setAttempt(attempt + 1)}
        onOpen={({ uid }) => navigation.navigate('UserProfile', { userId: uid })}
        empty={
          section === 'followers'
            ? <Notice title="No followers yet" message="Upload a recipe so people can find you." action="Upload a recipe" onPress={() => navigation.navigate('UploadRecipeScreen')} />
            : <Notice title="Not following anyone yet" message="Follow people to see what they cook and save." action="Find people" onPress={() => navigation.navigate('SearchUserScreen')} />
        }
      />
    </View>
  );
};

export default FollowersFollowingScreen;
