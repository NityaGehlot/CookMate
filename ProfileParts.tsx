import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { doc, setDoc } from 'firebase/firestore';
import { auth, firestore } from './firebase';
import { showDialog, showToast } from './Dialog';
import { choosePhoto, toProfilePicture } from './photo';
import { rememberPicture } from './pictures';
import { Avatar, T } from './ui';
import { colors, useWide } from './theme';

/** Changing or removing your own profile photo. */
export const useMyPicture = () => {
  const [busy, setBusy] = useState(false);

  const save = async (profilePicture: string) => {
    const { uid } = auth.currentUser!;
    setBusy(true);
    try {
      await setDoc(doc(firestore, 'users', uid), { profilePicture }, { merge: true });
      rememberPicture(uid, { profilePicture });
      showToast(profilePicture ? 'Profile photo saved' : 'Profile photo removed');
    } catch (error) {
      console.error('Saving a profile photo failed:', error);
      showDialog({ title: profilePicture ? "Couldn't save your photo" : "Couldn't remove your photo", message: 'Check your connection and try again.' });
    } finally {
      setBusy(false);
    }
  };

  const change = async () => {
    const chosen = await choosePhoto(toProfilePicture, { aspect: [1, 1] });
    if (chosen) save(chosen);
  };

  return { busy, change, remove: () => save('') };
};

type Count = { label: string; value: number; onPress?: () => void };

/** The top of a profile: picture, name and counts. */
export const ProfileTop = ({
  name,
  uid,
  bio,
  isPrivate,
  onChangePicture,
  counts,
  children,
}: {
  name: string;
  uid: string;
  bio?: string;
  isPrivate?: boolean;
  /** On your own profile, tapping the picture changes it. */
  onChangePicture?: () => void;
  counts: Count[];
  children?: React.ReactNode;
}) => {
  const wide = useWide();
  const about = !!bio && <T style={{ marginTop: wide ? 6 : 12, maxWidth: 560 }}>{bio}</T>;
  return (
    <View style={{ marginBottom: wide ? 32 : 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: wide ? 36 : 18 }}>
        <Pressable disabled={!onChangePicture} accessibilityLabel={onChangePicture && 'Change your profile photo'} tabIndex={-1} onPress={onChangePicture}>
          <Avatar uid={uid} name={name} size={wide ? 164 : 88} />
          {onChangePicture && <View style={[styles.camera, wide && { right: 8, bottom: 8 }]}><Ionicons name="camera" size={18} color={colors.white} /></View>}
        </Pressable>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T v={wide ? 'h1' : 'h2'} numberOfLines={1} style={{ flexShrink: 1 }}>{name}</T>
            {isPrivate && <Ionicons name="lock-closed" size={wide ? 22 : 18} color={colors.mute} role="img" aria-label="Private account" />}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 }}>
            {counts.map(({ label, value, onPress }) => (
              <Pressable
                key={label}
                disabled={!onPress}
                accessibilityRole={onPress ? 'link' : undefined}
                onPress={onPress}
                style={{ minHeight: 40, justifyContent: 'center' }}
              >
                <T v="meta" color={colors.mute}>
                  <T v="strong">{value}</T> {label}
                </T>
              </Pressable>
            ))}
          </View>
          {wide && about}
          {wide && children}
        </View>
      </View>
      {!wide && about}
      {!wide && children}
    </View>
  );
};

const styles = StyleSheet.create({
  camera: {
    position: 'absolute', right: -2, bottom: -2, width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: colors.page,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.beet,
  },
});
