import React, { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { doc, getDoc } from 'firebase/firestore';
import { auth, firestore } from './firebase';
import { MoreToCook, RecipeGrid } from './RecipeGrid';
import { useBlocked } from './blocks';
import { unblock } from './SettingsPages';
import { showSafety } from './Safety';
import { showDialog, showToast } from './Dialog';
import { getTheirRecipes, haveAskedToFollow, setFollowing, stopAskingToFollow } from './UserService';
import { rememberPicture } from './pictures';
import { ProfileTop } from './ProfileParts';
import { Button, fullPage, Header, IconButton, Loading, Notice, screen, Segments } from './ui';
import { withoutRemoved } from './stored';
import { Recipe } from './types';

const UserProfileScreen = () => {
  const { userId } = useRoute().params as { userId: string };
  const navigation = useNavigation<any>();
  const myId = auth.currentUser?.uid ?? '';
  const [person, setPerson] = useState<any>(null);
  const [uploads, setUploads] = useState<Recipe[]>([]);
  const [favorites, setFavorites] = useState<Recipe[]>([]);
  const [asked, setAsked] = useState(false); // to follow a private account
  const [followsMe, setFollowsMe] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [section, setSection] = useState<'uploads' | 'favorites'>('uploads');

  const load = async () => {
    setFailed(false);
    try {
      const [profile, shared, saved] = await Promise.all([
        getDoc(doc(firestore, 'users', userId)),
        getTheirRecipes(userId, 'uploadedRecipes'),
        getTheirRecipes(userId, 'favorites'),
      ]);
      const data = profile.data();
      setFollowsMe((data?.following ?? []).includes(myId));
      setUploads(shared.map((r) => ({ ...(r.data() as Recipe), id: r.id, uploaderId: userId })));
      setFavorites(withoutRemoved(saved).map((r) => ({ ...(r.data() as Recipe), id: r.id })));
      rememberPicture(userId, data);
      setAsked(Boolean(data?.private) && userId !== myId && !(data?.followers ?? []).includes(myId) && await haveAskedToFollow(userId));
      setPerson(data ?? {});
    } catch (error) {
      console.error('Loading a profile failed:', error);
      setFailed(true);
    }
  };

  // Blocking and unblocking change who follows who
  const isBlocked = useBlocked().has(userId);
  useEffect(() => { load(); }, [userId, isBlocked]);

  const followers: string[] = person?.followers ?? [];
  const isFollowing = followers.includes(myId);
  const name = person?.username || 'Unknown cook';

  const toggleFollow = async () => {
    setBusy(true);
    try {
      if (asked) {
        await stopAskingToFollow(userId);
        setAsked(false);
        return;
      }
      if (await setFollowing(userId, !isFollowing) === 'asked') {
        setAsked(true);
        showToast(`We'll let ${name} know you want to follow them`);
        return;
      }
      if (isFollowing && person.private) { // Their recipes are hidden from you now
        await load();
        return;
      }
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

  const hidden = person?.private && !isFollowing && userId !== myId;
  const list = section === 'uploads' ? uploads : favorites;

  return (
    <View style={screen}>
      <Header
        title={person ? name : 'Profile'} back full
        right={person?.username && userId !== myId && !isBlocked && (
          <IconButton icon="ellipsis-horizontal" label="Report or block" onPress={() => showSafety({ kind: 'person', id: userId, text: name, ownerId: userId, ownerName: name })} />
        )}
      />
      <ScrollView contentContainerStyle={[fullPage, { paddingBottom: 40 }]}>
        {failed ? <Notice title="Couldn't load this profile" message="Check your connection and try again." action="Try again" onPress={load} />
          : !person ? <Loading />
          : isBlocked ? <Notice title={`You blocked ${name}`} message="They can't follow you, message you or see your recipes." action="Unblock" onPress={() => unblock(userId, name)} /> : (
          <>
            <ProfileTop
              name={name}
              uid={userId}
              bio={person.bio}
              isPrivate={person.private}
              counts={[
                { label: 'following', value: person.following?.length ?? 0 },
                { label: followers.length === 1 ? 'follower' : 'followers', value: followers.length },
                ...(hidden ? [] : [{ label: uploads.length === 1 ? 'upload' : 'uploads', value: uploads.length }]),
              ]}
            >
              {userId !== myId && (
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 16, maxWidth: 420 }}>
                  <Button
                    label={isFollowing ? 'Unfollow' : asked ? 'Cancel request' : 'Follow'}
                    kind={isFollowing || asked ? 'quiet' : 'primary'}
                    busy={busy}
                    onPress={toggleFollow}
                    style={{ flex: 1 }}
                  />
                  {isFollowing && followsMe && person.messages !== false && (
                    <Button label="Message" style={{ flex: 1 }} onPress={() => navigation.navigate('MessageScreen', { userId, username: name })} />
                  )}
                </View>
              )}
            </ProfileTop>
            {hidden ? (
              <>
                <Notice title="This account is private" message={asked ? `You'll see ${name}'s recipes if they accept your request.` : `Follow ${name} to ask to see their recipes.`} />
                <MoreToCook />
              </>
            ) : (
              <>
                {person.showSaved !== false && <Segments
                  value={section}
                  onChange={setSection}
                  options={[{ key: 'uploads', label: 'Uploads' }, { key: 'favorites', label: 'Saved' }]}
                />}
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
          </>
        )}
      </ScrollView>
    </View>
  );
};

export default UserProfileScreen;
