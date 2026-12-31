import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { addDoc, collection, deleteDoc, doc, limit, onSnapshot, orderBy, query, serverTimestamp } from 'firebase/firestore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { auth, firestore } from './firebase';
import { Avatar, Field, IconButton, Loading, Notice, T } from './ui';
import { colors } from './theme';
import { useBlocked } from './blocks';
import { showSafety } from './Safety';
import { getPeople } from './UserService';

type Comment = { id: string; text: string; authorId: string; createdAt: Date };

const commentsOf = (recipeId: string | number) => collection(firestore, 'recipes', String(recipeId), 'comments');

/** The newest comments on a recipe, kept up to date while the page is open. */
export const useComments = (recipeId: string | number) => {
  const [comments, setComments] = useState<Comment[] | null>(null); // null while loading
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setComments(null);
    setFailed(false);
    return onSnapshot(
      query(commentsOf(recipeId), orderBy('createdAt', 'desc'), limit(100)),
      (snapshot) => setComments(snapshot.docs.map((comment) => {
        const { text, authorId, createdAt } = comment.data();
        // A comment you just sent has no server time yet
        return { id: comment.id, text, authorId, createdAt: createdAt?.toDate() ?? new Date() };
      })),
      (error) => {
        console.error('Loading comments failed:', error);
        setFailed(true);
      }
    );
  }, [recipeId]);

  const blocked = useBlocked();
  return { comments: comments && comments.filter(({ authorId }) => !blocked.has(authorId)), failed };
};

/** How many comments a recipe has. Leave out the recipe to skip looking. */
export const useCommentCount = (recipeId?: string | number) => {
  const blocked = useBlocked();
  const [authors, setAuthors] = useState<string[]>([]);
  useEffect(() => {
    if (recipeId === undefined) return;
    return onSnapshot(
      query(commentsOf(recipeId), orderBy('createdAt', 'desc'), limit(100)),
      (snapshot) => setAuthors(snapshot.docs.map((comment) => comment.data().authorId)),
      () => {} // The comments panel says so if they can't load
    );
  }, [recipeId]);
  return authors.filter((author) => !blocked.has(author)).length;
};

const timeAgo = (date: Date) => {
  const minutes = Math.floor((Date.now() - date.getTime()) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} hr ago`;
  const days = Math.floor(minutes / (24 * 60));
  if (days < 7) return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

type Props = ReturnType<typeof useComments> & {
  recipeId: string | number;
  /** The signed-in person shared this recipe, so they can remove any comment on it. */
  isMine: boolean;
  onClose: () => void;
  /** Inside a panel that has its own heading. */
  embedded?: boolean;
  /** Goes up each time someone asks to write a comment. */
  writeRequests?: number;
};

const Comments = ({ recipeId, isMine, comments, failed, onClose, embedded, writeRequests = 0 }: Props) => {
  const navigation = useNavigation<any>();
  const { bottom } = useSafeAreaInsets();
  const [names, setNames] = useState<Record<string, string>>({});
  const [text, setText] = useState('');
  const [deleting, setDeleting] = useState<string>(); // the comment being asked about
  const [problem, setProblem] = useState('');
  const myId = auth.currentUser?.uid;

  const field = useRef<TextInput>(null);
  useEffect(() => { if (writeRequests) field.current?.focus(); }, [writeRequests]);

  const authors = [...new Set(comments?.map(({ authorId }) => authorId))].sort().join();
  useEffect(() => {
    if (!authors) return;
    getPeople(authors.split(','))
      .then((people) => setNames(Object.fromEntries(people.map(({ uid, username }) => [uid, username]))))
      .catch((error) => console.error('Loading names failed:', error));
  }, [authors]);

  const post = async () => {
    const comment = text.trim();
    if (!comment) return;
    setText('');
    setProblem('');
    try {
      await addDoc(commentsOf(recipeId), { text: comment, authorId: myId, createdAt: serverTimestamp() });
    } catch (error: any) {
      // A shaky connection can send it twice. This means the first one saved.
      if (error.code === 'already-exists') return;
      console.error('Posting a comment failed:', error);
      setText(comment); // Keep what they wrote
      setProblem("Couldn't post your comment. Check your connection and try again.");
    }
  };

  const remove = async (id: string) => {
    setDeleting(undefined);
    setProblem('');
    try {
      await deleteDoc(doc(commentsOf(recipeId), id));
    } catch (error) {
      console.error('Deleting a comment failed:', error);
      setProblem("Couldn't delete that comment. Check your connection and try again.");
    }
  };

  const openProfile = (userId: string) => {
    onClose();
    if (userId === myId) navigation.navigate('Main', { screen: 'Profile' });
    else navigation.navigate('UserProfile', { userId });
  };

  return (
    <View style={{ flex: 1 }}>
      {!embedded && (
        <View style={styles.top}>
          <T v="h2" style={{ flex: 1 }}>Comments</T>
          <IconButton icon="close" label="Close comments" onPress={onClose} />
        </View>
      )}
      <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16 }}>
        {!failed && comments?.length ? comments.map((item) => {
          const name = names[item.authorId] ?? '';
          return (
            <View key={item.id} style={styles.comment}>
              <Pressable accessibilityRole="link" accessibilityLabel={`${name || 'This cook'}'s profile`} onPress={() => openProfile(item.authorId)}>
                <Avatar uid={item.authorId} name={name} size={38} />
              </Pressable>
              <View style={{ flex: 1 }}>
                <T v="meta" color={colors.mute}><T v="strong">{name}</T>  {timeAgo(item.createdAt)}</T>
                <T>{item.text}</T>
                {deleting === item.id && (
                  <View style={{ flexDirection: 'row', gap: 20 }}>
                    <TextButton label="Delete comment" color={colors.alert} onPress={() => remove(item.id)} />
                    <TextButton label="Keep it" color={colors.mute} onPress={() => setDeleting(undefined)} />
                  </View>
                )}
              </View>
              {item.authorId !== myId && name !== '' && (
                <IconButton
                  icon="ellipsis-horizontal" label={`More about ${name}'s comment`} color={colors.mute}
                  onPress={() => {
                    if (!embedded) onClose();
                    showSafety({ kind: 'comment', id: item.id, recipeId: String(recipeId), text: item.text, ownerId: item.authorId, ownerName: name });
                  }}
                />
              )}
              {(isMine || item.authorId === myId) && deleting !== item.id && (
                <IconButton icon="trash-outline" label="Delete" color={colors.mute} onPress={() => setDeleting(item.id)} />
              )}
            </View>
          );
        }) : (
          failed ? <Notice title="Couldn't load comments" message="Check your connection, then open this recipe again." />
            : !comments ? <Loading />
            : <Notice title="No comments yet" message="Made it? Say how it turned out, or what you'd change." />
        )}
      </ScrollView>
      <View style={[styles.write, { paddingBottom: bottom + 16 }]}>
        {problem !== '' && <T v="meta" color={colors.alert} accessibilityLiveRegion="polite" style={{ marginBottom: 8 }}>{problem}</T>}
        <Field
          ref={field}
          placeholder="Add a comment"
          value={text}
          onChangeText={setText}
          onSubmitEditing={post}
          submitBehavior="submit"
          returnKeyType="send"
          maxLength={500}
          right={<IconButton icon="send" label="Post comment" color={colors.accent} onPress={post} />}
        />
      </View>
    </View>
  );
};

const TextButton = ({ label, color, onPress }: { label: string; color: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 44, justifyContent: 'center' }}>
    <T v="strong" color={color}>{label}</T>
  </Pressable>
);

/** On phones, comments slide up over the recipe. */
export const CommentSheet = ({ visible, ...props }: Props & { visible: boolean }) => (
  <Modal visible={visible} transparent animationType="slide" onRequestClose={props.onClose}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close" tabIndex={-1} onPress={props.onClose} />
      <View style={styles.sheet} role="dialog" aria-label="Comments"><Comments {...props} /></View>
    </KeyboardAvoidingView>
  </Modal>
);

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 10, paddingVertical: 14 },
  comment: { flexDirection: 'row', gap: 12, paddingVertical: 10 },
  write: { paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 2, borderTopColor: colors.petal },
  sheet: {
    height: '75%', width: '100%', maxWidth: 620, alignSelf: 'center', borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden', backgroundColor: colors.page,
    boxShadow: '0 -6px 30px rgba(52, 20, 58, 0.3)',
  },
});

export default Comments;
