import React, { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { collection, doc, onSnapshot, orderBy, query } from 'firebase/firestore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { auth, firestore } from './firebase';
import { useBlocked } from './blocks';
import { useMe } from './me';
import { showSafety } from './Safety';
import { showDialog } from './Dialog';
import { Field, Header, IconButton, Loading, Notice, page, screen, T } from './ui';
import { colors } from './theme';
import { useRecipeActions } from './recipes';
import { chatIdWith, sendMessage, SharedRecipe } from './UserService';

type Message = { id: string; text: string; senderId: string; recipe?: SharedRecipe };

/** The messages between you and one friend. */
const Chat = ({ userId, username, back }: { userId: string; username: string; back?: boolean }) => {
  const { open } = useRecipeActions();
  const blocked = useBlocked().has(userId);
  const mineOff = useMe()?.messages === false;
  const [theirsOff, setTheirsOff] = useState(false);
  const { bottom } = useSafeAreaInsets();
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState('');
  const list = useRef<FlatList>(null);

  useEffect(
    () => onSnapshot(
      query(collection(firestore, 'chats', chatIdWith(userId), 'messages'), orderBy('createdAt', 'asc')),
      (snapshot) => setMessages(snapshot.docs.map((message) => ({ ...(message.data() as Message), id: message.id }))),
      (error) => {
        console.error('Loading messages failed:', error);
        setFailed(true);
      }
    ),
    [userId]
  );

  useEffect(
    () => onSnapshot(doc(firestore, 'users', userId), (person) => setTheirsOff(person.data()?.messages === false), () => {}),
    [userId]
  );

  const closed = blocked ? `You blocked ${username}, so you can't message each other.`
    : mineOff ? "You've turned messages off. Turn them on in Settings, under Privacy."
    : theirsOff ? `${username} has turned messages off.` : '';

  const send = async () => {
    const message = text.trim();
    if (!message) return;
    setText('');
    try {
      await sendMessage(userId, message);
    } catch (error) {
      console.error('Sending a message failed:', error);
      setText(message); // Keep what they wrote
      showDialog({ title: "Couldn't send your message", message: 'Check your connection and try again.' });
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={screen}>
      <Header
        title={username} back={back}
        right={!blocked && <IconButton icon="ellipsis-horizontal" label="Report or block" onPress={() => showSafety({ kind: 'person', id: userId, text: username, ownerId: userId, ownerName: username })} />}
      />
      <FlatList
        ref={list}
        data={messages ?? []}
        keyExtractor={(message) => message.id}
        style={{ flex: 1 }}
        contentContainerStyle={[page, { paddingBottom: 16, gap: 8 }]}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
        renderItem={({ item }) => {
          const mine = item.senderId === auth.currentUser?.uid;
          const color = mine ? colors.white : colors.ink;
          const { recipe } = item;
          return (
            <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
              <T color={color}>{item.text}</T>
              {recipe && (
                <Pressable
                  accessibilityRole="link"
                  onPress={() => open({ id: recipe.id, title: recipe.title, uploaderId: recipe.ownerId } as any)}
                  style={{ minHeight: 36, justifyContent: 'center' }}
                >
                  <T v="strong" color={color} style={{ textDecorationLine: 'underline' }}>Open recipe</T>
                </Pressable>
              )}
            </View>
          );
        }}
        ListEmptyComponent={
          failed ? <Notice title="Couldn't load your messages" message="Check your connection, then open this chat again." />
            : !messages ? <Loading />
            : <Notice title={`Say hi to ${username}`} message="You can also send recipes from any recipe page." />
        }
      />
      <View style={[page, { paddingTop: 8, paddingBottom: bottom + 16 }]}>
        {closed ? <T color={colors.mute}>{closed}</T> : <Field
          placeholder={`Message ${username}`}
          value={text}
          onChangeText={setText}
          onSubmitEditing={send}
          submitBehavior="submit"
          returnKeyType="send"
          right={<IconButton icon="send" label="Send" color={colors.accent} onPress={send} />}
        />}
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  bubble: { maxWidth: '80%', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 20 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.beet, borderBottomRightRadius: 6 },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.petal, borderBottomLeftRadius: 6 },
});

export default Chat;
