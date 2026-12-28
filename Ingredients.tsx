import React, { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { addIngredientsToGroceryList, auth } from './firebase';
import { showDialog, showToast } from './Dialog';
import { Button, CheckRow, T } from './ui';
import { colors } from './theme';

/** A recipe's ingredients, with a button that adds all or the ticked ones to your groceries. */
const Ingredients = ({ ingredients, stretch }: { ingredients: string[]; stretch?: boolean }) => {
  const navigation = useNavigation<any>();
  const [checked, setChecked] = useState<number[]>([]);
  const [adding, setAdding] = useState(false);
  const chosen = checked.length ? ingredients.filter((_, index) => checked.includes(index)) : ingredients;

  const addToGroceries = async () => {
    setAdding(true);
    try {
      await addIngredientsToGroceryList(auth.currentUser!.uid, chosen);
      setChecked([]);
      showToast(`${chosen.length} ${chosen.length === 1 ? 'item' : 'items'} added to groceries`, {
        label: 'View',
        onPress: () => navigation.navigate('Main', { screen: 'Groceries' }),
      });
    } catch (error) {
      console.error('Adding groceries failed:', error);
      showDialog({ title: "Couldn't add to groceries", message: 'Check your connection and try again.' });
    } finally {
      setAdding(false);
    }
  };

  if (!ingredients.length) return <T color={colors.mute}>No ingredients listed.</T>;
  return (
    <>
      {ingredients.map((ingredient, index) => (
        <CheckRow
          key={index}
          label={ingredient}
          on={checked.includes(index)}
          onPress={() => setChecked((prev) => (prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]))}
        />
      ))}
      <Button
        label={checked.length ? `Add ${checked.length} to groceries` : 'Add all to groceries'}
        icon="cart-outline"
        busy={adding}
        onPress={addToGroceries}
        style={{ marginTop: 14, alignSelf: stretch ? 'stretch' : 'flex-start' }}
      />
    </>
  );
};

export default Ingredients;
