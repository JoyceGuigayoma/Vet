import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  Image,
  ActivityIndicator,
  // 🔥 ADDED: KeyboardAvoidingView for keyboard push-up logic
  KeyboardAvoidingView, 
  Platform // 🔥 ADDED: Platform for OS-specific behavior
} from 'react-native';
import { auth, db } from '@/lib/firebaseConfig';
import { useAuth } from '@/contexts/AuthContext'; 
// 🔥 UPDATED: Added ChevronDown and ChevronUp for the dropdown icon
import { PawPrint, Plus, X, Syringe, Pencil, Trash2, Camera, Search, Image as ImageIcon, History, MoreVertical, MapPin, ChevronLeft, ChevronDown, ChevronUp } from 'lucide-react-native';
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  orderBy,
  serverTimestamp,
  doc,
  updateDoc,
  deleteDoc,
  getDoc 
} from 'firebase/firestore';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';

// --- CONFIGURATION ---
const CLOUDINARY_CLOUD_NAME = "duyhxt9ko"; 
const CLOUDINARY_UPLOAD_PRESET = "Pet-Profile"; 
const CLOUDINARY_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;

// --- CONSTANTS ---
const BARANGAYS = [
  "Biñan", "Bungahan", "Canlalay", "Casile", "Dela Paz", 
  "Ganado", "Langkiwa", "Loma", "Malaban", "Malamig", 
  "Mampalasan", "Platero", "Poblacion", "San Antonio", 
  "San Francisco", "San Jose", "San Vicente", "Santo Domingo", 
  "Santo Niño", "Santo Tomas", "Soro-soro", "Timbao", 
  "Tubigan", "Zapote"
].sort();

export type VaccinationRecord = {
  id: string;
  pet_id: string;
  user_id: string;
  vaccine_name: string;
  date_administered: Date;
  next_due_date: Date | null;
  veterinarian: string | null;
  vax_card_url?: string | null;
  created_at?: any;
};

export type Pet = {
    id: string;
    owner_id: string;
    name: string;
    species: string;
    breed?: string | null;
    color?: string | null; 
    // 🔥 UPDATED: Age is now string to support "2 months", "5 years", etc.
    age?: string | null;
    gender?: 'Male' | 'Female';
    weight?: number | null;
    image_url?: string | null;
    notes?: string | null;
    created_at?: any;
}

export default function MyPetsScreen() {
  const { user, profile } = useAuth(); 
  const [pets, setPets] = useState<Pet[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedPet, setSelectedPet] = useState<Pet | null>(null);
   
  // STATE: Track which pet's menu is open (Main List)
  const [openMenuPetId, setOpenMenuPetId] = useState<string | null>(null);

  const [vaccinations, setVaccinations] = useState<VaccinationRecord[]>([]);
   
  // UPDATED: Store name AND barangay for owners
  const [ownerDetailsMap, setOwnerDetailsMap] = useState<{ [key: string]: { name: string, barangay: string } }>({}); 

  // --- SEARCH STATE ---
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // --- ADMIN STATE ---
  const [selectedBarangay, setSelectedBarangay] = useState<string | null>(null);

  // --- IMAGES ---
  const [image, setImage] = useState<string | null>(null);
  const [editImage, setEditImage] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // --- VACCINATION STATE ---
  const [vaxModalVisible, setVaxModalVisible] = useState(false);
  const [vaxImage, setVaxImage] = useState<string | null>(null); 
   
  // STATE: Track open menu for vax items
  const [openVaxMenuId, setOpenVaxMenuId] = useState<string | null>(null);

  const [vaxForm, setVaxForm] = useState({
    vaccine_name: '',
    date_administered: '',
    next_due_date: '',
    veterinarian: '',
  });
  const [vaxFormErrors, setVaxFormErrors] = useState({ vaccine_name: '', veterinarian: '' });

  const [viewVaxImage, setViewVaxImage] = useState<string | null>(null);
  const [showVaxHistory, setShowVaxHistory] = useState(false);

  // --- EDIT VACCINATION STATE ---
  const [editVaxModalVisible, setEditVaxModalVisible] = useState(false);
  const [editingVax, setEditingVax] = useState<VaccinationRecord | null>(null);
  const [editVaxImage, setEditVaxImage] = useState<string | null>(null); 
  const [editVaxForm, setEditVaxForm] = useState({
    vaccine_name: "",
    date_administered: "",
    next_due_date: "",
    veterinarian: "",
  });

  // --- PET FORM STATE ---
  const [formData, setFormData] = useState({
    name: '',
    species: '',
    breed: '',
    color: '', 
    age: '',
    gender: 'Male' as 'Male' | 'Female',
    weight: '',
    notes: '',
  });
  
  // 🔥 UPDATED STATE: Para sa Dropdown Logic
  const [isCustomSpecies, setIsCustomSpecies] = useState(false);
  const [showSpeciesDropdown, setShowSpeciesDropdown] = useState(false); // New state for dropdown visibility
   
  const [formErrors, setFormErrors] = useState({ name: '', species: '', breed: '', color: '', age: '', weight: '' });

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editFormData, setEditFormData] = useState(formData);
   
  const [editFormErrors, setEditFormErrors] = useState({ name: '', species: '', breed: '', color: '', age: '', weight: '' });
  const [editingPet, setEditingPet] = useState<Pet | null>(null);

  // --- DATE PICKERS ---
  const [showDateAdminPicker, setShowDateAdminPicker] = useState(false);
  const [showNextDuePicker, setShowNextDuePicker] = useState(false);

  // ==========================
  //      HELPER FUNCTIONS
  // ==========================

  // --- Filter Barangays based on search term ---
  const filteredBarangays = useMemo(() => {
    return BARANGAYS.filter(brgy => 
      brgy.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [searchTerm]);

  const pickImage = async (isEdit = false) => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled) {
      if (isEdit) {
        setEditImage(result.assets[0].uri);
      } else {
        setImage(result.assets[0].uri);
      }
    }
  };

  const pickVaxImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.6, 
      base64: true,
    });

    if (!result.canceled) {
      setVaxImage(result.assets[0].uri);
    }
  };

  const takeVaxPhoto = async () => {
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
    if (permissionResult.granted === false) {
      Alert.alert("Permission Required", "You need to allow camera access to take a picture.");
      return;
    }
    let result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      quality: 0.6,
      base64: true,
    });
    if (!result.canceled) {
      setVaxImage(result.assets[0].uri);
    }
  };

  // Pick Image for EDIT MODE
  const pickEditVaxImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.6, 
      base64: true,
    });
    if (!result.canceled) {
      setEditVaxImage(result.assets[0].uri);
    }
  };

  // Camera for EDIT MODE
  const takeEditVaxPhoto = async () => {
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
    if (permissionResult.granted === false) {
      Alert.alert("Permission Required", "You need to allow camera access.");
      return;
    }
    let result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      quality: 0.6,
      base64: true,
    });
    if (!result.canceled) {
      setEditVaxImage(result.assets[0].uri);
    }
  };

  const uploadToCloudinary = async (imageUri: string) => {
    if (!imageUri) return null;
    if (imageUri.startsWith('http')) return imageUri;

    const data = new FormData();
    // @ts-ignore
    data.append('file', {
      uri: imageUri,
      type: 'image/jpeg', 
      name: 'upload.jpg'
    });
    data.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    data.append('cloud_name', CLOUDINARY_CLOUD_NAME);

    try {
      const response = await fetch(CLOUDINARY_URL, {
        method: 'POST',
        body: data,
      });
      const json = await response.json();
        
      if (json.secure_url) {
        return json.secure_url;
      } else {
        console.log('Cloudinary Error:', json);
        Alert.alert("Upload Failed", json.error?.message || "Check your cloud name and preset.");
        throw new Error('Image upload failed');
      }
    } catch (error) {
      console.error('Upload error:', error);
      throw error;
    }
  };

  // ==========================
  //      VALIDATION HANDLERS
  // ==========================

  const handleNameChange = (text: string) => {
    const validText = text.replace(/[^a-zA-Z\s]/g, '');
    const formatted = validText.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    setFormData({ ...formData, name: formatted });
    setFormErrors({ ...formErrors, name: /[^a-zA-Z\s]/.test(text) ? 'Only letters are allowed.' : '' });
  };
  const handleSpeciesChange = (text: string) => {
    const validText = text.replace(/[^a-zA-Z\s]/g, '');
    const formatted = validText.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    setFormData({ ...formData, species: formatted });
    setFormErrors({ ...formErrors, species: /[^a-zA-Z\s]/.test(text) ? 'Only letters are allowed.' : '' });
  };
  const handleBreedChange = (text: string) => {
    const validText = text.replace(/[^a-zA-Z\s]/g, '');
    const formatted = validText.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    setFormData({ ...formData, breed: formatted });
    setFormErrors({ ...formErrors, breed: /[^a-zA-Z\s]/.test(text) ? 'Only letters are allowed.' : '' });
  };
  const handleColorChange = (text: string) => {
    const validText = text.replace(/[^a-zA-Z\s]/g, '');
    const formatted = validText.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    setFormData({ ...formData, color: formatted });
    setFormErrors({ ...formErrors, color: /[^a-zA-Z\s]/.test(text) ? 'Only letters are allowed.' : '' });
  };
  
  // 🔥 UPDATED: Age validation is now relaxed to allow text (e.g. "2 months")
  const handleAgeChange = (text: string) => {
    setFormData({ ...formData, age: text });
    setFormErrors({ ...formErrors, age: '' }); 
  };

  const handleWeightChange = (text: string) => {
    const validChars = text.replace(/[^0-9.]/g, '');
    setFormData({ ...formData, weight: validChars });
    setFormErrors({ ...formErrors, weight: /[^0-9.]/.test(text) ? 'Only numbers and decimal point allowed.' : '' });
  };

  const handleEditNameChange = (text: string) => {
    const validText = text.replace(/[^a-zA-Z\s]/g, '');
    const formatted = validText.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    setEditFormData({ ...editFormData, name: formatted });
    setEditFormErrors({ ...editFormErrors, name: /[^a-zA-Z\s]/.test(text) ? 'Only letters are allowed.' : '' });
  };
  const handleEditSpeciesChange = (text: string) => {
    const validText = text.replace(/[^a-zA-Z\s]/g, '');
    const formatted = validText.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    setEditFormData({ ...editFormData, species: formatted });
    setEditFormErrors({ ...editFormErrors, species: /[^a-zA-Z\s]/.test(text) ? 'Only letters are allowed.' : '' });
  };
  const handleEditBreedChange = (text: string) => {
    const validText = text.replace(/[^a-zA-Z\s]/g, '');
    const formatted = validText.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    setEditFormData({ ...editFormData, breed: formatted });
    setEditFormErrors({ ...editFormErrors, breed: /[^a-zA-Z\s]/.test(text) ? 'Only letters are allowed.' : '' });
  };
  const handleEditColorChange = (text: string) => {
    const validText = text.replace(/[^a-zA-Z\s]/g, '');
    const formatted = validText.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    setEditFormData({ ...editFormData, color: formatted });
    setEditFormErrors({ ...editFormErrors, color: /[^a-zA-Z\s]/.test(text) ? 'Only letters are allowed.' : '' });
  };
  
  // 🔥 UPDATED: Edit Age allows text
  const handleEditAgeChange = (text: string) => {
    setEditFormData({ ...editFormData, age: text });
    setEditFormErrors({ ...editFormErrors, age: '' });
  };

  const handleEditWeightChange = (text: string) => {
    const validChars = text.replace(/[^0-9.]/g, '');
    setEditFormData({ ...editFormData, weight: validChars });
    setEditFormErrors({ ...editFormErrors, weight: /[^0-9.]/.test(text) ? 'Only numbers and decimal point allowed.' : '' });
  };

  const handleVaxNameChange = (text: string) => {
    const validText = text.replace(/[^a-zA-Z0-9\s-]/g, '');
    setVaxForm({ ...vaxForm, vaccine_name: validText });
    setVaxFormErrors({ 
        ...vaxFormErrors, 
        vaccine_name: /[^a-zA-Z0-9\s-]/.test(text) ? 'Only letters, numbers & hyphens allowed.' : '' 
    });
  };

  const handleVetNameChange = (text: string) => {
    const validText = text.replace(/[^a-zA-Z\s.]/g, '');
    setVaxForm({ ...vaxForm, veterinarian: validText });
    setVaxFormErrors({ 
        ...vaxFormErrors, 
        veterinarian: /[^a-zA-Z\s.]/.test(text) ? 'Only letters and dots allowed.' : '' 
    });
  };

  // ==========================
  //      DATABASE ACTIONS
  // ==========================

  const fetchOwnerDetails = async (ownerId: string): Promise<{ name: string, barangay: string }> => {
    if (!ownerId || typeof ownerId !== 'string') return { name: 'Invalid Owner ID', barangay: 'Unknown' };
    try {
      const profileRef = doc(db, 'user_profiles', ownerId);
      const profileDoc = await getDoc(profileRef); 
      if (profileDoc.exists()) {
        const data = profileDoc.data();
        const ownerName = `${data.firstName || ''} ${data.lastName || ''}`.trim();
        const fullAddress = data.address || '';
        
        let extractedBarangay = 'Unknown';
        if (fullAddress.includes(',')) {
            extractedBarangay = fullAddress.split(',')[0].trim();
        } else if (fullAddress) {
            extractedBarangay = fullAddress.trim();
        }

        return { name: ownerName || 'Unknown Owner', barangay: extractedBarangay };
      }
      return { name: 'Owner Not Found', barangay: 'Unknown' };
    } catch (error) {
      console.error('Error fetching owner details:', error);
      return { name: 'Error Fetching Owner', barangay: 'Unknown' };
    }
  };
    
  const fetchPets = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const petsRef = collection(db, 'pets');
      const isAdmin = profile?.role === 'admin';
      let q;
      if (isAdmin) {
        q = query(petsRef, orderBy('created_at', 'desc')); 
      } else {
        q = query(petsRef, where('owner_id', '==', user.uid), orderBy('created_at', 'desc'));
      }
      const snapshot = await getDocs(q);
      const petsData = snapshot.docs.map((doc) => ({ 
          id: doc.id, 
          // @ts-ignore 
          owner_id: doc.data().owner_id,
          ...doc.data() 
      })) as Pet[];
      setPets(petsData);

      if (isAdmin) {
        const uniqueOwnerIds = [...new Set(petsData.map(p => p.owner_id).filter(id => id))];
        const newOwnerDetailsMap = { ...ownerDetailsMap };
        
        const fetchPromises = uniqueOwnerIds.map(async (ownerId) => {
          if (!newOwnerDetailsMap[ownerId]) {
            const details = await fetchOwnerDetails(ownerId);
            newOwnerDetailsMap[ownerId] = details;
          }
        });
        
        await Promise.all(fetchPromises);
        setOwnerDetailsMap(newOwnerDetailsMap);
      }
    } catch (error) { console.error(error); } finally { setLoading(false); }
  };

  const fetchVaccinations = async (petId: string) => {
    if (!user) return;
    try {
      const vaxRef = collection(db, 'vaccination_records');
      const isAdmin = profile?.role === 'admin';
      let q;
      if (isAdmin) {
        q = query(vaxRef, where('pet_id', '==', petId), orderBy('date_administered', 'desc'));
      } else {
        q = query(vaxRef, where('pet_id', '==', petId), where('user_id', '==', user.uid), orderBy('date_administered', 'desc'));
      }
      const snapshot = await getDocs(q);
      const vaxData = snapshot.docs.map((doc) => {
        const data = doc.data() as any;
        return {
          id: doc.id,
          pet_id: data.pet_id,
          user_id: data.user_id,
          vaccine_name: data.vaccine_name,
          veterinarian: data.veterinarian || null,
          date_administered: data.date_administered.toDate(),
          next_due_date: data.next_due_date ? data.next_due_date.toDate() : null,
          vax_card_url: data.vax_card_url || null, 
        } as VaccinationRecord;
      });
      setVaccinations(vaxData);
    } catch (error: any) { console.error(error); }
  };

  useEffect(() => { fetchPets(); }, [user, profile]);

  const handleAddPet = async () => {
    if (profile?.role === 'admin') { Alert.alert('Permission Denied', 'Admins are not allowed to add pets.'); return; }
    if (!formData.name || !formData.species) { Alert.alert('Error', 'Please fill in at least pet name and species'); return; }
    if (formErrors.name || formErrors.species || formErrors.breed || formErrors.color || formErrors.age || formErrors.weight) { Alert.alert('Error', 'Please fix the validation errors.'); return; }

    setUploading(true);
    try {
      let imageUrl = null;
      if (image) {
        imageUrl = await uploadToCloudinary(image);
        if (!imageUrl) { setUploading(false); return; }
      }
      await addDoc(collection(db, 'pets'), {
        owner_id: user!.uid,
        name: formData.name,
        species: formData.species,
        breed: formData.breed || null,
        color: formData.color || null, 
        // 🔥 UPDATED: Saving age as string (no parseInt)
        age: formData.age || null,
        gender: formData.gender,
        weight: formData.weight ? parseFloat(formData.weight) : null,
        image_url: imageUrl,
        notes: formData.notes || null,
        created_at: serverTimestamp(),
      });
      Alert.alert('Success', 'Pet added successfully!');
      setModalVisible(false);
      resetForm();
      fetchPets();
    } catch (error: any) { Alert.alert('Error', error.message || 'Failed to add pet'); } finally { setUploading(false); }
  };

  const handleSaveEdit = async () => {
    if (!editingPet || !user) return;
    if (editingPet.owner_id !== user.uid) { Alert.alert('Permission Denied', 'Only the pet owner can edit this pet.'); return; }
    if (!editFormData.name || !editFormData.species) { Alert.alert('Error', 'Name and Species are required.'); return; }
    if (editFormErrors.name || editFormErrors.species || editFormErrors.breed || editFormErrors.color || editFormErrors.age || editFormErrors.weight) { Alert.alert('Error', 'Please fix validation errors.'); return; }

    setUploading(true);
    try {
      let imageUrl = null;
      if (editImage) {
        imageUrl = await uploadToCloudinary(editImage);
        if (!imageUrl && editImage.startsWith('file')) { setUploading(false); return; }
        if (!imageUrl) imageUrl = editingPet.image_url;
      }
      const petRef = doc(db, 'pets', editingPet.id);
      await updateDoc(petRef, {
        name: editFormData.name,
        species: editFormData.species,
        breed: editFormData.breed || null,
        color: editFormData.color || null, 
        // 🔥 UPDATED: Updating age as string (no parseInt)
        age: editFormData.age || null,
        gender: editFormData.gender,
        weight: editFormData.weight ? parseFloat(editFormData.weight) : null,
        image_url: imageUrl,
        notes: editFormData.notes || null,
      });
      Alert.alert('Success', 'Pet info updated!');
      setEditModalVisible(false);
      fetchPets();
      if (selectedPet && selectedPet.id === editingPet.id) {
        // @ts-ignore
        setSelectedPet({ ...selectedPet, ...editFormData, image_url: imageUrl });
      }
    } catch (error: any) { Alert.alert('Error', error.message || 'Failed to update pet info'); } finally { setUploading(false); }
  };

  const handleAddVaccination = async () => {
    if (!selectedPet || !user || selectedPet.owner_id !== user.uid) { Alert.alert('Permission Denied', 'Only the pet owner can add vaccination records.'); return; }
    if (!vaxForm.vaccine_name || !vaxForm.date_administered) { Alert.alert('Error', 'Missing fields'); return; }
    if (vaxFormErrors.vaccine_name || vaxFormErrors.veterinarian) { Alert.alert('Error', 'Please fix validation errors.'); return; }

    setUploading(true); 
    try {
      let vaxCardUrl = null;
      if (vaxImage) {
        vaxCardUrl = await uploadToCloudinary(vaxImage);
        if (!vaxCardUrl) { Alert.alert("Error", "Failed to upload vaccination card image."); setUploading(false); return; }
      }
      await addDoc(collection(db, 'vaccination_records'), {
        pet_id: selectedPet.id,
        user_id: user!.uid,
        vaccine_name: vaxForm.vaccine_name,
        date_administered: new Date(vaxForm.date_administered),
        next_due_date: vaxForm.next_due_date ? new Date(vaxForm.next_due_date) : null,
        veterinarian: vaxForm.veterinarian || null,
        vax_card_url: vaxCardUrl, 
        created_at: serverTimestamp(),
      });
      Alert.alert('Success', 'Vaccination record added!');
      setVaxModalVisible(false);
      setVaxImage(null); 
      setVaxFormErrors({ vaccine_name: '', veterinarian: '' }); 
      fetchVaccinations(selectedPet.id);
    } catch (error: any) { Alert.alert('Error', error.message); } finally { setUploading(false); }
  };

  const openEditVaxModal = (vax: VaccinationRecord) => {
    if (!user || vax.user_id !== user.uid) { Alert.alert('Permission Denied', 'Only the user who added this record can edit it.'); return; }
    setEditingVax(vax);
    setEditVaxImage(vax.vax_card_url || null);
     
    setEditVaxForm({
      vaccine_name: vax.vaccine_name,
      date_administered: vax.date_administered ? new Date(vax.date_administered).toISOString().split("T")[0] : "",
      next_due_date: vax.next_due_date ? new Date(vax.next_due_date).toISOString().split("T")[0] : "",
      veterinarian: vax.veterinarian || "",
    });
    setEditVaxModalVisible(true);
  };

  const handleSaveVaxEdit = async () => {
    if (!editingVax || !user) return;
    if (editingVax.user_id !== user.uid) { Alert.alert('Permission Denied', 'You are not authorized to edit this record.'); return; }
    if (!editVaxForm.vaccine_name || !editVaxForm.date_administered) { Alert.alert('Error', 'Missing fields'); return; }
     
    setUploading(true);
    try {
      let finalVaxUrl = editingVax.vax_card_url;
      if (!editVaxImage) {
        finalVaxUrl = null;
      } else if (editVaxImage && !editVaxImage.startsWith('http')) {
        finalVaxUrl = await uploadToCloudinary(editVaxImage);
      }

      const vaxRef = doc(db, 'vaccination_records', editingVax.id);
      await updateDoc(vaxRef, {
        vaccine_name: editVaxForm.vaccine_name,
        date_administered: new Date(editVaxForm.date_administered),
        next_due_date: editVaxForm.next_due_date ? new Date(editVaxForm.next_due_date) : null,
        veterinarian: editVaxForm.veterinarian || null,
        vax_card_url: finalVaxUrl,
      });

      Alert.alert('Success', 'Vaccination record updated!');
      setEditVaxModalVisible(false);
      setEditingVax(null);
      fetchVaccinations(editingVax.pet_id);
    } catch (error: any) { 
        Alert.alert("Error", error.message || "Failed to update vaccination"); 
    } finally {
        setUploading(false);
    }
  };

  const handleDeleteVaccination = async (vax: VaccinationRecord) => {
    Alert.alert("Delete Record", "Are you sure you want to delete this vaccination record?", [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: async () => {
            try {
                await deleteDoc(doc(db, 'vaccination_records', vax.id));
                Alert.alert("Deleted", "Record removed.");
                fetchVaccinations(vax.pet_id);
            } catch (e: any) {
                Alert.alert("Error", e.message);
            }
        }}
    ]);
  };

  // --- UTILS ---
  const openEditModal = (pet: Pet) => {
    if (pet.owner_id !== user?.uid) { Alert.alert('Permission Denied', 'Only the pet owner can edit this pet.'); return; }
    setEditingPet(pet);
    setEditFormData({ 
      name: pet.name, species: pet.species, breed: pet.breed || '', color: pet.color || '', age: pet.age ? pet.age.toString() : '', gender: pet.gender || 'Male', weight: pet.weight ? pet.weight.toString() : '', notes: pet.notes || '',
    });
    // @ts-ignore
    setEditImage(pet.image_url || null);
    setEditFormErrors({ name: '', species: '', breed: '', color: '', age: '', weight: '' });
    setEditModalVisible(true);
  };
  
  const resetForm = () => {
    setFormData({ name: '', species: '', breed: '', color: '', age: '', gender: 'Male', weight: '', notes: '' });
    setImage(null);
    setFormErrors({ name: '', species: '', breed: '', color: '', age: '', weight: '' });
    setIsCustomSpecies(false); 
    setShowSpeciesDropdown(false); // 🔥 Reset dropdown
  };
  
  const handlePetPress = (pet: Pet) => {
    setSelectedPet(pet);
    setOpenMenuPetId(null); 
    setOpenVaxMenuId(null); 
    fetchVaccinations(pet.id); 
  };
  
  const closePetModal = () => {
    setModalVisible(false);
    resetForm();
  };
  
  const closeVaxModal = () => {
    setVaxModalVisible(false);
    setVaxImage(null); 
    setVaxFormErrors({ vaccine_name: '', veterinarian: '' }); 
  };
  
  const handleDeletePet = async (pet: Pet) => {
    Alert.alert("Delete Pet", `Delete ${pet.name}?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => { 
        try { 
          const user = auth.currentUser; 
          if (!user) return; 
          
          if (pet.owner_id !== user.uid) { Alert.alert("Permission Denied", "You are not authorized to delete this pet."); return; }

          const vaxRef = collection(db, 'vaccination_records'); 
          const vaxQuery = query(vaxRef, where('pet_id', '==', pet.id)); 
          const vaxSnapshot = await getDocs(vaxQuery); 
          const deleteVaccinations = vaxSnapshot.docs.map((doc) => deleteDoc(doc.ref)); 
          await Promise.all(deleteVaccinations); 
          await deleteDoc(doc(db, 'pets', pet.id)); 
          Alert.alert("Deleted", "Pet deleted."); 
          fetchPets(); 
          if (selectedPet?.id === pet.id) setSelectedPet(null); 
        } catch (e: any) { Alert.alert("Error", e.message); } 
      } } 
    ]); 
  };

  const filteredPets = useMemo(() => {
    const isAdmin = profile?.role === 'admin';
    let currentPets = pets;

    if (isAdmin && selectedBarangay) {
      currentPets = currentPets.filter(pet => {
        const details = ownerDetailsMap[pet.owner_id];
        const petBarangay = details?.barangay || 'Unknown'; 
        return petBarangay.toLowerCase().trim() === selectedBarangay.toLowerCase().trim();
      });
    }

    if (!searchTerm) return currentPets;
      
    const lowerCaseSearch = searchTerm.toLowerCase();
    return currentPets.filter(pet => {
      if (pet.name && pet.name.toLowerCase().includes(lowerCaseSearch)) return true;
      if (pet.species && pet.species.toLowerCase().includes(lowerCaseSearch)) return true;
      if (pet.breed && pet.breed.toLowerCase().includes(lowerCaseSearch)) return true;
      
      if (isAdmin) {
        const details = ownerDetailsMap[pet.owner_id];
        const ownerName = details?.name || '';
        if (ownerName.toLowerCase().includes(lowerCaseSearch)) return true;
      }
      return false;
    });
  }, [pets, searchTerm, ownerDetailsMap, profile, selectedBarangay]);


  // --- RENDER SELECTED PET ---
  if (selectedPet) { 
    const isOwner = selectedPet.owner_id === user?.uid;
    const isAdmin = profile?.role === 'admin';
    const canModify = isOwner; 
      
    const latestVaxRecordWithImage = vaccinations.find(v => v.vax_card_url);
    const previousVaxRecordsWithImage = vaccinations.filter(v => v.vax_card_url && v.id !== latestVaxRecordWithImage?.id);

    return ( 
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
              <TouchableOpacity onPress={() => setSelectedPet(null)} style={styles.iconButton}>
                <X size={24} color="#ffffff" />
              </TouchableOpacity>
          </View>
          <View style={styles.headerCenter}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {/* @ts-ignore */}
                {selectedPet.image_url ? (
                /* @ts-ignore */
                <Image source={{ uri: selectedPet.image_url }} style={{ width: 30, height: 30, borderRadius: 15, marginRight: 8, borderWidth: 1, borderColor: 'white' }} />
                ) : null}
                <Text style={styles.headerTitle}>{selectedPet.name}</Text>
              </View>
          </View>
          <View style={styles.headerRight} />
        </View>

        <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 200 }}>
          <View style={styles.detailCard}>
            <View style={styles.detailRow}><Text style={styles.detailLabel}>Species:</Text><Text style={styles.detailValue}>{selectedPet.species}</Text></View>
            {selectedPet.breed ? (<View style={styles.detailRow}><Text style={styles.detailLabel}>Breed:</Text><Text style={styles.detailValue}>{selectedPet.breed}</Text></View>) : null}
            {selectedPet.color ? (<View style={styles.detailRow}><Text style={styles.detailLabel}>Color:</Text><Text style={styles.detailValue}>{selectedPet.color}</Text></View>) : null}
            {/* 🔥 UPDATED: Removed hardcoded "years" suffix since input is now text */}
            {selectedPet.age ? (<View style={styles.detailRow}><Text style={styles.detailLabel}>Age:</Text><Text style={styles.detailValue}>{selectedPet.age}</Text></View>) : null}
            <View style={styles.detailRow}><Text style={styles.detailLabel}>Gender:</Text><Text style={styles.detailValue}>{selectedPet.gender || 'Not specified'}</Text></View>
            {selectedPet.weight ? (<View style={styles.detailRow}><Text style={styles.detailLabel}>Weight:</Text><Text style={styles.detailValue}>{selectedPet.weight} kg</Text></View>) : null}
            {selectedPet.notes ? (<View style={styles.detailRow}><Text style={styles.detailLabel}>Notes:</Text><Text style={styles.detailValue}>{selectedPet.notes}</Text></View>) : null}
            
            {isAdmin && selectedPet.owner_id ? (
              <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
                <Text style={styles.detailLabel}>Owner:</Text>
                <Text style={styles.detailValue}>{ownerDetailsMap[selectedPet.owner_id]?.name || selectedPet.owner_id}</Text>
              </View>
            ) : null}
          </View>
          
          {!isAdmin && (
            <TouchableOpacity 
              style={[styles.submitButton, { marginBottom: 10 }]} 
              onPress={() => setVaxModalVisible(true)}
            >
              <Text style={styles.submitButtonText}>Add Vaccination</Text>
            </TouchableOpacity>
          )}

          {latestVaxRecordWithImage && latestVaxRecordWithImage.vax_card_url && (
            <View style={{ marginBottom: 20 }}>
                <Text style={styles.sectionTitleSmall}>Current Vaccination Card</Text>
                <TouchableOpacity 
                    style={styles.vaxCardPreview} 
                    onPress={() => setViewVaxImage(latestVaxRecordWithImage.vax_card_url!)}
                >
                    <Image source={{ uri: latestVaxRecordWithImage.vax_card_url }} style={styles.vaxCardImage} />
                    <View style={styles.vaxCardOverlay}>
                        <ImageIcon color="#fff" size={24} />
                        <Text style={styles.vaxCardText}>View Card</Text>
                    </View>
                </TouchableOpacity>

                {previousVaxRecordsWithImage.length > 0 && (
                    <TouchableOpacity 
                        style={styles.historyButton} 
                        onPress={() => setShowVaxHistory(true)}
                    >
                        <History size={20} color="#0745a7" />
                        <Text style={styles.historyButtonText}>Previous Vax Cards ({previousVaxRecordsWithImage.length})</Text>
                    </TouchableOpacity>
                )}
            </View>
          )}
          
          <View style={styles.sectionHeader}><Syringe size={20} color="#0745a7" /><Text style={styles.sectionTitle}>Vaccination History</Text></View>
          {vaccinations.length === 0 ? (
            <View style={styles.emptyContainer}><Text style={styles.emptyText}>No vaccination records yet</Text></View>
          ) : (
            vaccinations.map((vax) => {
                const isMenuOpen = openVaxMenuId === vax.id;
  
                return (
                  <View key={vax.id} style={[styles.vaccineCard, { zIndex: isMenuOpen ? 1000 : 1 }]}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.vaccineName}>{vax.vaccine_name}</Text>
                        {vax.date_administered && <Text style={styles.vaccineDate}>Administered: {new Date(vax.date_administered).toLocaleDateString()}</Text>}
                        {vax.next_due_date && <Text style={styles.vaccineDue}>Next due: {new Date(vax.next_due_date).toLocaleDateString()}</Text>}
                        {vax.veterinarian && <Text style={styles.vaccineVet}>By: {vax.veterinarian}</Text>}
                      </View>
                      
                      {vax.user_id === user?.uid && !isAdmin && (
                        <View style={styles.menuWrapper}>
                            <TouchableOpacity 
                            onPress={() => setOpenVaxMenuId(isMenuOpen ? null : vax.id)} 
                            style={styles.menuIconButton}
                            hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                            >
                            <MoreVertical size={24} color="#6c757d" />
                            </TouchableOpacity>

                            {isMenuOpen && (
                            <View style={styles.dropdownMenu}>
                                <TouchableOpacity 
                                style={styles.dropdownItem} 
                                onPress={() => { setOpenVaxMenuId(null); openEditVaxModal(vax); }}
                                >
                                <Pencil size={16} color="#333" />
                                <Text style={styles.dropdownText}>Edit</Text>
                                </TouchableOpacity>
                                <View style={styles.dropdownDivider} />
                                <TouchableOpacity 
                                style={styles.dropdownItem} 
                                onPress={() => { setOpenVaxMenuId(null); handleDeleteVaccination(vax); }}
                                >
                                <Trash2 size={16} color="#dc3545" />
                                <Text style={[styles.dropdownText, { color: '#dc3545' }]}>Delete</Text>
                                </TouchableOpacity>
                            </View>
                            )}
                        </View>
                      )}
                    </View>
                  </View>
                );
            })
          )}
        </ScrollView>

        {/* --- MODALS --- */}
        {canModify && (
        <>
            {/* 🔥 WRAPPED WITH KeyboardAvoidingView */}
            <Modal animationType="slide" transparent={true} visible={editVaxModalVisible} onRequestClose={() => setEditVaxModalVisible(false)} >
                <KeyboardAvoidingView 
                  style={styles.modalContainer}
                  behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                >
                    <View style={styles.modalContent}>
                    <View style={styles.modalHeader}><Text style={styles.modalTitle}>Edit Vaccination</Text><TouchableOpacity onPress={() => setEditVaxModalVisible(false)}><X size={24} color="#495057" /></TouchableOpacity></View>
                    <ScrollView style={styles.modalForm}>
                        <View style={styles.inputContainer}>
                            <Text style={styles.label}>Vaccine Name *</Text>
                            <TextInput 
                                style={styles.input} 
                                placeholder="e.g., Rabies" 
                                placeholderTextColor="#6c757d" 
                                value={editVaxForm.vaccine_name} 
                                onChangeText={(text) => setEditVaxForm({ ...editVaxForm, vaccine_name: text })} 
                            />
                        </View>
                        <View style={styles.inputContainer}>
                            <Text style={styles.label}>Date Administered *</Text>
                            <TextInput 
                                style={styles.input} 
                                placeholder="YYYY-MM-DD" 
                                placeholderTextColor="#6c757d" 
                                value={editVaxForm.date_administered} 
                                onChangeText={(text) => setEditVaxForm({ ...editVaxForm, date_administered: text })} 
                            />
                        </View>
                        <View style={styles.inputContainer}>
                            <Text style={styles.label}>Next Due Date</Text>
                            <TextInput 
                                style={styles.input} 
                                placeholder="YYYY-MM-DD" 
                                placeholderTextColor="#6c757d" 
                                value={editVaxForm.next_due_date} 
                                onChangeText={(text) => setEditVaxForm({ ...editVaxForm, next_due_date: text })} 
                            />
                        </View>
                        <View style={styles.inputContainer}>
                            <Text style={styles.label}>Veterinarian</Text>
                            <TextInput 
                                style={styles.input} 
                                placeholder="Enter vet name" 
                                placeholderTextColor="#6c757d" 
                                value={editVaxForm.veterinarian} 
                                onChangeText={(text) => { const valid = text.replace(/[^a-zA-Z\s.]/g, ''); setEditVaxForm({ ...editVaxForm, veterinarian: valid }); }} 
                            />
                        </View>
                        
                         <View style={styles.inputContainer}>
                          <Text style={styles.label}>Vaccination Card Image</Text>
                          <View style={{ alignItems: 'flex-start' }}>
                            {editVaxImage ? (
                              <View style={styles.vaxImageSelectedContainer}>
                                <Image source={{ uri: editVaxImage }} style={styles.vaxImagePreview} />
                                <TouchableOpacity style={styles.removeImageButton} onPress={() => setEditVaxImage(null)}>
                                  <X size={16} color="#fff" />
                                </TouchableOpacity>
                              </View>
                            ) : (
                              <View style={styles.imageSelectionRow}>
                                <TouchableOpacity onPress={pickEditVaxImage} style={styles.selectionButton}>
                                  <ImageIcon size={24} color="#0745a7" />
                                  <Text style={styles.selectionButtonText}>Gallery</Text>
                                </TouchableOpacity>

                                <TouchableOpacity onPress={takeEditVaxPhoto} style={styles.selectionButton}>
                                  <Camera size={24} color="#0745a7" />
                                  <Text style={styles.selectionButtonText}>Camera</Text>
                                </TouchableOpacity>
                              </View>
                            )}
                          </View>
                        </View>

                        <TouchableOpacity style={styles.submitButton} onPress={handleSaveVaxEdit}><Text style={styles.submitButtonText}>Save Changes</Text></TouchableOpacity>
                    </ScrollView>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
            
            {/* 🔥 WRAPPED WITH KeyboardAvoidingView */}
            <Modal animationType="slide" transparent={true} visible={vaxModalVisible} onRequestClose={closeVaxModal} >
                <KeyboardAvoidingView 
                  style={styles.modalContainer}
                  behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                >
                    <View style={styles.modalContent}>
                    <View style={styles.modalHeader}><Text style={styles.modalTitle}>Add Vaccination</Text><TouchableOpacity onPress={closeVaxModal}><X size={24} color="#495057" /></TouchableOpacity></View>
                    <ScrollView style={styles.modalForm}>
                        <View style={styles.inputContainer}>
                            <Text style={styles.label}>Vaccine Name *</Text>
                            <TextInput 
                                style={styles.input} 
                                placeholder="e.g., Rabies" 
                                placeholderTextColor="#6c757d" 
                                value={vaxForm.vaccine_name} 
                                onChangeText={handleVaxNameChange} 
                            />
                            {vaxFormErrors.vaccine_name ? <Text style={styles.errorText}>{vaxFormErrors.vaccine_name}</Text> : null}
                        </View>
                        <View style={styles.inputContainer}><Text style={styles.label}>Date Administered *</Text><TouchableOpacity style={styles.input} onPress={() => setShowDateAdminPicker(true)}><Text>{vaxForm.date_administered || 'Select date'}</Text></TouchableOpacity></View>
                        <View style={styles.inputContainer}><Text style={styles.label}>Next Due Date</Text><TouchableOpacity style={styles.input} onPress={() => setShowNextDuePicker(true)}><Text>{vaxForm.next_due_date || 'Select date'}</Text></TouchableOpacity></View>
                        <View style={styles.inputContainer}>
                            <Text style={styles.label}>Veterinarian</Text>
                            <TextInput 
                                style={styles.input} 
                                placeholder="Vet name" 
                                placeholderTextColor="#6c757d" 
                                value={vaxForm.veterinarian} 
                                onChangeText={handleVetNameChange} 
                            />
                            {vaxFormErrors.veterinarian ? <Text style={styles.errorText}>{vaxFormErrors.veterinarian}</Text> : null}
                        </View>
                        
                        <View style={styles.inputContainer}>
                          <Text style={styles.label}>Vaccination Card Image</Text>
                          <View style={{ alignItems: 'flex-start' }}>
                            {vaxImage ? (
                              <View style={styles.vaxImageSelectedContainer}>
                                <Image source={{ uri:vaxImage }} style={styles.vaxImagePreview} />
                                <TouchableOpacity style={styles.removeImageButton} onPress={() => setVaxImage(null)}>
                                  <X size={16} color="#fff" />
                                </TouchableOpacity>
                              </View>
                            ) : (
                              <View style={styles.imageSelectionRow}>
                                <TouchableOpacity onPress={pickVaxImage} style={styles.selectionButton}>
                                  <ImageIcon size={24} color="#0745a7" />
                                  <Text style={styles.selectionButtonText}>Gallery</Text>
                                </TouchableOpacity>

                                <TouchableOpacity onPress={takeVaxPhoto} style={styles.selectionButton}>
                                  <Camera size={24} color="#0745a7" />
                                  <Text style={styles.selectionButtonText}>Camera</Text>
                                </TouchableOpacity>
                              </View>
                            )}
                          </View>
                        </View>

                        <TouchableOpacity style={styles.submitButton} onPress={handleAddVaccination} disabled={uploading}>{uploading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitButtonText}>Add Vaccination</Text>}</TouchableOpacity>
                    </ScrollView>
                    {showDateAdminPicker && (<DateTimePicker value={vaxForm.date_administered ? new Date(vaxForm.date_administered) : new Date()} mode="date" display="calendar" onChange={(event, selectedDate) => { setShowDateAdminPicker(false); if (selectedDate) { setVaxForm({ ...vaxForm, date_administered: selectedDate.toISOString().split('T')[0], }); } }} />)}
                    {showNextDuePicker && (<DateTimePicker value={vaxForm.next_due_date ? new Date(vaxForm.next_due_date) : new Date()} mode="date" display="calendar" onChange={(event, selectedDate) => { setShowNextDuePicker(false); if (selectedDate) { setVaxForm({ ...vaxForm, next_due_date: selectedDate.toISOString().split('T')[0], }); } }} />)}
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </>
        )}

        <Modal animationType="fade" transparent={true} visible={!!viewVaxImage} onRequestClose={() => setViewVaxImage(null)}>
            <View style={styles.fullImageModal}>
                <TouchableOpacity style={styles.closeFullImage} onPress={() => setViewVaxImage(null)}>
                    <X size={30} color="#fff" />
                </TouchableOpacity>
                {viewVaxImage && <Image source={{ uri: viewVaxImage }} style={styles.fullImage} resizeMode="contain" />}
            </View>
        </Modal>

        <Modal animationType="slide" transparent={true} visible={showVaxHistory} onRequestClose={() => setShowVaxHistory(false)}>
            <View style={styles.modalContainer}>
                <View style={styles.modalContent}>
                    <View style={styles.modalHeader}><Text style={styles.modalTitle}>Previous Vaccination Cards</Text><TouchableOpacity onPress={() => setShowVaxHistory(false)}><X size={24} color="#495057" /></TouchableOpacity></View>
                    <ScrollView style={styles.modalForm}>
                        {previousVaxRecordsWithImage.map((rec) => (
                            <View key={rec.id} style={styles.historyCardItem}>
                                <TouchableOpacity onPress={() => { setShowVaxHistory(false); setViewVaxImage(rec.vax_card_url || null); }}>
                                    <Image source={{ uri: rec.vax_card_url || undefined }} style={styles.historyImage} />
                                </TouchableOpacity>
                                <View style={{ flex: 1, marginLeft: 12 }}>
                                    <Text style={styles.historyDate}>Updated: {new Date(rec.date_administered).toLocaleDateString()}</Text>
                                    <Text style={styles.historyVaccine}>{rec.vaccine_name}</Text>
                                </View>
                            </View>
                        ))}
                    </ScrollView>
                </View>
            </View>
        </Modal>
      </View>
    );
  }

  // --- MAIN RENDER --- 
  const isAdmin = profile?.role === 'admin';
  const isOwner = !isAdmin;

  return ( 
    <View style={styles.container}> 
      <View style={styles.header}> 
        {isSearchActive ? (
          <View style={styles.searchBarContainer}>
            {/* Search Input */}
            <TextInput 
              style={styles.searchInput} 
              placeholder={isAdmin && !selectedBarangay ? "Search Barangay..." : "Search pets..."} 
              placeholderTextColor="#cccccc" 
              value={searchTerm} 
              onChangeText={setSearchTerm} 
              autoFocus={true} 
            />
            <TouchableOpacity onPress={() => { setIsSearchActive(false); setSearchTerm(''); }} style={styles.searchIcon}>
              <X size={24} color="#ffffff" />
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Left Side - Title & Subtitle */}
            <View style={styles.headerTextContainer}>
              {isAdmin && selectedBarangay ? (
                // If a specific Barangay is selected:
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <TouchableOpacity onPress={() => setSelectedBarangay(null)}>
                      <ChevronLeft size={28} color="#ffffff" />
                    </TouchableOpacity>
                    <View>
                      {/* UPDATED: Title is Barangay Name, Subtitle is Binan, Laguna */}
                      <Text style={styles.headerTitle}>{selectedBarangay}</Text>
                      <Text style={styles.headerSubtitle}>Biñan, Laguna</Text>
                    </View>
                </View>
              ) : (
                // Default View: Aligned Left
                <View>
                  <Text style={styles.headerTitle}>
                    {isAdmin ? 'List of all Pets in Biñan' : 'My Pets'}
                  </Text>
                  <Text style={styles.headerSubtitle}>
                    {isAdmin ? 'Verified Record Management' : 'Manage profiles'}
                  </Text>
                </View>
              )}
            </View>

            {/* Right Side - Search Button */}
            <View style={styles.headerRight}>
               <TouchableOpacity onPress={() => setIsSearchActive(true)} style={styles.iconButton}>
                  <Search size={24} color="#ffffff" />
               </TouchableOpacity>
            </View>
          </>
        )}
      </View> 
       
      <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 100 }}> 
       
        {/* --- ADMIN VIEW: BARANGAY GRID --- */}
        {isAdmin && !selectedBarangay ? (
            <View>
              {searchTerm ? <Text style={styles.searchResultLabel}>Searching for "{searchTerm}"</Text> : null}

              <View style={styles.barangayGrid}>
                  {filteredBarangays.length > 0 ? (
                    filteredBarangays.map((brgy) => (
                        <TouchableOpacity 
                            key={brgy} 
                            style={styles.barangayCard}
                            onPress={() => {
                              setSelectedBarangay(brgy);
                              setSearchTerm(''); 
                              setIsSearchActive(false);
                            }}
                        >
                            <MapPin size={24} color="#0745a7" style={{ marginBottom: 8 }} />
                            <Text style={styles.barangayText}>{brgy}</Text>
                            <Text style={styles.barangayCount}>View List</Text>
                        </TouchableOpacity>
                    ))
                  ) : (
                    <View style={{ width: '100%', alignItems: 'center', marginTop: 20 }}>
                      <Text style={{ color: '#666' }}>No Barangay found matching "{searchTerm}"</Text>
                    </View>
                  )}
              </View>
            </View>
        ) : (
            // --- PET LIST (Owner View OR Admin Filtered View) ---
            <>
                {loading ? (<View style={styles.loadingContainer}><ActivityIndicator size="large" color="#0745a7" /><Text style={styles.loadingText}>Loading pets...</Text></View>) : filteredPets.length === 0 && !searchTerm ? ( 
                <View style={styles.emptyContainer}>
                    <PawPrint size={64} color="#6c757d" />
                    <Text style={styles.emptyText}>No pets found</Text>
                    {isAdmin && <Text style={styles.emptySubtext}>in {selectedBarangay}</Text>}
                    {!isAdmin && <Text style={styles.emptySubtext}>Add your first pet</Text>}
                </View> 
                ) : filteredPets.length === 0 && searchTerm ? (
                <View style={styles.emptyContainer}><Search size={64} color="#6c757d" /><Text style={styles.emptyText}>No results</Text></View> 
                ) : ( 
                filteredPets.map((pet) => {
                    const canModify = pet.owner_id === user?.uid;
                    const isMenuOpen = openMenuPetId === pet.id;
                    const details = ownerDetailsMap[pet.owner_id];
                      
                    return (
                    <View key={pet.id} style={[styles.petCard, { zIndex: isMenuOpen ? 1000 : 1 }]}> 
                        <TouchableOpacity 
                        style={styles.petContentArea}
                        onPress={() => handlePetPress(pet)}
                        activeOpacity={0.7}
                        > 
                        <View style={styles.petIcon}> 
                            {/* @ts-ignore */} 
                            {pet.image_url ? (<Image source={{ uri: pet.image_url }} style={{ width: 60, height: 60, borderRadius: 30 }} />) : (<PawPrint size={32} color="#0745a7" />)} 
                        </View> 
                        <View style={styles.petInfo}> 
                            <Text style={styles.petName}>{pet.name}</Text> 
                            <Text style={styles.petDetails}>{pet.species} {pet.breed ? `• ${pet.breed}` : ''}</Text> 
                            {/* 🔥 UPDATED: Removed hardcoded "years old" suffix */}
                            {pet.age ? <Text style={styles.petAge}>{pet.age}</Text> : null} 
                            {isAdmin && (
                            <View>
                                <Text style={styles.petOwner}>Owner: {details?.name || 'Loading...'}</Text>
                                {!selectedBarangay && (
                                    <Text style={styles.petBarangay}>📍 {details?.barangay || 'Unknown'}</Text>
                                )}
                            </View>
                            )}
                        </View> 
                        </TouchableOpacity> 

                        {canModify ? (
                        <View style={styles.menuWrapper}>
                            <TouchableOpacity 
                            onPress={() => setOpenMenuPetId(isMenuOpen ? null : pet.id)}
                            style={styles.menuIconButton}
                            hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                            >
                            <MoreVertical size={24} color="#6c757d" />
                            </TouchableOpacity>

                            {isMenuOpen ? (
                            <View style={styles.dropdownMenu}>
                                <TouchableOpacity 
                                style={styles.dropdownItem} 
                                onPress={() => { setOpenMenuPetId(null); openEditModal(pet); }}
                                >
                                <Pencil size={16} color="#333" />
                                <Text style={styles.dropdownText}>Edit</Text>
                                </TouchableOpacity>
                                <View style={styles.dropdownDivider} />
                                <TouchableOpacity 
                                style={styles.dropdownItem} 
                                onPress={() => { setOpenMenuPetId(null); handleDeletePet(pet); }}
                                >
                                <Trash2 size={16} color="#dc3545" />
                                <Text style={[styles.dropdownText, { color: '#dc3545' }]}>Delete</Text>
                                </TouchableOpacity>
                            </View>
                            ) : null}
                        </View>
                        ) : null}
                    </View> 
                    );
                })
                )} 
            </>
        )}
      </ScrollView> 
       
      {!isAdmin && (
        <TouchableOpacity style={styles.fab} onPress={modalVisible ? closePetModal : () => setModalVisible(true)}>
          <Plus size={28} color="#ffffff" />
        </TouchableOpacity>
      )}
       
      {/* 🔥 WRAPPED WITH KeyboardAvoidingView */}
      {!isAdmin && (
      <Modal animationType="slide" transparent={true} visible={modalVisible} onRequestClose={closePetModal}>
        <KeyboardAvoidingView 
          style={styles.modalContainer} 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}><Text style={styles.modalTitle}>Add New Pet</Text><TouchableOpacity onPress={closePetModal}><X size={24} color="#495057" /></TouchableOpacity></View>
            <ScrollView style={styles.modalForm}>
              <View style={{ alignItems: 'center', marginBottom: 20 }}>
                {/* 🔥 ADDED: Label for profile picture */}
                <Text style={styles.label}>Add profile picture</Text>
                <TouchableOpacity onPress={() => pickImage(false)}>
                  {image ? (<Image source={{ uri: image }} style={{ width: 100, height: 100, borderRadius: 50 }} />) : (<View style={styles.placeholderImage}><Camera size={32} color="#0745a7" /><Text style={{ fontSize: 10, color: '#0745a7', marginTop: 4 }}>Add Photo</Text></View>)}
                </TouchableOpacity>
              </View>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Pet Name *</Text>
                <TextInput 
                    style={styles.input} 
                    placeholder="Enter pet name" 
                    placeholderTextColor="#6c757d" 
                    value={formData.name} 
                    onChangeText={handleNameChange} 
                />
                {formErrors.name ? <Text style={styles.errorText}>{formErrors.name}</Text> : null}
              </View>
              
              {/* 🔥 UPDATED: Species Selection Dropdown */}
              <View style={[styles.inputContainer, { zIndex: 100 }]}> 
                <Text style={styles.label}>Species *</Text>
                
                <TouchableOpacity 
                    style={styles.dropdownHeader} 
                    onPress={() => setShowSpeciesDropdown(!showSpeciesDropdown)}
                >
                    <Text style={styles.dropdownHeaderText}>
                        {isCustomSpecies ? '(Others) Please specify' : (formData.species || 'Select Species')}
                    </Text>
                    {showSpeciesDropdown ? <ChevronUp size={20} color="#495057" /> : <ChevronDown size={20} color="#495057" />}
                </TouchableOpacity>

                {showSpeciesDropdown && (
                    <View style={styles.dropdownList}>
                        {['Dog', 'Cat', '(Others) Please specify'].map((item) => (
                            <TouchableOpacity 
                                key={item} 
                                style={styles.dropdownItem}
                                onPress={() => {
                                    if (item === '(Others) Please specify') {
                                        setIsCustomSpecies(true);
                                        setFormData({ ...formData, species: '' });
                                    } else {
                                        setIsCustomSpecies(false);
                                        setFormData({ ...formData, species: item });
                                    }
                                    setShowSpeciesDropdown(false);
                                }}
                            >
                                <Text style={styles.dropdownItemText}>{item}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}

                {/* Conditional Input Field - Show only if "(Others) Please specify" is selected */}
                {isCustomSpecies && (
                    <TextInput
                        style={[styles.input, { marginTop: 10 }]}
                        placeholder="Type species (e.g. Bird, Hamster)"
                        placeholderTextColor="#6c757d"
                        value={formData.species}
                        onChangeText={handleSpeciesChange}
                    />
                )}
                {formErrors.species ? <Text style={styles.errorText}>{formErrors.species}</Text> : null}
              </View>
              
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Breed</Text>
                <TextInput 
                    style={styles.input} 
                    placeholder="Enter breed" 
                    placeholderTextColor="#6c757d" 
                    value={formData.breed} 
                    onChangeText={handleBreedChange} 
                />
                {formErrors.breed ? <Text style={styles.errorText}>{formErrors.breed}</Text> : null}
              </View>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Color</Text>
                <TextInput 
                    style={styles.input} 
                    placeholder="Enter color" 
                    placeholderTextColor="#6c757d" 
                    value={formData.color} 
                    onChangeText={handleColorChange} 
                />
                {formErrors.color ? <Text style={styles.errorText}>{formErrors.color}</Text> : null}
              </View>
              
              {/* 🔥 UPDATED: Age Field - Changed label, removed numeric keyboardType, and updated handler */}
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Age</Text>
                <TextInput 
                    style={styles.input} 
                    placeholder="e.g. 5 months or 2 years" 
                    placeholderTextColor="#6c757d" 
                    value={formData.age} 
                    onChangeText={handleAgeChange} 
                />
              </View>

              <View style={styles.inputContainer}><Text style={styles.label}>Gender</Text><View style={styles.genderContainer}>{['Male', 'Female'].map((g) => (<TouchableOpacity key={g} style={[styles.genderButton, formData.gender === g && styles.genderButtonActive]} onPress={() => setFormData({ ...formData, gender: g as 'Male' | 'Female' })}><Text style={[styles.genderText, formData.gender === g && styles.genderTextActive]}>{g}</Text></TouchableOpacity>))}</View></View>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Weight (kg)</Text>
                <TextInput 
                    style={styles.input} 
                    placeholder="Enter weight" 
                    placeholderTextColor="#6c757d" 
                    keyboardType="numeric" 
                    value={formData.weight} 
                    onChangeText={handleWeightChange} 
                />
                {formErrors.weight ? <Text style={styles.errorText}>{formErrors.weight}</Text> : null}
              </View>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Notes</Text>
                <TextInput 
                    style={[styles.input, styles.textArea]} 
                    placeholder="Additional notes" 
                    placeholderTextColor="#6c757d" 
                    value={formData.notes} 
                    onChangeText={(text) => setFormData({ ...formData, notes: text })} 
                    multiline 
                />
              </View>
              <TouchableOpacity style={styles.submitButton} onPress={handleAddPet} disabled={uploading}>{uploading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitButtonText}>Add Pet</Text>}</TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      )}
       
      {isOwner && (
      <Modal animationType="slide" transparent={true} visible={editModalVisible} onRequestClose={() => setEditModalVisible(false)}>
        {/* 🔥 WRAPPED WITH KeyboardAvoidingView */}
        <KeyboardAvoidingView 
          style={styles.modalContainer} 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}><Text style={styles.modalTitle}>Edit Pet Info</Text><TouchableOpacity onPress={() => setEditModalVisible(false)}><X size={24} color="#495057" /></TouchableOpacity></View>
            <ScrollView style={styles.modalForm}>
              <View style={{ alignItems: 'center', marginBottom: 20 }}>
                {/* 🔥 ADDED: Label for profile picture */}
                <Text style={styles.label}>Add profile picture</Text>
                <TouchableOpacity onPress={() => pickImage(true)}>
                  {editImage ? (<Image source={{ uri: editImage }} style={{ width: 100, height: 100, borderRadius: 50 }} />) : (<View style={styles.placeholderImage}><Camera size={32} color="#0745a7" /><Text style={{ fontSize: 10, color: '#0745a7', marginTop: 4 }}>Add Photo</Text></View>)}
                </TouchableOpacity>
              </View>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Pet Name *</Text>
                <TextInput 
                    style={styles.input} 
                    placeholder="Enter pet name" 
                    placeholderTextColor="#6c757d" 
                    value={editFormData.name} 
                    onChangeText={handleEditNameChange} 
                />
                {editFormErrors.name ? <Text style={styles.errorText}>{editFormErrors.name}</Text> : null}
              </View>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Species *</Text>
                <TextInput 
                    style={styles.input} 
                    placeholder="Enter species" 
                    placeholderTextColor="#6c757d" 
                    value={editFormData.species} 
                    onChangeText={handleEditSpeciesChange} 
                />
                {editFormErrors.species ? <Text style={styles.errorText}>{editFormErrors.species}</Text> : null}
              </View>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Breed</Text>
                <TextInput 
                    style={styles.input} 
                    placeholder="Enter breed" 
                    placeholderTextColor="#6c757d" 
                    value={editFormData.breed} 
                    onChangeText={handleEditBreedChange} 
                />
                {editFormErrors.breed ? <Text style={styles.errorText}>{editFormErrors.breed}</Text> : null}
              </View>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Color</Text>
                <TextInput 
                    style={styles.input} 
                    placeholder="Enter color" 
                    placeholderTextColor="#6c757d" 
                    value={editFormData.color} 
                    onChangeText={handleEditColorChange} 
                />
                {editFormErrors.color ? <Text style={styles.errorText}>{editFormErrors.color}</Text> : null}
              </View>
              
              {/* 🔥 UPDATED: Edit Age Field - Changed label, removed numeric keyboardType */}
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Age</Text>
                <TextInput 
                    style={styles.input} 
                    placeholder="e.g. 5 months or 2 years" 
                    placeholderTextColor="#6c757d" 
                    value={editFormData.age} 
                    onChangeText={handleEditAgeChange} 
                />
              </View>

              <View style={styles.inputContainer}><Text style={styles.label}>Gender</Text><View style={styles.genderContainer}>{['Male', 'Female'].map((g) => (<TouchableOpacity key={g} style={[styles.genderButton, editFormData.gender === g && styles.genderButtonActive]} onPress={() => setEditFormData({ ...formData, gender: g as 'Male' | 'Female' })}><Text style={[styles.genderText, editFormData.gender === g && styles.genderTextActive]}>{g}</Text></TouchableOpacity>))}</View></View>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Weight (kg)</Text>
                <TextInput 
                    style={styles.input} 
                    placeholder="Enter weight" 
                    placeholderTextColor="#6c757d" 
                    keyboardType="numeric" 
                    value={editFormData.weight} 
                    onChangeText={handleEditWeightChange} 
                />
                {editFormErrors.weight ? <Text style={styles.errorText}>{editFormErrors.weight}</Text> : null}
              </View>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Notes</Text>
                <TextInput 
                    style={[styles.input, styles.textArea]} 
                    placeholder="Additional notes" 
                    placeholderTextColor="#6c757d" 
                    value={editFormData.notes} 
                    onChangeText={(text) => setEditFormData({ ...editFormData, notes: text })} 
                    multiline 
                />
              </View>
              <TouchableOpacity style={styles.submitButton} onPress={handleSaveEdit} disabled={uploading}>{uploading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitButtonText}>Save Changes</Text>}</TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      )}
    </View> 
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  header: { 
    backgroundColor: '#0745a7', 
    paddingHorizontal: 20, 
    paddingTop: 60, 
    paddingBottom: 20,
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center' 
  },
   
  headerTextContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'flex-start', 
  },
  headerLeft: {
    width: 40,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center', 
    justifyContent: 'center',
  },
  headerRight: {
    paddingLeft: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
   
  headerTitle: { 
    fontSize: 22, 
    fontWeight: 'bold', 
    color: '#ffffff',
    textAlign: 'left', 
  },
  headerSubtitle: { 
    fontSize: 13, 
    color: '#e8f5e8', 
    marginTop: 2,
    textAlign: 'left', 
  },
   
  searchBarContainer: { 
    flex: 1, 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#3563b7', 
    borderRadius: 8, 
    paddingHorizontal: 10, 
    height: 40 
  },
  // Note: searchInput keeps white color because it's on blue background
  searchInput: { flex: 1, color: '#ffffff', fontSize: 16, padding: 0 },
  searchIcon: { padding: 5 }, 
  iconButton: { padding: 5 }, 
   
  content: { flex: 1, padding: 20 },
  loadingContainer: { padding: 40, alignItems: 'center' },
  loadingText: { fontSize: 16, color: '#6c757d', marginTop: 10 },
  emptyContainer: { padding: 40, alignItems: 'center' },
  emptyText: { fontSize: 18, fontWeight: '600', color: '#495057', marginTop: 16 },
  emptySubtext: { fontSize: 14, color: '#6c757d', marginTop: 4 },
  searchResultLabel: { fontSize: 14, color: '#6c757d', marginBottom: 10, fontStyle: 'italic' }, 

  barangayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingBottom: 40,
  },
  barangayCard: {
    width: '48%', 
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  barangayText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
    marginBottom: 4,
  },
  barangayCount: {
    fontSize: 12,
    color: '#0745a7',
    fontWeight: '500',
  },

  petCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  petContentArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuWrapper: {
    marginLeft: 8,
    position: 'relative', 
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuIconButton: {
    padding: 8,
    zIndex: 10, 
  },
  dropdownMenu: {
    position: 'absolute',
    right: 0, 
    top: 30, 
    backgroundColor: 'white',
    borderRadius: 8,
    paddingVertical: 4,
    width: 120,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 9999,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    gap: 8,
  },
  dropdownText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
  dropdownDivider: {
    height: 1,
    backgroundColor: '#f1f3f5',
    marginHorizontal: 8,
  },

  petIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#dce7f2ff', justifyContent: 'center', alignItems: 'center', marginRight: 16, overflow: 'hidden' },
  petInfo: { flex: 1 },
  petName: { fontSize: 18, fontWeight: '700', color: '#212529', marginBottom: 4 },
  petDetails: { fontSize: 14, color: '#495057', marginBottom: 2 },
  petAge: { fontSize: 13, color: '#6c757d' },
  petOwner: { fontSize: 13, fontWeight: '600', color: '#0745a7', marginTop: 4 },
  petBarangay: { fontSize: 12, color: '#0745a7', marginTop: 2, fontStyle: 'italic' },
  fab: { position: 'absolute', right: 20, bottom: 80, width: 60, height: 60, borderRadius: 30, backgroundColor: '#0745a7', justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 8 },
  modalContainer: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  modalContent: { backgroundColor: '#ffffff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '90%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 22, fontWeight: '700', color: '#212529' },
  modalForm: { maxHeight: '100%' },
  inputContainer: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '500', color: '#495057', marginBottom: 8 },
  
  // 👇 FIX APPLIED HERE: Added color property
  input: { 
    backgroundColor: '#f8f9fa', 
    borderWidth: 1, 
    borderColor: '#dee2e6', 
    borderRadius: 8, 
    padding: 12, 
    fontSize: 16,
    color: '#212529' // <--- Added to force black text in Dark Mode
  },
  
  textArea: { height: 80, textAlignVertical: 'top' },
  genderContainer: { flexDirection: 'row', gap: 12 },
  genderButton: { flex: 1, padding: 12, borderRadius: 8, borderWidth: 2, borderColor: '#dee2e6', backgroundColor: '#ffffff', alignItems: 'center' },
  genderButtonActive: { borderColor: '#0745a7', backgroundColor: '#c3cbf5ff' },
  genderText: { fontSize: 14, fontWeight: '500', color: '#6c757d' },
  genderTextActive: { color: '#0745a7', fontWeight: '600' },
  submitButton: { backgroundColor: '#0745a7', borderRadius: 8, padding: 16, alignItems: 'center', marginTop: 8, marginBottom: 20 },
  submitButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  detailCard: { backgroundColor: '#ffffff', borderRadius: 12, padding: 16, marginBottom: 20 },
  detailRow: { flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f1f3f5' },
  detailLabel: { fontSize: 14, fontWeight: '600', color: '#495057', width: 100 },
  detailValue: { fontSize: 14, color: '#212529', flex: 1 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 8 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#212529' },
  vaccineCard: { backgroundColor: '#ffffff', borderRadius: 12, padding: 16, marginBottom: 12 },
  vaccineName: { fontSize: 16, fontWeight: '700', color: '#212529', marginBottom: 4 },
  vaccineDate: { fontSize: 14, color: '#495057', marginBottom: 2 },
  vaccineDue: { fontSize: 14, color: '#0745a7', fontWeight: '500', marginBottom: 2 },
  vaccineVet: { fontSize: 13, color: '#6c757d' },
  errorText: { color: 'red', fontSize: 12, marginTop: 4 },
  placeholderImage: { width: 100, height: 100, borderRadius: 50, backgroundColor: '#c3cbf5ff', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#dee2e6', borderStyle: 'dashed' },
  sectionTitleSmall: { fontSize: 16, fontWeight: '600', color: '#495057', marginBottom: 8 },
  vaxImagePicker: { width: 150, height: 100, borderRadius: 8, borderWidth: 1, borderColor: '#0745a7', borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center', backgroundColor: '#f0f4ff', overflow: 'hidden' },
  vaxImagePreview: { width: '100%', height: '100%' },
  placeholderVaxImage: { alignItems: 'center' },
  vaxCardPreview: { height: 180, backgroundColor: '#333', borderRadius: 12, overflow: 'hidden', position: 'relative', justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  vaxCardImage: { width: '100%', height: '100%', opacity: 0.8 },
  vaxCardOverlay: { position: 'absolute', justifyContent: 'center', alignItems: 'center' },
  vaxCardText: { color: 'white', fontWeight: '600', marginTop: 4 },
  historyButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 10, backgroundColor: '#e8f0fe', borderRadius: 8, gap: 8 },
  historyButtonText: { color: '#0745a7', fontWeight: '600' },
  fullImageModal: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center' },
  fullImage: { width: '100%', height: '80%' },
  closeFullImage: { position: 'absolute', top: 50, right: 30, zIndex: 10 },
  historyCardItem: { flexDirection: 'row', padding: 10, borderBottomWidth: 1, borderBottomColor: '#eee', alignItems: 'center' },
  historyImage: { width: 60, height: 60, borderRadius: 8, backgroundColor: '#ddd' },
  historyDate: { fontSize: 14, fontWeight: '600', color: '#333' },
  historyVaccine: { fontSize: 13, color: '#666' },
   
  // NEW STYLES FOR CAMERA/GALLERY SELECTION
  imageSelectionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  selectionButton: {
    width: 100,
    height: 80,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#0745a7',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f0f4ff',
  },
  selectionButtonText: {
    fontSize: 12,
    color: '#0745a7',
    marginTop: 4,
    fontWeight: '500',
  },
  vaxImageSelectedContainer: {
    width: 150,
    height: 100,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#dee2e6',
  },
  removeImageButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // 🔥 NEW DROPDOWN STYLES
  dropdownHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#dee2e6',
    borderRadius: 8,
    padding: 12,
  },
  dropdownHeaderText: {
    fontSize: 16,
    color: '#212529',
  },
  dropdownList: {
    marginTop: 4,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#dee2e6',
    borderRadius: 8,
    overflow: 'hidden',
  },
  dropdownItemText: {
    fontSize: 16,
    color: '#212529',
  },
});