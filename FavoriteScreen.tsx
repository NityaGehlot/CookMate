import React, { useState, useContext } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from './types';
import { FavoritesContext } from './FavoritesContext';  // Importing context
import SearchRecipe from './SearchRecipe';
import RecipeCard from './RecipeCard';
import FilterModal from './FilterModal';
import BackButton from './BackButton';

type FavoritesScreenNavigationProp = StackNavigationProp<RootStackParamList, 'Favorites'>;

const FavoritesScreen = () => {
  const { favorites, removeFavorite } = useContext(FavoritesContext);  // Access context
  const navigation = useNavigation<FavoritesScreenNavigationProp>();
  const [recipeName, setRecipeName] = useState('');
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [mealType, setMealType] = useState('');
  const [diet, setDiet] = useState('');
  const [prepTimeRange, setPrepTimeRange] = useState([0, 240]);
  const [servingsRange, setServingsRange] = useState([1, 20]);

  const filteredFavorites = favorites.filter((recipe) => {
    const matchesTitle = recipe.title.toLowerCase().includes(recipeName.toLowerCase());
    const matchesMealType = !mealType || recipe.mealType?.toLowerCase() === mealType.toLowerCase();
    const matchesDiet = !diet || recipe.diets?.map((d: string) => d.toLowerCase()).includes(diet.toLowerCase());
    const matchesPrepTime = +recipe.readyInMinutes >= prepTimeRange[0] && +recipe.readyInMinutes <= prepTimeRange[1];
    const matchesServings = +recipe.servings >= servingsRange[0] && +recipe.servings <= servingsRange[1];

    return matchesTitle && matchesMealType && matchesDiet && matchesPrepTime && matchesServings;
  });

  const openFilterModal = () => {
    setIsModalVisible(true);
  };

  return (
    <View style={styles.container}>
      {/* Header with Back Button */}
      <View style={styles.headerContainer}>
        <BackButton/>
        <Text style={styles.header}>Your Favorite Recipes</Text>
      </View>

      <View style={styles.searchFilterContainer}>
        {/* Search Bar */}
        <SearchRecipe onSearchOnly={setRecipeName} />

        {/* Filter Button */}
        <TouchableOpacity style={styles.filterButton} onPress={openFilterModal}>
          <Ionicons name="funnel" size={28} color="#fff" />
        </TouchableOpacity>

        <FilterModal
          visible={isModalVisible}
          onClose={() => setIsModalVisible(false)}
          mealType={mealType}
          setMealType={setMealType}
          diet={diet}
          setDiet={setDiet}
          prepTimeRange={prepTimeRange}
          setPrepTimeRange={setPrepTimeRange}
          servingsRange={servingsRange}
          setServingsRange={setServingsRange}
        />
      </View>

      {/* Display message if no favorites */}
      {favorites.length === 0 ? (
        <Text style={styles.emptyText}>No favorites yet!</Text>
      ) : (
        <FlatList
          data={filteredFavorites}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <RecipeCard
              recipe={item}
              isFavoriteCard={true}
              onRemove={() => removeFavorite(item.id)} isUploaded={false}/>
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: 'f8f9fa',
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 40,
    marginBottom: 20,
  },
  backButton: {
    padding: 8,
    backgroundColor: '#eee',
    borderRadius: 50,
    marginRight: 20,
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    flex: 1,
  },
  emptyText: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 50,
  },
  searchFilterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  filterButton: {
    backgroundColor: '#6200EE',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 10,
  },
});

export default FavoritesScreen;
