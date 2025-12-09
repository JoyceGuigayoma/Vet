import React, { useState } from 'react';
import { 
  View, Text, TextInput, TouchableOpacity, StyleSheet, 
  KeyboardAvoidingView, Platform, ScrollView, Alert, ActivityIndicator, Image, Dimensions,
  Modal, 
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Eye, EyeOff, X } from 'lucide-react-native'; 
import { 
  getAuth, signInWithEmailAndPassword, sendEmailVerification, signOut, sendPasswordResetEmail 
} from 'firebase/auth';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import { app } from '../../lib/firebaseConfig';

const { height } = Dimensions.get('window');

// ✅ 1. IMPORT LOCAL ASSET
const VET_ASSIST_LOGO = require('../../assets/images/VetAssistLogo.png'); 

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
    
  // 🔥 STATE PARA SA MODAL
  const [isResetModalVisible, setIsResetModalVisible] = useState(false);
  const [resetEmail, setResetEmail] = useState(''); 

  // 🔥 BAGONG STATE: Para sa Lockout Logic
  const [failedCount, setFailedCount] = useState(0); // Bilang ng maling try
  const [lockoutUntil, setLockoutUntil] = useState<Date | null>(null); // Oras kung kailan pwede umulit

  const router = useRouter();
  const auth = getAuth(app);
  const db = getFirestore(app);

  const handleSignIn = async () => {
    // 1. CHECK KUNG LOCKED OUT PA ANG USER
    if (lockoutUntil) {
      const now = new Date();
      if (now < lockoutUntil) {
        // Calculate remaining minutes
        const remainingMs = lockoutUntil.getTime() - now.getTime();
        const remainingMins = Math.ceil(remainingMs / 60000);
        
        Alert.alert(
          'Account Temporarily Locked', 
          `Too many failed attempts. Please try again in ${remainingMins} minute(s).`
        );
        return; // Stop here, wag ituloy ang login
      } else {
        // Tapos na ang lock time, reset na ang lock pero retain ang failedCount para sa susunod na penalty
        setLockoutUntil(null);
      }
    }

    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // KUNG SUCCESS: Reset natin ang counters
      setFailedCount(0);
      setLockoutUntil(null);

      if (!user.emailVerified) {
        await sendEmailVerification(user);
        await signOut(auth);

        Alert.alert(
          'Email Not Verified',
          'Your account is not verified yet. Please check your email and click the verification link. A new verification email has been sent.',
          [{ text: 'OK' }]
        );
        return;
      }

      const profileSnap = await getDoc(doc(db, 'user_profiles', user.uid));
      if (!profileSnap.exists()) {
        await signOut(auth);
        Alert.alert('Error', 'User profile not found.');
        return;
      }

      const profileData = profileSnap.data();

      if (profileData.role === 'admin') {
        router.replace('/profile');
      } else {
        router.replace('/(tabs)');
      }

    } catch (error: any) {
      let message = 'Invalid email or password';
      let shouldLock = false;

      // KUNG MALING PASSWORD: Dito tayo magbibilang
      if (error.code === 'auth/wrong-password') {
          message = 'Wrong password';
          const newCount = failedCount + 1;
          setFailedCount(newCount);
          
          // LOCKOUT LOGIC (Exponential Backoff)
          // 5th try = 1 min lock
          // 6th try = 5 mins lock
          // 7th+ try = 15 mins lock
          if (newCount >= 5) {
              shouldLock = true;
              let lockDurationMinutes = 1;
              
              if (newCount === 6) lockDurationMinutes = 5;
              else if (newCount >= 7) lockDurationMinutes = 15;

              // Set the future time kung kailan pwede na ulit
              const unlockTime = new Date(new Date().getTime() + lockDurationMinutes * 60000);
              setLockoutUntil(unlockTime);

              Alert.alert(
                  'Too Many Failed Attempts',
                  `You have entered the wrong password ${newCount} times. You are locked out for ${lockDurationMinutes} minute(s).`
              );
          }
      }
      else if (error.code === 'auth/user-not-found') message = 'User not found';
      else if (error.code === 'auth/invalid-email') message = 'Invalid email format';
      else if (error.code === 'auth/too-many-requests') {
          // Ito ay galing mismo sa Firebase kung sobrang dami na talaga
          message = 'Access to this account has been temporarily disabled due to many failed login attempts. You can try again later or reset your password.';
      }

      // Show alert kung hindi pa locked (kasi may sariling alert na yung lock logic sa taas)
      if (!shouldLock) {
        Alert.alert('Sign In Failed', message);
      }

      try { await signOut(auth); } catch {}
    } finally {
      setLoading(false);
    }
  };
    
  // 🔥 HANDLE RESET MODAL OPEN
  const handleForgotPassword = () => {
    setResetEmail(email); 
    setIsResetModalVisible(true);
  };

  // 🔥 HANDLE RESET SUBMIT
  const handleResetSubmit = async () => {
    if (!resetEmail) {
      Alert.alert('Error', 'Please enter your email address.');
      return;
    }

    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, resetEmail);
      setIsResetModalVisible(false); // Close modal on success
      Alert.alert(
        'Password Reset Email Sent', 
        `Check your inbox and spam folder for an email sent to ${resetEmail} with instructions to reset your password.`
      );
    } catch (error: any) {
      let message = 'Failed to send password reset email.';
      if (error.code === 'auth/invalid-email') message = 'Invalid email format.';
      else if (error.code === 'auth/user-not-found') message = 'No account found with that email.';
        
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar style="light" />
        
      <ScrollView contentContainerStyle={styles.scrollContent} bounces={false}>

        {/* LOGO SECTION */}
        <View style={styles.logoContainer}>
            <View style={styles.logoWrapper}>
              <Image
                // ✅ USAR TI LOCAL ASSET
                source={VET_ASSIST_LOGO}
                resizeMode="cover" 
                style={styles.logoImage}
              />
            </View>
        </View>

        {/* TITLE SECTION */}
        <View style={styles.header}>
          <Text style={styles.title}>VetAssist Biñan</Text>
          <Text style={styles.subtitle}>Veterinary & Pet Care Education</Text>
        </View>

        {/* FORM SECTION */}
        <View style={styles.formContainer}>
          <Text style={styles.formTitle}>Sign In</Text>

          {/* Email Input */}
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="your.email@example.com"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              editable={!loading}
            />
          </View>

          {/* Password Input */}
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Password</Text>
            <View style={styles.passwordWrapper}>
              <TextInput
                style={styles.input}
                placeholder="Enter your password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                editable={!loading}
              />
              <TouchableOpacity
                style={styles.eyeIcon}
                onPress={() => setShowPassword(prev => !prev)}
              >
                {/* 🔥 MODIFIED: Pinagpalit ko na ang Eye at EyeOff icon dito */}
                {showPassword ? <EyeOff size={20} color="#495057" /> : <Eye size={20} color="#495057" />}
              </TouchableOpacity>
            </View>
            
            {/* Forgot Password Link */}
            <TouchableOpacity onPress={handleForgotPassword} style={styles.forgotPassword}>
                <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleSignIn}
            disabled={loading}
          >
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Sign In</Text>}
          </TouchableOpacity>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Don't have an account? </Text>
            <TouchableOpacity onPress={() => router.push('/auth/sign-up')}>
              <Text style={styles.link}>Sign Up</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* PASSWORD RESET MODAL */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={isResetModalVisible}
        onRequestClose={() => setIsResetModalVisible(false)}
      >
        <View style={modalStyles.centeredView}>
          <View style={modalStyles.modalView}>
            
            {/* Modal Header */}
            <View style={modalStyles.modalHeader}>
                <Text style={modalStyles.modalTitle}>Reset Password</Text>
                <TouchableOpacity onPress={() => setIsResetModalVisible(false)}>
                    <X size={24} color="#6c757d" />
                </TouchableOpacity>
            </View>

            <Text style={modalStyles.modalSubtitle}>
                Enter the email address associated with your account and we'll send you a link to reset your password.
            </Text>

            {/* Email Input inside Modal */}
            <View style={modalStyles.modalInputContainer}>
                <Text style={styles.label}>Email</Text>
                <TextInput
                    style={modalStyles.modalInput} 
                    placeholder="your.email@example.com"
                    value={resetEmail}
                    onChangeText={setResetEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    editable={!loading}
                />
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleResetSubmit}
              disabled={loading}
            >
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Send Reset Link</Text>}
            </TouchableOpacity>

          </View>
        </View>
      </Modal>

    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0745a7' },
  scrollContent: { flexGrow: 1 },
  header: { alignItems: 'center', marginBottom: 30 },
  title: { fontSize: 32, fontFamily: 'serif', fontWeight: 'bold', color: '#fff', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#e0e0e0', textAlign: 'center' },

  logoContainer: {
    height: 150,
    marginTop: 40,
    marginBottom: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },

  logoWrapper: {
    width: 130, 
    height: 130,
    borderRadius: 65, 
    borderWidth: 2,
    borderColor: '#fff',
    overflow: 'hidden', 
    backgroundColor: '#0745a7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: '100%',
    height: '100%',
    transform: [{ scale: 1.4 }], 
  },

  formContainer: { 
    flex: 1, 
    backgroundColor: '#fff', 
    borderTopLeftRadius: 30,  
    borderTopRightRadius: 30, 
    padding: 24, 
    elevation: 0, 
    minHeight: height * 0.6 
  },

  formTitle: { fontSize: 24, fontWeight: '600', color: '#212529', marginBottom: 24, marginTop: 10 },
  inputContainer: { marginBottom: 20 },
  label: { fontSize: 14, fontWeight: '500', color: '#495057', marginBottom: 8 },
  input: { flex: 1, backgroundColor: '#f8f9fa', borderWidth: 1, borderColor: '#dee2e6', borderRadius: 8, padding: 12, fontSize: 16, color: '#212529' },
  passwordWrapper: { flexDirection: 'row', alignItems: 'center' },
  eyeIcon: { position: 'absolute', right: 12, padding: 4 },
    
  forgotPassword: {
    width: '100%', 
    alignItems: 'center', 
    marginTop: 8,
    marginBottom: 10,
  },
  forgotPasswordText: {
    color: '#0745a7',
    fontSize: 14,
    fontWeight: '500',
  },
    
  button: { backgroundColor: '#0745a7', borderRadius: 8, padding: 16, alignItems: 'center', marginTop: 8 },
  buttonDisabled: { backgroundColor: '#c3cbf5ff' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 24, marginBottom: 20 },
  footerText: { fontSize: 14, color: '#6c757d' },
  link: { fontSize: 14, color: '#0745a7', fontWeight: '600' },
});

const modalStyles = StyleSheet.create({
    centeredView: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.5)', 
    },
    modalView: {
        margin: 20,
        backgroundColor: 'white',
        borderRadius: 12,
        padding: 24,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 5,
        width: '90%', 
        maxWidth: 400, 
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        width: '100%',
        alignItems: 'center',
        marginBottom: 16,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: '#212529',
    },
    modalSubtitle: {
        fontSize: 14,
        color: '#6c757d',
        textAlign: 'center',
        marginBottom: 20,
    },
    modalInputContainer: {
        width: '100%',
        marginBottom: 20,
    },
    modalInput: { 
        width: '100%', 
        backgroundColor: '#f8f9fa', 
        borderWidth: 1, 
        borderColor: '#dee2e6', 
        borderRadius: 8, 
        padding: 12, 
        fontSize: 16,
        color: '#212529', 
    }
});