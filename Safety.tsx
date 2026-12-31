import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, firestore } from './firebase';
import { blockPerson } from './blocks';
import { showDialog, showToast } from './Dialog';
import { Button, Chip, Field, IconButton, T } from './ui';
import { colors } from './theme';

/** What someone wants to report, and who it belongs to. */
export type Reportable = {
  kind: 'recipe' | 'comment' | 'person';
  id: string;
  /** The recipe a comment is on. */
  recipeId?: string;
  /** The recipe's name, the comment, or the username, exactly as saved. */
  text: string;
  ownerId: string;
  ownerName: string;
  /** Offers to stop recommending it. */
  onHide?: () => void;
};

const reasons = {
  recipe: ['Spam or fake', 'Unsafe to cook or eat', 'Offensive photo or words', "Someone else's recipe", 'Something else'],
  comment: ['Spam or fake', 'Bullying or mean', 'Offensive words', 'Something else'],
  person: ['Bullying or mean', 'Pretending to be someone', 'Spam or fake', 'Offensive name or photo', 'Something else'],
};

let openSafety: (item: Reportable) => void = () => {};

/** Opens the choices to report something or block whoever posted it. */
export const showSafety = (item: Reportable) => openSafety(item);

export const confirmBlock = (id: string, name: string) =>
  showDialog({
    title: `Block ${name}?`,
    message: `${name} won't be able to follow you, message you or see your recipes, and you won't see theirs. We won't tell them.`,
    actions: [
      { label: 'Cancel', kind: 'quiet' },
      {
        label: 'Block',
        kind: 'danger',
        onPress: async () => {
          try {
            await blockPerson(id, name);
            showToast(`You blocked ${name}`);
          } catch (error) {
            console.error('Blocking failed:', error);
            showDialog({ title: `Couldn't block ${name}`, message: 'Check your connection and try again.' });
          }
        },
      },
    ],
  });

/** Rendered once, in App.tsx. */
export const SafetyHost = () => {
  const [item, setItem] = useState<Reportable | null>(null);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    openSafety = (next) => {
      setReporting(false);
      setReason('');
      setDetails('');
      setProblem('');
      setItem(next);
    };
  }, []);

  if (!item) return null;
  const { kind, id, recipeId, text, ownerId, ownerName, onHide } = item;
  const close = () => setItem(null);

  const send = async () => {
    setBusy(true);
    setProblem('');
    try {
      const myId = auth.currentUser!.uid;
      // One report per person for each thing. Reporting it again replaces the first.
      await setDoc(doc(firestore, 'reports', `${myId}_${kind}_${id}`), {
        kind, targetId: id, text, ownerId, reason, details: details.trim(), reporterId: myId, createdAt: serverTimestamp(),
        ...(recipeId ? { recipeId } : {}),
      });
      close();
      showDialog({
        title: 'Report sent',
        message: `Thanks for telling us. ${ownerName} won't know who reported this. You can also block them.`,
        actions: [{ label: 'Done', kind: 'quiet' }, { label: `Block ${ownerName}`, kind: 'danger', onPress: () => confirmBlock(ownerId, ownerName) }],
      });
    } catch (error) {
      console.error('Reporting failed:', error);
      setProblem("Couldn't send your report. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close" tabIndex={-1} onPress={close} />
        <View style={styles.sheet} role="dialog" aria-label={reporting ? `Report this ${kind}` : 'More options'}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
            <T v="h2" numberOfLines={1} style={{ flex: 1 }}>{reporting ? `Report this ${kind}` : onHide ? text : ownerName}</T>
            <IconButton icon="close" label="Close" onPress={close} />
          </View>
          {!reporting ? (
            <>
              {onHide && <Choice icon="eye-off-outline" label="Not interested" color={colors.ink} onPress={() => { close(); onHide(); }} />}
              {ownerId !== '' && <Choice icon="flag-outline" label={`Report this ${kind}`} onPress={() => setReporting(true)} />}
              {ownerId !== '' && <Choice icon="ban-outline" label={`Block ${ownerName}`} onPress={() => { close(); confirmBlock(ownerId, ownerName); }} />}
            </>
          ) : (
            <ScrollView keyboardShouldPersistTaps="handled">
              <T color={colors.mute}>What's wrong with it?</T>
              <View style={styles.reasons} role="radiogroup" aria-label="Reason">
                {reasons[kind].map((name) => <Chip key={name} label={name} on={reason === name} onPress={() => setReason(name)} />)}
              </View>
              <Field label="Anything to add? (optional)" value={details} onChangeText={setDetails} maxLength={500} multiline />
              {problem !== '' && <T v="meta" color={colors.alert} accessibilityLiveRegion="polite" style={{ marginTop: 10 }}>{problem}</T>}
              <Button label="Send report" busy={busy} disabled={!reason} onPress={send} style={{ marginTop: 18 }} />
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

const Choice = ({ icon, label, color = colors.alert, onPress }: { icon: 'flag-outline' | 'ban-outline' | 'eye-off-outline'; label: string; color?: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.choice, pressed && { opacity: 0.6 }]}>
    <Ionicons name={icon} size={24} color={color} />
    <T v="h3" color={color}>{label}</T>
  </Pressable>
);

const styles = StyleSheet.create({
  backdrop: { flex: 1, padding: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(52, 20, 58, 0.6)' },
  sheet: { width: '100%', maxWidth: 420, maxHeight: '88%', padding: 22, borderRadius: 22, backgroundColor: colors.page },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 54 },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, marginBottom: 20 },
});
