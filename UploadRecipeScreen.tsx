import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { addDoc, collection } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import * as ImagePicker from 'expo-image-picker';
import { auth, firestore, storage } from './firebase';
import { showDialog, showToast } from './Dialog';
import { Button, Field, Header, page, Plate, screen, T } from './ui';
import { colors } from './theme';

const digits = (text: string) => text.replace(/[^0-9]/g, '');

const uploadImage = async (uri: string, userId: string) => {
  const blob = await (await fetch(uri)).blob();
  const target = ref(storage, `uploadedRecipeImages/${userId}/upload_${Date.now()}.jpg`);
  await uploadBytes(target, blob);
  return getDownloadURL(target);
};

export default function UploadRecipeScreen() {
  const navigation = useNavigation<any>();
  const [title, setTitle] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [instructions, setInstructions] = useState('');
  const [servings, setServings] = useState('');
  const [minutes, setMinutes] = useState('');
  const [imageUri, setImageUri] = useState('');
  const [busy, setBusy] = useState(false);

  const pickImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        showDialog({ title: 'CookMate needs your photos', message: "Allow photo access in your device's settings to add a picture." });
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, quality: 0.8 });
      if (!result.canceled && result.assets.length) setImageUri(result.assets[0].uri);
    } catch (error) {
      console.error('Picking a photo failed:', error);
      showDialog({ title: "Couldn't open your photos", message: 'Try again, or choose a different photo.' });
    }
  };

  const share = async () => {
    const missing = [
      !imageUri && 'a photo', !title.trim() && 'a name', !Number(servings) && 'servings', !Number(minutes) && 'time',
      !ingredients.trim() && 'ingredients', !instructions.trim() && 'steps',
    ].filter(Boolean);
    if (missing.length) {
      const list = missing.length > 1 ? `${missing.slice(0, -1).join(', ')} and ${missing.at(-1)}` : missing[0];
      showDialog({ title: 'Almost ready to share', message: `Your recipe still needs ${list}.` });
      return;
    }

    setBusy(true);
    try {
      const userId = auth.currentUser!.uid;
      const image = await uploadImage(imageUri, userId);
      await addDoc(collection(firestore, 'users', userId, 'uploadedRecipes'), {
        title: title.trim(),
        ingredients: ingredients.trim(),
        instructions: instructions.trim(),
        servings: Number(servings),
        readyInMinutes: Number(minutes),
        image,
        createdAt: new Date(),
        likes: 0,
      });
      showToast('Recipe shared');
      navigation.navigate('Main', { screen: 'Profile' });
    } catch (error) {
      console.error('Sharing a recipe failed:', error);
      showDialog({ title: "Couldn't share your recipe", message: 'Nothing was lost. Check your connection and try again.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={screen}>
      <Header title="Share a recipe" back />
      <ScrollView contentContainerStyle={[page, { gap: 20, paddingBottom: 48 }]} keyboardShouldPersistTaps="handled">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={imageUri ? 'Change photo' : 'Add a photo'}
          onPress={pickImage}
          style={{ alignSelf: 'center', alignItems: 'center', gap: 10 }}
        >
          <Plate uri={imageUri} size={190} />
          <T v="strong" color={colors.beet}>{imageUri ? 'Change photo' : 'Add a photo'}</T>
        </Pressable>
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
        <Button label="Share recipe" busy={busy} onPress={share} />
      </ScrollView>
    </View>
  );
}
