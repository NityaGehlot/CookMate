import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';

type SideMenuProps = {
    navigation: StackNavigationProp<any>;
    onClose: () => void;
    onLogout: () => void;
};

const SideMenu: React.FC<SideMenuProps> = ({ navigation, onClose, onLogout }) => {
    return (
        <View style={styles.menu}>
            <Text style={styles.title}>Side Menu</Text>

            {/* Navigate to Favorite */}
            <TouchableOpacity onPress={() => { 
                navigation.navigate('Favorite'); 
                onClose(); 
            }} style={styles.menuButton}>
                <Text style={styles.menuText}>Favorites</Text>
            </TouchableOpacity>

            {/* Navigate to History */}
            <TouchableOpacity onPress={() => { 
                navigation.navigate('History'); 
                onClose(); 
            }} style={styles.menuButton}>
                <Text style={styles.menuText}>History</Text>
            </TouchableOpacity>

            {/* Logout Button */}
            <TouchableOpacity onPress={() => { onLogout(); onClose(); }} style={styles.logoutButton}>
                <Text style={styles.logoutText}>Logout</Text>
            </TouchableOpacity>

            {/* Close Button */}
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                <Text style={styles.closeText}>Close</Text>
            </TouchableOpacity>
        </View>
    );
};

const styles = StyleSheet.create({
    menu: {
        width: '80%',
        backgroundColor: 'white',
        padding: 20,
        borderRadius: 10,
        alignItems: 'center',
    },
    title: {
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 20,
    },
    menuButton: {
        marginTop: 10,
        padding: 10,
        backgroundColor: '#6200EE',
        borderRadius: 5,
        width: '80%',
        alignItems: 'center',
    },
    menuText: {
        color: 'white',
        fontWeight: 'bold',
    },
    logoutButton: {
        marginTop: 20,
        padding: 10,
        backgroundColor: 'red',
        borderRadius: 5,
    },
    logoutText: {
        color: 'white',
        fontWeight: 'bold',
    },
    closeButton: {
        marginTop: 10,
        padding: 10,
        backgroundColor: 'gray',
        borderRadius: 5,
    },
    closeText: {
        color: 'white',
        fontWeight: 'bold',
    },
});

export default SideMenu;
