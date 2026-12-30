import React, { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { auth, firestore } from './firebase';
import { useFavorites } from './FavoritesContext';
import { useHistory } from './HistoryContext';
import { MoreToCook, RecipeGrid } from './RecipeGrid';
import { useBlocked } from './blocks';
import { showDialog, showToast } from './Dialog';
import { choosePhoto, toProfilePicture } from './photo';
import { rememberPicture, usePicture } from './pictures';
import { ProfileTop } from './ProfileParts';
import { Button, fullPage, Header, IconButton, Loading, Notice, screen, Segments } from './ui';
import { useWide } from './theme';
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
  const wide = useWide();
  const [savingPicture, setSavingPicture] = useState(false);
  const blocked = useBlocked();
  const user = auth.currentUser;
  const picture = usePicture(user?.uid);

  const load = useCallback(async () => {
    if (!user) return;
    setFailed(false);
    try {
      const [profile, recipes] = await Promise.all([
        getDoc(doc(firestore, 'users', user.uid)),
        getDocs(collection(firestore, 'users', user.uid, 'uploadedRecipes')),
      ]);
      rememberPicture(user.uid, profile.data());
      setMe(profile.data() ?? {});
      setUploads(recipes.docs.map((recipe) => ({ ...(recipe.data() as Recipe), id: recipe.id, uploaderId: user.uid })));
    } catch (error) {
      console.error('Loading your profile failed:', error);
      setFailed(true);
    }
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const savePicture = async (profilePicture: string) => {
    setSavingPicture(true);
    try {
      await setDoc(doc(firestore, 'users', user!.uid), { profilePicture }, { merge: true });
      rememberPicture(user!.uid, { profilePicture });
      showToast(profilePicture ? 'Profile photo saved' : 'Profile photo removed');
    } catch (error) {
      console.error('Saving a profile photo failed:', error);
      showDialog({ title: profilePicture ? "Couldn't save your photo" : "Couldn't remove your photo", message: 'Check your connection and try again.' });
    } finally {
      setSavingPicture(false);
    }
  };

  const changePicture = async () => {
    const chosen = await choosePhoto(toProfilePicture, { aspect: [1, 1] });
    if (chosen) savePicture(chosen);
  };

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
        full
        right={
          <>
            <IconButton icon="search" label="Find people" onPress={() => navigation.navigate('SearchUserScreen')} />
            {!wide && <IconButton icon="chatbubble-outline" label="Messages" onPress={() => navigation.navigate('MessagesScreen')} />}
            <IconButton icon="log-out-outline" label="Log out" onPress={confirmLogOut} />
          </>
        }
      />
      <ScrollView contentContainerStyle={[fullPage, { paddingBottom: 40 }]}>
        <ProfileTop
          name={me?.username || user?.email?.split('@')[0] || 'You'}
          uid={user?.uid ?? ''}
          onChangePicture={changePicture}
          counts={[
            { label: 'following', value: following.length, onPress: () => showPeople('following') },
            { label: followers.length === 1 ? 'follower' : 'followers', value: followers.length, onPress: () => showPeople('followers') },
            { label: 'uploads', value: uploads?.length ?? 0 },
          ]}
        >
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 }}>
            <Button label={picture ? 'Change photo' : 'Add a profile photo'} kind="quiet" busy={savingPicture} onPress={changePicture} style={{ minHeight: 44 }} />
            {picture && !savingPicture && <Button label="Remove photo" kind="quiet" onPress={() => savePicture('')} style={{ minHeight: 44 }} />}
            {blocked.size > 0 && <Button label="Blocked people" kind="quiet" onPress={() => navigation.navigate('BlockedScreen')} style={{ minHeight: 44 }} />}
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
