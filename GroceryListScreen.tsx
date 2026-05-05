import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, Modal, TextInput, Button } from 'react-native';
import { getAuth } from 'firebase/auth';
import { getFirestore, collection, getDocs, deleteDoc, doc, updateDoc, addDoc, onSnapshot } from 'firebase/firestore';
import { GoogleMap, LoadScript, Marker } from '@react-google-maps/api';
import { useNavigation } from '@react-navigation/native';
import { RootStackParamList } from './types';
import { StackNavigationProp } from '@react-navigation/stack';

type HomeScreenNavigationProp = StackNavigationProp<RootStackParamList, 'Home'>;


const GroceryListScreen: React.FC = () => {
    const [groceryList, setGroceryList] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [showOptions, setShowOptions] = useState<boolean>(false);
    const [showModal, setShowModal] = useState<boolean>(false);
    const [newItem, setNewItem] = useState<string>('');
    const firestore = getFirestore();
    const navigation = useNavigation<HomeScreenNavigationProp>();

    const toggleMap = () => {
        navigation.navigate('GroceryMap');
      };
      

    useEffect(() => {
        const user = getAuth().currentUser;
        if (!user) return;

        const groceryListRef = collection(firestore, `users/${user.uid}/groceryList`);

        const unsubscribe = onSnapshot(groceryListRef, (querySnapshot) => {
            const list = querySnapshot.docs.map(doc => ({
                id: doc.id,
                ingredient: doc.data().ingredient,
                checked: doc.data().checked || false
            }));
            setGroceryList(list);
            setIsLoading(false);
        }, (error) => {
            console.error("Error listening to grocery list updates:", error);
        });

        return () => unsubscribe(); // Cleanup on unmount
    }, []);

    const handleCheckItem = async (itemId: string, checked: boolean) => {
        try {
            const user = getAuth().currentUser;
            if (user) {
                const itemRef = doc(firestore, `users/${user.uid}/groceryList`, itemId);
                await updateDoc(itemRef, { checked: !checked });

                setGroceryList(prevItems =>
                    prevItems.map(item =>
                        item.id === itemId ? { ...item, checked: !checked } : item
                    )
                );
            }
        } catch (error) {
            console.error('Error updating grocery item:', error);
        }
    };

    const clearAllItems = async () => {
        try {
            const user = getAuth().currentUser;
            if (user) {
                const groceryListRef = collection(firestore, `users/${user.uid}/groceryList`);
                const querySnapshot = await getDocs(groceryListRef);
                querySnapshot.forEach(async (doc) => {
                    await deleteDoc(doc.ref);
                });
                setGroceryList([]);
            }
        } catch (error) {
            console.error('Error clearing all items:', error);
        }
    };

    const clearCheckedItems = async () => {
        try {
            const user = getAuth().currentUser;
            if (user) {
                const checkedItems = groceryList.filter(item => item.checked);
                for (let item of checkedItems) {
                    const itemRef = doc(firestore, `users/${user.uid}/groceryList`, item.id);
                    await deleteDoc(itemRef);
                }
                setGroceryList(prevItems => prevItems.filter(item => !item.checked));
            }
        } catch (error) {
            console.error('Error clearing checked items:', error);
        }
    };

    const handleAddItem = async () => {
        if (!newItem.trim()) return;

        try {
            const user = getAuth().currentUser;
            if (user) {
                const groceryListRef = collection(firestore, `users/${user.uid}/groceryList`);
                const docRef = await addDoc(groceryListRef, {
                    ingredient: newItem.trim(),
                    checked: false
                });
                setGroceryList(prev => [...prev, {
                    id: docRef.id,
                    ingredient: newItem.trim(),
                    checked: false
                }]);
                setNewItem('');
                setShowModal(false);
            }
        } catch (error) {
            console.error('Error adding item:', error);
        }
    };

    if (isLoading) {
        return <Text>Loading...</Text>;
    }

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <Text style={styles.title}>Grocery List</Text>
                <TouchableOpacity onPress={() => setShowOptions(!showOptions)} style={styles.menuButton}>
                    <Text style={styles.menuText}>☰</Text>
                </TouchableOpacity>
            </View>
    
            {/* Dropdown Menu */}
            {showOptions && (
                <View style={styles.dropdown}>
                    <TouchableOpacity style={styles.dropdownButton} onPress={clearAllItems}>
                        <Text style={styles.dropdownButtonText}>Clear All Items</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.dropdownButton} onPress={clearCheckedItems}>
                        <Text style={styles.dropdownButtonText}>Clear Checked Off Items</Text>
                    </TouchableOpacity>
                </View>
            )}
    
            {/* Grocery List Container with FAB inside */}
            <View style={styles.listContainer}>
                {groceryList.length === 0 ? (
                    <Text>No items in your grocery list.</Text>
                ) : (
                    <FlatList
                        data={groceryList}
                        keyExtractor={(item) => item.id}
                        renderItem={({ item }) => (
                            <View style={styles.groceryItem}>
                                <Text style={[styles.itemText, item.checked && styles.checkedText]}>
                                    {item.ingredient}
                                </Text>
                                <TouchableOpacity
                                    style={[styles.checkButton, item.checked && styles.checkedButton]}
                                    onPress={() => handleCheckItem(item.id, item.checked)}
                                >
                                    <Text style={styles.checkButtonText}>
                                        {item.checked ? 'Checked' : 'Check Off'}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    />
                )}

                {/* FAB inside grocery list container */}
                <TouchableOpacity style={styles.fab} onPress={() => setShowModal(true)}>
                    <Text style={styles.fabIcon}>＋</Text>
                </TouchableOpacity>
            </View>

    
            {/* Button that toggles the map visibility */}
            <TouchableOpacity style={styles.button} onPress={toggleMap}>
                <Text style={styles.buttonText}>Find Grocery Store Locations</Text>
            </TouchableOpacity>
    
            
    
            {/* Add Item Modal */}
            <Modal
                transparent={true}
                animationType="slide"
                visible={showModal}
                onRequestClose={() => setShowModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Add Grocery Item</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Enter item name"
                            value={newItem}
                            onChangeText={setNewItem}
                        />
                        <View style={styles.modalButtons}>
                            <Button title="Cancel" color="gray" onPress={() => setShowModal(false)} />
                            <Button title="Add" onPress={handleAddItem} />
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
    
};

const styles = StyleSheet.create({
    listContainer: {
        flex: 1,
        margin: 10,
        padding: 10,
        // backgroundColor: '#fff',
        borderRadius: 10,
        elevation: 3, // for Android shadow
        shadowColor: '#000', // for iOS shadow
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        position: 'relative',
    },
    fab: {
        position: 'absolute',
        right: 16,
        bottom: 16,
        backgroundColor: '#007AFF',
        width: 56,
        height: 56,
        borderRadius: 28,
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 4,
    },
    fabIcon: {
        color: 'white',
        fontSize: 28,
        lineHeight: 28,
    },
    scrollContainer: {
        padding: 20,
        paddingTop: 40,
    },
    headerContainer: {
        marginBottom: 20,
    },
    groceryContainer: {
        backgroundColor: '#f4f4f4',
        padding: 10,
        borderRadius: 10,
        marginBottom: 20,
        position: 'relative',
    },
    mapContainer: {
        height: 400,
        borderRadius: 10,
        overflow: 'hidden',
        marginBottom: 30,
    },
    button: {
        marginVertical: 20,
        backgroundColor: '#6200EE',
        paddingVertical: 10,
        borderRadius: 10,
        alignItems: 'center',
    },
    buttonText: {
        color: 'white',
        fontSize: 16,
    }, 
    container: {
        flex: 1,
        padding: 20,
        paddingTop: 40,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
    },
    menuButton: {
        padding: 10,
    },
    menuText: {
        fontSize: 24,
    },
    dropdown: {
        position: 'absolute',
        top: 70,
        right: 20,
        backgroundColor: '#fff',
        borderRadius: 10,
        padding: 10,
        elevation: 5,
        shadowColor: '#000',
        shadowOpacity: 0.2,
        shadowOffset: { width: 0, height: 2 },
        shadowRadius: 5,
        zIndex: 999,
    },
    dropdownButton: {
        paddingVertical: 10,
    },
    dropdownButtonText: {
        fontSize: 16,
        color: '#f44336',
    },
    groceryItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 10,
        marginVertical: 10,
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 8,
        backgroundColor: '#f9f9f9',
    },
    itemText: {
        fontSize: 18,
        flex: 1,
    },
    checkedText: {
        textDecorationLine: 'line-through',
        color: '#aaa',
    },
    checkButton: {
      backgroundColor: '#6200EE',
        paddingVertical: 8,
        paddingHorizontal: 15,
        borderRadius: 5,
    },
    checkedButton: {
        backgroundColor: '#ddd',
    },
    checkButtonText: {
        color: '#fff',
        fontSize: 16,
    },
    modalOverlay: {
        flex: 1,
        justifyContent: 'center',
        backgroundColor: 'rgba(0,0,0,0.5)',
        padding: 20,
    },
    modalContent: {
        backgroundColor: '#fff',
        borderRadius: 10,
        padding: 20,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 10,
    },
    input: {
        borderWidth: 1,
        borderColor: '#ccc',
        padding: 10,
        borderRadius: 5,
        marginBottom: 10,
    },
    modalButtons: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
});

export default GroceryListScreen;
