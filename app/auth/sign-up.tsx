import React, { useState } from 'react';
import { 
  View, Text, TextInput, TouchableOpacity, StyleSheet, 
  KeyboardAvoidingView, Platform, ScrollView, Alert, ActivityIndicator, Dimensions,
  Modal 
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Eye, EyeOff, Square, CheckSquare, X } from 'lucide-react-native'; 
import { getAuth, createUserWithEmailAndPassword, sendEmailVerification, signOut } from 'firebase/auth';
// UPDATED IMPORTS: Added collection, query, where, and getDocs
import { getFirestore, doc, setDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { Picker } from '@react-native-picker/picker'; 
import { app } from '../../lib/firebaseConfig';

const { height } = Dimensions.get('window');

const BARANGAY_LIST = [
  "Biñan, Biñan City, Laguna", "Bungahan, Biñan City, Laguna", "Canlalay, Biñan City, Laguna",
  "Casile, Biñan City, Laguna", "Dela Paz, Biñan City, Laguna", "Ganado, Biñan City, Laguna",
  "Langkiwa, Biñan City, Laguna", "Loma, Biñan City, Laguna", "Malaban, Biñan City, Laguna",
  "Malamig, Biñan City, Laguna", "Mampalasan, Biñan City, Laguna", "Platero, Biñan City, Laguna",
  "Poblacion, Biñan City, Laguna", "San Antonio, Biñan City, Laguna", "San Francisco, Biñan City, Laguna",
  "San Jose, Biñan City, Laguna", "San Vicente, Biñan City, Laguna", "Santo Domingo, Biñan City, Laguna",
  "Santo Niño, Biñan City, Laguna", "Santo Tomas, Biñan City, Laguna", "Soro-soro, Biñan City, Laguna",
  "Timbao, Biñan City, Laguna", "Tubigan, Biñan City, Laguna", "Zapote, Biñan City, Laguna"
];

const TERMS_TEXT = `
WELCOME TO VETASSIST BIÑAN

1. ACCEPTANCE OF TERMS
By accessing and using the VetAssist Biñan mobile application, you accept and agree to be bound by the terms and provision of this agreement.

2. SERVICE DESCRIPTION
VetAssist Biñan provides information regarding veterinary services, city ordinances, pet health modules, and clinic announcements for the City of Biñan.

3. USER RESPONSIBILITIES
- You agree to provide accurate and current information when creating your profile.
- You are responsible for maintaining the confidentiality of your account.

4. MEDICAL DISCLAIMER
The content provided in this app is for informational purposes only. It is NOT a substitute for professional veterinary advice.

5. PRIVACY POLICY
We respect your privacy. Personal information is collected solely for verification and service delivery purposes within Biñan City.
`;

export default function SignUp() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState(''); 
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
   
  const [loading, setLoading] = useState(false);

  const [firstNameError, setFirstNameError] = useState('');
  const [lastNameError, setLastNameError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [passwordStrength, setPasswordStrength] = useState(''); 
  const [strengthColor, setStrengthColor] = useState('#e0e0e0');

  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);

  const router = useRouter();
  const auth = getAuth(app);
  const db = getFirestore(app);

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
    let cleaned = text.replace(/[^0-9]/g, '');
    if (cleaned.length > 11) cleaned = cleaned.slice(0, 11);
    setPhone(cleaned);
    if (cleaned.length > 0 && !cleaned.startsWith('09')) {
      setPhoneError('Phone number must start with 09.');
    } else {
      setPhoneError('');
    }
  };

  const handleEmailChange = (text: string) => {
    setEmail(text);
    setEmailError(/^[a-zA-Z0-9._%+-]+@gmail\.com$/.test(text) ? '' : 'Email must end with @gmail.com');
  };

  const checkPasswordStrength = (pass: string) => {
    let score = 0;
    if (!pass) {
      setPasswordStrength('');
      setStrengthColor('#e0e0e0');
      return;
    }
    if (pass.length >= 8) score += 1;
    if (/[A-Z]/.test(pass)) score += 1;
    if (/[a-z]/.test(pass)) score += 1;
    if (/[0-9]/.test(pass)) score += 1;
    if (/[^A-Za-z0-9]/.test(pass)) score += 1;

    if (score <= 2) {
      setPasswordStrength('Weak');
      setStrengthColor('#dc3545');
    } else if (score === 3 || score === 4) {
      setPasswordStrength('Average');
      setStrengthColor('#ffc107');
    } else {
      setPasswordStrength('Strong');
      setStrengthColor('#198754');
    }
  };

  const handlePasswordChange = (text: string) => {
    setPassword(text);
    checkPasswordStrength(text);
    const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/;
    setPasswordError(regex.test(text) ? '' : 'Password requirement: Uppercase, lowercase, number, special char, min 8 chars.');
  };

  // ---------------- SIGN UP LOGIC (FULL FIX) ----------------
  const handleSignUp = async () => {
    if (!firstName || !lastName || !phone || !address || !email || !password || !confirmPassword) {
      Alert.alert('Error', 'Please fill in all fields.');
      return;
    }
    if (firstNameError || lastNameError || phoneError || emailError || passwordError) {
      Alert.alert('Error', 'Please fix the fields with errors.');
      return;
    }
    if (!agreedToTerms) {
      Alert.alert('Terms & Conditions', 'You must agree to the Terms & Conditions to proceed.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      // 1. Check if the email exists in the authorized adminEmail collection
      const adminQuery = query(
        collection(db, 'adminEmail'), 
        where('secretEmail', '==', email.toLowerCase().trim())
      );
      
      const adminSnapshot = await getDocs(adminQuery);
      
      // If the query finds a document, they are an admin
      const isAdmin = !adminSnapshot.empty;

      // 2. Create the user in Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // 3. Send verification email
      await sendEmailVerification(user);

      // 4. Set the user role based on the database check
      const assignedRole = isAdmin ? 'admin' : 'pet_owner';

      await setDoc(doc(db, 'user_profiles', user.uid), {
        firstName, 
        lastName, 
        phone, 
        address, 
        email: email.toLowerCase().trim(),
        role: assignedRole, 
        isVerified: false, 
        createdAt: new Date().toISOString()
      });

      // Sign out immediately so they have to verify email first
      await signOut(auth);

      Alert.alert(
        'Check Your Email',
        'A verification link has been sent. You must verify your email before signing in.',
        [{ text: 'OK', onPress: () => router.push('/auth/sign-in') }]
      );

    } catch (error: any) {
      if (error.code === 'auth/email-already-in-use') {
        Alert.alert('Sign Up Failed', 'This email is already in use.');
      } else {
        Alert.alert('Sign Up Failed', error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} bounces={false}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>VetAssist Biñan</Text>
          <Text style={styles.headerSubtitle}>Create Your Account</Text>
        </View>

        <View style={styles.formContainer}>
          <Text style={styles.formTitle}>Sign Up</Text>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>First Name</Text>
            <TextInput style={styles.input} placeholder="Juan" value={firstName} onChangeText={handleFirstNameChange} editable={!loading} />
            {firstNameError ? <Text style={styles.errorText}>{firstNameError}</Text> : null}
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Last Name</Text>
            <TextInput style={styles.input} placeholder="De La Cruz" value={lastName} onChangeText={handleLastNameChange} editable={!loading} />
            {lastNameError ? <Text style={styles.errorText}>{lastNameError}</Text> : null}
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Phone Number</Text>
            <TextInput style={styles.input} placeholder="09171234567" value={phone} onChangeText={handlePhoneChange} keyboardType="numeric" editable={!loading} maxLength={11} />
            {phoneError ? <Text style={styles.errorText}>{phoneError}</Text> : null}
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Address (Barangay)</Text>
            <View style={[styles.input, styles.pickerWrapper]}>
              <Picker selectedValue={address} onValueChange={(itemValue) => setAddress(itemValue)} enabled={!loading} style={{ width: '100%' }}>
                <Picker.Item label="Select Barangay..." value="" color="#999" />
                {BARANGAY_LIST.map((barangay, index) => (
                  <Picker.Item key={index} label={barangay} value={barangay} />
                ))}
              </Picker>
            </View>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Email</Text>
            <TextInput style={styles.input} placeholder="your.email@gmail.com" value={email} onChangeText={handleEmailChange} autoCapitalize="none" keyboardType="email-address" editable={!loading} />
            {emailError ? <Text style={styles.errorText}>{emailError}</Text> : null}
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Password</Text>
            <View style={styles.passwordWrapper}>
              <TextInput style={styles.input} placeholder="At least 8 characters" value={password} onChangeText={handlePasswordChange} secureTextEntry={!showPassword} editable={!loading} />
              <TouchableOpacity style={styles.eyeIcon} onPress={() => setShowPassword(prev => !prev)}>
                {showPassword ? <EyeOff size={20} color="#495057" /> : <Eye size={20} color="#495057" />}
              </TouchableOpacity>
            </View>
            {password.length > 0 && (
              <View style={styles.strengthContainer}>
                <View style={styles.strengthBarBackground}>
                  <View style={[styles.strengthBarFill, { 
                        width: passwordStrength === 'Weak' ? '33%' : passwordStrength === 'Average' ? '66%' : '100%',
                        backgroundColor: strengthColor 
                      }]} />
                </View>
                <Text style={[styles.strengthText, { color: strengthColor }]}>{passwordStrength}</Text>
              </View>
            )}
            {passwordError ? <Text style={styles.errorText}>{passwordError}</Text> : null}
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Confirm Password</Text>
            <View style={styles.passwordWrapper}>
              <TextInput style={styles.input} placeholder="Re-enter your password" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry={!showConfirmPassword} editable={!loading} />
              <TouchableOpacity style={styles.eyeIcon} onPress={() => setShowConfirmPassword(prev => !prev)}>
                {showConfirmPassword ? <EyeOff size={20} color="#495057" /> : <Eye size={20} color="#495057" />}
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.termsContainer}>
            <TouchableOpacity style={styles.checkboxContainer} onPress={() => setAgreedToTerms(!agreedToTerms)}>
              {agreedToTerms ? <CheckSquare size={24} color="#0745a7" /> : <Square size={24} color="#6c757d" />}
            </TouchableOpacity>
            <Text style={styles.termsTextLabel}>I accept the </Text>
            <TouchableOpacity onPress={() => setShowTermsModal(true)}>
              <Text style={styles.termsLink}>Terms & Conditions</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={[styles.button, (loading || !agreedToTerms) && styles.buttonDisabled]} onPress={handleSignUp} disabled={loading || !agreedToTerms}>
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

      {/* Terms Modal */}
      <Modal visible={showTermsModal} animationType="slide" transparent={true} onRequestClose={() => setShowTermsModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Terms & Conditions</Text>
              <TouchableOpacity onPress={() => setShowTermsModal(false)}>
                <X size={24} color="#000" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalScroll}>
              <Text style={styles.modalBodyText}>{TERMS_TEXT}</Text>
            </ScrollView>
            <TouchableOpacity style={styles.modalCloseButton} onPress={() => { setShowTermsModal(false); setAgreedToTerms(true); }}>
              <Text style={styles.modalCloseButtonText}>Accept & Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0745a7' },
  header: { alignItems: 'center', marginTop: 60, marginBottom: 30 },
  headerTitle: { color: '#fff', fontSize: 28, fontWeight: 'bold', marginBottom: 6 },
  headerSubtitle: { color: '#d1e7dd', fontSize: 15 },
  scrollContent: { flexGrow: 1 },
  formContainer: { backgroundColor: '#fff', borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 24, paddingBottom: 40, minHeight: height * 0.75 },
  formTitle: { fontSize: 24, fontWeight: '700', color: '#212529', marginBottom: 24, marginTop: 10 },
  inputContainer: { marginBottom: 20 },
  label: { fontSize: 14, fontWeight: '500', color: '#495057', marginBottom: 8 },
  input: { flex: 1, backgroundColor: '#f8f9fa', borderWidth: 1, borderColor: '#dee2e6', borderRadius: 8, padding: 12, fontSize: 16 },
  pickerWrapper: { padding: 0, justifyContent: 'center' },
  passwordWrapper: { flexDirection: 'row', alignItems: 'center' },
  eyeIcon: { position: 'absolute', right: 12, padding: 4 },
  errorText: { color: 'red', fontSize: 12, marginTop: 4 },
  button: { backgroundColor: '#0745a7', borderRadius: 8, padding: 16, alignItems: 'center', marginTop: 8 },
  buttonDisabled: { backgroundColor: '#c3cbf5' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 24 },
  footerText: { fontSize: 14, color: '#6c757d' },
  link: { fontSize: 14, color: '#0745a7', fontWeight: '600' },
  strengthContainer: { marginTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  strengthBarBackground: { height: 6, width: '75%', backgroundColor: '#e9ecef', borderRadius: 3, overflow: 'hidden' },
  strengthBarFill: { height: '100%', borderRadius: 3 },
  strengthText: { fontSize: 12, fontWeight: 'bold', width: '20%', textAlign: 'right' },
  termsContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap' },
  checkboxContainer: { marginRight: 8 },
  termsTextLabel: { color: '#495057', fontSize: 14 },
  termsLink: { color: '#0745a7', fontSize: 14, fontWeight: 'bold', textDecorationLine: 'underline' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContainer: { backgroundColor: '#fff', borderRadius: 12, width: '100%', maxHeight: '80%', padding: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#212529' },
  modalScroll: { marginBottom: 15 },
  modalBodyText: { fontSize: 14, color: '#495057', lineHeight: 22 },
  modalCloseButton: { backgroundColor: '#0745a7', padding: 12, borderRadius: 8, alignItems: 'center' },
  modalCloseButtonText: { color: '#fff', fontWeight: '600' },
});