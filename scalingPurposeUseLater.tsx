import React, { useEffect, useState } from 'react';
import {
View, Text, Image, ActivityIndicator, StyleSheet,ScrollView, TouchableOpacity, Dimensions, Platform} from 'react-native';
import { RouteProp, useRoute, useNavigation } from '@react-navigation/native';
import { RootStackParamList } from './types';

type RecipeDetailRouteProp = RouteProp<RootStackParamList, 'RecipeDetail'>;

const { width, height } = Dimensions.get('window');
const apiKey = "ae6b4818c01e4fa09997785861271df2";

const RecipeDetailScreen: React.FC = () => {
    const route = useRoute<RecipeDetailRouteProp>();
    const navigation = useNavigation();
    const { id } = route.params;

    const [recipe, setRecipe] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState('');

    useEffect(() => {
        const fetchRecipeDetails = async () => {
            try {
                const url = `https://api.spoonacular.com/recipes/${id}/information?apiKey=${apiKey}`;
                const response = await fetch(url);
                if (!response.ok) throw new Error("Failed to fetch recipe details");

                const data = await response.json();
                setRecipe(data);
            } catch {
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

    return (
        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
            <View style={styles.container}>
                <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
                    <Text style={styles.backButtonText}>⬅ Back</Text>
                </TouchableOpacity>

                <Text style={styles.title}>{recipe.title}</Text>

                <View style={styles.infoContainer}>
                    <View style={styles.infoContainerText}>
                        <Text style={styles.info}>🍽 Servings: {recipe.servings}</Text>
                        <Text style={styles.info}>⏳ Ready in: {recipe.readyInMinutes} mins</Text>
                        <Text style={styles.info}>⭐ Score: {recipe.spoonacularScore.toFixed(1)}/100</Text>
                    </View>
                    <Image source={{ uri: recipe.image }} style={styles.recipeImage} />
                </View>

                <Text style={styles.sectionTitle}>Ingredients:</Text>
                {recipe.extendedIngredients.map((ingredient: any) => (
                    <Text key={ingredient.id} style={styles.ingredient}>- {ingredient.original}</Text>
                ))}

                <Text style={styles.sectionTitle}>Instructions:</Text>
                <Text style={styles.instructions}>{recipe.instructions || "No instructions available."}</Text>
            </View>
        </ScrollView>
    );
};

const styles = StyleSheet.create({
    scrollView: {
        flex: 1,
        backgroundColor: '#f8f9fa',
    },
    scrollContent: {
        paddingBottom: height * 0.1,
        paddingTop: height * 0.03,
    },
    container: {
        paddingHorizontal: width * 0.05,
        backgroundColor: '#f8f9fa',
    },
    backButton: {
        backgroundColor: '#6200EE',
        padding: 10,
        borderRadius: 5,
        marginBottom: 10,
        alignSelf: 'flex-start',
    },
    backButtonText: {
        color: 'white',
        fontSize: width * 0.04,
        fontWeight: 'bold',
    },
    title: {
        fontSize: width * 0.08,
        fontWeight: 'bold',
        marginVertical: 10,
    },
    infoContainer: {
        flexDirection: 'row',
        marginTop: height * 0.05,
        alignItems: 'flex-start',
        justifyContent: 'flex-end',
    },
    infoContainerText: {
        marginRight: width * 0.05,
        width: '50%',
    },
    recipeImage: {
        width: width * 0.35,
        height: width * 0.35,
        borderRadius: 10,
    },
    info: {
        fontSize: width * 0.04,
        marginVertical: 2,
    },
    sectionTitle: {
        fontSize: width * 0.05,
        fontWeight: 'bold',
        marginTop: 20,
    },
    ingredient: {
        fontSize: width * 0.04,
        marginVertical: 2,
    },
    instructions: {
        fontSize: width * 0.04,
        marginTop: 10,
        lineHeight: Platform.OS === 'ios' ? 24 : 22,
    },
    loader: {
        marginVertical: 20,
    },
    errorText: {
        color: 'red',
        textAlign: 'center',
        marginVertical: 20,
    },
});

export default RecipeDetailScreen;

