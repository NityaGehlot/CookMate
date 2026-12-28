import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, IconButton, T } from './ui';
import { colors, useWide } from './theme';
import { countFilters, Filters, noFilters, servingRanges } from './recipes';

const mealTypes = [
  'breakfast', 'main course', 'side dish', 'salad', 'soup', 'appetizer', 'fingerfood', 'snack',
  'bread', 'dessert', 'drink', 'beverage', 'sauce', 'marinade',
];
const diets = [
  'vegetarian', 'vegan', 'gluten free', 'pescetarian', 'ketogenic', 'paleo', 'whole30', 'low fodmap',
  'lacto-vegetarian', 'ovo-vegetarian',
];
const names: Record<string, string> = { fingerfood: 'Finger food', 'low fodmap': 'Low FODMAP' };
const nameOf = (value: string) => names[value] ?? value.charAt(0).toUpperCase() + value.slice(1);

type Props = { visible: boolean; onClose: () => void; filters: Filters; setFilters: (filters: Filters) => void };

const FilterModal = ({ visible, onClose, filters, setFilters }: Props) => {
  const wide = useWide();

  const group = <K extends keyof Filters>(title: string, key: K, options: { value: Filters[K]; label: string }[]) => (
    <View style={{ marginTop: 22 }} role="radiogroup" aria-label={title}>
      <T v="h3" style={{ marginBottom: 10 }}>{title}</T>
      <View style={styles.chips}>
        {options.map(({ value, label }) => (
          <Chip key={label} label={label} on={filters[key] === value} onPress={() => setFilters({ ...filters, [key]: value })} />
        ))}
      </View>
    </View>
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, wide && { justifyContent: 'center' }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close filters" tabIndex={-1} />
        <View style={[styles.sheet, wide && { borderRadius: 22 }]} role="dialog" aria-label="Filters">
          <View style={styles.top}>
            <T v="h2" style={{ flex: 1 }}>Filters</T>
            <IconButton icon="close" label="Close filters" onPress={onClose} />
          </View>
          <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
            {group('Ready in', 'maxMinutes', [
              { value: 0, label: 'Any time' }, { value: 15, label: '15 min' }, { value: 30, label: '30 min' },
              { value: 60, label: '1 hour' }, { value: 120, label: '2 hours' },
            ])}
            {group('Serves', 'servings', [
              { value: '', label: 'Any number' }, ...Object.keys(servingRanges).map((value) => ({ value, label: value })),
            ])}
            {group('Meal', 'mealType', [{ value: '', label: 'Any meal' }, ...mealTypes.map((value) => ({ value, label: nameOf(value) }))])}
            {group('Diet', 'diet', [{ value: '', label: 'Any diet' }, ...diets.map((value) => ({ value, label: nameOf(value) }))])}
          </ScrollView>
          <View style={styles.actions}>
            <Button label="Clear all" kind="quiet" disabled={!countFilters(filters)} onPress={() => setFilters(noFilters)} style={{ flex: 1 }} />
            <Button label="Show recipes" onPress={onClose} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(52, 20, 58, 0.6)' },
  sheet: {
    width: '100%', maxWidth: 560, maxHeight: '88%', padding: 22, backgroundColor: colors.white,
    borderTopLeftRadius: 22, borderTopRightRadius: 22,
  },
  top: { flexDirection: 'row', alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actions: { flexDirection: 'row', gap: 10, paddingTop: 14 },
});

export default FilterModal;
