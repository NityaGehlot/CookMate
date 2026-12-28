import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, TextInput, Alert } from 'react-native';
import { GoogleMap, LoadScript, Marker } from '@react-google-maps/api';
import { useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';

const GOOGLE_API_KEY = 'AIzaSyDDMJDDAypzma7dXTHsxXcddKr838jLatg'; // Visible to anyone by design: restrict it to this site (docs/hosting.md)

const GroceryMapScreen = () => {
  const navigation = useNavigation();
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const mapRef = useRef<google.maps.Map | null>(null);

  useEffect(() => {
    // Set default location to James B. Conant High School
    const defaultLocation = { lat: 42.0363, lng: -88.0620 };

    setUserLocation(defaultLocation);
    setMapCenter(defaultLocation);
  }, []);

  const handleSearch = async () => {
    if (!searchQuery || !userLocation) return;

    try {
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(
          searchQuery
        )}&location=${userLocation.lat},${userLocation.lng}&radius=5000&key=${GOOGLE_API_KEY}`
      );
      const data = await response.json();

      if (data.results && data.results.length > 0) {
        const result = data.results[0].geometry.location;
        setMapCenter({ lat: result.lat, lng: result.lng });
      } else {
        Alert.alert('No locations found.');
      }
    } catch (err) {
      console.error(err);
      Alert.alert('Error searching location.');
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={28} color="#333" />
        </TouchableOpacity>
        <Text style={styles.title}>Map</Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchBar}>
        <TextInput
          style={styles.input}
          placeholder="Search for a location (e.g., Walmart)"
          value={searchQuery}
          onChangeText={setSearchQuery}
          onSubmitEditing={handleSearch}
        />
        <TouchableOpacity onPress={handleSearch} style={styles.searchButton}>
          <Ionicons name="search" size={22} color="white" />
        </TouchableOpacity>
      </View>

      {/* Map */}
      <View style={styles.mapContainer}>
        {mapCenter ? (
          <LoadScript googleMapsApiKey={GOOGLE_API_KEY} libraries={['places']}>
            <GoogleMap
              mapContainerStyle={{ width: '100%', height: '100%' }}
              center={mapCenter}
              zoom={13}
              onLoad={(map) => {
                mapRef.current = map;
              }}
            >
              <Marker position={mapCenter} />
            </GoogleMap>
          </LoadScript>
        ) : (
          <Text>Loading map...</Text>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 40,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  backButton: {
    padding: 6,
    backgroundColor: 'white',
    borderRadius: 30,
    elevation: 3,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    marginLeft: 12,
    color: '#333',
  },
  searchBar: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 10,
  },
  input: {
    flex: 1,
    height: 40,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  searchButton: {
    marginLeft: 8,
    backgroundColor: '#333',
    padding: 10,
    borderRadius: 8,
    justifyContent: 'center',
  },
  mapContainer: {
    flex: 1,
    marginBottom: 60,
  },
});

export default GroceryMapScreen;
