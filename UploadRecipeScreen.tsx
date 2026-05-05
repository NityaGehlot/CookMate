import React, { useState } from 'react';
import { View, Text, TextInput, Button, StyleSheet, Alert, TouchableOpacity, Image, ActivityIndicator, FlatList } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { collection, addDoc } from 'firebase/firestore';
import { auth, firestore, storage } from './firebase';
import Ionicons from 'react-native-vector-icons/Ionicons'; // Make sure this is installed
import * as ImagePicker from 'expo-image-picker';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';

export default function UploadRecipeScreen() {
  const [title, setTitle] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [instructions, setInstructions] = useState('');
  const [servings, setServings] = useState('');
  const [readyInMinutes, setReadyInMinutes] = useState('');
  const [imageUri, setImageUri] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const navigation = useNavigation();
  const formRows = ['upload-form'];

  const pickImage = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert('Permission needed', 'Please allow photo library access to upload an image.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets.length > 0) {
        setImageUri(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Image picker error:', error);
      Alert.alert('Error', 'Could not open image picker.');
    }
  };

  const uploadImageToStorage = async (uri: string, userId: string): Promise<string> => {
    const response = await fetch(uri);
    const blob = await response.blob();
    const fileName = `upload_${Date.now()}.jpg`;
    const storageRef = ref(storage, `uploadedRecipeImages/${userId}/${fileName}`);

    await uploadBytes(storageRef, blob);
    return getDownloadURL(storageRef);
  };

  const handleUpload = async () => {
    const user = auth.currentUser;
    if (!user) {
      Alert.alert('Not logged in', 'Please log in to upload a recipe.');
      return;
    }

    if (!title.trim() || !ingredients.trim() || !instructions.trim() || !servings.trim() || !readyInMinutes.trim()) {
      Alert.alert('Missing fields', 'Please fill in all the fields.');
      return;
    }

    if (!imageUri) {
      Alert.alert('Image required', 'Please choose an image for your recipe.');
      return;
    }

    try {
      setIsUploading(true);
      const imageDownloadUrl = await uploadImageToStorage(imageUri, user.uid);

      const docRef = await addDoc(collection(firestore, `users/${user.uid}/uploadedRecipes`), {
        title,
        ingredients,
        instructions,
        servings: Number(servings),
        readyInMinutes: Number(readyInMinutes),
        image: imageDownloadUrl,
        createdAt: new Date(),
        likes: 0,
      });      
      console.log('Recipe uploaded with ID:', docRef.id);
      Alert.alert('Success', 'Recipe uploaded successfully!');
      navigation.goBack();
    } catch (error) {
      console.error('Upload error:', error);
      Alert.alert('Error', 'Failed to upload recipe.');
    } finally {
      setIsUploading(false);
    }
  };

  const renderForm = () => (
    <>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={26} color="#333" />
        </TouchableOpacity>
        <Text style={styles.heading}>Upload New Recipe</Text>
        <View style={{ width: 26 }} />
      </View>

      <Text style={styles.label}>Title</Text>
      <TextInput
        value={title}
        onChangeText={setTitle}
        style={styles.input}
        placeholder="Recipe Title"
      />

      <Text style={styles.label}>Ingredients</Text>
      <TextInput
        value={ingredients}
        onChangeText={setIngredients}
        style={[styles.input, styles.textArea]}
        placeholder="List ingredients..."
        multiline
      />

      <Text style={styles.label}>Instructions</Text>
      <TextInput
        value={instructions}
        onChangeText={setInstructions}
        style={[styles.input, styles.textArea]}
        placeholder="Describe the steps..."
        multiline
      />

      <Text style={styles.label}>Servings</Text>
      <TextInput
        value={servings}
        onChangeText={(text) => setServings(text.replace(/[^0-9]/g, ''))}
        style={styles.input}
        placeholder="e.g., 4"
        keyboardType="numeric"
      />

      <Text style={styles.label}>Preparation Time (minutes)</Text>
      <TextInput
        value={readyInMinutes}
        onChangeText={(text) => setReadyInMinutes(text.replace(/[^0-9]/g, ''))}
        style={styles.input}
        placeholder="e.g., 30"
        keyboardType="numeric"
      />

      <Text style={styles.label}>Recipe Image</Text>
      <TouchableOpacity style={styles.imagePickerButton} onPress={pickImage}>
        <Text style={styles.imagePickerButtonText}>{imageUri ? 'Change Image' : 'Choose Image From Device'}</Text>
      </TouchableOpacity>

      {imageUri ? <Image source={{ uri: imageUri }} style={styles.previewImage} /> : null}

      {isUploading ? <ActivityIndicator size="large" color="#007BFF" style={styles.loader} /> : null}

      <Button title={isUploading ? 'Uploading...' : 'Upload Recipe'} onPress={handleUpload} disabled={isUploading} />
      <View style={styles.bottomSpacer} />
    </>
  );

  return (
    <View style={styles.screen}>
    <FlatList
      data={formRows}
      renderItem={() => renderForm()}
      style={styles.list}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator
      keyExtractor={(item) => item}
    />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  list: {
    flex: 1,
    backgroundColor: '#fff',
  },
  container: {
    padding: 20,
    backgroundColor: '#fff',
    paddingBottom: 40,
  },
  backButton: {
    position: 'absolute',
    top: 20,
    left: 15,
    zIndex: 1,
  },
  heading: {
    fontSize: 24,
    fontWeight: '600',
    marginBottom: 20,
    textAlign: 'center',
    marginTop: 40,
  },
  label: {
    fontWeight: '500',
    marginTop: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: '#aaa',
    borderRadius: 8,
    padding: 10,
    marginTop: 5,
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  imagePickerButton: {
    marginTop: 8,
    backgroundColor: '#007BFF',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  imagePickerButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  previewImage: {
    width: '100%',
    height: 180,
    borderRadius: 8,
    marginTop: 10,
    marginBottom: 12,
  },
  loader: {
    marginVertical: 12,
  },
  header: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 20,
  // marginTop: 40,
},
  bottomSpacer: {
    height: 32,
  },


});
