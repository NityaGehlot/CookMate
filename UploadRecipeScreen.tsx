import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { addDoc, collection } from 'firebase/firestore';
import { auth, firestore } from './firebase';
import { choosePhoto, toRecipePhoto } from './photo';
import { showDialog, showToast } from './Dialog';
import { Button, Field, fullPage, Header, Photo, screen, T } from './ui';
import { colors, useWide, radius } from './theme';

const digits = (text: string) => text.replace(/[^0-9]/g, '');

export default function UploadRecipeScreen() {
  const navigation = useNavigation<any>();
  const [title, setTitle] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [instructions, setInstructions] = useState('');
  const [servings, setServings] = useState('');
  const [minutes, setMinutes] = useState('');
  const [photo, setPhoto] = useState('');
  const wide = useWide();
  const [busy, setBusy] = useState(false);

  const pickImage = async () => {
    const chosen = await choosePhoto(toRecipePhoto);
    if (chosen) setPhoto(chosen);
  };

  const share = async () => {
    const missing = [
      !photo && 'a photo', !title.trim() && 'a name', !Number(servings) && 'servings', !Number(minutes) && 'time',
      !ingredients.trim() && 'ingredients', !instructions.trim() && 'steps',
    ].filter(Boolean);
    if (missing.length) {
      const list = missing.length > 1 ? `${missing.slice(0, -1).join(', ')} and ${missing.at(-1)}` : missing[0];
      showDialog({ title: 'Almost ready to upload', message: `Your recipe still needs ${list}.` });
      return;
    }

    setBusy(true);
    try {
      const userId = auth.currentUser!.uid;
      await addDoc(collection(firestore, 'users', userId, 'uploadedRecipes'), {
        title: title.trim(),
        ingredients: ingredients.trim(),
        instructions: instructions.trim(),
        servings: Number(servings),
        readyInMinutes: Number(minutes),
        image: photo,
        createdAt: new Date(),
        likes: 0,
      });
      showToast('Recipe uploaded');
      navigation.navigate('Main', { screen: 'Profile' });
    } catch (error) {
      console.error('Sharing a recipe failed:', error);
      showDialog({ title: "Couldn't upload your recipe", message: 'Nothing was lost. Check your connection and try again.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={screen}>
      <Header title="Upload a recipe" back full />
      <ScrollView contentContainerStyle={[fullPage, wide && { flexDirection: 'row', gap: 48 }, { paddingBottom: 48 }]} keyboardShouldPersistTaps="handled">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={photo ? 'Change photo' : 'Add a photo'}
          onPress={pickImage}
          style={({ pressed }) => [wide ? { width: '42%', maxWidth: 520 } : { marginBottom: 20 }, pressed && { opacity: 0.8 }]}
        >
          {photo ? (
            <>
              <Photo uri={photo} style={[styles.photo, { aspectRatio: wide ? 4 / 5 : 4 / 3 }]} />
              <View style={styles.change}><T v="strong" color={colors.wine}>Change photo</T></View>
            </>
          ) : (
            <View style={[styles.photo, styles.empty, { aspectRatio: wide ? 4 / 5 : 4 / 3 }]}>
              <Ionicons name="camera" size={44} color={colors.wine} />
              <T v="h2" color={colors.wine}>Add a photo</T>
              <T color={colors.mute} style={{ textAlign: 'center' }}>Show off the finished dish. JPG or PNG.</T>
            </View>
          )}
        </Pressable>
        <View style={{ flex: wide ? 1 : undefined, maxWidth: 760, gap: 20 }}>
        <Field label="Name" value={title} onChangeText={setTitle} placeholder="Grandma's lentil soup" />
        <View style={{ flexDirection: 'row', gap: 14 }}>
          <View style={{ flex: 1 }}>
            <Field label="Serves" value={servings} onChangeText={(text) => setServings(digits(text))} placeholder="4" keyboardType="numeric" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Minutes to make" value={minutes} onChangeText={(text) => setMinutes(digits(text))} placeholder="30" keyboardType="numeric" />
          </View>
        </View>
        <Field label="Ingredients, one per line" value={ingredients} onChangeText={setIngredients} placeholder={'2 cups red lentils\n1 onion, diced'} multiline />
        <Field label="Steps, one per line" value={instructions} onChangeText={setInstructions} placeholder={'Rinse the lentils.\nSoften the onion in oil.'} multiline />
        <Button label="Upload recipe" busy={busy} onPress={share} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { width: '100%', borderRadius: radius },
  empty: {
    alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24,
    borderWidth: 2, borderStyle: 'dashed', borderColor: colors.wine, backgroundColor: colors.ivory,
  },
  change: { position: 'absolute', left: 16, top: 16, paddingVertical: 10, paddingHorizontal: 16, borderRadius: radius, backgroundColor: colors.white },
});
