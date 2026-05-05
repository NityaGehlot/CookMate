import React, { useContext, useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { getDoc, getDocs, collection, doc } from 'firebase/firestore';
import RecipeCard from './RecipeCard';
import { FavoritesContext } from './FavoritesContext';
import { HistoryContext } from './HistoryContext';
import { firestore, auth } from './firebase';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';

type RootStackParamList = {
  UploadRecipeScreen: undefined;
  SearchUserScreen: undefined;
  FollowersFollowingScreen: { followers: string[]; following: string[] };
  MessagesScreen: undefined;
};

type ProfileScreenNavigationProp = StackNavigationProp<RootStackParamList, 'UploadRecipeScreen'>;

const ProfileScreen = () => {
  const [selectedSection, setSelectedSection] = useState<string>('uploads');
  const { favorites, removeFavorite } = useContext(FavoritesContext);
  const { history, removeHistory } = useContext(HistoryContext);
  const [userUploads, setUserUploads] = useState<any[]>([]);
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const navigation = useNavigation<ProfileScreenNavigationProp>();
  const currentUser = auth.currentUser;

  const handlePress = (section: string) => setSelectedSection(section);

  const renderSectionContent = () => {
    if (selectedSection === 'favorites') {
      return (
        <>
          <Text style={styles.sectionHeader}>Your Favorite Recipes</Text>
          {favorites.length === 0 ? (
            <Text>No favorites yet.</Text>
          ) : (
            favorites.map((recipe, index) => (
              <RecipeCard
                key={`fav-${index}`}
                recipe={recipe}
                isFavoriteCard
                isUploaded={false}
                onRemove={() => removeFavorite(recipe.id)}
              />
            ))
          )}
        </>
      );
    }

    if (selectedSection === 'history') {
      return (
        <>
          <Text style={styles.sectionHeader}>Recently Viewed Recipes</Text>
          {history.length === 0 ? (
            <Text>No recently viewed recipes.</Text>
          ) : (
            history.map((recipe, index) => (
              <RecipeCard
                key={`hist-${index}`}
                recipe={recipe}
                isUploaded={false}
                isHistoryCard
                onRemove={() => removeHistory(recipe.id)}
              />
            ))
          )}
        </>
      );
    }

    if (selectedSection === 'uploads') {
      return (
        <>
          <Text style={styles.sectionHeader}>Your Uploads</Text>
          {userUploads.length === 0 ? (
            <Text>No uploads yet.</Text>
          ) : (
            userUploads.map((recipe, index) => (
              <RecipeCard
                key={`upload-${index}`}
                isUploaded
                recipe={{ ...recipe, uploaderId: currentUser?.uid }}
              />
            ))
          )}
        </>
      );
    }

    return <Text style={styles.sectionHeader}>Select a category above</Text>;
  };

  useFocusEffect(
    useCallback(() => {
      let isMounted = true;

      const fetchUserData = async () => {
        if (currentUser) {
          try {
            const userDocRef = doc(firestore, 'users', currentUser.uid);
            const userDocSnap = await getDoc(userDocRef);
            if (userDocSnap.exists() && isMounted) {
              setUserData(userDocSnap.data());
            }
          } catch (error) {
            console.error('Error fetching user data: ', error);
          }
        }
      };

      const fetchUserUploads = async () => {
        if (currentUser) {
          try {
            const querySnapshot = await getDocs(collection(firestore, `users/${currentUser.uid}/uploadedRecipes`));
            const recipes = querySnapshot.docs.map((doc) => ({
              id: doc.id,
              ...doc.data(),
            }));
            if (isMounted) setUserUploads(recipes);
          } catch (error) {
            console.error('Error fetching uploads: ', error);
          }
        }
        if (isMounted) setLoading(false);
      };

      fetchUserData();
      fetchUserUploads();

      return () => {
        isMounted = false;
      };
    }, [currentUser])
  );

  const handleFollowersFollowingPress = (type: 'followers' | 'following') => {
    if (userData) {
      navigation.navigate('FollowersFollowingScreen', {
        followers: userData.followers,
        following: userData.following,
      });
    }
  };

  const goToMessagesScreen = () => navigation.navigate('MessagesScreen');

  if (loading) return <Text>Loading...</Text>;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={goToMessagesScreen}>
          <Icon name="message" size={26} color="black" style={styles.iconStyle} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.navigate('SearchUserScreen')}>
          <Icon name="search" size={26} color="black" style={styles.iconStyle} />
        </TouchableOpacity>
      </View>

      {/* Profile Info */}
      <View style={styles.profileSection}>
        <View style={styles.profileCircle}>
          {userData?.profilePicture ? (
            <Image source={{ uri: userData.profilePicture }} style={styles.profileImage} />
          ) : (
            <Text style={styles.initials}>{currentUser?.email?.charAt(0).toUpperCase() || 'U'}</Text>
          )}
        </View>

        <Text style={styles.username}>{userData?.username || 'Loading...'}</Text>

        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{userData?.following.length || 0}</Text>
            <TouchableOpacity onPress={() => handleFollowersFollowingPress('following')}>
              <Text style={styles.statLabel}>Following</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{userData?.followers.length || 0}</Text>
            <TouchableOpacity onPress={() => handleFollowersFollowingPress('followers')}>
              <Text style={styles.statLabel}>Followers</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{userUploads.length}</Text>
            <Text style={styles.statLabel}>Posts</Text>
          </View>
        </View>

        {/* Section Tabs */}
        <View style={styles.sectionContainer}>
          {[
            { key: 'favorites', icon: 'favorite', label: 'Favorites', color: 'red' },
            { key: 'uploads', icon: 'upload', label: 'Uploads', color: 'blue' },
            { key: 'history', icon: 'history', label: 'History', color: 'black' },
          ].map((item) => (
            <TouchableOpacity
              key={item.key}
              style={[
                styles.sectionItem,
                selectedSection === item.key && styles.sectionItemSelected,
              ]}
              onPress={() => handlePress(item.key)}
            >
              <Icon name={item.icon} size={28} color={item.color} />
              <Text style={styles.sectionLabel}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Scrollable Content */}
      <View style={styles.scrollContainer}>
        <ScrollView
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}
        >
          {renderSectionContent()}
        </ScrollView>
      </View>

      {/* Floating Upload Button — only shows for "uploads" section */}
      {selectedSection === 'uploads' && (
        <TouchableOpacity
          style={styles.floatingButton}
          onPress={() => navigation.navigate('UploadRecipeScreen')}
        >
          <Icon name="add" size={28} color="#fff" />
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 60, backgroundColor: '#f8f9fa' },
  header: {
    position: 'absolute',
    top: 30,
    right: 20,
    zIndex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconStyle: { marginHorizontal: 8 },
  profileSection: {
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: '#eee',
  },
  profileCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#ccc',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  profileImage: { width: 80, height: 80, borderRadius: 40 },
  initials: { fontSize: 24, fontWeight: 'bold', color: '#fff' },
  username: { fontSize: 17, fontWeight: '600', marginTop: 4 },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 6,
  },
  statItem: { width: 60, alignItems: 'center', marginHorizontal: 12 },
  statNumber: { fontSize: 15, fontWeight: 'bold' },
  statLabel: { fontSize: 11, color: '#555' },
  sectionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 14,
    width: '100%',
    paddingHorizontal: 16,
  },
  sectionItem: { alignItems: 'center', flex: 1, paddingVertical: 3, borderRadius: 10 },
  sectionItemSelected: { backgroundColor: '#e0e0e0' },
  sectionLabel: { fontSize: 11, fontWeight: '600', marginBottom: 4 },
  scrollContainer: {
    flex: 1.6, // slightly taller scroll area
    paddingHorizontal: 16,
    marginTop: 4,
  },
  contentContainer: { paddingBottom: 100 },
  sectionHeader: { fontSize: 17, fontWeight: 'bold', marginBottom: 10 },
  floatingButton: {
    position: 'absolute',
    bottom: 30,
    alignSelf: 'center',
    backgroundColor: '#007BFF',
    borderRadius: 30,
    width: 60,
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 6,
    zIndex: 10,
  },
});

export default ProfileScreen;
