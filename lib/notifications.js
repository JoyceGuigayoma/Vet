import * as Notifications from 'expo-notifications';
import { Platform, Alert } from 'react-native';
import Constants from 'expo-constants';
import { doc, setDoc, collection, getDocs, getFirestore } from 'firebase/firestore'; 

// Initialize Firestore
const db = getFirestore(); 

// ==================================================================
// CRITICAL: Set how notifications behave when the app is OPEN
// Without this, you won't see the banner if you are looking at the app.
// ==================================================================
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true, // Show the banner
    shouldPlaySound: true, // Play the sound
    shouldSetBadge: false,
  }),
});

// ==================================================================
// PART 1: RECEIVER (Run this on Login/Home Screen for ALL Users)
// ==================================================================
export async function registerForPushNotifications(userId) {
  // 1. Android Channel Setup
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }

  // 2. Check Permissions
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    // 🔴 DEBUG ALERT: Tells you if permission is the issue
    Alert.alert("Permission Error", "Push notifications permission was denied.");
    return;
  }

  // 3. Get Project ID (Critical for APKs)
  const projectId = 
    Constants?.expoConfig?.extra?.eas?.projectId ?? 
    Constants?.easConfig?.projectId;

  if (!projectId) {
    // 🔴 DEBUG ALERT: Tells you if ID is missing in the build
    Alert.alert("Configuration Error", "Project ID not found. You might need to rebuild the APK.");
    return;
  }

  // 4. Get the Token
  let token;
  try {
    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId: projectId,
    });
    token = tokenData.data;
    
    // 🟢 SUCCESS ALERT: Remove this later, but keep it for now to confirm it works
    // Alert.alert("Token Generated", `Token: ${token}`); 
    console.log('Expo Push Token:', token);

  } catch (error) {
    // 🔴 DEBUG ALERT: This is usually where it fails on APKs
    Alert.alert("Token Error", `Failed to get token: ${error.message}`);
    return;
  }

  // 5. Save to Firestore
  if (token && userId) {
    try {
      const userRef = doc(db, 'user_profiles', userId);
      await setDoc(userRef, {
        expoPushToken: token,
        notificationsEnabled: true,
        lastTokenUpdate: new Date() // Add a timestamp so you know it updated
      }, { merge: true });

      console.log('Token saved for user:', userId);
    } catch (error) {
      Alert.alert("Database Error", "Could not save token to database.");
      console.error('Error saving token:', error);
    }
  }
}

// ==================================================================
// PART 2: SENDER (Run this inside your Profile/Admin actions)
// ==================================================================
export async function sendAnnouncementNotification(title, body) {
  try {
    console.log("Preparing to send notifications...");

    // 1. Get all User Tokens from Firebase
    const usersSnapshot = await getDocs(collection(db, 'user_profiles')); 
    let pushTokens = [];

    usersSnapshot.forEach((doc) => {
      const data = doc.data();
      if (data.expoPushToken) {
        pushTokens.push(data.expoPushToken);
      }
    });

    // 2. Send the Notification if there are tokens
    if (pushTokens.length > 0) {
      await sendToExpo(pushTokens, title, body);
    } else {
      console.log("No users found to notify.");
      Alert.alert("Notice", "No users have registered for notifications yet.");
    }

  } catch (error) {
    console.error("Error in sendAnnouncementNotification:", error);
    Alert.alert("Error", "Failed to prepare notifications.");
  }
}

// --- Internal Helper Function (Do not export this) ---
async function sendToExpo(expoPushTokens, title, body) {
  const message = {
    to: expoPushTokens, // Expo handles the array of tokens automatically
    sound: 'default',
    title: title,
    body: body,
    priority: 'high',     
    channelId: 'default', // Must match the channel created in Part 1
  };

  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(message),
    });
    console.log(`Notification sent to ${expoPushTokens.length} users via Expo!`);
  } catch (error) {
    console.error("Error sending to Expo Push API:", error);
    Alert.alert("Error", "Failed to send notification to Expo server.");
  }
}