import React, { useState } from 'react';
import { FlatList, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import RecipeCard from './RecipeCard';
import SearchRecipe from './SearchRecipe';
import { Header, Notice, page, screen } from './ui';
import { Filters, matchesFilters, noFilters } from './recipes';
import { Recipe } from './types';

type Props = {
  title: string;
  recipes: Recipe[];
  emptyTitle: string;
  emptyMessage: string;
  onRemove?: (recipe: Recipe) => void;
};

/** A list of your recipes you can search and filter: Saved and History. */
const RecipeLibrary = ({ title, recipes, emptyTitle, emptyMessage, onRemove }: Props) => {
  const navigation = useNavigation<any>();
  const [text, setText] = useState('');
  const [filters, setFilters] = useState<Filters>(noFilters);
  const shown = recipes.filter((r) => r.title.toLowerCase().includes(text.trim().toLowerCase()) && matchesFilters(r, filters));

  return (
    <View style={screen}>
      <Header title={title} back />
      <FlatList
        data={shown}
        keyExtractor={(item) => String(item.id)}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[page, { paddingBottom: 40 }]}
        ListHeaderComponent={
          recipes.length ? (
            <View style={{ marginBottom: 8 }}>
              <SearchRecipe
                placeholder={`Search ${title.toLowerCase()}`}
                text={text} setText={setText}
                filters={filters} setFilters={setFilters}
                onClear={() => setFilters(noFilters)}
              />
            </View>
          ) : null
        }
        renderItem={({ item }) => <RecipeCard recipe={item} onRemove={onRemove && (() => onRemove(item))} />}
        ListEmptyComponent={
          recipes.length
            ? <Notice title="No matches" message="Try a shorter name or fewer filters." action="Clear search" onPress={() => { setText(''); setFilters(noFilters); }} />
            : <Notice title={emptyTitle} message={emptyMessage} action="Find a recipe" onPress={() => navigation.navigate('Main', { screen: 'Home' })} />
        }
      />
    </View>
  );
};

export default RecipeLibrary;
