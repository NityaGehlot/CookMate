import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, setDoc, deleteDoc, collection, getDocs, Firestore } from 'firebase/firestore';
import { enableIndexedDbPersistence, enableNetwork } from 'firebase/firestore';
import { getStorage } from "firebase/storage";

// src/utils/firestoreHelpers.ts


// Firebase configuration
const firebaseConfig = {
    apiKey: 'AIzaSyC1rbqS81tZpVDu3mvN7n282zvXxnQ6Boc',
    authDomain: 'simonsaysgame-dac8f.firebaseapp.com',
    projectId: 'simonsaysgame-dac8f',
    storageBucket: 'simonsaysgame-dac8f.appspot.com',
    messagingSenderId: '1068223105929',
    appId: '1:1068223105929:web:e7274af9a42c5000fbef58',
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Auth
const auth = getAuth(app);
export const db = getFirestore(app);

// Initialize Firestore
const firestore = getFirestore(app);

export const storage = getStorage(app);

// Enable offline persistence
enableIndexedDbPersistence(firestore)
    .then(() => {
        console.log("Offline persistence enabled.");
    })
    .catch((err) => {
        console.error("Failed to enable offline persistence: ", err);
    });

// Re-enable network
enableNetwork(firestore)
    .then(() => {
        console.log("Network re-enabled.");
    })
    .catch((err) => {
        console.error("Failed to re-enable network: ", err);
    });

// Function to fetch the user's favorites from Firestore
export const getFavorites = async (userId: string) => {
    const favoritesRef = collection(firestore, 'users', userId, 'favorites');
    const snapshot = await getDocs(favoritesRef);
    const favorites = snapshot.docs.map(doc => doc.data());
    return favorites;
};

// Function to add a recipe to the user's favorites
export const addFavorite = async (userId: string, recipe: any) => {
    const favoriteDocRef = doc(firestore, 'users', userId, 'favorites', recipe.id.toString());
    await setDoc(favoriteDocRef, recipe);
};

// Function to remove a recipe from the user's favorites
export const removeFavorite = async (userId: string, recipeId: number) => {
    const favoriteDocRef = doc(firestore, 'users', userId, 'favorites', recipeId.toString());
    await deleteDoc(favoriteDocRef);
};

export const getHistory = async (userId: string) => {
    const favoritesRef = collection(firestore, 'users', userId, 'history');
    const snapshot = await getDocs(favoritesRef);
    const favorites = snapshot.docs.map(doc => doc.data());
    return favorites;
};

// Function to add a recipe to the user's favorites
export const addHistory = async (userId: string, recipe: any) => {
    const favoriteDocRef = doc(firestore, 'users', userId, 'history', recipe.id.toString());
    await setDoc(favoriteDocRef, recipe);
};

// Function to remove a recipe from the user's favorites
export const removeHistory = async (userId: string, recipeId: number) => {
    const favoriteDocRef = doc(firestore, 'users', userId, 'history', recipeId.toString());
    await deleteDoc(favoriteDocRef);
};

// Function to upload a user recipe
export const uploadUserRecipe = async (userId: string, recipe: any) => {
    const recipeDocRef = doc(firestore, 'users', userId, 'uploads', recipe.id.toString());
    await setDoc(recipeDocRef, recipe);
  };
  
  // Function to get all uploaded recipes by the user
  export const getUserUploads = async (userId: string) => {
    const uploadsRef = collection(firestore, 'users', userId, 'uploads');
    const snapshot = await getDocs(uploadsRef);
    const uploads = snapshot.docs.map(doc => doc.data());
    return uploads;
  };


  export const addIngredientsToGroceryList = async (userId: string, ingredients: string[]) => {
    const firestore = getFirestore();
    const groceryListRef = collection(firestore, `users/${userId}/groceryList`);

    // Loop through the selected ingredients and add each one to the grocery list
    for (let ingredient of ingredients) {
        // Create a unique document reference using a generated ID
        const docRef = doc(groceryListRef); // Firebase automatically generates a valid document ID
        await setDoc(docRef, { ingredient });

        console.log(`Ingredient ${ingredient} added to grocery list!`);
    }

    console.log('All ingredients added to grocery list!');
};
  

export { auth, firestore, doc, setDoc };
