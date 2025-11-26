import React, { useState } from 'react';
import { 
  View, Text, TextInput, TouchableOpacity, StyleSheet, 
  KeyboardAvoidingView, Platform, ScrollView, Alert, ActivityIndicator, Dimensions
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Eye, EyeOff } from 'lucide-react-native';
import { getAuth, createUserWithEmailAndPassword, sendEmailVerification, signOut } from 'firebase/auth';
import { getFirestore, doc, setDoc } from 'firebase/firestore';
import { app } from '../../lib/firebaseConfig';

const { height } = Dimensions.get('window');

export default function SignUp() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<'pet_owner' | 'admin'>('pet_owner');
  const [loading, setLoading] = useState(false);

  const [firstNameError, setFirstNameError] = useState('');
  const [lastNameError, setLastNameError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [addressError, setAddressError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const router = useRouter();
  const auth = getAuth(app);
  const db = getFirestore(app);

  // ---------------- Input Handlers ----------------
  const handleFirstNameChange = (text: string) => {
    const lettersAndSpaces = text.replace(/[^a-zA-Z\s]/g, '');
    const formatted = lettersAndSpaces
      .split(' ')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
    setFirstName(formatted);
    setFirstNameError(/[^a-zA-Z\s]/.test(text) ? 'Only letters are allowed.' : '');
  };

  const handleLastNameChange = (text: string) => {
    const lettersAndSpaces = text.replace(/[^a-zA-Z\s]/g, '');
    const formatted = lettersAndSpaces
      .split(' ')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
    setLastName(formatted);
    setLastNameError(/[^a-zA-Z\s]/.test(text) ? 'Only letters are allowed.' : '');
  };

  const handlePhoneChange = (text: string) => {
    let digitsOnly = text.replace(/[^0-9]/g, '');
    if (digitsOnly.length > 11) digitsOnly = digitsOnly.slice(0, 11);
    setPhone(digitsOnly);
    setPhoneError(/^09\d{0,9}$/.test(digitsOnly) ? '' : 'Phone must start with 09 and only numbers allowed.');
  };

  const handleAddressChange = (text: string) => {
    const validText = text.replace(/[^a-zA-Z0-9\s,.\-Ññ]/g, '');
    const formatted = validText
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
    setAddress(formatted);
    setAddressError(/[^a-zA-Z0-9\s,.\-Ññ]/.test(text) ? 'Address can only contain letters, numbers, comma, period, hyphen, and Ñ/ñ.' : '');
  };

  const handleEmailChange = (text: string) => {
    setEmail(text);
    setEmailError(/^[a-zA-Z0-9._%+-]+@gmail\.com$/.test(text) ? '' : 'Email must end with @gmail.com');
  };

  const handlePasswordChange = (text: string) => {
    const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/;
    setPasswordError(regex.test(text) ? '' : 'Password must include uppercase, lowercase, number, and special character.');
    setPassword(text);
  };

  // ---------------- Sign Up ----------------
  const handleSignUp = async () => {
    if (!firstName || !lastName || !phone || !address || !email || !password || !confirmPassword) {
      Alert.alert('Error', 'Please fill in all fields.');
      return;
    }

    if (firstNameError || lastNameError || phoneError || addressError || emailError || passwordError) {
      Alert.alert('Error', 'Please fix the fields with errors.');
      return;
    }

    if (phone.length !== 11) {
      Alert.alert('Error', 'Phone number must be exactly 11 digits.');
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      // 1️⃣ Create Firebase user
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // 2️⃣ Send Firebase email verification
      await sendEmailVerification(user);

      // 3️⃣ Save user profile in Firestore
      await setDoc(doc(db, 'user_profiles', user.uid), {
        firstName,
        lastName,
        phone,
        address,
        email,
        role,
        isVerified: false,
        createdAt: new Date().toISOString()
      });

      // 4️⃣ Sign out until email is verified
      await signOut(auth);

      Alert.alert(
        'Check Your Email',
        'A verification link has been sent. You must verify your email before signing in.',
        [{ text: 'OK', onPress: () => router.push('/auth/sign-in') }]
      );

    } catch (error: any) {
      if (error.code === 'auth/email-already-in-use') {
        Alert.alert('Sign Up Failed', 'This email is already in use.');
      } else if (error.code === 'auth/invalid-email') {
        Alert.alert('Sign Up Failed', 'Invalid email format.');
      } else if (error.code === 'auth/weak-password') {
        Alert.alert('Sign Up Failed', 'Password is too weak.');
      } else {
        Alert.alert('Sign Up Failed', error.message || 'Could not create account.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <StatusBar style="light" />
      
      {/* ScrollView now contains everything for the "Sheet" effect */}
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} bounces={false}>
        
        {/* 🔥 HEADER (Blue Background Area) */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>VetAssist Biñan</Text>
          <Text style={styles.headerSubtitle}>Create Your Account</Text>
        </View>

        {/* 🔥 FORM SHEET (White Area with Curved Top) */}
        <View style={styles.formContainer}>
          <Text style={styles.formTitle}>Sign Up</Text>

          {/* First Name */}
          <View style={styles.inputContainer}>
            <Text style={styles.label}>First Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Juan"
              value={firstName}
              onChangeText={handleFirstNameChange}
              editable={!loading}
            />
            {firstNameError ? <Text style={styles.errorText}>{firstNameError}</Text> : null}
          </View>

          {/* Last Name */}
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Last Name</Text>
            <TextInput
              style={styles.input}
              placeholder="De La Cruz"
              value={lastName}
              onChangeText={handleLastNameChange}
              editable={!loading}
            />
            {lastNameError ? <Text style={styles.errorText}>{lastNameError}</Text> : null}
          </View>

          {/* Phone */}
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Phone Number</Text>
            <TextInput
              style={styles.input}
              placeholder="09XXXXXXXXX"
              value={phone}
              onChangeText={handlePhoneChange}
              keyboardType="phone-pad"
              editable={!loading}
              maxLength={11}
            />
            {phoneError ? <Text style={styles.errorText}>{phoneError}</Text> : null}
          </View>

          {/* Address */}
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Address</Text>
            <TextInput
              style={styles.input}
              placeholder="Barangay, City, Province"
              value={address}
              onChangeText={handleAddressChange}
              editable={!loading}
            />
            {addressError ? <Text style={styles.errorText}>{addressError}</Text> : null}
          </View>

          {/* Email */}
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="your.email@gmail.com"
              value={email}
              onChangeText={handleEmailChange}
              autoCapitalize="none"
              keyboardType="email-address"
              editable={!loading}
            />
            {emailError ? <Text style={styles.errorText}>{emailError}</Text> : null}
          </View>

          {/* Password */}
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Password</Text>
            <View style={styles.passwordWrapper}>
              <TextInput
                style={styles.input}
                placeholder="At least 8 characters"
                value={password}
                onChangeText={handlePasswordChange}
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
            {passwordError ? <Text style={styles.errorText}>{passwordError}</Text> : null}
          </View>

          {/* Confirm Password */}
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Confirm Password</Text>
            <View style={styles.passwordWrapper}>
              <TextInput
                style={styles.input}
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showConfirmPassword}
                editable={!loading}
              />
              <TouchableOpacity
                style={styles.eyeIcon}
                onPress={() => setShowConfirmPassword(prev => !prev)}
              >
                {showConfirmPassword ? <EyeOff size={20} color="#495057" /> : <Eye size={20} color="#495057" />}
              </TouchableOpacity>
            </View>
          </View>

          {/* Role */}
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Account Type</Text>
            <View style={styles.roleContainer}>
              <TouchableOpacity
                style={[styles.roleButton, role === 'pet_owner' && styles.roleButtonActive]}
                onPress={() => setRole('pet_owner')}
                disabled={loading}
              >
                <Text style={[styles.roleText, role === 'pet_owner' && styles.roleTextActive]}>Pet Owner</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.roleButton, role === 'admin' && styles.roleButtonActive]}
                onPress={() => setRole('admin')}
                disabled={loading}
              >
                <Text style={[styles.roleText, role === 'admin' && styles.roleTextActive]}>Admin</Text>
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleSignUp}
            disabled={loading}
          >
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Sign Up</Text>}
          </TouchableOpacity>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <TouchableOpacity onPress={() => router.push('/auth/sign-in')}>
              <Text style={styles.link}>Sign In</Text>
            </TouchableOpacity>
          </View>

        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ---------------- Styles ----------------
const styles = StyleSheet.create({
  // 1. Main Background is Blue
  container: { flex: 1, backgroundColor: '#0745a7' },

  // 2. Header Text is White/Light (No longer absolute)
  header: { 
    alignItems: 'center', 
    marginTop: 60, 
    marginBottom: 30 
  },
  headerTitle: { color: '#fff', fontSize: 28, fontFamily: 'serif', fontWeight: 'bold', marginBottom: 6 },
  headerSubtitle: { color: '#d1e7dd', fontSize: 15 },

  // 3. Scroll Content has no padding (so sheet touches edges)
  scrollContent: { flexGrow: 1 },

  // 4. Form Container is the "White Sheet"
  formContainer: { 
    backgroundColor: '#fff', 
    borderTopLeftRadius: 30, // Curve Top Left
    borderTopRightRadius: 30, // Curve Top Right
    padding: 24, 
    paddingBottom: 40,
    minHeight: height * 0.75 // Ensures it fills most of the screen
  },

  formTitle: { fontSize: 24, fontFamily: 'serif', fontWeight: '700', color: '#212529', marginBottom: 24, marginTop: 10 },
  inputContainer: { marginBottom: 20 },
  label: { fontSize: 14, fontWeight: '500', color: '#495057', marginBottom: 8 },
  input: { flex: 1, backgroundColor: '#f8f9fa', borderWidth: 1, borderColor: '#dee2e6', borderRadius: 8, padding: 12, fontSize: 16 },
  passwordWrapper: { flexDirection: 'row', alignItems: 'center' },
  eyeIcon: { position: 'absolute', right: 12, padding: 4 },
  errorText: { color: 'red', fontSize: 12, marginTop: 4 },
  roleContainer: { flexDirection: 'row', gap: 12 },
  roleButton: { flex: 1, padding: 12, borderRadius: 8, borderWidth: 2, borderColor: '#dee2e6', backgroundColor: '#fff', alignItems: 'center' },
  roleButtonActive: { borderColor: '#0745a7', backgroundColor: '#e8f5e8' },
  roleText: { fontSize: 14, fontWeight: '500', color: '#6c757d' },
  roleTextActive: { color: '#0745a7', fontWeight: '600' },
  button: { backgroundColor: '#0745a7', borderRadius: 8, padding: 16, alignItems: 'center', marginTop: 8 },
  buttonDisabled: { backgroundColor: '#97b498' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 24 },
  footerText: { fontSize: 14, color: '#6c757d' },
  link: { fontSize: 14, color: '#0745a7', fontWeight: '600' },
});