import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import SearchRecipe from './SearchRecipe';
import { forgetSearch, forgetSearches, rememberSearch, useMemory } from './device';
import { findRecipes, Index, matchNames, plain, suggestTerms } from './matching';
import { recipeKey, useRecipeActions } from './recipes';
import { Taste } from './taste';
import { followerText, Person } from './UserService';
import { Avatar, Button, IconButton, Photo, T } from './ui';
import { colors, useWide } from './theme';
import { CardRecipe } from './types';

type Row =
  | { kind: 'recent' | 'idea' | 'term'; key: string; text: string }
  | { kind: 'recipe'; key: string; text: string; recipe: CardRecipe }
  | { kind: 'cook'; key: string; text: string; cook: Person };

type Props = Pick<React.ComponentProps<typeof SearchRecipe>, 'text' | 'setText' | 'filters' | 'setFilters' | 'onClear'> & {
  /** Everything that can be searched, or null while it loads. */
  index: Index | null;
  people: Person[];
  taste: Taste;
  onSearch: (words: string) => void;
  /** Called when someone starts using the box. */
  onOpen: () => void;
};

/**
 * The search box with suggestions as you type: your recent searches, things to search for, recipes and cooks.
 * Computers drop the suggestions down over the page, and phones show them instead of it.
 */
export const useSearchBox = ({ text, setText, filters, setFilters, onClear, index, people, taste, onSearch, onOpen }: Props) => {
  const navigation = useNavigation<any>();
  const focused = useIsFocused();
  const wide = useWide();
  const { searches } = useMemory();
  const { open: openRecipe } = useRecipeActions();
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1); // the row chosen with the arrow keys
  const field = useRef<TextInput>(null);
  const typed = text.trim();

  // Stay the same while the box is open
  const ideas = useMemo(() => {
    if (!index || !open) return [];
    return index.terms
      .filter((term) => term.kind !== 'food' && term.kind !== 'mix' && term.found.size >= 4)
      .map((term) => ({ term, points: 1.5 * taste.scoreTerm(term) + Math.random() }))
      .sort((a, b) => b.points - a.points)
      .slice(0, 6)
      .map(({ term }) => term.text);
  }, [index, open]);

  const rows = useMemo<Row[]>(() => {
    if (!open) return [];
    if (!typed) {
      return [
        ...searches.slice(0, 8).map((search) => ({ kind: 'recent' as const, key: `recent ${search}`, text: search })),
        ...ideas.map((idea) => ({ kind: 'idea' as const, key: `idea ${idea}`, text: idea })),
      ];
    }
    const start = plain(typed);
    const recent = start ? searches.filter((search) => plain(search).startsWith(start)).slice(0, 2) : [];
    const cooks = matchNames(people, typed, ({ username }) => username).slice(0, wide ? 3 : 2);
    if (!index) return recent.map((search) => ({ kind: 'recent', key: `recent ${search}`, text: search }));
    const known = new Set(recent.map(plain));
    const terms = suggestTerms(index, typed, 8, taste.scoreTerm).filter((term) => !known.has(plain(term.text))).slice(0, (wide ? 6 : 5) - recent.length);
    const { recipes, close, fixed } = findRecipes(index, typed, { prefer: taste.score });
    const words = plain(fixed ?? typed).split(' ');
    const byName = recipes.filter(({ title }) => { const name = plain(title).split(' '); return words.every((word) => name.some((other) => other.startsWith(word))); });
    return [
      ...recent.map((search) => ({ kind: 'recent' as const, key: `recent ${search}`, text: search })),
      ...terms.map((term) => ({ kind: 'term' as const, key: `term ${term.text}`, text: term.text })),
      ...(typed.length > 1 && !close ? byName.slice(0, wide ? 3 : 2) : []).map((recipe) => ({ kind: 'recipe' as const, key: `recipe ${recipeKey(recipe)}`, text: recipe.title, recipe })),
      ...cooks.map((cook) => ({ kind: 'cook' as const, key: `cook ${cook.uid}`, text: cook.username, cook })),
    ];
  }, [open, typed, searches, ideas, index, people, wide, taste]);

  useEffect(() => { setAt(-1); }, [typed, open]);
  useEffect(() => { if (!focused) setOpen(false); }, [focused]);

  const close = () => {
    setOpen(false);
    field.current?.blur();
  };
  const start = () => {
    if (open) return;
    setOpen(true);
    onOpen();
  };
  const search = (words: string) => {
    close();
    if (words.trim()) rememberSearch(words);
    setText(words.trim());
    onSearch(words);
  };
  const choose = (row: Row) => {
    if (row.kind !== 'recipe' && row.kind !== 'cook') { search(row.text); return; }
    rememberSearch(row.text);
    close();
    if (row.kind === 'recipe') openRecipe(row.recipe);
    else navigation.navigate('UserProfile', { userId: row.cook.uid });
  };

  const onKey = (event: { nativeEvent: { key: string }; preventDefault: () => void }) => {
    const { key } = event.nativeEvent;
    if (key === 'Escape') {
      if (open) setOpen(false);
      else if (text) { setText(''); onClear?.(); }
    } else if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      if (!open) { start(); return; }
      // One stop past either end is the box itself
      const stops = rows.length + 1;
      setAt((prev) => ((prev + 1 + (key === 'ArrowDown' ? 1 : -1) + stops) % stops) - 1);
    }
  };

  useEffect(() => {
    if (Platform.OS !== 'web' || !focused) return;
    const onSlash = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      if ((event.target as HTMLElement).closest('input, textarea, [role="dialog"]')) return;
      event.preventDefault();
      field.current?.focus();
    };
    window.addEventListener('keydown', onSlash);
    return () => window.removeEventListener('keydown', onSlash);
  }, [focused]);

  const box = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ flex: 1 }}>
        <SearchRecipe
          placeholder={wide ? 'Search recipes and cooks' : 'Search recipes'}
          text={at >= 0 && rows[at] ? rows[at].text : text}
          setText={(next) => { setText(next); setAt(-1); start(); }}
          filters={filters} setFilters={setFilters}
          onSearch={() => (at >= 0 && rows[at] ? choose(rows[at]) : search(text))}
          onFiltered={() => { close(); onSearch(text); }}
          onClear={() => { onClear?.(); field.current?.focus(); }}
          input={{
            ref: field, onKeyPress: onKey as any, onPressIn: start, autoCorrect: false, autoCapitalize: 'none', maxLength: 80, enterKeyHint: 'search',
            onOpen: start, role: 'combobox' as any, 'aria-expanded': open && rows.length > 0,
            ...({ 'aria-autocomplete': 'list', 'aria-controls': 'search-suggestions', 'aria-activedescendant': at >= 0 ? `suggestion-${at}` : undefined } as object),
          }}
        />
      </View>
      {open && !wide && <Button label="Cancel" kind="quiet" onPress={() => { close(); }} style={{ minHeight: 48, paddingHorizontal: 14 }} />}
    </View>
  );

  const firstIdea = rows.findIndex(({ kind }) => kind === 'idea');
  const list = (
    <View nativeID="search-suggestions" role={'listbox' as any} aria-label="Suggestions">
      {rows.map((row, i) => (
        <React.Fragment key={row.key}>
          {!typed && i === 0 && row.kind === 'recent' && (
            <View style={styles.heading}>
              <T v="h3" style={{ flex: 1 }}>Recent</T>
              <Pressable accessibilityRole="button" onPress={forgetSearches} hitSlop={8} style={{ minHeight: 40, justifyContent: 'center' }}><T v="strong" color={colors.accent}>Clear all</T></Pressable>
            </View>
          )}
          {i === firstIdea && <View style={styles.heading}><T v="h3">You might like</T></View>}
          <View style={[styles.row, i === at && { backgroundColor: colors.petal }]}>
            <Pressable
              nativeID={`suggestion-${i}`} role={'option' as any} aria-selected={i === at} accessibilityLabel={row.kind === 'cook' ? `${row.text}, cook` : row.kind === 'recipe' ? `${row.text}, recipe` : row.text}
              tabIndex={-1} onPress={() => choose(row)}
              style={({ pressed, hovered }: any) => [styles.choice, hovered && { backgroundColor: colors.petal }, pressed && { opacity: 0.6 }]}
            >
              {row.kind === 'cook' ? <Avatar uid={row.cook.uid} name={row.text} size={42} />
                : row.kind === 'recipe' ? <Photo uri={row.recipe.image} title={row.text} size={60} style={styles.photo} />
                : <View style={styles.icon}><Ionicons name={row.kind === 'recent' ? 'time-outline' : row.kind === 'idea' ? 'sparkles-outline' : 'search'} size={21} color={row.kind === 'idea' ? colors.accent : colors.mute} /></View>}
              <View style={{ flex: 1 }}>
                <Rest typed={typed} text={row.text} />
                {row.kind === 'cook' && <T v="meta" color={colors.mute}>{row.cook.reason ?? followerText(row.cook.followersCount)}</T>}
                {row.kind === 'recipe' && <T v="meta" color={colors.mute} numberOfLines={1}>{row.recipe.uploaderUsername ? `By ${row.recipe.uploaderUsername}` : 'Recipe'}</T>}
              </View>
            </Pressable>
            {row.kind === 'recent' && !typed && <IconButton icon="close" label={`Remove ${row.text} from recent searches`} color={colors.mute} onPress={() => forgetSearch(row.text)} />}
            {(row.kind === 'term' || (row.kind === 'recent' && typed !== '')) && (
              <View style={{ transform: [{ rotate: '45deg' }] }}>
                <IconButton icon="arrow-back" label={`Put ${row.text} in the search box`} color={colors.mute} onPress={() => { setText(`${row.text} `); field.current?.focus(); }} />
              </View>
            )}
          </View>
        </React.Fragment>
      ))}
      {typed !== '' && index && rows.length === 0 && <T color={colors.mute} style={{ padding: 14 }}>No suggestions. Press search to look anyway.</T>}
    </View>
  );

  return {
    box, open, close, start: () => field.current?.focus(),
    panel: !open ? null : wide
      ? <View style={styles.drop}><ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 560 }} contentContainerStyle={{ padding: 8 }}>{list}</ScrollView></View>
      : <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 40 }}>{list}</ScrollView>,
  };
};

/** Bolds what choosing a suggestion adds to what you've typed. */
const Rest = ({ typed, text }: { typed: string; text: string }) => {
  if (!typed || !text.toLowerCase().startsWith(typed.toLowerCase())) return <T numberOfLines={1}>{text}</T>;
  return <T numberOfLines={1}>{text.slice(0, typed.length)}<T v="strong">{text.slice(typed.length)}</T></T>;
};

const styles = StyleSheet.create({
  drop: {
    position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 8, borderRadius: 18, borderWidth: 2, borderColor: colors.line,
    backgroundColor: colors.page, overflow: 'hidden', boxShadow: '0 12px 32px rgba(52, 20, 58, 0.22)',
  },
  heading: { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: 10 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 12 },
  choice: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  icon: { width: 42, alignItems: 'center' },
  photo: { width: 42, height: 42, borderRadius: 10 },
});
