import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, FlatList, StyleSheet, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { searchUsersByPartialUsername } from './UserService';
import type { StackNavigationProp } from '@react-navigation/stack';
import type { RootStackParamList } from './types';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { getAuth } from 'firebase/auth';

const SearchUserScreen = () => {
  const [username, setUsername] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const navigation = useNavigation<StackNavigationProp<RootStackParamList, 'Search'>>();
  const currentUser = getAuth().currentUser;

  useEffect(() => {
    const fetchUsers = async () => {
      if (username.trim().length === 0) {
        setResults([]);
        return;
      }

      const matches = await searchUsersByPartialUsername(username);

      // Exclude the current user by comparing the user ID properly
      const filteredMatches = matches.filter((user: any) => user.uid !== currentUser?.uid);
      setResults(filteredMatches);
    };

    fetchUsers();
  }, [username]);

  const goToUserProfile = (userId: string) => {
    navigation.navigate('UserProfile', { userId });
  };

  const renderItem = ({ item }: { item: any }) => {
    const avatarLetter = item.username?.charAt(0)?.toUpperCase() || '?';

    return (
      <TouchableOpacity style={styles.userItem} onPress={() => goToUserProfile(item.uid)}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{avatarLetter}</Text>
        </View>
        <View style={styles.userInfo}>
          <Text style={styles.username}>{item.username}</Text>
          <Text style={styles.followers}>
            {item.followersCount ? item.followersCount : '0'} followers
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
        <Ionicons name="arrow-back" size={24} color="black" />
      </TouchableOpacity>

      <View style={styles.content}>
        <TextInput
          placeholder="Search users..."
          value={username}
          onChangeText={setUsername}
          style={styles.input}
        />

        <FlatList
          data={results}
          keyExtractor={(item) => item.uid}
          renderItem={renderItem}
          ListEmptyComponent={
            username.trim()
              ? () => <Text>No users found.</Text>
              : () => null
          }
          
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backButton: {
    position: 'absolute',
    top: 30,
    left: 20,
    zIndex: 10,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    marginTop: 80,
  },
  input: {
    height: 40,
    borderColor: 'gray',
    borderWidth: 1,
    marginBottom: 20,
    paddingLeft: 10,
    borderRadius: 8,
  },
  userItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
    backgroundColor: '#f0f0f0',
    padding: 10,
    borderRadius: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#aaa',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  avatarText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  userInfo: {
    flexDirection: 'column',
  },
  username: {
    fontSize: 16,
    fontWeight: '600',
  },
  followers: {
    fontSize: 14,
    color: 'gray',
  },
});

export default SearchUserScreen;
