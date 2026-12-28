import React, { useState } from 'react';
import { 
    Text, TextInput, View, StyleSheet, TouchableOpacity, ActivityIndicator, Modal, ImageBackground, ScrollView 
} from 'react-native';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, User } from 'firebase/auth';
import { collection, doc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { auth, db } from './firebase';
import { FontAwesome5 } from '@expo/vector-icons';
import { Image } from 'react-native';

interface LoginScreenProps {
    onLogin: (user: User) => void;
}

const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
    const [email, setEmail] = useState<string>('');
    const [password, setPassword] = useState<string>('');
    const [username, setUsername] = useState<string>('');
    const [isSignUp, setIsSignUp] = useState<boolean>(false);
    const [popup, setPopup] = useState<{ title: string; message: string } | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [showPassword, setShowPassword] = useState<boolean>(false);

    // ✅ Friendly error messages mapping
    const formatErrorMessage = (errorCode: string): string => {
        switch (errorCode) {
            case "auth/invalid-email":
                return "Please enter a valid email address.";

            case "auth/missing-password":
                return "Please enter your password.";

            case "auth/invalid-credential":
            case "auth/wrong-password":
                return "That email and password don't match a CookMate account. Check both, or tap Forgot password to set a new one.";

            case "auth/user-not-found":
                return "No account found with this email.";

            case "auth/weak-password":
                return "Use a password with at least 6 characters.";

            case "auth/too-many-requests":
                return "Too many attempts. Wait a few minutes, or reset your password.";

            case "auth/network-request-failed":
                return "Can't reach CookMate. Check your internet connection and try again.";

            case "auth/email-already-in-use":
                return "An account with this email already exists.";

            default:
                return "Something went wrong. Please try again.";
        }
    };

    const handleLogin = async () => {
        setIsLoading(true);

        try {
            let userCredential;

            if (isSignUp) {
                // Check if username is already taken
                const usernameQuery = query(
                    collection(db, 'users'),
                    where('username', '==', username)
                );
                const querySnapshot = await getDocs(usernameQuery);

                if (!username.trim()) {
                    throw new Error('Username cannot be empty');
                }

                if (!email.trim() || !password.trim()) {
                    throw new Error('Email and password cannot be empty');
                }

                if (!querySnapshot.empty) {
                    throw new Error('Username already exists');
                }

                userCredential = await createUserWithEmailAndPassword(auth, email.trim(), password);

                const user = userCredential.user;

                await setDoc(doc(db, 'users', user.uid), {
                    email: user.email,
                    username: username.trim(),
                    createdAt: new Date()
                });

                setUsername('');
            } else {
                userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
            }

            const loggedInUser = userCredential.user;
            setEmail('');
            setPassword('');
            setIsLoading(false);
            onLogin(loggedInUser);

        } catch (err: any) {
            setIsLoading(false);

            // ✅ Convert Firebase error to user-friendly message
            const readableMessage = err.code ? formatErrorMessage(err.code) : err.message;
            setPopup({ title: isSignUp ? "Couldn't create your account" : "Couldn't log in", message: readableMessage });
        }
    };

    const handleForgotPassword = async () => {
        if (!email.trim()) {
            setPopup({ title: 'Enter your email first', message: "Type your email above, then tap Forgot password and we'll send you a reset link." });
            return;
        }
        try {
            await sendPasswordResetEmail(auth, email.trim());
            // Firebase doesn't say whether the account exists, so neither do we
            setPopup({ title: 'Check your email', message: `If ${email.trim()} has a CookMate account, a link to set a new password is on its way. Check your spam folder too.` });
        } catch (err: any) {
            setPopup({ title: "Couldn't send the reset link", message: formatErrorMessage(err.code) });
        }
    };

    return (
        <ImageBackground
            source={require('./assets/images/backgroundOne.jpeg')}
            style={styles.container}
            imageStyle={styles.backgroundImage}
            resizeMode="cover"
        >
            <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            <View style={styles.overlay}>

                <Image 
                    source={require('./assets/images/CookMateLogo.png')}
                    style={styles.logo}
                    resizeMode="contain"
                />

                <Text style={styles.mainTitle}>CookMate</Text>
                <Text style={styles.subTitle}>Find Your Flavor, Every Time</Text>
                <Text style={styles.title}>{isSignUp ? 'Sign Up' : 'Login'}</Text>

                {isSignUp && (
                    <View style={styles.inputContainer}>
                        <FontAwesome5 name="user" size={20} color="#6200EE" style={styles.icon} />
                        <TextInput
                            style={styles.input}
                            placeholder="Username"
                            value={username}
                            onChangeText={setUsername}
                        />
                    </View>
                )}

                <View style={styles.inputContainer}>
                    <FontAwesome5 name="envelope" size={20} color="#6200EE" style={styles.icon} />
                    <TextInput
                        style={styles.input}
                        placeholder="Email"
                        value={email}
                        onChangeText={setEmail}
                        keyboardType="email-address"
                    />
                </View>

                <View style={styles.inputContainer}>
                    <FontAwesome5 name="lock" size={20} color="#6200EE" style={styles.icon} />
                    <TextInput
                        style={styles.input}
                        placeholder="Password"
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry={!showPassword}
                    />
                    <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                        <FontAwesome5 
                            name={showPassword ? 'eye' : 'eye-slash'}
                            size={20}
                            color="#6200EE"
                            style={styles.eyeIcon}
                        />
                    </TouchableOpacity>
                </View>

                {!isLoading && (
                    <>
                        {!isSignUp && (
                            <TouchableOpacity style={styles.forgotButton} onPress={handleForgotPassword} accessibilityRole="button">
                                <Text style={styles.forgotText}>Forgot password?</Text>
                            </TouchableOpacity>
                        )}
                        <TouchableOpacity style={styles.button} onPress={handleLogin}>
                            <Text style={styles.buttonText}>{isSignUp ? 'Register' : 'Login'}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.button, styles.secondaryButton]}
                            onPress={() => {
                                setIsSignUp(!isSignUp);
                            }}
                        >
                            <Text style={styles.buttonText}>
                                {`Switch to ${isSignUp ? 'Login' : 'Sign Up'}`}
                            </Text>
                        </TouchableOpacity>
                    </>
                )}

                {isLoading && (
                    <ActivityIndicator size="large" color="#6200EE" style={{ marginTop: 20 }} />
                )}

                <Modal visible={popup !== null} transparent animationType="fade" onRequestClose={() => setPopup(null)}>
                    <View style={styles.modalContainer}>
                        <View style={styles.modalContent}>
                            <Text style={styles.modalTitle}>{popup?.title}</Text>
                            <Text style={styles.modalText}>{popup?.message}</Text>
                            <TouchableOpacity style={styles.modalButton} onPress={() => setPopup(null)} accessibilityRole="button">
                                <Text style={styles.buttonText}>OK</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>

            </View>
            </ScrollView>
        </ImageBackground>
    );
};


const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.7)', // Background should be transparent to allow the image to show through
    },
    // On the web the photo otherwise keeps its own pixel size and leaves a gap on wide screens
    backgroundImage: {
        width: '100%',
        height: '100%',
    },
    // Scrolls when the form is taller than the screen
    scrollContent: {
        flexGrow: 1,
        paddingTop: 100,
        padding: 20,
    },
    overlay: {
        width: '100%',
        maxWidth: 420, // Keeps the form a readable width on tablets and desktops
        alignSelf: 'center',
        // backgroundColor: 'rgba(0, 0, 0, 0.4)', // Optional overlay to darken the image for readability
        borderRadius: 10,
    },
    logo: {
        width: 120,
        height: 120,
        alignSelf: 'center',
        marginBottom: 10,
        marginTop: 40,
    },
    mainTitle: {
        fontSize: 48,
        fontWeight: 'bold',
        textAlign: 'center',
        marginBottom: 5,
        color: '#6200EE',
    },
    subTitle: {
        fontSize: 20,
        textAlign: 'center',
        marginBottom: 10,
        color: '#6200EE',
    },
    title: {
        fontSize: 28,
        fontWeight: 'bold',
        textAlign: 'center',
        marginBottom: 20,
        color: '#6200EE',
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#ccc',  // Border color for the input container
        borderRadius: 5,
        marginBottom: 20,
        backgroundColor: 'white',  // Set this for a consistent background across the container
        paddingHorizontal: 10,
        width: '100%',
    },
    input: {
        flex: 1,
        padding: 10,
        backgroundColor: 'white',  // Keep the input background consistent with the container
        borderRadius: 5,  // Optionally add borderRadius here if needed
    },
    
    icon: {
        marginRight: 10,
    },
    eyeIcon: {
        padding: 10,
    },
    button: {
        backgroundColor: '#6200EE',
        padding: 15,
        borderRadius: 5,
        alignItems: 'center',
        marginBottom: 10,
    },
    secondaryButton: {
        backgroundColor: '#616161',
    },
    buttonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
    },
    circle1: {
        position: 'absolute',
        width: 200,
        height: 200,
        backgroundColor: 'rgba(98, 0, 238, 0.3)',
        borderRadius: 100,
        top: -50,
        left: -50,
    },
    circle2: {
        position: 'absolute',
        width: 150,
        height: 150,
        backgroundColor: 'rgba(255, 0, 0, 0.3)',
        borderRadius: 75,
        top: 150,
        right: -50,
    },
    circle3: {
        position: 'absolute',
        width: 100,
        height: 100,
        backgroundColor: 'rgba(0, 200, 83, 0.3)',
        borderRadius: 50,
        bottom: -30,
        left: 50,
    },
    modalContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.5)',
    },
    modalContent: {
        width: '85%',
        maxWidth: 380,
        backgroundColor: '#fff',
        padding: 24,
        borderRadius: 12,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 8,
        color: '#222',
    },
    modalText: {
        fontSize: 16,
        lineHeight: 23,
        color: '#444',
        marginBottom: 20,
    },
    modalButton: {
        backgroundColor: '#6200EE',
        paddingVertical: 12,
        paddingHorizontal: 28,
        borderRadius: 5,
        alignSelf: 'flex-end',
    },
    forgotButton: {
        alignSelf: 'flex-end',
        backgroundColor: 'rgba(255, 255, 255, 0.85)',
        paddingVertical: 6,
        paddingHorizontal: 10,
        borderRadius: 5,
        marginTop: -8,
        marginBottom: 14,
    },
    forgotText: {
        color: '#6200EE',
        fontWeight: 'bold',
    },
});

export default LoginScreen;
