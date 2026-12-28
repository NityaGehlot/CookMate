import React from 'react';
import RecipeLibrary from './RecipeLibrary';
import { useHistory } from './HistoryContext';

const HistoryScreen = () => {
  const { history, removeHistory } = useHistory();
  return (
    <RecipeLibrary
      title="History"
      recipes={history}
      emptyTitle="No history yet"
      emptyMessage="Recipes you open show up here so you can find them again."
      onRemove={(recipe) => removeHistory(recipe.id)}
    />
  );
};

export default HistoryScreen;
