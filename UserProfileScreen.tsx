import React, { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { auth, firestore } from './firebase';
import { MoreToCook, RecipeGrid } from './RecipeGrid';
import { showDialog } from './Dialog';
import { setFollowing } from './UserService';
import { rememberPicture } from './pictures';
import { ProfileTop } from './ProfileParts';
import { Button, fullPage, Header, Loading, Notice, screen, Segments } from './ui';
import { withoutRemoved } from './stored';
import { Recipe } from './types';

const UserProfileScreen = () => {
  const { userId } = useRoute().params as { userId: string };
  const navigation = useNavigation<any>();
  const myId = auth.currentUser?.uid ?? '';
  const [person, setPerson] = useState<any>(null);
  const [uploads, setUploads] = useState<Recipe[]>([]);
  const [favorites, setFavorites] = useState<Recipe[]>([]);
  const [followsMe, setFollowsMe] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [section, setSection] = useState<'uploads' | 'favorites'>('uploads');

  const load = async () => {
    setFailed(false);
    try {
      const [profile, shared, saved] = await Promise.all([
        getDoc(doc(firestore, 'users', userId)),
        getDocs(collection(firestore, 'users', userId, 'uploadedRecipes')),
        getDocs(collection(firestore, 'users', userId, 'favorites')),
      ]);
      const data = profile.data();
      setFollowsMe((data?.following ?? []).includes(myId));
      setUploads(shared.docs.map((r) => ({ ...(r.data() as Recipe), id: r.id, uploaderId: userId })));
      setFavorites(withoutRemoved(saved).map((r) => ({ ...(r.data() as Recipe), id: r.id })));
      rememberPicture(userId, data);
      setPerson(data ?? {});
    } catch (error) {
      console.error('Loading a profile failed:', error);
      setFailed(true);
    }
  };

  useEffect(() => { load(); }, [userId]);

  const followers: string[] = person?.followers ?? [];
  const isFollowing = followers.includes(myId);
  const name = person?.username || 'Unknown cook';

  const toggleFollow = async () => {
    setBusy(true);
    try {
      await setFollowing(userId, !isFollowing);
      setPerson((prev: any) => ({
        ...prev, followers: isFollowing ? followers.filter((id) => id !== myId) : [...followers, myId],
      }));
    } catch (error) {
      console.error('Following failed:', error);
      showDialog({ title: isFollowing ? `Couldn't unfollow ${name}` : `Couldn't follow ${name}`, message: 'Check your connection and try again.' });
    } finally {
      setBusy(false);
    }
  };

  const list = section === 'uploads' ? uploads : favorites;

  return (
    <View style={screen}>
      <Header title={person ? name : 'Profile'} back full />
      <ScrollView contentContainerStyle={[fullPage, { paddingBottom: 40 }]}>
        {failed ? <Notice title="Couldn't load this profile" message="Check your connection and try again." action="Try again" onPress={load} />
          : !person ? <Loading /> : (
          <>
            <ProfileTop
              name={name}
              uid={userId}
              counts={[
                { label: 'following', value: person.following?.length ?? 0 },
                { label: followers.length === 1 ? 'follower' : 'followers', value: followers.length },
                { label: 'uploads', value: uploads.length },
              ]}
            >
              {userId !== myId && (
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 16, maxWidth: 420 }}>
                  <Button
                    label={isFollowing ? 'Unfollow' : 'Follow'}
                    kind={isFollowing ? 'quiet' : 'primary'}
                    busy={busy}
                    onPress={toggleFollow}
                    style={{ flex: 1 }}
                  />
                  {isFollowing && followsMe && (
                    <Button label="Message" style={{ flex: 1 }} onPress={() => navigation.navigate('MessageScreen', { userId, username: name })} />
                  )}
                </View>
              )}
            </ProfileTop>
            <Segments
              value={section}
              onChange={setSection}
              options={[{ key: 'uploads', label: 'Uploads' }, { key: 'favorites', label: 'Saved' }]}
            />
            <View style={{ marginTop: 20 }}>
              <RecipeGrid recipes={list} />
              {list.length === 0 && (
                <Notice
                  title={section === 'uploads' ? 'Nothing uploaded yet' : 'Nothing saved yet'}
                  message={section === 'uploads' ? `Recipes ${name} uploads will show up here.` : `Recipes ${name} saves will show up here.`}
                />
              )}
              {list.length < 6 && <MoreToCook />}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
};

export default UserProfileScreen;
