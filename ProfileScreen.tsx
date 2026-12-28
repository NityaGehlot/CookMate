import React, { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { auth, firestore } from './firebase';
import { useFavorites } from './FavoritesContext';
import { useHistory } from './HistoryContext';
import RecipeCard from './RecipeCard';
import { showDialog } from './Dialog';
import { ProfileTop } from './ProfileParts';
import { Button, Header, IconButton, Loading, Notice, page, screen, Segments } from './ui';
import { Recipe } from './types';

type Section = 'uploads' | 'favorites' | 'history';

const ProfileScreen = () => {
  const navigation = useNavigation<any>();
  const { favorites } = useFavorites();
  const { history, removeHistory } = useHistory();
  const [section, setSection] = useState<Section>('uploads');
  const [me, setMe] = useState<any>(null);
  const [uploads, setUploads] = useState<Recipe[] | null>(null);
  const [failed, setFailed] = useState(false);
  const user = auth.currentUser;

  const load = useCallback(async () => {
    if (!user) return;
    setFailed(false);
    try {
      const [profile, recipes] = await Promise.all([
        getDoc(doc(firestore, 'users', user.uid)),
        getDocs(collection(firestore, 'users', user.uid, 'uploadedRecipes')),
      ]);
      setMe(profile.data() ?? {});
      setUploads(recipes.docs.map((recipe) => ({ ...(recipe.data() as Recipe), id: recipe.id, uploaderId: user.uid })));
    } catch (error) {
      console.error('Loading your profile failed:', error);
      setFailed(true);
    }
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const followers: string[] = me?.followers ?? [];
  const following: string[] = me?.following ?? [];
  const showPeople = (show: 'followers' | 'following') =>
    navigation.navigate('FollowersFollowingScreen', { followers, following, show });

  const confirmLogOut = () =>
    showDialog({
      title: 'Log out of CookMate?',
      message: 'Your recipes and groceries stay saved to your account.',
      actions: [{ label: 'Stay', kind: 'quiet' }, { label: 'Log out', onPress: () => auth.signOut() }],
    });

  const list = section === 'uploads' ? uploads ?? [] : section === 'favorites' ? favorites : history;
  const upload = () => navigation.navigate('UploadRecipeScreen');
  const findRecipe = () => navigation.navigate('Home');

  return (
    <View style={screen}>
      <Header
        title="Profile"
        right={
          <>
            <IconButton icon="search" label="Find people" onPress={() => navigation.navigate('SearchUserScreen')} />
            <IconButton icon="chatbubble-outline" label="Messages" onPress={() => navigation.navigate('MessagesScreen')} />
            <IconButton icon="log-out-outline" label="Log out" onPress={confirmLogOut} />
          </>
        }
      />
      <ScrollView contentContainerStyle={[page, { paddingBottom: 40 }]}>
        <ProfileTop
          name={me?.username || user?.email?.split('@')[0] || 'You'}
          picture={me?.profilePicture}
          counts={[
            { label: 'following', value: following.length, onPress: () => showPeople('following') },
            { label: followers.length === 1 ? 'follower' : 'followers', value: followers.length, onPress: () => showPeople('followers') },
            { label: 'shared', value: uploads?.length ?? 0 },
          ]}
        />
        <Segments
          value={section}
          onChange={setSection}
          options={[{ key: 'uploads', label: 'Shared' }, { key: 'favorites', label: 'Saved' }, { key: 'history', label: 'History' }]}
        />
        <View style={{ marginTop: 14 }}>
          {section === 'uploads' && uploads && uploads.length > 0 && (
            <Button label="Share a recipe" icon="add" kind="quiet" onPress={upload} style={{ marginBottom: 6 }} />
          )}
          {section !== 'uploads' && list.length > 0 && (
            <Button
              label="Search and filter"
              icon="search"
              kind="quiet"
              onPress={() => navigation.navigate(section === 'favorites' ? 'Favorite' : 'History')}
              style={{ marginBottom: 6 }}
            />
          )}
          {list.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              onRemove={section === 'history' ? () => removeHistory(recipe.id) : undefined}
            />
          ))}
          {list.length === 0 && (
            section === 'favorites' ? <Notice title="Nothing saved yet" message="Tap the heart on any recipe to keep it here." action="Find a recipe" onPress={findRecipe} />
            : section === 'history' ? <Notice title="No history yet" message="Recipes you open show up here so you can find them again." action="Find a recipe" onPress={findRecipe} />
            : failed ? <Notice title="Couldn't load your recipes" message="Check your connection and try again." action="Try again" onPress={load} />
            : !uploads ? <Loading />
            : <Notice title="Share your first recipe" message="Recipes you share show up here and in Explore." action="Share a recipe" onPress={upload} />
          )}
        </View>
      </ScrollView>
    </View>
  );
};

export default ProfileScreen;
