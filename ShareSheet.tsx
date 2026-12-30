import React, { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { showDialog, showToast } from './Dialog';
import { Pop } from './motion';
import { Button, IconButton, Loading, T, UserRow } from './ui';
import { colors, radius } from './theme';
import { recipeLink } from './links';
import { getFriends, Person, sendMessage } from './UserService';
import { Recipe } from './types';

type Props = { recipe: Pick<Recipe, 'id' | 'title' | 'uploaderId'>; visible: boolean; onClose: () => void };

/** Send a recipe to a friend, or copy its link. */
const ShareSheet = ({ recipe, visible, onClose }: Props) => {
  const navigation = useNavigation<any>();
  const [friends, setFriends] = useState<Person[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setFailed(false);
    getFriends().then(setFriends).catch((error) => {
      console.error('Loading friends failed:', error);
      setFailed(true);
    });
  }, [visible]);

  const send = async (person: Person) => {
    onClose();
    try {
      await sendMessage(person.uid, `Try this: ${recipe.title}`, {
        id: recipe.id, title: recipe.title, ...(recipe.uploaderId ? { ownerId: recipe.uploaderId } : {}),
      });
      showToast(`Sent to ${person.username}`);
    } catch (error) {
      console.error('Sharing failed:', error);
      showDialog({ title: "Couldn't send this recipe", message: 'Check your connection and try again.' });
    }
  };

  const shareLink = async () => {
    const link = recipeLink(recipe);
    onClose();
    try {
      if (Platform.OS !== 'web') await Share.share({ message: `${recipe.title}\n${link}` });
      else {
        await navigator.clipboard.writeText(link);
        showToast('Link copied');
      }
    } catch (error) {
      console.error('Copying a link failed:', error);
      showDialog({ title: "Couldn't copy the link", message: link });
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close" tabIndex={-1} onPress={onClose} />
        <Pop style={styles.pop}><View style={styles.sheet} role="dialog" aria-label="Share">
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
            <T v="h2" style={{ flex: 1 }}>Share</T>
            <IconButton icon="close" label="Close" onPress={onClose} />
          </View>
          <Button label={Platform.OS === 'web' ? 'Copy link' : 'Share link'} icon="link" kind="quiet" onPress={shareLink} />
          <T v="strong" color={colors.mute} style={{ marginTop: 20 }}>Send to a friend</T>
          <ScrollView>
            {failed ? <T style={{ paddingVertical: 12 }}>Couldn't load your friends. Check your connection and try again.</T>
              : !friends ? <Loading />
              : friends.length ? friends.map((person) => <UserRow key={person.uid} uid={person.uid} name={person.username} onPress={() => send(person)} />)
              : (
                <>
                  <T color={colors.mute} style={{ paddingVertical: 8 }}>You can send recipes to people who follow you back.</T>
                  <Button label="Find people" kind="quiet" onPress={() => { onClose(); navigation.navigate('SearchUserScreen'); }} style={{ alignSelf: 'flex-start' }} />
                </>
              )}
          </ScrollView>
        </View></Pop>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, padding: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(24, 28, 28, 0.6)' },
  pop: { width: '100%', maxWidth: 420, maxHeight: '80%' },
  sheet: { maxHeight: '100%', padding: 22, borderRadius: radius, backgroundColor: colors.white },
});

export default ShareSheet;
