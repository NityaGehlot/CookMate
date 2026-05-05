import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { RouteProp, useRoute, useNavigation } from '@react-navigation/native';
import { RootStackParamList } from './types';
import { getAuth } from 'firebase/auth';
import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore';
import { firestore } from './firebase';
import BackButton from './BackButton';


type MessageScreenRouteProp = RouteProp<RootStackParamList, 'MessageScreen'>;

const MessageScreen = () => {
  const route = useRoute<MessageScreenRouteProp>();
  const { userId: otherUserId, username } = route.params;
  const navigation = useNavigation();
  const currentUser = getAuth().currentUser;
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState('');

  const chatId =
    currentUser && currentUser.uid > otherUserId
      ? `${currentUser.uid}_${otherUserId}`
      : `${otherUserId}_${currentUser?.uid}`;

  useEffect(() => {
    const messagesRef = collection(firestore, 'chats', chatId, 'messages');
    const q = query(messagesRef, orderBy('createdAt', 'asc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setMessages(msgs);
    });

    return () => unsubscribe();
  }, [chatId]);

  const sendMessage = async () => {
    if (!input.trim() || !currentUser) return;

    const messagesRef = collection(firestore, 'chats', chatId, 'messages');

    await addDoc(messagesRef, {
      text: input,
      senderId: currentUser.uid,
      receiverId: otherUserId,
      createdAt: serverTimestamp(),
    });

    setInput('');
  };

  const renderItem = ({ item }: { item: any }) => {
    const isSender = item.senderId === currentUser?.uid;

    return (
      <View style={[styles.messageBubble, isSender ? styles.sender : styles.receiver]}>
        <Text style={styles.messageText}>{item.text}</Text>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
      keyboardVerticalOffset={90}
    >
    <View style={styles.headerRow}>
        <BackButton/>
        <Text style={styles.headerText}>Chat with {username}</Text>
    </View>



      <FlatList
        data={messages}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 20 }}
      />

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Type a message..."
        />
        <TouchableOpacity onPress={sendMessage} style={styles.sendButton}>
          <Text style={styles.sendText}>Send</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    fontSize: 22,
    fontWeight: 'bold',
    padding: 20,
    borderBottomWidth: 1,
    borderColor: '#ddd',
  },
  messageBubble: {
    margin: 10,
    padding: 10,
    borderRadius: 10,
    maxWidth: '70%',
  },
  sender: {
    alignSelf: 'flex-end',
    backgroundColor: '#DCF8C5',
  },
  receiver: {
    alignSelf: 'flex-start',
    backgroundColor: '#eee',
  },
  messageText: {
    fontSize: 16,
  },
  inputContainer: {
    flexDirection: 'row',
    padding: 10,
    borderTopWidth: 1,
    borderColor: '#ddd',
    backgroundColor: '#fff',
  },
  input: {
    flex: 1,
    paddingHorizontal: 15,
    paddingVertical: 10,
    backgroundColor: '#f2f2f2',
    borderRadius: 20,
  },
  sendButton: {
    justifyContent: 'center',
    paddingHorizontal: 15,
  },
  sendText: {
    color: '#007AFF',
    fontWeight: '600',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderColor: '#ddd',
  },
  headerText: {
    fontSize: 22,
    fontWeight: 'bold',
  },

});

export default MessageScreen;
