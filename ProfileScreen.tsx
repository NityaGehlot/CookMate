import React, { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { collection, getDocs } from 'firebase/firestore';
import { auth, firestore } from './firebase';
import { useFavorites } from './FavoritesContext';
import { useHistory } from './HistoryContext';
import { MoreToCook, RecipeGrid } from './RecipeGrid';
import { useFollowRequests, useMe } from './me';
import { ProfileTop, useMyPicture } from './ProfileParts';
import { Button, fullPage, Header, IconButton, Loading, Notice, screen, Segments } from './ui';
import { useWide } from './theme';
import { Recipe } from './types';

type Section = 'uploads' | 'favorites' | 'history';

const ProfileScreen = () => {
  const navigation = useNavigation<any>();
  const { favorites } = useFavorites();
  const { history, removeHistory } = useHistory();
  const [section, setSection] = useState<Section>('uploads');
  const me = useMe();
  const waiting = useFollowRequests().length;
  const [uploads, setUploads] = useState<Recipe[] | null>(null);
  const [failed, setFailed] = useState(false);
  const wide = useWide();
  const picture = useMyPicture();
  const user = auth.currentUser;

  const load = useCallback(async () => {
    if (!user) return;
    setFailed(false);
    try {
      const recipes = await getDocs(collection(firestore, 'users', user.uid, 'uploadedRecipes'));
      setUploads(recipes.docs.map((recipe) => ({ ...(recipe.data() as Recipe), id: recipe.id, uploaderId: user.uid })));
    } catch (error) {
      console.error('Loading your recipes failed:', error);
      setFailed(true);
    }
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const followers: string[] = me?.followers ?? [];
  const following: string[] = me?.following ?? [];
  const showPeople = (show: 'followers' | 'following') =>
    navigation.navigate('FollowersFollowingScreen', { followers, following, show });

  const list = section === 'uploads' ? uploads ?? [] : section === 'favorites' ? favorites : history;
  const upload = () => navigation.navigate('UploadRecipeScreen');
  const findRecipe = () => navigation.navigate('Home');

  return (
    <View style={screen}>
      <Header
        title="Profile"
        full
        right={
          <>
            <IconButton icon="search" label="Find people" onPress={() => navigation.navigate('SearchUserScreen')} />
            {!wide && <IconButton icon="chatbubble-outline" label="Messages" onPress={() => navigation.navigate('MessagesScreen')} />}
            <IconButton icon="settings-outline" label="Settings" onPress={() => navigation.navigate('Settings')} />
          </>
        }
      />
      <ScrollView contentContainerStyle={[fullPage, { paddingBottom: 40 }]}>
        <ProfileTop
          name={me?.username || user?.email?.split('@')[0] || 'You'}
          uid={user?.uid ?? ''}
          bio={me?.bio}
          isPrivate={me?.private}
          onChangePicture={picture.change}
          counts={[
            { label: 'following', value: following.length, onPress: () => showPeople('following') },
            { label: followers.length === 1 ? 'follower' : 'followers', value: followers.length, onPress: () => showPeople('followers') },
            { label: uploads?.length === 1 ? 'upload' : 'uploads', value: uploads?.length ?? 0 },
          ]}
        >
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 }}>
            <Button label="Edit profile" kind="quiet" onPress={() => navigation.navigate('Settings', { page: 'profile' })} style={{ minHeight: 44 }} />
            {waiting > 0 && (
              <Button
                label={`${waiting} follow ${waiting === 1 ? 'request' : 'requests'}`}
                onPress={() => navigation.navigate('Settings', { page: 'requests' })} style={{ minHeight: 44 }}
              />
            )}
          </View>
        </ProfileTop>
        <Segments
          value={section}
          onChange={setSection}
          options={[{ key: 'uploads', label: 'Uploads' }, { key: 'favorites', label: 'Saved' }, { key: 'history', label: 'History' }]}
        />
        <View style={{ marginTop: 20 }}>
          {section !== 'uploads' && list.length > 0 && (
            <Button
              label="Search and filter"
              icon="search"
              kind="quiet"
              onPress={() => navigation.navigate(section === 'favorites' ? 'Favorite' : 'History')}
              style={{ marginBottom: 18, alignSelf: 'flex-start' }}
            />
          )}
          <RecipeGrid recipes={list} onRemove={section === 'history' ? (recipe) => removeHistory(recipe.id) : undefined} />
          {list.length === 0 && (
            section === 'favorites' ? <Notice title="Nothing saved yet" message="Tap Save on any recipe to keep it here." action="Find a recipe" onPress={findRecipe} />
            : section === 'history' ? <Notice title="No history yet" message="Recipes you open show up here so you can find them again." action="Find a recipe" onPress={findRecipe} />
            : failed ? <Notice title="Couldn't load your recipes" message="Check your connection and try again." action="Try again" onPress={load} />
            : !uploads ? <Loading />
            : <Notice title="Upload your first recipe" message="Recipes you upload show up here and in Explore." action="Upload a recipe" onPress={upload} />
          )}
          {list.length < 6 && <MoreToCook title={section === 'uploads' ? 'Need an idea?' : 'More to cook'} />}
        </View>
      </ScrollView>
    </View>
  );
};

export default ProfileScreen;
