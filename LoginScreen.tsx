import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import {
  createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword,
} from 'firebase/auth';
import { collection, doc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { auth, db } from './firebase';
import { showDialog } from './Dialog';
import { Button, Field, IconButton, T } from './ui';
import { colors, fonts, useWide } from './theme';

/** Says what went wrong and what to do about it. */
const errorMessage = (code?: string): string => {
  switch (code) {
    case 'auth/invalid-email':
      return "That email address doesn't look right. Check it for typos.";
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return "That email and password don't match a CookMate account.";
    case 'auth/email-already-in-use':
      return 'That email already has a CookMate account. Log in instead, or reset your password.';
    case 'auth/weak-password':
      return 'Use a password with at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a few minutes, or reset your password.';
    case 'auth/network-request-failed':
      return "Can't reach CookMate. Check your internet connection and try again.";
    default:
      return 'Something went wrong on our side. Try again in a moment.';
  }
};

const LoginScreen = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const wide = useWide();
  const { width, height } = useWindowDimensions();

  const resetPassword = async () => {
    const address = email.trim();
    if (!address) {
      showDialog({ title: 'Enter your email first', message: "Type your email, then choose Forgot password and we'll send you a reset link." });
      return;
    }
    try {
      await sendPasswordResetEmail(auth, address);
      // Firebase doesn't say whether the account exists, so neither do we
      showDialog({
        title: 'Check your email',
        message: `If ${address} has a CookMate account, a link to set a new password is on its way. Check your spam folder too.`,
      });
    } catch (error: any) {
      showDialog({ title: "Couldn't send the reset link", message: errorMessage(error.code) });
    }
  };

  const submit = async () => {
    const missing = [isSignUp && !username.trim() && 'a username', !email.trim() && 'your email', !password && 'a password'].filter(Boolean);
    if (missing.length) {
      showDialog({ title: 'Almost there', message: `Enter ${missing.join(' and ')} to continue.` });
      return;
    }

    setBusy(true);
    try {
      if (isSignUp) {
        const name = username.trim();
        const taken = await getDocs(query(collection(db, 'users'), where('username', '==', name)));
        if (!taken.empty) {
          showDialog({ title: 'That username is taken', message: 'Try another one.' });
          setBusy(false);
          return;
        }
        const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await setDoc(doc(db, 'users', user.uid), {
          email: user.email, username: name, createdAt: new Date(), followers: [], following: [],
        });
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
      // App.tsx notices the login and switches screens
    } catch (error: any) {
      setBusy(false);
      const wrongPassword = /invalid-credential|wrong-password|user-not-found|already-in-use|too-many/.test(error.code);
      showDialog({
        title: isSignUp ? "Couldn't create your account" : "Couldn't log in",
        message: errorMessage(error.code),
        actions: [
          ...(wrongPassword ? [{ label: 'Reset password', kind: 'quiet' as const, onPress: resetPassword }] : []),
          { label: 'Try again' },
        ],
      });
    }
  };

  const plate = wide ? Math.min(width * 0.62, height * 1.15) : Math.min(width * 1.2, 470);

  return (
    <View style={styles.screen}>
      <Image
        source={require('./assets/images/dish.jpg')}
        style={[
          { position: 'absolute', width: plate, height: plate, borderRadius: plate / 2 },
          wide ? { left: -plate * 0.18, top: (height - plate) / 2 } : { right: -plate * 0.32, top: -plate * 0.42 },
        ]}
      />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={[styles.content, wide ? { justifyContent: 'center', paddingLeft: '56%', paddingRight: 48 } : { justifyContent: 'flex-end' }]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.form, !wide && { paddingTop: isSignUp ? 200 : 240 }]}>
            <View style={styles.logoTile}>
              <Image source={require('./assets/images/CookMateLogo.png')} style={{ width: 55, height: 62 }} resizeMode="contain" />
            </View>
            <T v="h1" color={colors.white} style={styles.name}>CookMate</T>
            <T color="#E9D3EA" style={{ fontSize: 18, marginBottom: 26 }}>Find your flavor, every time</T>

            <View style={{ gap: 12 }}>
              {isSignUp && (
                <Field dark placeholder="Username" value={username} onChangeText={setUsername} autoCapitalize="none" autoComplete="username-new" />
              )}
              <Field
                dark placeholder="Email" value={email} onChangeText={setEmail}
                keyboardType="email-address" autoCapitalize="none" autoComplete="email" onSubmitEditing={submit}
              />
              <Field
                dark placeholder="Password" value={password} onChangeText={setPassword}
                secureTextEntry={!showPassword} autoCapitalize="none"
                autoComplete={isSignUp ? 'new-password' : 'current-password'} onSubmitEditing={submit}
                right={
                  <IconButton
                    icon={showPassword ? 'eye-outline' : 'eye-off-outline'}
                    label={showPassword ? 'Hide password' : 'Show password'}
                    color="#DCC3DF"
                    onPress={() => setShowPassword(!showPassword)}
                  />
                }
              />
            </View>

            {isSignUp ? <View style={{ height: 20 }} /> : (
              <Pressable accessibilityRole="button" onPress={resetPassword} style={styles.forgot}>
                <T v="strong" color="#FFB3A6">Forgot password?</T>
              </Pressable>
            )}

            <Button label={isSignUp ? 'Create account' : 'Log in'} kind="coral" busy={busy} onPress={submit} />
            <Pressable accessibilityRole="button" onPress={() => setIsSignUp(!isSignUp)} style={styles.switch}>
              <T color="#E9D3EA">
                {isSignUp ? 'Already have an account? ' : 'New here? '}
                <T v="strong" color={colors.white} style={{ fontSize: 16 }}>{isSignUp ? 'Log in' : 'Create an account'}</T>
              </T>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden', backgroundColor: colors.aubergine },
  content: { flexGrow: 1, padding: 28 },
  form: { width: '100%', maxWidth: 400, alignSelf: 'center' },
  logoTile: {
    width: 84, height: 84, borderRadius: 24, marginBottom: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white,
  },
  name: { fontFamily: fonts.heading, fontSize: 56, lineHeight: 60, letterSpacing: -1 },
  forgot: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', marginBottom: 6 },
  switch: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', marginTop: 8 },
});

export default LoginScreen;
