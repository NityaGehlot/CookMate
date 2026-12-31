import React, { useEffect, useState } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import RecipeCard from './RecipeCard';
import { T } from './ui';
import { useContentWidth } from './theme';
import { useBlocked } from './blocks';
import { getRecipeIdeas, getSimilar } from './recipes';
import { CardRecipe, Recipe } from './types';

type GridProps = {
  recipes: CardRecipe[];
  /** Stop after this many full rows. */
  rows?: number;
  onRemove?: (recipe: Recipe) => void;
};

const columnsFor = (width: number) => (width < 560 ? 2 : width < 820 ? 3 : width < 1120 ? 4 : width < 1400 ? 5 : 6);

/** Recipe photos in as many columns as fit. */
export const RecipeGrid = ({ recipes, rows, onRemove }: GridProps) => {
  const guess = useContentWidth() - 44;
  const [measured, setMeasured] = useState(0);
  const width = measured || guess;
  const columns = columnsFor(width);
  const gap = width < 560 ? 8 : 16;
  const blocked = useBlocked();
  const allowed = recipes.filter(({ uploaderId }) => !uploaderId || !blocked.has(uploaderId));
  const shown = rows ? allowed.slice(0, rows * columns) : allowed;

  return (
    <View
      onLayout={(event) => setMeasured(event.nativeEvent.layout.width)}
      style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: gap, rowGap: width < 560 ? 18 : 24 }}
    >
      {shown.map((recipe) => (
        <View key={`${recipe.uploaderId ?? ''}-${recipe.id}`} style={{ width: Math.floor((width - gap * (columns - 1)) / columns) }}>
          <RecipeCard
            recipe={recipe}
            onRemove={onRemove && (() => onRemove(recipe))}
          />
        </View>
      ))}
    </View>
  );
};

/** Ideas under a page's own content. Shows nothing if recipes aren't available. */
export const MoreToCook = ({ title = 'More to cook', first = [], skip, rows = 2, style }: {
  title?: string; /** Shown before the ideas. */ first?: CardRecipe[]; skip?: number | string; rows?: number; style?: StyleProp<ViewStyle>;
}) => {
  const ideas = [...first, ...useRecipeIdeas()].filter((recipe) => String(recipe.id) !== String(skip));
  if (!ideas.length) return null;
  return (
    <View style={[{ marginTop: 40 }, style]}>
      <T v="h2" style={{ marginBottom: 16 }}>{title}</T>
      <RecipeGrid recipes={ideas} rows={rows} />
    </View>
  );
};

/** Recipes that share a kind of food, place, name or ingredients with this one. */
export const MoreLikeThis = ({ recipe, style }: { recipe: Recipe; style?: StyleProp<ViewStyle> }) => {
  const [similar, setSimilar] = useState<Recipe[]>([]);
  useEffect(() => {
    let current = true;
    setSimilar([]);
    getSimilar(recipe)
      .then((found) => { if (current) setSimilar(found); })
      .catch((error) => console.error('Finding similar recipes failed:', error));
    return () => { current = false; };
  }, [recipe.id]);
  if (!similar.length) return null;
  return (
    <View style={[{ marginTop: 40 }, style]}>
      <T v="h2" style={{ marginBottom: 16 }}>More like this</T>
      <RecipeGrid recipes={similar} rows={2} />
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
