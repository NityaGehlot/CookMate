import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { getAuth } from 'firebase/auth';
import { firestore } from './firebase';
import { doc, getDoc } from 'firebase/firestore';
import { RootStackParamList } from './types';
import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import BackButton from './BackButton';


const MessagesScreen = () => {
  const [mutualUsers, setMutualUsers] = useState<any[]>([]);
  const navigation = useNavigation<StackNavigationProp<RootStackParamList, 'MessageScreen'>>();

  useEffect(() => {
    const fetchMutualFollowers = async () => {
      const auth = getAuth();
      const currentUser = auth.currentUser;

      if (currentUser) {
        const userDocRef = doc(firestore, 'users', currentUser.uid);
        const userDocSnap = await getDoc(userDocRef);

        if (userDocSnap.exists()) {
          const userData = userDocSnap.data();
          const followers = userData.followers;
          const following = userData.following;

          // Get mutual followers (user IDs)
          const mutuals = followers.filter((follower: string) => following.includes(follower));

          // Fetch the usernames for each mutual user
          const mutualUserNames = await Promise.all(
            mutuals.map(async (userId: string) => {
              const userRef = doc(firestore, 'users', userId);
              const userSnap = await getDoc(userRef);
              
              if (userSnap.exists()) {
                const userData = userSnap.data();
                return {
                  userId: userId,
                  username: userData.username || 'Unknown User',
                  followersCount: userData.followers?.length ?? 0,
                };
              }
              return {
                userId: userId,
                username: 'Unknown User',
                followersCount: 0,
              };
            })
          );

          setMutualUsers(mutualUserNames);
        }
      }
    };

    fetchMutualFollowers();
  }, []);

  const goToUserProfile = (userId: string, username: string) => {
    navigation.navigate('MessageScreen', { userId, username });
  };
  

  const renderItem = ({ item }: { item: any }) => {
    const avatarLetter = item.username.charAt(0).toUpperCase();

    return (
      <TouchableOpacity
        style={styles.userItem}
        onPress={() => goToUserProfile(item.userId, item.username)}
      >
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{avatarLetter}</Text>
        </View>
        <View style={styles.userInfo}>
          <Text style={styles.username}>{item.username}</Text>
          <Text style={styles.followers}>
            {item.followersCount} followers
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
    <View style={styles.headerRow}>
        <BackButton />
        <Text style={styles.headerText}>Friends</Text>
    </View>

      <FlatList
        data={mutualUsers}
        keyExtractor={(item) => item.userId}
        renderItem={renderItem}
        ListEmptyComponent={<Text>No mutual followers found.</Text>}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 20,
    backgroundColor: '#fff',
    paddingHorizontal: 20,
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerText: {
    fontSize: 24,
    fontWeight: 'bold',
  },  
});

export default MessagesScreen;
