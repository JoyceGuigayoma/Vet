import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, Alert, ActivityIndicator, Image, StyleSheet } from 'react-native';
import { db } from '@/lib/firebaseConfig';
import { useAuth } from '@/contexts/AuthContext';
import { collection, query, where, getDocs, addDoc, serverTimestamp } from 'firebase/firestore';
import * as ImagePicker from 'expo-image-picker';
import { GoogleGenerativeAI } from '@google/generative-ai';
import Constants from 'expo-constants';
import { Stethoscope, AlertTriangle, CheckCircle, FileText, Camera, X } from 'lucide-react-native';
import Markdown from 'react-native-markdown-display';


const GEMINI_API_KEY = Constants.manifest?.extra?.GEMINI_API_KEY 
  || Constants.expoConfig?.extra?.GEMINI_API_KEY;

// Cloudinary setup
const CLOUDINARY_URL = 'https://api.cloudinary.com/v1_1/dlfydjylm/image/upload';
const UPLOAD_PRESET = 'vetassist_upload'; // your unsigned preset

export interface Pet {
  id: string;
  name: string;
  breed?: string;
  age?: string;
  owner_id: string;
}

export default function AIScreeningScreen() {
  const { user } = useAuth();
  const [pets, setPets] = useState<Pet[]>([]);
  const [selectedPet, setSelectedPet] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Fetch user's pets
  useEffect(() => {
    fetchPets();
    requestPermissions();
  }, [user]);

  const requestPermissions = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Camera roll permission is needed to upload images');
    }
  };

  const fetchPets = async () => {
    if (!user) return;
    try {
      const q = query(collection(db, 'pets'), where('owner_id', '==', user.uid));
      const snapshot = await getDocs(q);
      const data: Pet[] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Pet));
      setPets(data);
    } catch (error) {
      console.error('Error fetching pets:', error);
    }
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) setImageUri(result.assets[0].uri);
  };

  const captureImage = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Camera permission is needed to capture images');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [4,3], quality: 0.8 });
    if (!result.canceled && result.assets[0]) setImageUri(result.assets[0].uri);
  };

  const removeImage = () => setImageUri(null);

  const uploadImageToCloudinary = async (uri: string): Promise<string> => {
    try {

      const fileExtension = uri.split('.').pop(); // Extract file extension
      const mimeType = fileExtension === 'png' ? 'image/png' : 'image/jpeg'; // Set MIME type based on extension

      const formData = new FormData();
      formData.append('file' as any, { uri, name: `upload_${Date.now()}.${fileExtension}`, type: mimeType } as any);
      formData.append('upload_preset' as any, UPLOAD_PRESET);

      const res = await fetch(CLOUDINARY_URL, { method: 'POST', body: formData });
      if (!res.ok) throw new Error('Cloudinary upload failed');
      const data = await res.json();
      return data.secure_url;
    } catch (err) {
      console.error('Cloudinary upload error:', err);
      throw err;
    }
  };

  // Main AI screening
 const handleSubmit = async () => {
  if (!description.trim() && !imageUri) {
    Alert.alert('Error', "Please describe your pet's symptoms or upload an image");
    return;
  }

  if (!user) {
    Alert.alert('Error', 'User not logged in');
    return;
  }

  setLoading(true);
  setResult(null);
  setUploadedImageUrl(null);

  try {
    let imageUrl: string | null = null;
    let base64Image: string | null = null;

    // ✅ Upload image if available
    if (imageUri) {
      imageUrl = await uploadImageToCloudinary(imageUri);

      // Convert image to Base64
      const response = await fetch(imageUri);
      const blob = await response.blob();
      const reader = new FileReader();

      const base64Promise = new Promise<string>((resolve, reject) => {
        reader.onloadend = () => {
          const base64Data = reader.result?.toString().split(',')[1];
          if (base64Data) resolve(base64Data);
          else reject('Failed to convert image to Base64');
        };
        reader.onerror = reject;
      });

      reader.readAsDataURL(blob);
      base64Image = await base64Promise;
    }

    // ✅ Gemini AI setup
    const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: 'models/gemini-2.5-flash' });

    // ✅ Construct content parts directly (no "role" property)
    const parts: any[] = [
      {
        text: `You are a veterinary AI assistant for the VetAssist app.
The user describes their pet's symptoms below.

Symptom Description: "${description}"

Provide short, structured, and educational advice with bullet points:
- Possible causes
- At-home monitoring tips
- When to contact a vet

Always include this disclaimer at the end:
⚠️ DISCLAIMER: This tool is educational only and not a substitute for a veterinarian.`,
      },
    ];

    if (base64Image) {
      parts.push({
        inlineData: {
          mimeType: 'image/jpeg',
          data: base64Image,
        },
      } as any); // 👈 “as any” allows inlineData, which isn't yet typed
    }

    // ✅ Generate AI response
    const resultAI = await model.generateContent(parts);
    const aiText = resultAI.response.text();

    const imageAnalysis = imageUri
      ? ''
      : '';

    const aiResponse = `${imageAnalysis}${aiText}`;

    // ✅ Log to Firestore
    await addDoc(collection(db, 'ai_screening_logs'), {
      user_id: user.uid,
      pet_id: selectedPet || null,
      input_type: imageUri && description.trim()
        ? 'text_and_image'
        : imageUri
        ? 'image'
        : 'text',
      input_data: description,
      image_url: imageUrl,
      ai_response: aiResponse,
      created_at: serverTimestamp(),
    });

    // ✅ Show AI result in UI
    setUploadedImageUrl(imageUrl);
    setResult(aiResponse);
  } catch (error: any) {
    console.error('Gemini AI error:', error);
    Alert.alert('Error', error.message || 'Failed to process AI screening');
  } finally {
    setLoading(false);
  }
};

  const handleReset = () => {
    setDescription('');
    setSelectedPet(null);
    setResult(null);
    setImageUri(null);
    setUploadedImageUrl(null);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>AI Pre-Screening</Text>
        <Text style={styles.headerSubtitle}>Get preliminary health insights</Text>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {!result ? (
          <>
            <View style={styles.formCard}>
              <Text style={styles.formTitle}>Pet Health Pre-Screening</Text>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Select Pet (Optional)</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.petsScroll}>
                  <TouchableOpacity
                    style={[styles.petChip, !selectedPet && styles.petChipActive]}
                    onPress={() => setSelectedPet(null)}
                  >
                    <Text style={[styles.petChipText, !selectedPet && styles.petChipTextActive]}>
                      No pet selected
                    </Text>
                  </TouchableOpacity>
                  {pets.map((pet) => (
                    <TouchableOpacity
                      key={pet.id}
                      style={[styles.petChip, selectedPet === pet.id && styles.petChipActive]}
                      onPress={() => setSelectedPet(pet.id)}
                    >
                      <Text style={[styles.petChipText, selectedPet === pet.id && styles.petChipTextActive]}>
                        {pet.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Upload Pet Image (Optional)</Text>
                {!imageUri ? (
                  <View style={styles.imageButtonsContainer}>
                    <TouchableOpacity
                      style={styles.imageButton}
                      onPress={pickImage}
                      disabled={loading}
                    >
                      <Camera size={20} color="#0745a7" />
                      <Text style={styles.imageButtonText}>Choose from Gallery</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.imageButton}
                      onPress={captureImage}
                      disabled={loading}
                    >
                      <Camera size={20} color="#0745a7" />
                      <Text style={styles.imageButtonText}>Take Photo</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.imagePreviewContainer}>
                    <Image source={{ uri: imageUri }} style={styles.imagePreview} />
                    <TouchableOpacity
                      style={styles.removeImageButton}
                      onPress={removeImage}
                      disabled={loading}
                    >
                      <X size={20} color="#ffffff" />
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Describe Symptoms or Concerns</Text>
                <TextInput
                  style={styles.textArea}
                  placeholder="Describe symptoms..."
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={6}
                  editable={!loading}
                  textAlignVertical="top"
                />
              </View>

              <TouchableOpacity
                style={[styles.submitButton, loading && styles.submitButtonDisabled]}
                onPress={handleSubmit}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <>
                    <Stethoscope size={20} color="#ffffff" />
                    <Text style={styles.submitButtonText}>Analyze Symptoms</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            <View style={styles.infoCard}>
              <FileText size={20} color="#0745a7" />
              <Text style={styles.infoTitle}>How It Works</Text>
              <Text style={styles.infoText}>
                1. Optionally select which pet you're concerned about{'\n'}
                2. Upload a photo of your pet or affected area (optional){'\n'}
                3. Describe the symptoms or health concerns in detail{'\n'}
                4. Receive educational info and recommendations{'\n'}
                5. Schedule a visit with a veterinarian for proper diagnosis
              </Text>
            </View>
          </>
        ) : (
          <>
            <View style={styles.resultCard}>
              <View style={styles.resultHeader}>
                <CheckCircle size={28} color="#28a745" />
                <Text style={styles.resultTitle}>Analysis Complete</Text>
              </View>

              {uploadedImageUrl && (
                <View style={styles.resultImageContainer}>
                  <Text style={styles.resultImageLabel}>Analyzed Image:</Text>
                  <Image source={{ uri: uploadedImageUrl }} style={styles.resultImage} />
                </View>
              )}

              {result && (
                <View style={{ marginBottom: 20 }}>
                  <Markdown style={{ body: { fontSize: 14, color: '#495057', lineHeight: 22 } }}>
              {result}
                  </Markdown>
                </View>
              )}
              <TouchableOpacity style={styles.newScreeningButton} onPress={handleReset}>
                <Text style={styles.newScreeningButtonText}>New Screening</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.contactCard}>
              <Text style={styles.contactTitle}>Need Professional Help?</Text>
              <Text style={styles.contactText}>
                Contact the Biñan City Veterinary Office for proper examination and treatment.
              </Text>
              <View style={styles.contactInfo}>
                <Text style={styles.contactDetail}>📞 Contact: (Available in app settings)</Text>
                <Text style={styles.contactDetail}>📍 Location: Biñan City, Laguna</Text>
              </View>
            </View>
          </>
        )}

        <View style={styles.disclaimerCard}>
          <Text style={styles.disclaimerTitle}>Medical & Privacy Disclaimer</Text>
          <Text style={styles.disclaimerText}>
            The information provided by this AI pre-screening tool is for educational purposes only and should not be considered as veterinary medical advice, diagnosis, or treatment. Always seek the advice of a qualified veterinarian.
            {'\n\n'}
            Uploaded images and descriptions are analyzed only for educational and veterinary awareness purposes. All data is securely stored and no personal information is shared with third parties.
          </Text>
        </View>
      </ScrollView>
    </View>
    
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  header: { backgroundColor: '#0745a7', padding: 20, paddingTop: 60 },
  headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#ffffff' },
  headerSubtitle: { fontSize: 14, color: '#e8f5e8', marginTop: 4 },
  warningCard: { backgroundColor: '#fff3cd', borderRadius: 12, padding: 16, marginBottom: 20, flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderWidth: 1, borderColor: '#ffc107' },
  warningContent: { flex: 1 },
  warningTitle: { fontSize: 16, fontWeight: '700', color: '#856404', marginBottom: 4 },
  warningText: { fontSize: 13, color: '#856404', lineHeight: 18 },
  formCard: { backgroundColor: '#fff', borderRadius: 12, padding: 20, marginBottom: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 2 },
  formTitle: { fontSize: 20, fontWeight: '700', color: '#212529', marginBottom: 20 },
  inputContainer: { marginBottom: 20 },
  label: { fontSize: 14, fontWeight: '500', color: '#495057', marginBottom: 8 },
  petsScroll: { flexDirection: 'row' },
  petChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#eae8f5ff', marginRight: 8 },
  petChipActive: { backgroundColor: '#0745a7' },
  petChipText: { fontSize: 14, color: '#495057', fontWeight: '500' },
  petChipTextActive: { color: '#ffffff' },
  imageButtonsContainer: { flexDirection: 'row', gap: 12 },
  imageButton: { flex: 1, backgroundColor: '#eae8f5ff', borderWidth: 1, borderColor: '#0745a7', borderRadius: 8, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  imageButtonText: { fontSize: 14, color: '#0745a7', fontWeight: '600' },
  imagePreviewContainer: { position: 'relative', borderRadius: 12, overflow: 'hidden' },
  imagePreview: { width: '100%', height: 240, borderRadius: 12, backgroundColor: '#e9ecef' },
  removeImageButton: { position: 'absolute', top: 12, right: 12, backgroundColor: '#dc3545', borderRadius: 20, width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  textArea: { backgroundColor: '#f8f9fa', borderWidth: 1, borderColor: '#dee2e6', borderRadius: 8, padding: 12, fontSize: 15, minHeight: 120 },
  submitButton: { backgroundColor: '#0745a7', borderRadius: 8, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  submitButtonDisabled: { backgroundColor: '#97b498' },
  submitButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  infoCard: { backgroundColor: '#eae8f5ff', borderRadius: 12, padding: 16, marginBottom: 20 },
  infoTitle: { fontSize: 16, fontWeight: '700', color: '#0745a7', marginVertical: 8 },
  infoText: { fontSize: 14, color: '#495057', lineHeight: 20 },
  resultCard: { backgroundColor: '#fff', borderRadius: 12, padding: 20, marginBottom: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 2 },
  resultHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  resultTitle: { fontSize: 20, fontWeight: '700', color: '#212529' },
  resultImageContainer: { marginBottom: 16 },
  resultImageLabel: { fontSize: 14, fontWeight: '600', color: '#495057', marginBottom: 8 },
  resultImage: { width: '100%', height: 200, borderRadius: 8, backgroundColor: '#eae8f5ff' },
  resultText: { fontSize: 14, color: '#495057', lineHeight: 22, marginBottom: 20 },
  newScreeningButton: { backgroundColor: '#0745a7', borderRadius: 8, padding: 14, alignItems: 'center' },
  newScreeningButtonText: { color: '#ffffff', fontSize: 15, fontWeight: '600' },
  contactCard: { backgroundColor: '#eae8f5ff', borderRadius: 12, padding: 16, marginBottom: 20 },
  contactTitle: { fontSize: 18, fontWeight: '700', color: '#0745a7', marginBottom: 8 },
  contactText: { fontSize: 14, color: '#495057', marginBottom: 12 },
  contactInfo: { gap: 4 },
  contactDetail: { fontSize: 14, color: '#495057' },
  disclaimerCard: { backgroundColor: '#f8d7da', borderRadius: 12, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: '#dc3545' },
  disclaimerTitle: { fontSize: 16, fontWeight: '700', color: '#721c24', marginBottom: 8 },
  disclaimerText: { fontSize: 13, color: '#721c24', lineHeight: 18 },
});