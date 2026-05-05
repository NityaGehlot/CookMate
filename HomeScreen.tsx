import React, { useState } from 'react';
// import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, FlatList, StyleSheet, Image, Modal} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { List } from 'react-native-paper';
import { RootStackParamList } from './types'; // Import the types
import { useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useFavorites } from './FavoritesContext';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, FlatList, StyleSheet, Image, Modal, Dimensions, ScrollView, SafeAreaView, Pressable } from 'react-native';
import RNPickerSelect from 'react-native-picker-select';
import MultiSlider from '@ptomasroos/react-native-multi-slider';
import { Recipe } from './types';
import FilterModal from './FilterModal';
type NavigationProp = StackNavigationProp<RootStackParamList, 'Search'>;
import SearchRecipe from './SearchRecipe';

// const apiKey = "ae6b4818c01e4fa09997785861271df2"; //- nityagehlot@gmail.com

// const apiKey = "7906ac3812cc4942afde8c15c4937630"; // - gehlotnitya7@gmail.com

const apiKey = "059c682c94e64f6994efde62755e710d"; // - gehlot7058@students.d211.org


const HomeScreen: React.FC = () => {
    const [recipes, setRecipes] = useState<{ id: number; title: string; image: string; servings: number; 
        readyInMinutes: number; spoonacularScore: number; mealType: string }[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [errorMessage, setErrorMessage] = useState<string>('');
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [mealType, setMealType] = useState<string>('');
    const [diet, setDiet] = useState<string>('');
    const navigation = useNavigation<NavigationProp>();
    const [randomRecipes, setRandomRecipes] = useState<typeof recipes>([]);
    const { addFavorite, removeFavorite, isFavorite, favorites } = useFavorites();
    const [recommendedRecipes, setRecommendedRecipes] = useState<typeof recipes>([]);
    const [prepTimeRange, setPrepTimeRange] = useState([0, 240]); // in minutes
    const [servingsRange, setServingsRange] = useState([1, 10]); // servings
    const [recipeName, setRecipeName] = useState('');
    
    
    const fetchRecommendedRecipes = async () => {
      if (favorites.length === 0) {
        console.log("No favorites found, skipping recommended recipes.");
        return;
      }
    
      const referenceRecipe = favorites[Math.floor(Math.random() * favorites.length)];
      console.log("Reference Favorite Recipe:", referenceRecipe);
    
      const servingsRange = 1;
      const minServings = Math.max(referenceRecipe.servings - servingsRange, 1);
      const maxServings = referenceRecipe.servings + servingsRange;
    
      const prepTimeRange = 10;
      const minReadyInMinutes = Math.max(referenceRecipe.readyInMinutes - prepTimeRange, 1);
      const maxReadyInMinutes = referenceRecipe.readyInMinutes + prepTimeRange;
    
      const sameServingsURL = `https://api.spoonacular.com/recipes/complexSearch?number=10&minServings=${minServings}&maxServings=${maxServings}&addRecipeInformation=true&apiKey=${apiKey}`;
      const samePrepTimeURL = `https://api.spoonacular.com/recipes/complexSearch?number=10&minReadyInMinutes=${minReadyInMinutes}&maxReadyInMinutes=${maxReadyInMinutes}&addRecipeInformation=true&apiKey=${apiKey}`;
      const sameMealTypeURL = referenceRecipe.mealType
        ? `https://api.spoonacular.com/recipes/complexSearch?number=1&type=${encodeURIComponent(referenceRecipe.mealType)}&addRecipeInformation=true&apiKey=${apiKey}`
        : null;
    
      const pickRandom = (array: any[], count: number) => {
        const shuffled = array.sort(() => 0.5 - Math.random());
        return shuffled.slice(0, count);
      };
    
      try {
        const [servingsRes, prepTimeRes, mealTypeRes] = await Promise.all([
          fetch(sameServingsURL),
          fetch(samePrepTimeURL),
          sameMealTypeURL ? fetch(sameMealTypeURL) : Promise.resolve({ json: async () => ({ results: [] }) }),
        ]);
    
        const servingsData = await servingsRes.json();
        const prepTimeData = await prepTimeRes.json();
        const mealTypeData = await mealTypeRes.json();
    
        // Convert to flat list of recipes
        const allServings = (servingsData.results || []).map((r: any) => r.id);
        const allPrepTime = (prepTimeData.results || []).map((r: any) => r.id);
        const allMealType = (mealTypeData.results || []).map((r: any) => r.id);
    
        // Ensure exclusivity
        const onlyServings = (servingsData.results || []).filter((r: any) =>
          !allPrepTime.includes(r.id) &&
          !allMealType.includes(r.id) &&
          r.id !== referenceRecipe.id
        );
        const onlyPrepTime = (prepTimeData.results || []).filter((r: any) =>
          !allServings.includes(r.id) &&
          !allMealType.includes(r.id) &&
          r.id !== referenceRecipe.id
        );
        const onlyMealType = (mealTypeData.results || []).filter((r: any) =>
          !allServings.includes(r.id) &&
          !allPrepTime.includes(r.id) &&
          r.id !== referenceRecipe.id
        );
    
        const formattedServings = pickRandom(onlyServings, 2).map((r: any) => ({
          id: r.id,
          title: r.title,
          image: r.image,
          servings: r.servings,
          readyInMinutes: r.readyInMinutes,
          spoonacularScore: r.spoonacularScore || 0,
          mealType: r.dishTypes?.[0] || "N/A",
          reason: "Servings",
          favoriteTitle: referenceRecipe.title,
        }));
    
        const formattedPrepTime = pickRandom(onlyPrepTime, 2).map((r: any) => ({
          id: r.id,
          title: r.title,
          image: r.image,
          servings: r.servings,
          readyInMinutes: r.readyInMinutes,
          spoonacularScore: r.spoonacularScore || 0,
          mealType: r.dishTypes?.[0] || "N/A",
          reason: "ReadyInMinutes",
          favoriteTitle: referenceRecipe.title,
        }));
    
        const formattedMealType = pickRandom(onlyMealType, 2).map((r: any) => ({
          id: r.id,
          title: r.title,
          image: r.image,
          servings: r.servings,
          readyInMinutes: r.readyInMinutes,
          spoonacularScore: r.spoonacularScore || 0,
          mealType: r.dishTypes?.[0] || "N/A",
          reason: "MealType",
          favoriteTitle: referenceRecipe.title,
        }));
    
        const combined = [...formattedServings, ...formattedPrepTime, ...formattedMealType];
        setRecommendedRecipes(combined);
      } catch (error) {
        console.error("Error fetching recommended recipes:", error);
        setErrorMessage("Error fetching recommended recipes");
      }
    };
    
    
    
    
    
    

    const fetchRandomRecipes = async () => {
        try {
            const response = await fetch(`https://api.spoonacular.com/recipes/random?number=1&apiKey=${apiKey}`);
            const data = await response.json();

            const formatted = data.recipes.map((recipe: any) => ({
                id: recipe.id,
                title: recipe.title,
                image: recipe.image,
                servings: recipe.servings || 'N/A',
                readyInMinutes: recipe.readyInMinutes || 'N/A',
                spoonacularScore: recipe.spoonacularScore.toString().substring(0, 5),
                mealType: recipe.dishTypes?.[0] || "N/A"
            }));

            setRandomRecipes(formatted);
        } catch (error) {
            console.error("Error fetching random recipes:", error);
        }
    };

    useEffect(() => {
        fetchRandomRecipes(); // Fetch random recipes only once on load
    }, []);
    
    useEffect(() => {
        fetchRecommendedRecipes(); // Fetch recommended recipes when favorites change
    }, []);

    useEffect(() => {
      console.log("Recommended Recipes:", recommendedRecipes);
    }, [recommendedRecipes]);

    const renderItem = ({ item }: { item: Recipe }) => (
      <List.Accordion
        title={item.title}
        left={() => <Image source={{ uri: item.image }} style={styles.recipeImage} />}
      >
        <Text style={styles.dropdownText}>🍽 Servings: {item.servings}</Text>
        <Text style={styles.dropdownText}>⏳ Ready in: {item.readyInMinutes} mins</Text>
        <Text style={styles.dropdownText}>⭐ Score: {item.spoonacularScore}/100</Text>
  
        <TouchableOpacity
          onPress={() => navigation.navigate('RecipeDetail', { id: item.id, source: 'api' })}
        >
          <Text style={styles.detailsLink}>View Recipe Details</Text>
        </TouchableOpacity>
      </List.Accordion>
    );
    

    // Toggle favorite
    const toggleFavorite = async (recipe: Recipe, listType?: 'recommended' | 'random') => {
      if (isFavorite(recipe.id)) {
        removeFavorite(recipe.id);
      } else {
        addFavorite(recipe);
    
        if (listType === 'recommended') {
          // Replace in recommendedRecipes
          const replacement = await fetchReplacementRecipe(recommendedRecipes, favorites);
          setRecommendedRecipes(prev =>
            prev.map(r => (r.id === recipe.id ? replacement : r))
          );
        } else if (listType === 'random') {
          // Replace in randomRecipes
          const replacement = await fetchRandomReplacementRecipe(randomRecipes);
          setRandomRecipes(prev =>
            prev.map(r => (r.id === recipe.id ? replacement : r))
          );
        }
      }
    };

    const fetchReplacementRecipe = async (currentList: Recipe[], favorites: Recipe[]): Promise<Recipe> => {
      const referenceRecipe = favorites[Math.floor(Math.random() * favorites.length)];
    
      let newRecipe: Recipe | null = null;
      let attempts = 0;
      const maxAttempts = 5;
    
      while (!newRecipe && attempts < maxAttempts) {
        const url = `https://api.spoonacular.com/recipes/complexSearch?number=1&type=${encodeURIComponent(referenceRecipe.mealType)}&addRecipeInformation=true&apiKey=${apiKey}`;
        
        try {
          const res = await fetch(url);
          const data = await res.json();
    
          const candidate = data.results?.[0];
          if (!candidate) break;
    
          const alreadyExists = currentList.some(r => r.id === candidate.id) || favorites.some(f => f.id === candidate.id);
          if (!alreadyExists) {
            newRecipe = {
              id: candidate.id,
              title: candidate.title,
              image: candidate.image,
              servings: candidate.servings || 'N/A',
              readyInMinutes: candidate.readyInMinutes || 'N/A',
              spoonacularScore: candidate.spoonacularScore || 0,
              mealType: candidate.dishTypes?.[0] || "N/A",
              reason: "MealType",
              favoriteTitle: referenceRecipe.title,
            };
          } else {
            attempts++;
          }
        } catch (error) {
          console.error("Error fetching replacement recipe:", error);
          break;
        }
      }
    
      if (!newRecipe) {
        // Fallback in case no unique recipe found
        return {
          id: -1,
          title: "No replacement found",
          image: "",
          servings: 0,
          readyInMinutes: 0,
          spoonacularScore: 0,
          mealType: "N/A",
          reason: "N/A",
          favoriteTitle: referenceRecipe.title,
        };
      }
    
      return newRecipe;
    };
    
    
    const fetchRandomReplacementRecipe = async (currentList: Recipe[]) => {
      const res = await fetch(`https://api.spoonacular.com/recipes/random?number=1&apiKey=${apiKey}`);
      const data = await res.json();
      const recipe = data.recipes?.[0];
    
      return {
        id: recipe.id,
        title: recipe.title,
        image: recipe.image,
        servings: recipe.servings,
        readyInMinutes: recipe.readyInMinutes,
        spoonacularScore: recipe.spoonacularScore || 0,
        mealType: recipe.dishTypes?.[0] || "N/A"
      };
    };
    
    
    

      return (
        <FlatList
          data={recipes}
          keyExtractor={(item) => item.id.toString()}
          ListHeaderComponent={
            <View style={styles.container}>
      
      <View style={styles.searchFilterContainer}>
          {/* Search Bar */}
          <SearchRecipe
            apiKey={apiKey}
            onResults={setRecipes}
            mealType={mealType}
            diet={diet}
            prepTimeRange={prepTimeRange}
            servingsRange={servingsRange}
            setIsLoading={setIsLoading}
            setErrorMessage={setErrorMessage}
          />

          {/* Filter Button & Modal */}
          <Pressable style={styles.filterButton} onPress={() => setIsModalVisible(true)}>
            <Ionicons name="funnel" size={36} color="#fff" />
          </Pressable>
        </View>

        <FlatList
          data={recipes}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
        />

      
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
                setServingsRange={setServingsRange} />
      
              {/* Loading / Error */}
              {isLoading && <ActivityIndicator size="large" color="#6200EE" style={styles.loader} />}
              {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
      
              {/* Today's Fresh Recipes */}
              <View style={styles.section}>
                <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 10 }}>Today's Fresh Recipes</Text>
                <FlatList
                  horizontal
                  data={randomRecipes}
                  keyExtractor={(item) => item.id.toString()}
                  showsHorizontalScrollIndicator={false}
                  renderItem={({ item }) => (
                    <View style={styles.randomBoxContainer}>
                      <TouchableOpacity
                        onPress={() => toggleFavorite(item, 'random')}
                        style={{ position: 'absolute', top: 8, left: 8, zIndex: 1 }}
                      >
                        <Ionicons
                          name={isFavorite(item.id) ? 'heart' : 'heart-outline'}
                          size={30}
                          color={isFavorite(item.id) ? 'red' : 'gray'} />
                      </TouchableOpacity>
      
                      <TouchableOpacity
                        style={styles.randomBox}
                        onPress={() => navigation.navigate('RecipeDetail', { id: item.id })}
                      >
                        <Image source={{ uri: item.image }} style={styles.randomImage} />
                        <Text style={[styles.randomTime, { color: 'blue', marginTop: 8 }]}>
                          {item.mealType
                            ? item.mealType
                              .split(' ')
                              .map(word => word.charAt(0).toUpperCase() + word.slice(1))
                              .join(' ')
                            : 'N/A'}
                        </Text>
                        <Text style={[styles.randomTitle, { marginTop: 8 }]}>{item.title}</Text>
                        <Text style={[styles.randomTime, { marginTop: 8 }]}>⏱ {item.readyInMinutes || 'N/A'} mins</Text>
                      </TouchableOpacity>
      
                      {/* Rating Icon */}
                      <View style={{ position: 'absolute', top: 260, left: 10, flexDirection: 'row', zIndex: 1 }}>
                        {[...Array(5)].map((_, index) => {
                          const normalizedScore = item.spoonacularScore / 20;
                          const filled = normalizedScore >= index + 1;
                          const halfFilled = normalizedScore >= index + 0.5 && normalizedScore < index + 1;
      
                          return (
                            <Ionicons
                              key={index}
                              name={filled ? 'star' : halfFilled ? 'star-half' : 'star-outline'}
                              size={20}
                              color="#FFD700"
                              style={{ marginRight: 2 }} />
                          );
                        })}
                      </View>
                    </View>
                  )}
                />
              </View>
      
              {/* Recommended Recipes */}
              <View style={styles.section}>
                <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 10 }}>Recommended Recipes</Text>
                <FlatList
                  horizontal
                  data={recommendedRecipes}
                  keyExtractor={(item) => item.id.toString()}
                  showsHorizontalScrollIndicator={false}
                  renderItem={({ item }) => (
                    <View style={styles.randomBoxContainer}>
                      <TouchableOpacity
                        onPress={() => toggleFavorite(item, 'recommended')}
                        style={{ position: 'absolute', top: 8, left: 8, zIndex: 1 }}
                      >
                        <Ionicons
                          name={isFavorite(item.id) ? 'heart' : 'heart-outline'}
                          size={30}
                          color={isFavorite(item.id) ? 'red' : 'gray'} />
                      </TouchableOpacity>
      
                      <TouchableOpacity
                        style={styles.randomBox}
                        onPress={() => navigation.navigate('RecipeDetail', { id: item.id })}
                      >
                        <Image source={{ uri: item.image }} style={styles.randomImage} />
      
                        {/* Meal Type */}
                        <Text style={[styles.randomTime, { color: 'blue', marginTop: 8 }]}>
                          {item.mealType
                            ? item.mealType
                              .split(' ')
                              .map(word => word.charAt(0).toUpperCase() + word.slice(1))
                              .join(' ')
                            : 'N/A'}
                        </Text>
      
                        {/* Recipe Title */}
                        <Text style={[styles.randomTitle, { marginTop: 8 }]}>{item.title}</Text>
      
                        {/* Ready Time */}
                        <Text style={[styles.randomTime, { marginTop: 8 }]}>⏱ {item.readyInMinutes || 'N/A'} mins</Text>
                      </TouchableOpacity>
      
                      {/* Rating Icon */}
                      <View style={{ position: 'absolute', top: 260, left: 10, flexDirection: 'row', zIndex: 1 }}>
                        {[...Array(5)].map((_, index) => {
                          const normalizedScore = item.spoonacularScore / 20;
                          const filled = normalizedScore >= index + 1;
                          const halfFilled = normalizedScore >= index + 0.5 && normalizedScore < index + 1;
      
                          return (
                            <Ionicons
                              key={index}
                              name={filled ? 'star' : halfFilled ? 'star-half' : 'star-outline'}
                              size={20}
                              color="#FFD700"
                              style={{ marginRight: 2 }} />
                          );
                        })}
                      </View>
                    </View>
                  )}
                />
              </View>
      
            </View>
          }
          renderItem={undefined}
        />
      );
      
      
};  




const styles = StyleSheet.create({
  searchFilterContainer: {
    flexDirection: 'row', // Align items horizontally
    alignItems: 'center', // Vertically center items
    justifyContent: 'space-between', // Space between the items (search bar and filter button)
    marginVertical: 10,
  },
  filterButton: {
    backgroundColor: '#6200EE',
    padding: 10,
    borderRadius: 5,
    alignItems: 'center',
    marginLeft: 10, // Optional space between search bar and filter button
  },
  input: {
    borderWidth: 1,
    borderColor: '#aaa',
    padding: 10,
    borderRadius: 5,
    marginBottom: 10,
    width: '80%', // Adjust width to make the search bar appropriately sized
  },
    container: {
        flex: 1,
        backgroundColor: '#f8f9fa',
        marginHorizontal: 5,
    },
    scrollViewContent: {
        paddingBottom: 10, // Add some space at the bottom of the scrollview
    },
    section: {
        marginVertical: 30, // Adds vertical space between the sections
    },
    button: {
        backgroundColor: '#6200EE',
        padding: 15,
        borderRadius: 8,
        alignItems: 'center',
        marginBottom: 10,
    },
    buttonText: {
        color: '#fff',
        fontSize: 20,
        fontWeight: 'bold',
    },
    filterButtonText: {
        color: 'white',
        fontSize: 20,
        fontWeight: 'bold',
    },
    loader: {
        marginVertical: 20,
    },
    errorText: {
        color: 'red',
        textAlign: 'center',
        marginBottom: 10,
    },
    recipeImage: {
        width: 50,
        height: 50,
        borderRadius: 5,
        marginRight: 10,
    },
    dropdownText: {
        fontSize: 14,
    },
    detailsLink: {
        color: '#6200EE',
        fontSize: 16,
    },
    


    //filter pop up section
    modalContent: {
        flex: 1,
        padding: 24,
        backgroundColor: '#fff',
    },
    modalTitle: {
        fontSize: 26,
        fontWeight: 'bold',
        textAlign: 'center',
        marginTop: 24,
        marginBottom: 24,
    },
    filterLabel: {
        fontSize: 18,
        fontWeight: '600',
        marginBottom: 8,
        marginTop: 16,
    },
    filterSection: {
        marginBottom: 16,
    },
    sliderLabel: {
        fontSize: 16,
        textAlign: 'center',
        marginBottom: 16,
        marginTop: 8,
    },
    modalButtons: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        marginTop: 24,
    },
    modalButton: {
        backgroundColor: '#9F4ACA',
        paddingVertical: 12,
        paddingHorizontal: 20,
        borderRadius: 10,
    },
    modalButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
    },
    divider: {
        height: 1,
        backgroundColor: '#9F4ACA',
        marginVertical: 16,
    },
    closeButton: {
        padding: 8,
      },
    modalContainer: {
        flex: 1,
        backgroundColor: '#fff',
    },      
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        // paddingTop: 50, // or use SafeAreaView
        paddingBottom: 10,
        backgroundColor: '#fff',
        borderBottomWidth: 3,
        borderColor: '#ddd',
        zIndex: 10,
    },
    modalScrollContent: {
        paddingHorizontal: 20,
        paddingBottom: 40,
    },
            
      
    
    //discovering recipes section - today's fresh recipes
    randomBox: {
        backgroundColor: '#fff',
        borderRadius: 10,
        padding: 10,
        marginRight: 15,
        width: 250,
        height: 300,
        shadowColor: '#000',
        shadowOffset: { width: 5, height: 5 },
        shadowOpacity: 0.2,
        shadowRadius: 5,
        elevation: 5,
    },
    randomImage: {
        width: '80%',
        height: 100,
        marginLeft: 40,
        borderRadius: 8,
        marginBottom: 5,
    },
    randomTitle: {
        fontSize: 14,
        fontWeight: 'bold',
        marginBottom: 2,
    },
    randomTime: {
        fontSize: 12,
        color: '#555',
    },
    randomBoxContainer: {
        marginRight: 12,
        
    },
    

});


const pickerSelectStyles = StyleSheet.create({
    inputIOS: {
      fontSize: 16,
      paddingVertical: 14,
      paddingHorizontal: 12,
      borderWidth: 1,
      borderColor: 'gray',
      borderRadius: 8,
      color: 'black',
      backgroundColor: 'white',
      width: '100%', // Ensures full-width touchable area
    },
    inputAndroid: {
      fontSize: 16,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderWidth: 1,
      borderColor: 'gray',
      borderRadius: 8,
      color: 'black',
      backgroundColor: 'white',
      width: '100%',
    },
    iconContainer: {
      top: 18,
      right: 12,
    },
  });


export default HomeScreen;
