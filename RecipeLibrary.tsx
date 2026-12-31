import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { MoreToCook, RecipeGrid } from './RecipeGrid';
import SearchRecipe from './SearchRecipe';
import { fullPage, Header, Notice, screen } from './ui';
import { findRecipes, makeIndex } from './matching';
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
  const index = useMemo(() => makeIndex(recipes), [recipes]);
  const shown = useMemo(() => findRecipes(index, text).recipes, [index, text]).filter((r) => matchesFilters(r, filters));

  return (
    <View style={screen}>
      <Header title={title} back full />
      <ScrollView contentContainerStyle={[fullPage, { paddingBottom: 40 }]} keyboardShouldPersistTaps="handled">
        {recipes.length > 0 && (
          <View style={{ marginBottom: 20, maxWidth: 620 }}>
            <SearchRecipe
              placeholder={`Search ${title.toLowerCase()}`}
              text={text} setText={setText}
              filters={filters} setFilters={setFilters}
              onClear={() => setFilters(noFilters)}
            />
          </View>
        )}
        <RecipeGrid recipes={shown} onRemove={onRemove} />
        {recipes.length === 0
          ? <Notice title={emptyTitle} message={emptyMessage} action="Find a recipe" onPress={() => navigation.navigate('Main', { screen: 'Home' })} />
          : shown.length === 0 && <Notice title="No matches" message="Try a shorter name or fewer filters." action="Clear search" onPress={() => { setText(''); setFilters(noFilters); }} />}
        {recipes.length < 6 && <MoreToCook />}
      </ScrollView>
    </View>
  );
};

export default RecipeLibrary;
