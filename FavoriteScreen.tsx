import React from 'react';
import RecipeLibrary from './RecipeLibrary';
import { useFavorites } from './FavoritesContext';

const FavoriteScreen = () => (
  <RecipeLibrary
    title="Saved recipes"
    recipes={useFavorites().favorites}
    emptyTitle="Nothing saved yet"
    emptyMessage="Tap Save on any recipe to keep it here."
  />
);

export default FavoriteScreen;
