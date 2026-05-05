import React, { useEffect, useState } from 'react';
import { View, Text, Image, ActivityIndicator, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { RouteProp, useRoute, useNavigation } from '@react-navigation/native';
import { Recipe, RootStackParamList } from './types';
import { useHistory } from './HistoryContext';
import { getFirestore, doc, getDoc, deleteDoc, runTransaction } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import BackButton from './BackButton';
import { Modal, Pressable, FlatList } from 'react-native';
import { addIngredientsToGroceryList } from './firebase';
import { useFavorites } from './FavoritesContext';
import Ionicons from 'react-native-vector-icons/Ionicons';

type RecipeDetailRouteProp = RouteProp<RootStackParamList, 'RecipeDetail'>;

// const apiKey = "ae6b4818c01e4fa09997785861271df2"; //- nityagehlot@gmail.com

const apiKey = "a7e351c906eb4b989618dddd5c7b1b4e"; // - gehlotnitya7@gmail.com

// const apiKey = "059c682c94e64f6994efde62755e710d"; // - gehlot7058@students.d211.org

const RecipeDetailScreen: React.FC = () => {
    const route = useRoute<RecipeDetailRouteProp>();
    const navigation = useNavigation();
    const { id, isUploaded = false, ownerId, recommendedReason, favoriteTitle } = route.params;
    const [recipe, setRecipe] = useState<any>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [errorMessage, setErrorMessage] = useState<string>('');
    const { addToHistory } = useHistory();
    const { addFavorite, removeFavorite, isFavorite } = useFavorites();
    const firestore = getFirestore();
    const [isModalVisible, setModalVisible] = useState(false);
    const [selectedIngredients, setSelectedIngredients] = useState<string[]>([]);
    const currentUser = getAuth().currentUser;
    const recipeOwnerId = ownerId || currentUser?.uid || null;
    const canDeleteUploadedRecipe = Boolean(isUploaded && recipeOwnerId && currentUser?.uid === recipeOwnerId);

    useEffect(() => {
        const fetchRecipeDetails = async () => {
            try {
                if (isUploaded) {
                    // Fetch uploaded recipe from Firebase
                    const user = getAuth().currentUser;
                    const recipeOwnerId = ownerId || user?.uid;
                    if (!recipeOwnerId) {
                        throw new Error('Recipe owner is missing.');
                    }

                    const docRef = doc(firestore, `users/${recipeOwnerId}/uploadedRecipes/${String(id)}`);
                    const docSnap = await getDoc(docRef);

                    if (docSnap.exists()) {
                        const data = docSnap.data();
                        const formattedRecipe = {
                            title: data.title,
                            servings: Number(data.servings ?? 0),
                            readyInMinutes: Number(data.readyInMinutes ?? data.prepTime ?? 0),
                            ingredients: data.ingredients || '',
                            instructions: data.instructions || '',
                            image: data.image || '',
                            likes: Number(data.likes || 0),
                        };
                        setRecipe(formattedRecipe);
                    } else {
                        throw new Error('Uploaded recipe not found.');
                    }
                } else {
                    // Fetch Spoonacular recipe details using API
                    const url = `https://api.spoonacular.com/recipes/${id}/information?apiKey=${apiKey}`;
                    const response = await fetch(url);
                    if (!response.ok) throw new Error("Failed to fetch recipe details");
                    const data = await response.json();
                    setRecipe(data);

                    // Add to history context
                    addToHistory({
                        id: data.id,
                        title: data.title,
                        image: data.image,
                        servings: data.servings,
                        readyInMinutes: data.readyInMinutes,
                        spoonacularScore: data.spoonacularScore.toString().substring(0, 5),
                        mealType: data.diets.join(", ") || "N/A",
                    });
                }
            } catch (error) {
                console.error("Error fetching recipe details:", error);
                setErrorMessage("Failed to fetch details. Please try again.");
            } finally {
                setIsLoading(false);
            }
        };

        fetchRecipeDetails();
    }, [id]);

    if (isLoading) return <ActivityIndicator size="large" color="#6200EE" style={styles.loader} />;
    if (errorMessage) return <Text style={styles.errorText}>{errorMessage}</Text>;
    if (!recipe) return null;

    const isRecipeFavorited = isFavorite(id);

    const favoritePayload: Recipe = {
        id,
        title: recipe.title || 'Untitled',
        image: recipe.image || '',
        servings: Number(recipe.servings || 0),
        readyInMinutes: Number(recipe.readyInMinutes || 0),
        spoonacularScore: Number(recipe.spoonacularScore || 0),
        mealType: recipe.mealType || (Array.isArray(recipe.diets) ? recipe.diets.join(', ') : 'Uploaded'),
        isUploaded,
        uploaderId: recipeOwnerId || undefined,
        likes: recipe.likes || 0,
    };

    const updateUploadedRecipeLikes = async (shouldIncrement: boolean) => {
        if (!isUploaded || !recipeOwnerId) return;

        const recipeRef = doc(firestore, 'users', recipeOwnerId, 'uploadedRecipes', String(id));
        await runTransaction(firestore, async (transaction) => {
            const snapshot = await transaction.get(recipeRef);
            if (!snapshot.exists()) return;

            const currentLikes = Number(snapshot.data().likes || 0);
            const nextLikes = shouldIncrement ? currentLikes + 1 : Math.max(0, currentLikes - 1);
            transaction.update(recipeRef, { likes: nextLikes });
            setRecipe((prev: any) => ({ ...prev, likes: nextLikes }));
        });
    };

    const handleToggleLike = async () => {
        try {
            if (isRecipeFavorited) {
                await removeFavorite(id);
                await updateUploadedRecipeLikes(false);
                return;
            }

            await addFavorite(favoritePayload);
            await updateUploadedRecipeLikes(true);
        } catch (error) {
            console.error('Error toggling favorite/likes:', error);
            Alert.alert('Error', 'Could not update like. Please try again.');
        }
    };

    const handleDeleteUploadedRecipe = () => {
        if (!canDeleteUploadedRecipe || !recipeOwnerId) return;

        Alert.alert(
            'Delete Recipe',
            'Are you sure you want to permanently delete this recipe?',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            const recipeRef = doc(firestore, 'users', recipeOwnerId, 'uploadedRecipes', String(id));
                            await deleteDoc(recipeRef);
                            Alert.alert('Deleted', 'Recipe deleted permanently.');
                            navigation.goBack();
                        } catch (error) {
                            console.error('Error deleting uploaded recipe:', error);
                            Alert.alert('Error', 'Failed to delete recipe. Please try again.');
                        }
                    }
                }
            ]
        );
    };

    const toggleIngredientSelection = (ingredient: string) => {
        setSelectedIngredients(prev =>
            prev.includes(ingredient)
                ? prev.filter(i => i !== ingredient)
                : [...prev, ingredient]
        );
    };

    const handleAddToGroceryList = async (ingredients: string[]) => {
        try {
            const user = getAuth().currentUser;
            if (!user) throw new Error("User not logged in");
    
            await addIngredientsToGroceryList(user.uid, ingredients);
            setModalVisible(false);
            Alert.alert("Ingredients Added", `You've added ${ingredients.length} ingredient(s) to your grocery list.`, [{ text: "OK" }]);
        } catch (error) {
            console.error("Failed to add to grocery list:", error);
            Alert.alert("Error", "Failed to add ingredients. Please try again.");
        }
    };

    return (
        <ScrollView contentContainerStyle={styles.scrollViewContainer}>
            <View style={styles.container}>
                <BackButton />
                <View style={styles.titleRow}>
                    <Text style={styles.title}>{recipe.title}</Text>
                    <TouchableOpacity style={styles.titleHeartButton} onPress={handleToggleLike}>
                        <Ionicons
                            name={isRecipeFavorited ? 'heart' : 'heart-outline'}
                            size={30}
                            color={isRecipeFavorited ? '#D32F2F' : '#666'}
                        />
                    </TouchableOpacity>
                </View>
                {isUploaded && <Text style={styles.recipeLikesText}>❤️ {recipe.likes || 0} likes</Text>}
    
                {recommendedReason && favoriteTitle && (
                    <Text style={styles.recommendationText}>
                        Recommended because it shares a similar {recommendedReason.toLowerCase()} with your favorite recipe "{favoriteTitle}".
                    </Text>
                )}
    
                <View style={styles.infoContainer}>
                    <View style={styles.infoTextContainer}>
                        <Text style={styles.info}>🍽 Servings: {recipe.servings}</Text>
                        <Text style={styles.info}>⏳ Ready in: {recipe.readyInMinutes} mins</Text>
                        {recipe.spoonacularScore && (
                            <Text style={styles.info}>⭐ Score: {recipe.spoonacularScore.toString().substring(0, 5)}/100</Text>
                        )}
                    </View>
                    {recipe.image && <Image source={{ uri: recipe.image }} style={styles.recipeImage} />}
                </View>
    
                <Text style={styles.sectionTitle}>Ingredients:</Text>
                <View style={styles.ingredientsContainer}>
                    {isUploaded ? (
                        <Text style={styles.ingredient}>{recipe.ingredients}</Text>
                    ) : recipe.extendedIngredients ? (
                        recipe.extendedIngredients.map((ing: any, index: number) => (
                            <Text key={index} style={styles.ingredient}>• {ing.original}</Text>
                        ))
                    ) : (
                        <Text style={styles.ingredient}>No ingredients listed.</Text>
                    )}
                </View>
    
                <TouchableOpacity
                    style={styles.groceryButton}
                    onPress={() => setModalVisible(true)}
                >
                    <Text style={styles.groceryButtonText}>Add Ingredients to Grocery List</Text>
                </TouchableOpacity>
    
                <Text style={styles.sectionTitle}>Instructions:</Text>
                <View style={styles.instructionsContainer}>
                    <Text style={styles.instructions}>
                        {recipe.instructions || "No instructions available."}
                    </Text>
                </View>

                {canDeleteUploadedRecipe && (
                    <TouchableOpacity style={styles.deleteButtonBottom} onPress={handleDeleteUploadedRecipe}>
                        <Text style={styles.deleteButtonText}>Delete Recipe Forever</Text>
                    </TouchableOpacity>
                )}
            </View>
    
            <Modal
                visible={isModalVisible}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Select Ingredients</Text>
                        <FlatList
                            data={isUploaded ? recipe.ingredients.split('\n') : recipe.extendedIngredients.map((ing: any) => ing.original)}
                            keyExtractor={(item, index) => index.toString()}
                            renderItem={({ item }) => (
                                <Pressable onPress={() => toggleIngredientSelection(item)} style={styles.ingredientRow}>
                                    <Text style={styles.ingredientText}>
                                        {selectedIngredients.includes(item) ? '✅' : '⬜️'} {item}
                                    </Text>
                                </Pressable>
                            )}
                        />
                        <View style={styles.modalButtonsContainer}>
                            <TouchableOpacity onPress={() => handleAddToGroceryList(selectedIngredients)} style={styles.modalButton}>
                                <Text style={styles.modalButtonText}>Add Selected</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={() => {
                                    const allIngredients = isUploaded
                                        ? recipe.ingredients.split('\n')
                                        : recipe.extendedIngredients.map((ing: any) => ing.original);
                                    handleAddToGroceryList(allIngredients);
                                }}
                                style={styles.modalButton}
                            >
                                <Text style={styles.modalButtonText}>Add All</Text>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.modalButton}>
                                <Text style={styles.modalButtonText}>Cancel</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </ScrollView>
    );
    
    
};

const styles = StyleSheet.create({
    instructionsContainer: {
        maxHeight: 180,  // Reduced from 150
        marginBottom: 10,  // Reduced margin
        paddingHorizontal: 8,  // Reduced padding
        paddingVertical: 8,
        backgroundColor: '#f9f9f9',
        borderRadius: 8,
    },
    scrollViewContainer: {
        flexGrow: 1,
        padding: 10,  // Reduced padding
    },
    ingredientsContainer: {
        paddingHorizontal: 8,  // Reduced padding
        paddingVertical: 4,  // Reduced padding
        backgroundColor: '#f9f9f9',
        borderRadius: 8,
        marginBottom: 10,  // Reduced margin
        maxHeight: 200,  // Reduced maxHeight
    },
    scrollView: {
        flex: 1,
        backgroundColor: '#f8f9fa',
    },
    container: {
        flex: 1,
        padding: 16,  // Reduced padding
    },
    title: {
        flex: 1,
        fontSize: 28,  // Reduced font size
        fontWeight: 'bold',
        marginVertical: 6,  // Reduced margin
    },
    titleRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    titleHeartButton: {
        marginLeft: 10,
        padding: 6,
        borderRadius: 20,
        backgroundColor: '#F3F3F3',
    },
    recipeLikesText: {
        fontSize: 15,
        color: '#555',
        marginBottom: 8,
    },
    recommendationText: {
        fontSize: 14,  // Reduced font size
        color: '#6c757d',
        marginBottom: 12,  // Reduced margin
        fontStyle: 'italic',
    },
    infoContainer: {
        flexDirection: 'row',
        marginVertical: 12,  // Reduced margin
    },
    infoTextContainer: {
        flex: 1,
        justifyContent: 'center',
    },
    info: {
        fontSize: 20,  // Reduced font size
        marginVertical: 3,  // Reduced margin
    },
    recipeImage: {
        flex: 1,
        width: 130,  // Reduced width
        height: 130,  // Reduced height
        borderRadius: 10,
        marginLeft: 16,  // Reduced margin
    },
    groceryButton: {
        backgroundColor: '#6200EE',
        paddingVertical: 10,  // Reduced padding
        borderRadius: 8,
        marginVertical: 12,  // Reduced margin
        alignItems: 'center',
    },
    groceryButtonText: {
        color: '#fff',
        fontSize: 16,  // Reduced font size
        fontWeight: 'bold',
    },
    deleteButton: {
        backgroundColor: '#C62828',
        paddingVertical: 10,
        borderRadius: 8,
        marginVertical: 8,
        alignItems: 'center',
    },
    deleteButtonBottom: {
        backgroundColor: '#C62828',
        paddingVertical: 10,
        borderRadius: 8,
        marginTop: 18,
        marginBottom: 12,
        alignItems: 'center',
    },
    deleteButtonText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: 'bold',
    },
    sectionTitle: {
        fontSize: 20,  // Reduced font size
        fontWeight: 'bold',
        marginTop: 16,  // Reduced margin
    },
    ingredient: {
        fontSize: 14,  // Reduced font size
        marginVertical: 3,  // Reduced margin
    },
    instructions: {
        fontSize: 14,  // Reduced font size
        lineHeight: 20,  // Reduced lineHeight
        marginVertical: 6,  // Reduced margin
    },
    modalOverlay: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
    },
    modalContent: {
        width: '80%',
        padding: 16,  // Reduced padding
        backgroundColor: '#fff',
        borderRadius: 10,
        alignItems: 'center',
    },
    modalTitle: {
        fontSize: 18,  // Reduced font size
        fontWeight: 'bold',
        marginBottom: 8,  // Reduced margin
    },
    ingredientRow: {
        paddingVertical: 6,  // Reduced padding
        borderBottomWidth: 1,
        borderBottomColor: '#e0e0e0',
    },
    ingredientText: {
        fontSize: 14,  // Reduced font size
    },
    modalButtonsContainer: {
        marginTop: 16,  // Reduced margin
        width: '100%',
    },
    modalButton: {
        backgroundColor: '#6200EE',
        paddingVertical: 10,  // Reduced padding
        marginVertical: 4,  // Reduced margin
        borderRadius: 8,
        alignItems: 'center',
    },
    modalButtonText: {
        color: '#fff',
        fontSize: 14,  // Reduced font size
        fontWeight: 'bold',
    },
    loader: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 50,  // Reduced margin
    },
    errorText: {
        color: 'red',
        fontSize: 16,  // Reduced font size
        textAlign: 'center',
        marginTop: 10,  // Reduced margin
    },
});


export default RecipeDetailScreen;
