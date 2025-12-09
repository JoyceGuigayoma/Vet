// services/authStorage.js
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = 'user_auth_token';
const IS_FIRST_LAUNCH_KEY = 'is_first_launch_check';

// 1. Save Token
export const saveToken = async (token) => {
  try {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  } catch (error) {
    console.log('Error saving token', error);
  }
};

// 2. Get Token (With Reinstall Check)
export const getToken = async () => {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch (error) {
    console.log('Error getting token', error);
    return null;
  }
};

// 3. Remove Token (Logout)
export const removeToken = async () => {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch (error) {
    console.log('Error removing token', error);
  }
};

// 4. CHECK IF NEW INSTALL (The Fix for your issue)
export const checkAndClearIfReinstalled = async () => {
  try {
    // Check if "First Launch" flag exists in AsyncStorage (which gets wiped on uninstall)
    const isAlreadyLaunched = await AsyncStorage.getItem(IS_FIRST_LAUNCH_KEY);

    if (isAlreadyLaunched === null) {
      // Logic: Flag is missing => This is a fresh install (or reinstall).
      // Action: Wipe the SecureStore to ensure no old accounts remain.
      console.log('Fresh install detected. Wiping old credentials...');
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      
      // Set the flag so next time we know it's not a fresh install
      await AsyncStorage.setItem(IS_FIRST_LAUNCH_KEY, 'true');
    }
  } catch (error) {
    console.log('Error checking reinstall status', error);
  }
};