import React, { useState, useEffect } from 'react';
import { StyleSheet, Image, TouchableOpacity, View, Modal } from 'react-native';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from './firebase';
import LoginScreen from './LoginScreen';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import HomeScreen from './HomeScreen';
import SideMenu from './SideMenu';
import ProfileScreen from './ProfileScreen';
import GroceryListScreen from './GroceryListScreen';
import HistoryScreen from './HistoryScreen'; 
import ExploreScreen from './ExploreScreen';
import { ThemeProvider } from './ThemeContext'; 
import FavoriteScreen from './FavoriteScreen';
import RecipeDetailScreen from './RecipeDetailScreen';
import { FavoritesProvider } from './FavoritesContext';
import { HistoryProvider } from './HistoryContext';
import UploadRecipeScreen from './UploadRecipeScreen';
import SearchUserScreen from './SearchUserScreen';
import UserProfileScreen from './UserProfileScreen';
import FollowersFollowingScreen from './FollowersFollowingScreen';
import MessagesScreen from './MessagesScreen';
import MessageScreen from './MessageScreen';
import GroceryMapScreen from './GroceryMapScreen';
import { wakeRecipeApi } from './recipeApi';


const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();



export default function App() {
    const [user, setUser] = useState<User | null>(null);
    const [isSideMenuVisible, setIsSideMenuVisible] = useState(false);

    useEffect(() => {
        wakeRecipeApi();
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            setUser(currentUser);
        });
        return () => unsubscribe();
    }, []);

    const handleLogout = () => {
        auth.signOut().then(() => {
            setUser(null);
        }).catch((error) => {
            console.error('Error signing out:', error);
        });
    };

    return (
        <ThemeProvider>
          <FavoritesProvider> 
            <HistoryProvider>
            <NavigationContainer>
              <Stack.Navigator
                screenOptions={{
                  headerShown: false,
                  cardStyle: { flex: 1, backgroundColor: '#fff' },
                }}
              >
                {!user ? (
                  <Stack.Screen name="Login">
                    {(props) => <LoginScreen {...props} onLogin={() => setUser(auth.currentUser)} />}
                  </Stack.Screen>
                ) : (
                  <>
                    {/* Main app screens */}
                    <Stack.Screen name="Main">
                      {({ navigation }) => (
                        <>
                          <Tab.Navigator
                            screenOptions={({ route }) => ({
                              tabBarIcon: ({ color, size }) => {
                                let iconSource;
                                if (route.name === 'CookMate') {
                                  iconSource = require('./assets/images/CookMateLogo.png');
                                } else if (route.name === 'Profile') {
                                  iconSource = require('./assets/images/account.png');
                                } else if (route.name === 'Grocery List') {
                                  iconSource = require('./assets/images/groceryList.png');
                                } else if (route.name === 'Explore') {
                                  iconSource = require('./assets/images/explore.png');
                                }
                                return <Image source={iconSource} style={{ width: size, height: size, tintColor: color }} />;
                              },
                              tabBarActiveTintColor: '#6200EE',
                              tabBarInactiveTintColor: 'gray',
                              headerRight: () => (
                                <TouchableOpacity onPress={() => setIsSideMenuVisible(true)} style={styles.imageButton}>
                                  <Image source={require('./assets/images/sidemenu.png')} style={styles.image} />
                                </TouchableOpacity>
                              ),
                            })}
                          >
                            <Tab.Screen name="Explore" component={ExploreScreen} />
                            <Tab.Screen name="CookMate" component={HomeScreen} />
                            <Tab.Screen name="Profile" component={ProfileScreen} />
                            <Tab.Screen name="Grocery List" component={GroceryListScreen} />
                          </Tab.Navigator>
      
                          <Modal
                            visible={isSideMenuVisible}
                            transparent
                            animationType="slide"
                            onRequestClose={() => setIsSideMenuVisible(false)}
                          >
                            <View style={styles.modalBackground}>
                              <SideMenu 
                                navigation={navigation} 
                                onClose={() => setIsSideMenuVisible(false)} 
                                onLogout={handleLogout} 
                              />
                            </View>
                          </Modal>
                        </>
                      )}
                    </Stack.Screen>
      
                    <Stack.Screen name="RecipeDetail" component={RecipeDetailScreen} />
                    <Stack.Screen name="Favorite" component={FavoriteScreen} />
                    <Stack.Screen name="History" component={HistoryScreen} />
                    <Stack.Screen name="UploadRecipeScreen" component={UploadRecipeScreen} />
                    <Stack.Screen name="SearchUserScreen" component={SearchUserScreen} />
                    <Stack.Screen name="UserProfile" component={UserProfileScreen} />
                    <Stack.Screen name="FollowersFollowingScreen" component={FollowersFollowingScreen} />
                    <Stack.Screen name="MessagesScreen" component={MessagesScreen} />
                    <Stack.Screen name="MessageScreen" component={MessageScreen} />
                    <Stack.Screen name="GroceryMap" component={GroceryMapScreen} />
                  </>
                )}
              </Stack.Navigator>
            </NavigationContainer>
            </HistoryProvider>
          </FavoritesProvider>
        </ThemeProvider>
      );
      
}

const styles = StyleSheet.create({
    imageButton: {
        padding: 10, 
        alignItems: 'center',
        justifyContent: 'center',
    },
    image: {
        width: 30,
        height: 30,
        resizeMode: 'contain',
    },
    modalBackground: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)', 
        justifyContent: 'center',
        alignItems: 'center',
    },
});
