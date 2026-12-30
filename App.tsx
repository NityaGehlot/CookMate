import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { useFonts } from 'expo-font';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito/800ExtraBold';
import { NunitoSans_500Medium } from '@expo-google-fonts/nunito-sans/500Medium';
import { NunitoSans_700Bold } from '@expo-google-fonts/nunito-sans/700Bold';
import { Ionicons } from '@expo/vector-icons';
import { onAuthStateChanged, User } from 'firebase/auth';
import { NavigationContainer, StackActions, useNavigationContainerRef } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { auth } from './firebase';
import { signUpFinished } from './account';
import { LikesProvider } from './LikesContext';
import { takeLinkedRecipe } from './links';
import { FavoritesProvider } from './FavoritesContext';
import { HistoryProvider } from './HistoryContext';
import { DialogHost } from './Dialog';
import { NavigationBar } from './Navigation';
import SideNav from './SideNav';
import { screen } from './ui';
import { colors, useWide } from './theme';
import LoginScreen from './LoginScreen';
import HomeScreen from './HomeScreen';
import ExploreScreen from './ExploreScreen';
import GroceryListScreen from './GroceryListScreen';
import ProfileScreen from './ProfileScreen';
import FavoriteScreen from './FavoriteScreen';
import HistoryScreen from './HistoryScreen';
import RecipeDetailScreen from './RecipeDetailScreen';
import UploadRecipeScreen from './UploadRecipeScreen';
import SearchUserScreen from './SearchUserScreen';
import UserProfileScreen from './UserProfileScreen';
import FollowersFollowingScreen from './FollowersFollowingScreen';
import SettingsScreen from './SettingsScreen';
import { SafetyHost } from './Safety';
import MessagesScreen from './MessagesScreen';
import MessageScreen from './MessageScreen';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

const Tabs = () => (
  <Tab.Navigator initialRouteName="Home" tabBar={(props) => <NavigationBar {...props} />} screenOptions={{ headerShown: false }}>
    <Tab.Screen name="Home" component={HomeScreen} />
    <Tab.Screen name="Explore" component={ExploreScreen} />
    <Tab.Screen name="Groceries" component={GroceryListScreen} />
    <Tab.Screen name="Profile" component={ProfileScreen} />
  </Tab.Navigator>
);

/** What the browser tab says after "CookMate". Screens not listed just say "CookMate". */
const pageTitles: Record<string, string> = {
  Explore: 'Explore',
  Groceries: 'Groceries',
  Profile: 'Profile',
  RecipeDetail: 'Recipe',
  Favorite: 'Saved recipes',
  History: 'History',
  UploadRecipeScreen: 'Upload a recipe',
  MessagesScreen: 'Messages',
  Settings: 'Settings',
};

export default function App() {
  // undefined until Firebase has checked whether someone is already logged in
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const navigationRef = useNavigationContainerRef<any>();
  const [screenName, setScreenName] = useState<string>();
  const wide = useWide();
  const [fontsLoaded, fontError] = useFonts({
    Gabarito_700Bold,
    Gabarito_800ExtraBold,
    NunitoSans_500Medium,
    NunitoSans_700Bold,
    ...Ionicons.font,
  });

  useEffect(() => {
    return onAuthStateChanged(auth, async (changed) => {
      await signUpFinished();
      if (auth.currentUser === changed) setUser(changed);
    });
  }, []);

  const showCurrent = () => setScreenName(navigationRef.getCurrentRoute()?.name);

  /** Someone followed a link to a recipe. If they have to log in first, it opens after that. */
  const openLink = () => {
    const linked = auth.currentUser && takeLinkedRecipe();
    if (linked) navigationRef.navigate('RecipeDetail', linked);
  };

  const go = (name: string, { tab, params }: { tab?: boolean; params?: object } = {}) => {
    // The menu always starts from the main screens, so Back never walks through old pages
    if (navigationRef.getRootState().index > 0) navigationRef.dispatch(StackActions.popToTop());
    if (tab) navigationRef.navigate('Main', { screen: name });
    else navigationRef.navigate(name, params);
  };

  if (user === undefined || (!fontsLoaded && !fontError)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.page }}>
        <Image source={require('./assets/images/CookMateLogo.png')} style={{ width: 97, height: 110 }} resizeMode="contain" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <FavoritesProvider>
        <HistoryProvider>
          <LikesProvider>
            <NavigationContainer
              ref={navigationRef}
              onReady={() => {
                showCurrent();
                openLink();
              }}
              onStateChange={() => {
                showCurrent();
                openLink();
              }}
              documentTitle={{
                formatter: (_, route) => (route && pageTitles[route.name] ? `CookMate: ${pageTitles[route.name]}` : 'CookMate'),
              }}
            >
              <View style={{ flex: 1, flexDirection: 'row' }}>
                {user && wide && <SideNav current={screenName} onGo={go} />}
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Stack.Navigator
                    // The navigator can't read the light and dark colors, so each page gets its background inside
                    screenOptions={{ headerShown: false, cardStyle: { flex: 1, backgroundColor: 'transparent' } }}
                    screenLayout={({ children }) => <View style={screen}>{children}</View>}
                  >
                    {!user ? (
                      <Stack.Screen name="Login" component={LoginScreen} />
                    ) : (
                      <>
                        <Stack.Screen name="Main" component={Tabs} />
                        <Stack.Screen name="RecipeDetail" component={RecipeDetailScreen} />
                        <Stack.Screen name="Favorite" component={FavoriteScreen} />
                        <Stack.Screen name="History" component={HistoryScreen} />
                        <Stack.Screen name="UploadRecipeScreen" component={UploadRecipeScreen} />
                        <Stack.Screen name="SearchUserScreen" component={SearchUserScreen} />
                        <Stack.Screen name="UserProfile" component={UserProfileScreen} />
                        <Stack.Screen name="FollowersFollowingScreen" component={FollowersFollowingScreen} />
                        <Stack.Screen name="Settings" component={SettingsScreen} />
                        <Stack.Screen name="MessagesScreen" component={MessagesScreen} />
                        <Stack.Screen name="MessageScreen" component={MessageScreen} />
                      </>
                    )}
                  </Stack.Navigator>
                </View>
              </View>
            </NavigationContainer>
            <SafetyHost />
            <DialogHost />
          </LikesProvider>
        </HistoryProvider>
      </FavoritesProvider>
    </SafeAreaProvider>
  );
}
