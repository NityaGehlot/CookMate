import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from './firebase';
import { signUp } from './account';
import { showDialog } from './Dialog';
import { Rise, Settle } from './motion';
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
        await signUp(username.trim(), email.trim(), password);
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
      // App.tsx notices the login and switches screens
    } catch (error: any) {
      setBusy(false);
      if (error.code === 'username-taken') {
        showDialog({ title: 'That username is taken', message: 'Try another one.' });
        return;
      }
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

  const photoHeight = height * (isSignUp ? 0.32 : 0.42);

  return (
    <View style={styles.screen}>
      <View style={[styles.photo, wide ? { width: '54%', height: '100%' } : { width: '100%', height: photoHeight }]}>
        <Settle style={StyleSheet.absoluteFill}>
          <Image source={require('./assets/images/dish.jpg')} resizeMode="cover" style={{ width: '100%', height: '100%' }} />
        </Settle>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={[styles.content, wide ? { justifyContent: 'center', paddingLeft: '58%', paddingRight: '4%' } : { justifyContent: 'flex-end' }]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.form, !wide && { paddingTop: photoHeight }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Image source={require('./assets/images/CookMateLogo.png')} style={{ width: wide ? 66 : 50, height: wide ? 74 : 56, tintColor: colors.flame }} resizeMode="contain" />
              <Rise by={110}><T v="h1" color={colors.white} style={[styles.name, width >= 1200 && { fontSize: 92, lineHeight: 104 }]}>CookMate</T></Rise>
            </View>
            <Rise by={40} delay={180} style={{ marginBottom: 20 }}><T color={colors.sand} style={styles.tagline}>Find your flavor, every time</T></Rise>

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
                    color={colors.sand}
                    onPress={() => setShowPassword(!showPassword)}
                  />
                }
              />
            </View>

            {isSignUp ? <View style={{ height: 20 }} /> : (
              <Pressable accessibilityRole="button" onPress={resetPassword} style={styles.forgot}>
                <T v="strong" color={colors.sand}>Forgot password?</T>
              </Pressable>
            )}

            <Button label={isSignUp ? 'Create account' : 'Log in'} kind="flame" busy={busy} onPress={submit} />
            <Pressable accessibilityRole="button" onPress={() => setIsSignUp(!isSignUp)} style={styles.switch}>
              <T color={colors.sand}>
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
  screen: { flex: 1, overflow: 'hidden', backgroundColor: colors.wine },
  photo: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  content: { flexGrow: 1, padding: 28 },
  form: { width: '100%', maxWidth: 440, alignSelf: 'center' },
  name: { fontSize: 70, lineHeight: 80, letterSpacing: -1 },
  tagline: { fontFamily: fonts.italic, fontSize: 25, lineHeight: 32, paddingBottom: 6 },
  forgot: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', marginBottom: 6 },
  switch: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', marginTop: 8 },
});

export default LoginScreen;
