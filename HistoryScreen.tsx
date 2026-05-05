import React, { useState } from 'react';
import { View, Text, FlatList, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from './types';
import { useHistory } from './HistoryContext'; // Use your context or Firebase to fetch history
import FilterModal from './FilterModal';
import SearchRecipe from './SearchRecipe';
import RecipeCard from './RecipeCard';
import BackButton from './BackButton';

type HistoryScreenNavigationProp = StackNavigationProp<RootStackParamList, 'History'>;

const HistoryScreen = () => {
  const { history, removeHistory } = useHistory(); // Get history from context or Firebase
  const navigation = useNavigation<HistoryScreenNavigationProp>();
  const [recipeName, setRecipeName] = useState('');
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [mealType, setMealType] = useState('');
  const [diet, setDiet] = useState('');
  const [prepTimeRange, setPrepTimeRange] = useState([0, 240]);
  const [servingsRange, setServingsRange] = useState([1, 20]);

  // Filter the history based on search and filter criteria
  const filteredHistory = history.filter((recipe) => {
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
        <Text style={styles.header}>Your Viewing History</Text>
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

      {history.length === 0 ? (
        <Text style={styles.emptyText}>No recipes viewed yet!</Text>
      ) : (
        <FlatList
          data={filteredHistory}
          keyExtractor={(_, index) => index.toString()}
          renderItem={({ item }) => (
            <RecipeCard
              recipe={item}
              isHistoryCard={true}
              onRemove={() => removeHistory(item.id)} isUploaded={false}/>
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
    backgroundColor: '#f8f9fa',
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
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
    backgroundColor: '#f9f9f9',
    borderRadius: 10,
    padding: 10,
  },
  image: {
    width: 80,
    height: 80,
    borderRadius: 10,
  },
  info: {
    flex: 1,
    marginLeft: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
  },
  icon: {
    padding: 10,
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

export default HistoryScreen;
