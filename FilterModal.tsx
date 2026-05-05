import React from 'react';
import { Modal, SafeAreaView, View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import RNPickerSelect from 'react-native-picker-select';
import MultiSlider from '@ptomasroos/react-native-multi-slider';
import { Ionicons } from '@expo/vector-icons';

type FilterModalProps = {
  visible: boolean;
  onClose: () => void;

  mealType: string;
  setMealType: (value: string) => void;

  diet: string;
  setDiet: (value: string) => void;

  prepTimeRange: number[];
  setPrepTimeRange: (values: number[]) => void;

  servingsRange: number[];
  setServingsRange: (values: number[]) => void;
};

const FilterModal = ({
  visible,
  onClose,

  mealType,
  setMealType,

  diet,
  setDiet,

  prepTimeRange,
  setPrepTimeRange,

  servingsRange,
  setServingsRange,
}: FilterModalProps) => {
  
  const resetFilters = () => {
    setMealType(''); // Reset meal type to default value
    setDiet(''); // Reset diet to default value
    setPrepTimeRange([0, 240]); // Reset prep time range to default
    setServingsRange([1, 20]); // Reset servings range to default
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Filters</Text>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Ionicons name="close" size={28} color="#333" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.modalScrollContent}>
          {/* Meal Type */}
          <Text style={styles.filterLabel}>Meal Type</Text>
          <View style={styles.filterSection}>
            <RNPickerSelect
              onValueChange={setMealType}
              value={mealType}
              items={[
                { label: 'Any', value: '' },
                { label: 'Main Course', value: 'main course' },
                { label: 'Side Dish', value: 'side dish' },
                { label: 'Dessert', value: 'dessert' },
                { label: 'Appetizer', value: 'appetizer' },
                { label: 'Salad', value: 'salad' },
                { label: 'Bread', value: 'bread' },
                { label: 'Breakfast', value: 'breakfast' },
                { label: 'Soup', value: 'soup' },
                { label: 'Beverage', value: 'beverage' },
                { label: 'Sauce', value: 'sauce' },
                { label: 'Marinade', value: 'marinade' },
                { label: 'Fingerfood', value: 'fingerfood' },
                { label: 'Snack', value: 'snack' },
                { label: 'Drink', value: 'drink' },
              ]}
              placeholder={{ label: 'Select Meal Type', value: '' }}
              useNativeAndroidPickerStyle={false}
              style={pickerSelectStyles}
            />
          </View>
          <View style={styles.divider} />

          {/* Diet */}
          <Text style={styles.filterLabel}>Diet</Text>
          <View style={styles.filterSection}>
            <RNPickerSelect
              onValueChange={setDiet}
              value={diet}
              items={[
                { label: 'Any', value: '' },
                { label: 'Gluten Free', value: 'Gluten Free' },
                { label: 'Ketogenic', value: 'Ketogenic' },
                { label: 'Vegetarian', value: 'Vegetarian' },
                { label: 'Lacto-Vegetarian', value: 'Lacto-Vegetarian' },
                { label: 'Ovo-Vegetarian', value: 'Ovo-Vegetarian' },
                { label: 'Vegan', value: 'Vegan' },
                { label: 'Pescetarian', value: 'Pescetarian' },
                { label: 'Paleo', value: 'Paleo' },
                { label: 'Low FODMAP', value: 'Low FODMAP' },
                { label: 'Whole30', value: 'Whole30' },
              ]}
              placeholder={{ label: 'Select Diet Type', value: '' }}
              useNativeAndroidPickerStyle={false}
              style={pickerSelectStyles}
            />
          </View>
          <View style={styles.divider} />

          {/* Prep Time */}
          <Text style={styles.filterLabel}>Prep Time (Minutes)</Text>
          <View style={{ flex: 1, marginHorizontal: 20 }}>
            <MultiSlider
              values={prepTimeRange}
              onValuesChange={setPrepTimeRange}
              min={0}
              max={240}
              step={5}
              allowOverlap={false}
              snapped
              selectedStyle={{ backgroundColor: '#9F4ACA' }}
              unselectedStyle={{ backgroundColor: '#ccc' }}
              markerStyle={{
                backgroundColor: '#9F4ACA',
                borderColor: '#9F4ACA',
                borderWidth: 1.5,
              }}
            />
          </View>

          <Text style={styles.sliderLabel}>
            {prepTimeRange[0]} - {prepTimeRange[1]} Minutes
          </Text>
          <View style={styles.divider} />

          {/* Servings */}
          <Text style={styles.filterLabel}>Servings</Text>
          <View style={{ width: '100%', paddingHorizontal: 20 }}>
          <MultiSlider
            values={prepTimeRange}
            onValuesChange={setServingsRange}
            min={1}
            max={20}
            step={1}
            allowOverlap={false}
            snapped
            selectedStyle={{ backgroundColor: '#9F4ACA' }}
            unselectedStyle={{ backgroundColor: '#ccc' }}
            markerStyle={{
              backgroundColor: '#9F4ACA',
              borderColor: '#9F4ACA',
              borderWidth: 1.5,
            }}
          />
        </View>

          <Text style={styles.sliderLabel}>
            {servingsRange[0]} - {servingsRange[1]} Servings
          </Text>
          <View style={styles.divider} />

          {/* Buttons */}
          <View style={styles.modalButtons}>
            <TouchableOpacity style={styles.modalButton} onPress={onClose}>
              <Text style={styles.modalButtonText}>Apply Filters</Text>
            </TouchableOpacity>

            {/* Reset Button */}
            <TouchableOpacity style={styles.resetButton} onPress={resetFilters}>
              <Text style={styles.modalButtonText}>Reset Filters</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

export default FilterModal;

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 10,
    backgroundColor: '#fff',
    borderBottomWidth: 3,
    borderColor: '#ddd',
    zIndex: 10,
  },
  modalTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    textAlign: 'center',
    marginTop: 24,
    marginBottom: 24,
  },
  closeButton: {
    padding: 8,
  },
  modalScrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  filterLabel: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    marginTop: 16,
  },
  filterSection: {
    marginBottom: 16,
  },
  sliderLabel: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 16,
    marginTop: 8,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 24,
  },
  modalButton: {
    backgroundColor: '#9F4ACA',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  resetButton: {
    backgroundColor: 'red', 
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  modalButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  divider: {
    height: 1,
    backgroundColor: '#9F4ACA',
    marginVertical: 16,
  },
});

const pickerSelectStyles = {
  inputWeb: {
    fontSize: 16,
    paddingVertical: 14, // taller picker for web only
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    color: 'black',
    paddingRight: 30,
    marginBottom: 8,
    width: 1400, // or adjust to your preference
  },
};


