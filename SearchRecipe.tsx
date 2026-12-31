import React, { useState } from 'react';
import { TextInput, TextInputProps, View } from 'react-native';
import FilterModal from './FilterModal';
import { Field, IconButton } from './ui';
import { colors } from './theme';
import { countFilters, Filters } from './recipes';

type Props = {
  placeholder: string;
  text: string;
  setText: (text: string) => void;
  filters: Filters;
  setFilters: (filters: Filters) => void;
  /** Called on Enter, and when the filters close. Leave out for lists that filter as you type. */
  onSearch?: () => void;
  onClear?: () => void;
  fieldColor?: string;
  /** Called instead of onSearch when the filters close. */
  onFiltered?: () => void;
  /** Anything else for the text field. `onOpen` runs when it's focused. */
  input?: TextInputProps & { ref?: React.Ref<TextInput>; onOpen?: () => void };
};

/** The search field with its filters, used on Explore, Saved and History. */
const SearchRecipe = ({ placeholder, text, setText, filters, setFilters, onSearch, onClear, fieldColor, onFiltered, input }: Props) => {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const active = countFilters(filters);

  return (
    <>
      <Field
        placeholder={placeholder}
        value={text}
        onChangeText={setText}
        onSubmitEditing={onSearch}
        returnKeyType="search"
        left="search"
        fieldColor={fieldColor}
        {...input}
        right={
          <View style={{ flexDirection: 'row' }}>
            {(text !== '' || (onClear && active > 0)) && (
              <IconButton icon="close" label="Clear search" color={colors.mute} onPress={() => { setText(''); onClear?.(); }} />
            )}
            <IconButton
              icon={active ? 'options' : 'options-outline'}
              label={active ? `Filters, ${active} on` : 'Filters'}
              color={active ? colors.white : colors.accent}
              background={active ? colors.beet : undefined}
              onPress={() => setFiltersOpen(true)}
            />
          </View>
        }
      />
      <FilterModal
        visible={filtersOpen}
        filters={filters}
        setFilters={setFilters}
        onClose={() => { setFiltersOpen(false); (onFiltered ?? onSearch)?.(); }}
      />
    </>
  );
};

export default SearchRecipe;
