import React, { useState, useEffect } from 'react';
import { View, TextInput, TouchableOpacity, Text, ActivityIndicator, StyleSheet, } from 'react-native';
import { Recipe } from './types';

interface SearchRecipeProps {
  apiKey?: string; // Optional for search-only mode
  onResults?: (recipes: Recipe[]) => void;
  onSearchOnly?: (query: string) => void; // 👈 New optional prop
  mealType?: string;
  diet?: string;
  prepTimeRange?: number[];
  servingsRange?: number[];
  setIsLoading?: (loading: boolean) => void;
  setErrorMessage?: (message: string) => void;
}

const SearchRecipe: React.FC<SearchRecipeProps> = ({
  apiKey,
  onResults,
  onSearchOnly,
  mealType = '',
  diet = '',
  prepTimeRange = [0, 120],
  servingsRange = [1, 10],
  setIsLoading = () => {},
  setErrorMessage = () => {},
}) => {
  const [recipeName, setRecipeName] = useState('');

  const fetchRecipes = async () => {
    if (!recipeName.trim() || !apiKey || !onResults) return;

    setIsLoading(true);
    setErrorMessage('');

    try {
      let url = `https://api.spoonacular.com/recipes/complexSearch?query=${recipeName}&addRecipeInformation=true&number=2&apiKey=${apiKey}`;

      if (mealType) url += `&type=${mealType}`;
      if (diet) url += `&diet=${diet}`;

      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch recipes');

      const data = await response.json();

      const filtered = data.results.filter((recipe: any) => {
        const prepTime = recipe.readyInMinutes || 0;
        const servings = recipe.servings || 0;

        const isWithinPrepTime = prepTime >= prepTimeRange[0] && prepTime <= prepTimeRange[1];
        const isWithinServings = servings >= servingsRange[0] && servings <= servingsRange[1];

        return isWithinPrepTime && isWithinServings;
      });

      const formatted: Recipe[] = filtered.map((recipe: any) => ({
        id: recipe.id,
        title: recipe.title,
        image: recipe.image,
        servings: recipe.servings || 'N/A',
        readyInMinutes: recipe.readyInMinutes || 'N/A',
        spoonacularScore: recipe.spoonacularScore?.toString().substring(0, 5) || 'N/A',
        mealType: recipe.mealType || 'N/A',
        diet: recipe.diets?.[0] || 'N/A',
      }));

      onResults(formatted);
      console.log('API Results:', data.results.length);

    } catch (error) {
      setErrorMessage('Failed to fetch recipes. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (text: string) => {
    setRecipeName(text);
    if (onSearchOnly) {
      onSearchOnly(text); // 👈 Immediately pass to parent for filtering
    }
  };

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        placeholder="Enter Recipe Name"
        value={recipeName}
        onChangeText={handleInputChange}
      />
      {!onSearchOnly && (
        <TouchableOpacity style={styles.button} onPress={fetchRecipes}>
          <Text style={styles.buttonText}>Search Recipes</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { 
    marginVertical: 10, 
    width: 1350,
  },
  input: {
    borderWidth: 3,
    borderColor: '#6200EE',
    backgroundColor: 'white',
    padding: 10,
    borderRadius: 5,
    marginBottom: 10,
    width: '100%',  // Makes the search bar take up full width of its container
  },
  button: {
    backgroundColor: '#6200EE',
    padding: 10,
    borderRadius: 5,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontWeight: 'bold' },
});

export default SearchRecipe;
