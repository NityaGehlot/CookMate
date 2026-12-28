import React, { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Button, T } from './ui';
import { colors, useWide } from './theme';

type Action = { label: string; kind?: 'primary' | 'quiet' | 'danger'; onPress?: () => void };
type DialogContent = { title: string; message: string; actions?: Action[] };
type ToastContent = { message: string; action?: { label: string; onPress: () => void } };

let openDialog: (content: DialogContent) => void = () => {};
let openToast: (content: ToastContent) => void = () => {};

/** A popup the person has to answer: errors and confirmations. Works on phones and the web. */
export const showDialog = (content: DialogContent) => openDialog(content);

/** A short note that something worked. Goes away by itself. */
export const showToast = (message: string, action?: ToastContent['action']) => openToast({ message, action });

/** Rendered once, in App.tsx. */
export const DialogHost = () => {
  const [dialog, setDialog] = useState<DialogContent | null>(null);
  const [toast, setToast] = useState<ToastContent | null>(null);
  const wide = useWide();

  useEffect(() => {
    openDialog = setDialog;
    openToast = setToast;
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const close = () => setDialog(null);
  const actions = dialog?.actions ?? [{ label: 'OK' }];

  return (
    <>
      {dialog && (
        <Modal visible transparent animationType="fade" onRequestClose={close}>
          <View style={styles.backdrop}>
            <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close" tabIndex={-1} />
            <View style={styles.dialog} role="alertdialog" aria-label={dialog.title}>
              <T v="h2">{dialog.title}</T>
              <T color={colors.mute} style={styles.message}>{dialog.message}</T>
              <View style={styles.actions}>
                {actions.map((action) => (
                  <Button
                    key={action.label}
                    label={action.label}
                    kind={action.kind}
                    style={styles.action}
                    onPress={() => {
                      close();
                      action.onPress?.();
                    }}
                  />
                ))}
              </View>
            </View>
          </View>
        </Modal>
      )}
      {toast && (
        <View style={[styles.toastArea, { bottom: wide ? 32 : 96 }]} pointerEvents="box-none">
          <View style={styles.toast} accessibilityLiveRegion="polite" role={Platform.OS === 'web' ? 'status' : undefined}>
            <T v="strong" color={colors.white} style={{ flex: 1 }}>{toast.message}</T>
            {toast.action && (
              <Pressable
                accessibilityRole="button"
                hitSlop={12}
                onPress={() => {
                  setToast(null);
                  toast.action?.onPress();
                }}
              >
                <T v="strong" color={colors.white} style={{ textDecorationLine: 'underline' }}>{toast.action.label}</T>
              </Pressable>
            )}
          </View>
        </View>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 22,
    backgroundColor: 'rgba(52, 20, 58, 0.6)',
  },
  dialog: { width: '100%', maxWidth: 400, padding: 24, borderRadius: 22, backgroundColor: colors.white },
  message: { marginTop: 6, marginBottom: 20 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  action: { flexGrow: 1, flexBasis: 130, paddingHorizontal: 10 },
  toastArea: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    width: '100%',
    maxWidth: 440,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor: colors.leaf,
  },
});
