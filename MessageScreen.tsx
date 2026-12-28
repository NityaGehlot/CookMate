import React from 'react';
import { RouteProp, useRoute } from '@react-navigation/native';
import Chat from './Chat';
import MessagesScreen from './MessagesScreen';
import { useWide } from './theme';
import { RootStackParamList } from './types';

/** One chat: the whole screen on phones, beside the list of chats on computers. */
const MessageScreen = () => {
  const { params } = useRoute<RouteProp<RootStackParamList, 'MessageScreen'>>();
  return useWide() ? <MessagesScreen /> : <Chat {...params} back />;
};

export default MessageScreen;
