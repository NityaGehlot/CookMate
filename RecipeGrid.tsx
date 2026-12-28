import React, { useEffect, useState } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import RecipeCard, { CardRecipe } from './RecipeCard';
import { T } from './ui';
import { useContentWidth } from './theme';
import { getRecipeIdeas } from './recipes';
import { Recipe } from './types';

type GridProps = {
  recipes: CardRecipe[];
  /** Stop after this many full rows. */
  rows?: number;
  onSaved?: (recipe: Recipe) => void;
  onRemove?: (recipe: Recipe) => void;
};

const columnsFor = (width: number) => (width < 560 ? 2 : width < 820 ? 3 : width < 1120 ? 4 : width < 1400 ? 5 : 6);

/** Recipe photos in as many columns as fit. */
export const RecipeGrid = ({ recipes, rows, onSaved, onRemove }: GridProps) => {
  const guess = useContentWidth() - 44;
  const [measured, setMeasured] = useState(0);
  const width = measured || guess;
  const columns = columnsFor(width);
  const gap = width < 560 ? 14 : 20;
  const shown = rows ? recipes.slice(0, rows * columns) : recipes;

  return (
    <View
      onLayout={(event) => setMeasured(event.nativeEvent.layout.width)}
      style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: gap, rowGap: 28 }}
    >
      {shown.map((recipe) => (
        <View key={`${recipe.uploaderId ?? ''}-${recipe.id}`} style={{ width: Math.floor((width - gap * (columns - 1)) / columns) }}>
          <RecipeCard
            recipe={recipe}
            onSaved={onSaved && (() => onSaved(recipe))}
            onRemove={onRemove && (() => onRemove(recipe))}
          />
        </View>
      ))}
    </View>
  );
};

/** Ideas under a page's own content. Shows nothing if recipes aren't available. */
export const MoreToCook = ({ title = 'More to cook', skip, rows = 2, style }: {
  title?: string; skip?: number | string; rows?: number; style?: StyleProp<ViewStyle>;
}) => {
  const ideas = useRecipeIdeas().filter((recipe) => String(recipe.id) !== String(skip));
  if (!ideas.length) return null;
  return (
    <View style={[{ marginTop: 40 }, style]}>
      <T v="h2" style={{ marginBottom: 16 }}>{title}</T>
      <RecipeGrid recipes={ideas} rows={rows} />
    </View>
  );
};

export const useRecipeIdeas = () => {
  const [ideas, setIdeas] = useState<Recipe[]>([]);
  useEffect(() => {
    let current = true;
    getRecipeIdeas()
      .then((found) => { if (current) setIdeas(found); })
      .catch((error) => console.error('Loading recipe ideas failed:', error));
    return () => { current = false; };
  }, []);
  return ideas;
};
