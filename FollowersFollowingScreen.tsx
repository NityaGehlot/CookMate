import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { doc, getDoc } from 'firebase/firestore';
import { firestore } from './firebase';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { RootStackParamList } from './types';
import { StackNavigationProp } from '@react-navigation/stack';

type NavigationProp = StackNavigationProp<RootStackParamList, 'FollowersFollowing'>;

const FollowersFollowingScreen = ({ route }: any) => {
  const { followers, following } = route.params;
  const [users, setUsers] = useState<any[]>([]);
  const [isFollowers, setIsFollowers] = useState(true);
  const navigation = useNavigation<NavigationProp>();

  useEffect(() => {
    const fetchUsersData = async () => {
      try {
        const userData = await Promise.all(
          (isFollowers ? followers : following).map(async (userId: string) => {
            const userDocRef = doc(firestore, 'users', userId);
            const userDocSnap = await getDoc(userDocRef);
            if (userDocSnap.exists()) {
              const data = userDocSnap.data();
              return {
                uid: userId,
                ...data,
                followersCount: Array.isArray(data.followers) ? data.followers.length : 0,
              };
            }
            return null;
          })
        );
        setUsers(userData.filter((user) => user !== null));
      } catch (error) {
        console.error('Error fetching user data: ', error);
      }
    };

    fetchUsersData();
  }, [followers, following, isFollowers]);

  useEffect(() => {
    navigation.setOptions({
      headerLeft: () => (
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="black" style={{ marginLeft: 10 }} />
        </TouchableOpacity>
      ),
    });
  }, [navigation]);

  const goBack = (userId: string) => {
    navigation.goBack
  };

  const goToUserProfile = (userId: string) => {
    navigation.navigate('UserProfile', { userId }); // or whatever you named your profile screen route
  };
  
  

  const getAvatarLetter = (username: string) => {
    return username?.charAt(0)?.toUpperCase() || '?';
  };

  return (
    <View style={styles.container}>
      {/* Manual Back Button */}
      <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
        <Text style={styles.backButtonText}>← Back</Text>
      </TouchableOpacity>
  
      <Text style={styles.heading}>{isFollowers ? 'Followers' : 'Following'}</Text>
  
      {/* Toggle buttons to switch between followers and following */}
      <View style={styles.toggleContainer}>
        <TouchableOpacity
          style={[styles.toggleButton, !isFollowers && styles.activeButton]}
          onPress={() => setIsFollowers(false)}
        >
          <Text style={[styles.toggleButtonText, !isFollowers && styles.activeButtonText]}>Following</Text>
        </TouchableOpacity>
  
        <TouchableOpacity
          style={[styles.toggleButton, isFollowers && styles.activeButton]}
          onPress={() => setIsFollowers(true)}
        >
          <Text style={[styles.toggleButtonText, isFollowers && styles.activeButtonText]}>Followers</Text>
        </TouchableOpacity>
      </View>
  
      {/* Display list of users based on selected tab */}
      <FlatList
        data={users}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.userItem}
            onPress={() => goToUserProfile(item.uid)}
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{getAvatarLetter(item.username)}</Text>
            </View>
            <View style={styles.userInfo}>
              <Text style={styles.username}>{item.username}</Text>
              <Text style={styles.followers}>
                {item.followersCount ?? 0} followers
              </Text>
            </View>
          </TouchableOpacity>
        )}
        keyExtractor={(item) => item.uid}
      />
    </View>
  );
  
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#fff',
  },
  heading: {
    fontSize: 24,
    fontWeight: '600',
    marginBottom: 20,
  },
  toggleContainer: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  toggleButton: {
    flex: 1,
    padding: 10,
    borderWidth: 1,
    borderColor: '#ccc',
    alignItems: 'center',
  },
  activeButton: {
    backgroundColor: '#ddd',
  },
  toggleButtonText: {
    fontSize: 16,
    color: '#333',
  },
  activeButtonText: {
    color: '#000',
  },
  userItem: {
    flexDirection: 'row',
    padding: 10,
    borderBottomWidth: 1,
    borderColor: '#ccc',
    alignItems: 'center',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#3498db',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  avatarText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  userInfo: {
    flex: 1,
  },
  username: {
    fontSize: 18,
    fontWeight: '600',
  },
  followers: {
    fontSize: 14,
    color: '#555',
  },
  backButton: {
    marginBottom: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignSelf: 'flex-start',
    backgroundColor: '#eee',
    borderRadius: 6,
  },
  
  backButtonText: {
    fontSize: 16,
    color: '#333',
  },
  
});

export default FollowersFollowingScreen;
