import React, { useState } from 'react';
import { 
  View, Text, TextInput, TouchableOpacity, StyleSheet, 
  KeyboardAvoidingView, Platform, ScrollView, Alert, ActivityIndicator, Image, Dimensions
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Eye, EyeOff } from 'lucide-react-native';
import { getAuth, signInWithEmailAndPassword, sendEmailVerification, signOut } from 'firebase/auth';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import { app } from '../../lib/firebaseConfig';

const { height } = Dimensions.get('window');

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const router = useRouter();
  const auth = getAuth(app);
  const db = getFirestore(app);

  const handleSignIn = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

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

      if (error.code === 'auth/user-not-found') message = 'User not found';
      else if (error.code === 'auth/wrong-password') message = 'Wrong password';
      else if (error.code === 'auth/invalid-email') message = 'Invalid email format';

      Alert.alert('Sign In Failed', message);

      try { await signOut(auth); } catch {}
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Changed Status Bar to light because background is now dark Blue */}
      <StatusBar style="light" />
      
      <ScrollView contentContainerStyle={styles.scrollContent} bounces={false}>

        {/* 🔥 LOGO SECTION (Now on Blue Background) */}
        <View style={styles.logoContainer}>
          <Image
            source={{
              uri: "https://tse3.mm.bing.net/th/id/OIP.MMQen3gQHd7m-bwhicfvFAHaHa?pid=Api&P=0&h=180"
            }}
            style={{ width: 110, height: 110, borderRadius: 70 }}
            resizeMode="contain"
          />
        </View>

        {/* 🔥 TITLE SECTION (Text is now White) */}
        <View style={styles.header}>
          <Text style={styles.title}>VetAssist Biñan</Text>
          <Text style={styles.subtitle}>Veterinary & Pet Care Education</Text>
        </View>

        {/* 🔥 FORM SECTION (The White "Sheet" with Curved Top) */}
        <View style={styles.formContainer}>
          <Text style={styles.formTitle}>Sign In</Text>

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
                {showPassword ? <EyeOff size={20} color="#495057" /> : <Eye size={20} color="#495057" />}
              </TouchableOpacity>
            </View>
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
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  // 1. Background is now the Theme Blue to create the "Header" effect
  container: { flex: 1, backgroundColor: '#0745a7' },
  
  // 2. Removed padding so the form touches the edges
  scrollContent: { flexGrow: 1 },

  // 3. Adjusted Header text colors to be visible on Blue
  header: { alignItems: 'center', marginBottom: 30 },
  title: { fontSize: 32, fontFamily: 'serif', fontWeight: 'bold', color: '#fff', marginBottom: 8 }, // White Text
  subtitle: { fontSize: 14, color: '#e0e0e0', textAlign: 'center' }, // Light Gray Text

  logoContainer: {
    height: 150,
    marginTop: 40, // Added margin for top spacing
    marginBottom: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // 4. THE CURVE EFFECT: White background + Top Radius
  formContainer: { 
    flex: 1, // Takes up remaining space
    backgroundColor: '#fff', 
    borderTopLeftRadius: 30,  // Curve Top Left
    borderTopRightRadius: 30, // Curve Top Right
    padding: 24, 
    elevation: 0, // Removed shadow for flatter look, or keep it if you prefer
    minHeight: height * 0.6 // Ensures it feels like a sheet even if content is short
  },

  formTitle: { fontSize: 24, fontWeight: '600', color: '#212529', marginBottom: 24, marginTop: 10 },
  inputContainer: { marginBottom: 20 },
  label: { fontSize: 14, fontWeight: '500', color: '#495057', marginBottom: 8 },
  input: { flex: 1, backgroundColor: '#f8f9fa', borderWidth: 1, borderColor: '#dee2e6', borderRadius: 8, padding: 12, fontSize: 16 },
  passwordWrapper: { flexDirection: 'row', alignItems: 'center' },
  eyeIcon: { position: 'absolute', right: 12, padding: 4 },
  button: { backgroundColor: '#0745a7', borderRadius: 8, padding: 16, alignItems: 'center', marginTop: 8 },
  buttonDisabled: { backgroundColor: '#c3cbf5ff' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 24, marginBottom: 20 },
  footerText: { fontSize: 14, color: '#6c757d' },
  link: { fontSize: 14, color: '#0745a7', fontWeight: '600' },
});