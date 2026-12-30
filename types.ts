import { StackNavigationProp } from '@react-navigation/stack';
import { RouteProp } from '@react-navigation/native';

export type RootStackParamList = {
  Home: undefined;
  Search: undefined;
  Favorites: undefined;
  History: undefined;

  // RecipeDetail: { id: string | number; isUploaded?: boolean; source?: string; };

  UserProfile: { userId: string };

  FollowersFollowing: {
    followers: string[];
    following: string[];
    show?: 'followers' | 'following';
  };

  MessagesScreen: undefined;

  MessageScreen: { userId: string; username: string };

  RecipeDetail: {
    id: string | number;
    isUploaded?: boolean;
    ownerId?: string;
    source?: string;
    recommendedReason?: string;
    favoriteTitle?: string;
  };
};


export type RecipeDetailScreenNavigationProp = StackNavigationProp<RootStackParamList, 'RecipeDetail'>;
export type RecipeDetailScreenRouteProp = RouteProp<RootStackParamList, 'RecipeDetail'>;

export type Recipe = {
    diets?: any;
  id: number | string;
    title: string;
    image: string;
    servings: number;
    readyInMinutes: number;
    spoonacularScore: number;
    mealType: string;
    isUploaded?: boolean;
    uploaderId?: string;
    reason?: string;
    favoriteTitle?: string;
    likes?: number;
    /** One per line. Only on recipes that arrived with their full details. */
    ingredients?: string;
    instructions?: string;
    /** The site a recipe came from, and its page there. */
    credit?: string;
    creditUrl?: string;
    /** Only on recipes from CookMate's own file: the kind of food, where it's from, and links. */
    category?: string;
    area?: string;
    videoUrl?: string;
    originalUrl?: string;
};

/** A recipe with the name of the person who shared it. */
export type CardRecipe = Recipe & { uploaderUsername?: string };

export interface User {
  id: string;
  username: string;
  createdAt: any;
}



  
