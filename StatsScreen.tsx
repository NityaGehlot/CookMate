// StatsScreen.tsx
import React, { useState, useEffect } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { enableNetwork, doc, getDoc } from 'firebase/firestore';
import {auth, firestore} from './firebase';  // Assuming firestore is initialized correctly

const StatsScreen = () => {
    const [maxLevel, setMaxLevel] = useState<number | null>(null);


    useEffect(() => {
        const fetchMaxLevel = async () => {
            const user = auth.currentUser;
            if (user) {
                try {
                    const userDocRef = doc(firestore, 'users', user.uid);
                    const userDoc = await getDoc(userDocRef);

                    if (userDoc.exists()) {
                        const maxLevel = userDoc.data()?.maxLevel;
                        setMaxLevel(maxLevel || 0);  // If no max level, set it to 0
                    } else {
                        console.log('No user document found');
                        setMaxLevel(0);  // In case no document exists
                    }
                } catch (error) {
                    console.error('Error fetching max level:', error);
                }
            }
        };

        fetchMaxLevel();
    }, []);  // Empty dependency array ensures this runs once on component mount

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Stats</Text>
            {maxLevel !== null ? (
                <Text style={styles.levelText}>Max Level Reached: {maxLevel}</Text>
            ) : (
                <Text style={styles.levelText}>Loading...</Text>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
    },
    levelText: {
        fontSize: 18,
        marginTop: 10,
    },
});

export default StatsScreen;
