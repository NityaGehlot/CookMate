import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import {
  collection,
  getDocs,
  doc,
  getDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
} from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import RecipeCard from './RecipeCard';
import { firestore } from './firebase';
import { Ionicons } from '@expo/vector-icons';

const UserProfileScreen = () => {
  const [selectedSection, setSelectedSection] = useState<'uploads' | 'favorites'>('uploads');
  const [userUploads, setUserUploads] = useState<any[]>([]);
  const [userFavorites, setUserFavorites] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [username, setUsername] = useState('');

  const route = useRoute();
  const navigation = useNavigation();
  const { userId } = route.params as { userId: string };
  const currentUser = getAuth().currentUser;

  useEffect(() => {
    const fetchData = async () => {
      try {
        const uploadSnapshot = await getDocs(collection(firestore, `users/${userId}/uploadedRecipes`));
        const uploads = uploadSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        const favoritesSnapshot = await getDocs(collection(firestore, `users/${userId}/favorites`));
        const favorites = favoritesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        const userDocRef = doc(firestore, 'users', userId);
        const userDocSnap = await getDoc(userDocRef);
        const userData = userDocSnap.data();

        setUsername(userData?.username || 'User');
        setFollowersCount(userData?.followers?.length || 0);
        setFollowingCount(userData?.following?.length || 0);

        const currentUserDocRef = doc(firestore, 'users', currentUser?.uid ?? '');
        const currentUserDocSnap = await getDoc(currentUserDocRef);
        const currentUserData = currentUserDocSnap.data();

        const isFollowingNow = currentUserData?.following?.includes(userId);
        setIsFollowing(isFollowingNow);

        setUserUploads(uploads);
        setUserFavorites(favorites);
      } catch (error) {
        console.error('Error fetching user data: ', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [userId]);

  const toggleFollow = async () => {
    if (!currentUser || currentUser.uid === userId) return;

    const currentUserRef = doc(firestore, 'users', currentUser.uid);
    const viewedUserRef = doc(firestore, 'users', userId);

    try {
      if (isFollowing) {
        await updateDoc(currentUserRef, {
          following: arrayRemove(userId),
        });
        await updateDoc(viewedUserRef, {
          followers: arrayRemove(currentUser.uid),
        });
        setFollowersCount(prev => Math.max(0, prev - 1));
        setIsFollowing(false);
      } else {
        await updateDoc(currentUserRef, {
          following: arrayUnion(userId),
        });
        await updateDoc(viewedUserRef, {
          followers: arrayUnion(currentUser.uid),
        });
        setFollowersCount(prev => prev + 1);
        setIsFollowing(true);
      }
    } catch (error) {
      console.error('Error toggling follow:', error);
      Alert.alert('Error updating follow status');
    }
  };

  if (loading) return <Text>Loading...</Text>;

  const displayedRecipes = selectedSection === 'uploads' ? userUploads : userFavorites;

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
        <Ionicons name="arrow-back" size={24} color="black" />
      </TouchableOpacity>

      <View style={styles.profileSection}>
        <View style={styles.profileCircle}>
          <Text style={styles.initials}>{username?.charAt(0).toUpperCase() || 'U'}</Text>
        </View>

        <Text style={styles.username}>{username}</Text>

        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{followingCount}</Text>
            <Text style={styles.statLabel}>Following</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{followersCount}</Text>
            <Text style={styles.statLabel}>Followers</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{userUploads.length}</Text>
            <Text style={styles.statLabel}>Posts</Text>
          </View>
        </View>

        {currentUser?.uid !== userId && (
          <TouchableOpacity style={styles.followButton} onPress={toggleFollow}>
            <Text style={styles.followButtonText}>
              {isFollowing ? 'Following' : 'Follow'}
            </Text>
          </TouchableOpacity>
        )}

        <View style={styles.sectionContainer}>
          <TouchableOpacity
            style={[styles.sectionItem, selectedSection === 'uploads' && styles.sectionItemSelected]}
            onPress={() => setSelectedSection('uploads')}
          >
            <Text style={styles.sectionLabel}>Uploads</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.sectionItem, selectedSection === 'favorites' && styles.sectionItemSelected]}
            onPress={() => setSelectedSection('favorites')}
          >
            <Text style={styles.sectionLabel}>Favorites</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.contentScroll} contentContainerStyle={styles.contentContainer}>
        <Text style={styles.sectionHeader}>
          {selectedSection === 'uploads' ? "User's Uploads" : "User's Favorites"}
        </Text>
        {displayedRecipes.length === 0 ? (
          <Text>No {selectedSection} yet.</Text>
        ) : (
          displayedRecipes.map((recipe, index) => (
            <RecipeCard
              key={`${selectedSection}-${index}`}
              isUploaded={selectedSection === 'uploads'}
              recipe={recipe}
              currentUserId={currentUser?.uid}
              ownerId={userId}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 60,
    backgroundColor: '#f8f9fa',
  },
  backButton: {
    position: 'absolute',
    top: 30,
    left: 20,
    zIndex: 10,
  },
  profileSection: {
    alignItems: 'center',
  },
  profileCircle: {
    marginTop: 10,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#00bcd4',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  initials: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#fff',
  },
  username: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 10,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 10,
  },
  statItem: {
    width: 70,
    alignItems: 'center',
    marginHorizontal: 20,
  },
  statNumber: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  statLabel: {
    fontSize: 14,
    color: '#555',
  },
  followButton: {
    backgroundColor: '#00bcd4',
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 20,
    marginTop: 10,
  },
  followButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  sectionContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
    width: '100%',
    paddingHorizontal: 20,
  },
  sectionItem: {
    alignItems: 'center',
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
  },
  sectionItemSelected: {
    backgroundColor: '#e0e0e0',
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  contentScroll: {
    flex: 1,
    marginTop: 20,
    paddingHorizontal: 20,
  },
  contentContainer: {
    paddingBottom: 40,
  },
  sectionHeader: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
  },
});

export default UserProfileScreen;
