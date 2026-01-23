import * as Notifications from 'expo-notifications';
import { Platform, Alert } from 'react-native';
import Constants from 'expo-constants';
import { doc, setDoc, collection, getDocs, getFirestore } from 'firebase/firestore';

// Initialize Firestore
const db = getFirestore();


// CRITICAL: Set how notifications behave when the app is OPEN
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true, // Show the banner
    shouldPlaySound: true, // Play the sound
    shouldSetBadge: false,
  }),
});


// PART 1: RECEIVER (Run this on Login/Home Screen for ALL Users)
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
    Alert.alert("Permission Error", "Push notifications permission was denied.");
    return;
  }

  // 3. Get Project ID (Critical for APKs)
  const projectId =
    Constants?.expoConfig?.extra?.eas?.projectId ??
    Constants?.easConfig?.projectId;

  if (!projectId) {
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

    console.log('Expo Push Token:', token);

  } catch (error) {
    console.log("Failed to get token (Likely Offline):", error.message);
    return;
  }

  // 5. Save to Firestore
  if (token && userId) {
    try {
      const userRef = doc(db, 'user_profiles', userId);
      await setDoc(userRef, {
        expoPushToken: token,
        notificationsEnabled: true,
        lastTokenUpdate: new Date()
      }, { merge: true });

      console.log('Token saved for user:', userId);
    } catch (error) {
      console.log("Database Error (Likely Offline): Could not save token.");
    }
  }
}


// PART 2: SENDER (Run this inside your Profile/Admin actions)
export async function sendAnnouncementNotification(title, body) {
  try {
    console.log("Preparing to send announcement notifications...");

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


// PART 3: FEEDBACK/REPLY SENDER 


/**
 * Sends a notification to a specific admin user when new feedback is received.
 * @param {string} adminId The userId of the admin to notify.
 * @param {string} feedbackSenderName The name of the user who sent the feedback.
 */
export async function sendNotificationToAdmin(adminId, feedbackSenderName) {
  const title = "New Feedback Received";
  const body = `From: ${feedbackSenderName}`;

  try {
    const token = await getExpoTokenForUser(adminId);

    if (token) {
      await sendToExpo([token], title, body);
      console.log(`Feedback notification sent to Admin ID: ${adminId}`);
    } else {
      console.log(`Admin user with ID ${adminId} has no push token.`);
    }
  } catch (error) {
    console.error("Error in sendNotificationToAdmin:", error);
  }
}

/**
 * Sends a notification back to the pet owner after an admin replies.
 * @param {string} petOwnerId The userId of the pet owner to notify.
 * @param {string} replySubject The subject or summary of the reply.
 */
export async function sendReplyNotificationToUser(petOwnerId, replySubject) {
  const title = "Admin Reply Received";
  const body = `Subject: ${replySubject}`;

  try {
    const token = await getExpoTokenForUser(petOwnerId);

    if (token) {
      await sendToExpo([token], title, body);
      console.log(`Reply notification sent to User ID: ${petOwnerId}`);
    } else {
      console.log(`User with ID ${petOwnerId} has no push token.`);
    }
  } catch (error) {
    console.error("Error in sendReplyNotificationToUser:", error);
    Alert.alert("Error", "Failed to send reply notification to user.");
  }
}


// Internal Helper Function to retrieve a single token 
async function getExpoTokenForUser(userId) {
  try {
    const userSnapshot = await getDocs(collection(db, 'user_profiles'));
    let token = null;

    userSnapshot.forEach((doc) => {
      const data = doc.data();
      if (doc.id === userId && data.expoPushToken) {
        token = data.expoPushToken;
      }
    });
    return token;
  } catch (error) {
    console.error("Database Error: Could not retrieve token for user:", error);
    return null;
  }
}


// Internal Helper Function
async function sendToExpo(expoPushTokens, title, body) {
  const message = {
    to: expoPushTokens,
    sound: 'default',
    title: title,
    body: body,
    priority: 'high',
    channelId: 'default',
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


// NEW ADDITIONS: LOCAL NOTIFICATIONS & POST NOTIFICATIONS
/**
 * Sends a push notification to the owner immediately after the admin registers a pet.
 */
export async function notifyOwnerOfPost(ownerId, petName) {
  const title = "New Pet Registered! 🐾";
  const body = `Hi! Your pet, ${petName}, has been successfully registered by the Admin.`;

  try {
    const token = await getExpoTokenForUser(ownerId);
    if (token) {
      await sendToExpo([token], title, body);
      console.log("Post notification sent successfully!");
    }
  } catch (error) {
    console.error("Error sending post notification:", error);
  }
}

// NEW: CANCEL NOTIFICATION 
export async function cancelScheduledNotification(identifier) {
  if (!identifier) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(identifier);
    console.log(`Notification ${identifier} cancelled.`);
  } catch (error) {
    console.error("Error cancelling notification:", error);
  }
}


export async function scheduleVaccinationReminder(petName, vaccineName, dueDateString, recordId) {
  const dueDate = new Date(dueDateString);
  const identifiers = [];
  const now = new Date();

 
  const reminders = [
    { daysBefore: 7, label: "1 week" },
    { daysBefore: 3, label: "3 days" },
    { daysBefore: 1, label: "1 day" },
  ];

  for (const reminder of reminders) {
    const triggerDate = new Date(dueDate);
    triggerDate.setDate(dueDate.getDate() - reminder.daysBefore);
    
    
    triggerDate.setHours(8, 0, 0, 0);

  
    if (triggerDate > now) {
      try {
        const id = await Notifications.scheduleNotificationAsync({
          content: {
            title: "VetAssist Reminder 🐾",
            body: `Don't forget! ${petName}'s ${vaccineName} is due in ${reminder.label}. Please visit the clinic!`,
            data: { recordId, petName, vaccineName },
            sound: true,
            priority: Notifications.AndroidImportance.MAX,
          },
          trigger: triggerDate,
        });

        identifiers.push(id);
        console.log(`Scheduled ${reminder.label} reminder for: ${triggerDate.toDateString()}`);
      } catch (error) {
        console.error(`Error scheduling ${reminder.label} notification:`, error);
      }
    }
  }

 
  const todayTrigger = new Date(dueDate);
  todayTrigger.setHours(7, 0, 0, 0);
  if (todayTrigger > now) {
    const todayId = await Notifications.scheduleNotificationAsync({
      content: {
        title: "TODAY: Vaccination Due 🐾",
        body: `${petName} is scheduled for ${vaccineName} today!`,
        data: { recordId, petName, vaccineName },
        sound: true,
      },
      trigger: todayTrigger,
    });
    identifiers.push(todayId);
  }

  console.log(`Successfully scheduled ${identifiers.length} reminders for ${petName}.`);
  return identifiers; 
}