import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, IconButton, T } from './ui';
import { colors, useWide, radius } from './theme';
import { countFilters, Filters, noFilters, servingRanges } from './recipes';

const mealTypes = ['breakfast', 'main course', 'side dish', 'salad', 'soup', 'appetizer', 'dessert'];
const diets = ['vegetarian', 'vegan'];
const nameOf = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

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
        <View style={[styles.sheet, wide && { borderRadius: radius }]} role="dialog" aria-label="Filters">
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
            <T v="meta" color={colors.mute} style={{ marginTop: 12 }}>Only recipes people upload say how long they take and how many they serve.</T>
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
  backdrop: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(24, 28, 28, 0.6)' },
  sheet: {
    width: '100%', maxWidth: 560, maxHeight: '88%', padding: 22, backgroundColor: colors.white,
    borderTopLeftRadius: 22, borderTopRightRadius: 22,
  },
  top: { flexDirection: 'row', alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actions: { flexDirection: 'row', gap: 10, paddingTop: 14 },
});

export default FilterModal;
