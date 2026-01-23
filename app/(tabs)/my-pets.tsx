import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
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
  KeyboardAvoidingView,
  Platform,
  BackHandler,
  RefreshControl
} from 'react-native';
import { auth, db } from '@/lib/firebaseConfig';
import { useAuth } from '@/contexts/AuthContext'; 
// Ensure lucide-react-native imports are correct
import { PawPrint, Plus, X, Syringe, Pencil, Trash2, Camera, Search, Image as ImageIcon, History, MoreVertical, MapPin, ChevronLeft, ChevronDown, ChevronUp, Phone, User as UserIcon, Activity, Calendar, ListFilter, Check } from 'lucide-react-native';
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

const STATUS_OPTIONS = ['Healthy', 'Sick', 'Deceased'] as const;
type PetStatus = typeof STATUS_OPTIONS[number];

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
    birthdate?: any;
    gender?: 'Male' | 'Female';
    weight?: number | null;
    image_url?: string | null;
    notes?: string | null;
    status?: PetStatus; 
    created_at?: any;
}

type OwnerOption = {
  id: string;
  name: string;
  barangay: string;
  email: string; // Added email field
  role?: string; // Added role field for filtering
};

export default function MyPetsScreen() {
  const { user, profile } = useAuth(); 
  const [pets, setPets] = useState<Pet[]>([]);
  const [loading, setLoading] = useState(true); 
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedPet, setSelectedPet] = useState<Pet | null>(null);
    
  const [openMenuPetId, setOpenMenuPetId] = useState<string | null>(null);
  const [vaccinations, setVaccinations] = useState<VaccinationRecord[]>([]);
  // Updated map to include email
  const [ownerDetailsMap, setOwnerDetailsMap] = useState<{ [key: string]: { name: string, barangay: string, phone: string, email: string } }>({}); 

  // --- SEARCH STATE ---
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // --- ADMIN STATE ---
  const [selectedBarangay, setSelectedBarangay] = useState<string | null>(null);
  const [filterModalVisible, setFilterModalVisible] = useState(false); // Filter Modal

  const [usersList, setUsersList] = useState<OwnerOption[]>([]); 
  const [filteredUsers, setFilteredUsers] = useState<OwnerOption[]>([]); 
  const [ownerSearchText, setOwnerSearchText] = useState(''); 
  const [showOwnerDropdown, setShowOwnerDropdown] = useState(false);

  // --- IMAGES ---
  const [image, setImage] = useState<string | null>(null);
  const [editImage, setEditImage] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // --- VACCINATION STATE ---
  const [vaxModalVisible, setVaxModalVisible] = useState(false);
  const [vaxImage, setVaxImage] = useState<string | null>(null); 
  const [editingVax, setEditingVax] = useState<VaccinationRecord | null>(null);

  const [vaxForm, setVaxForm] = useState({
    vaccine_name: '',
    date_administered: '',
    next_due_date: '',
    veterinarian: '',
  });
  const [vaxFormErrors, setVaxFormErrors] = useState({ vaccine_name: '', veterinarian: '' });
  const [viewVaxImage, setViewVaxImage] = useState<string | null>(null);
  const [showVaxHistory, setShowVaxHistory] = useState(false);

  // --- PET FORM STATE ---
  const [formData, setFormData] = useState({
    owner_id: '', 
    name: '',
    species: '',
    breed: '',
    color: '', 
    birthdate: new Date(), 
    gender: 'Male' as 'Male' | 'Female',
    weight: '',
    notes: '',
    status: 'Healthy' as PetStatus
  });
   
  const [isCustomSpecies, setIsCustomSpecies] = useState(false);
  const [showSpeciesDropdown, setShowSpeciesDropdown] = useState(false);
  const [showAddStatusDropdown, setShowAddStatusDropdown] = useState(false);
    
  const [formErrors, setFormErrors] = useState({ name: '', species: '', breed: '', color: '', weight: '', owner: '' });

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editFormData, setEditFormData] = useState(formData);
    
  const [editFormErrors, setEditFormErrors] = useState({ name: '', species: '', breed: '', color: '', weight: '' });
  const [editingPet, setEditingPet] = useState<Pet | null>(null);
  
  const [showEditSpeciesDropdown, setShowEditSpeciesDropdown] = useState(false);
  const [isEditCustomSpecies, setIsEditCustomSpecies] = useState(false);

  const [showDetailStatusDropdown, setShowDetailStatusDropdown] = useState(false);

  // --- DATE PICKERS ---
  const [showDateAdminPicker, setShowDateAdminPicker] = useState(false);
  const [showNextDuePicker, setShowNextDuePicker] = useState(false);
  const [showBirthdatePicker, setShowBirthdatePicker] = useState(false);
  const [showEditBirthdatePicker, setShowEditBirthdatePicker] = useState(false);

  // --- SUGGESTION STATES ---
  const [activeInput, setActiveInput] = useState<'breed' | 'color' | null>(null);

  const scrollViewRef = useRef<ScrollView>(null);
  const lastScrollY = useRef(0);

  // --- MEMOS ---
  const sortedVaxRecordsWithImage = useMemo(() => {
    return [...vaccinations].filter(v => v.vax_card_url).sort((a, b) => {
        const timeA = a.created_at instanceof Date ? a.created_at.getTime() : 0;
        const timeB = b.created_at instanceof Date ? b.created_at.getTime() : 0;
        return timeB - timeA;
    });
  }, [vaccinations]);

  const latestVaxRecordWithImage = sortedVaxRecordsWithImage[0];
  const previousVaxRecordsWithImage = sortedVaxRecordsWithImage.slice(1);

  const uniqueBreeds = useMemo(() => {
    const breeds = pets.map(p => p.breed).filter((b): b is string => !!b); 
    return [...new Set(breeds)].sort(); 
  }, [pets]);

  const uniqueColors = useMemo(() => {
    const colors = pets.map(p => p.color).filter((c): c is string => !!c); 
    return [...new Set(colors)].sort(); 
  }, [pets]);

  const calculateAge = (birthdate: any) => {
    if (!birthdate) return 'Unknown Age';
    const birthDateObj = birthdate.toDate ? birthdate.toDate() : new Date(birthdate);
    const today = new Date();
    let years = today.getFullYear() - birthDateObj.getFullYear();
    let months = today.getMonth() - birthDateObj.getMonth();
    if (months < 0 || (months === 0 && today.getDate() < birthDateObj.getDate())) {
        years--;
        months += 12;
    }
    if (years > 0) return `${years} ${years === 1 ? 'yr' : 'yrs'} ${months} ${months === 1 ? 'mo' : 'mos'}`;
    return `${months} ${months === 1 ? 'mo' : 'mos'}`;
  };

  useEffect(() => {
    const backAction = () => {
      if (selectedPet) { setSelectedPet(null); return true; }
      if (isSearchActive) { setIsSearchActive(false); setSearchTerm(''); return true; }
      if (selectedBarangay) { setSelectedBarangay(null); return true; }
      return false;
    };
    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
    return () => backHandler.remove();
  }, [selectedPet, isSearchActive, selectedBarangay]);

  // --- IMAGE FUNCTIONS ---
  const pickImage = async (isEdit = false) => {
    let result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, aspect: [1, 1], quality: 0.5, base64: true });
    if (!result.canceled) { isEdit ? setEditImage(result.assets[0].uri) : setImage(result.assets[0].uri); }
  };
  const takeImage = async (isEdit = false) => {
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
    if (permissionResult.granted === false) { Alert.alert("Permission Required", "Allow camera access."); return; }
    let result = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.5, base64: true });
    if (!result.canceled) { isEdit ? setEditImage(result.assets[0].uri) : setImage(result.assets[0].uri); }
  };

  const pickVaxImage = async () => { let result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, quality: 0.6, base64: true }); if (!result.canceled) setVaxImage(result.assets[0].uri); };
  const takeVaxPhoto = async () => { const permissionResult = await ImagePicker.requestCameraPermissionsAsync(); if (permissionResult.granted === false) { Alert.alert("Permission Required", "Allow camera access."); return; } let result = await ImagePicker.launchCameraAsync({ allowsEditing: true, quality: 0.6, base64: true }); if (!result.canceled) setVaxImage(result.assets[0].uri); };

  const uploadToCloudinary = async (imageUri: string) => {
    if (!imageUri) return null; if (imageUri.startsWith('http')) return imageUri;
    const data = new FormData();
    // @ts-ignore
    data.append('file', { uri: imageUri, type: 'image/jpeg', name: 'upload.jpg' });
    data.append('upload_preset', CLOUDINARY_UPLOAD_PRESET); data.append('cloud_name', CLOUDINARY_CLOUD_NAME);
    try { const response = await fetch(CLOUDINARY_URL, { method: 'POST', body: data }); const json = await response.json(); if (json.secure_url) return json.secure_url; else throw new Error('Image upload failed'); } catch (error) { throw error; }
  };

  // Updated search logic to include email
  const handleOwnerSearch = (text: string) => { 
    setOwnerSearchText(text); 
    if (text) { 
        const filtered = usersList.filter(user => 
            user.name.toLowerCase().includes(text.toLowerCase()) || 
            user.email.toLowerCase().includes(text.toLowerCase())
        ); 
        setFilteredUsers(filtered); 
        setShowOwnerDropdown(true); 
    } else { 
        setFilteredUsers(usersList); 
    } 
  };
  const selectOwner = (user: OwnerOption) => { setFormData({ ...formData, owner_id: user.id }); setOwnerSearchText(user.name); setShowOwnerDropdown(false); };

  // --- INPUT HANDLERS ---
  const handleNameChange = (text: string) => { const validText = text.replace(/[^a-zA-Z\s]/g, ''); const formatted = validText.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '); setFormData({ ...formData, name: formatted }); setFormErrors({ ...formErrors, name: /[^a-zA-Z\s]/.test(text) ? 'Only letters allowed.' : '' }); };
  const handleSpeciesChange = (text: string) => { const validText = text.replace(/[^a-zA-Z\s]/g, ''); const formatted = validText.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '); setFormData({ ...formData, species: formatted }); setFormErrors({ ...formErrors, species: /[^a-zA-Z\s]/.test(text) ? 'Only letters allowed.' : '' }); };
  const handleBreedChange = (text: string) => { const validText = text.replace(/[^a-zA-Z\s]/g, ''); const formatted = validText.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '); setFormData({ ...formData, breed: formatted }); setFormErrors({ ...formErrors, breed: /[^a-zA-Z\s]/.test(text) ? 'Only letters allowed.' : '' }); };
  const handleColorChange = (text: string) => { const validText = text.replace(/[^a-zA-Z\s]/g, ''); const formatted = validText.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '); setFormData({ ...formData, color: formatted }); setFormErrors({ ...formErrors, color: /[^a-zA-Z\s]/.test(text) ? 'Only letters allowed.' : '' }); };
  const handleWeightChange = (text: string) => { if (text === '' || /^\d*\.?\d{0,2}$/.test(text)) { setFormData({ ...formData, weight: text }); setFormErrors({ ...formErrors, weight: '' }); } };
  
  const handleEditNameChange = (text: string) => { const validText = text.replace(/[^a-zA-Z\s]/g, ''); const formatted = validText.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '); setEditFormData({ ...editFormData, name: formatted }); setEditFormErrors({ ...editFormErrors, name: /[^a-zA-Z\s]/.test(text) ? 'Only letters allowed.' : '' }); };
  const handleEditSpeciesChange = (text: string) => { const validText = text.replace(/[^a-zA-Z\s]/g, ''); const formatted = validText.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '); setEditFormData({ ...editFormData, species: formatted }); setEditFormErrors({ ...editFormErrors, species: /[^a-zA-Z\s]/.test(text) ? 'Only letters allowed.' : '' }); };
  const handleEditBreedChange = (text: string) => { const validText = text.replace(/[^a-zA-Z\s]/g, ''); const formatted = validText.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '); setEditFormData({ ...editFormData, breed: formatted }); setEditFormErrors({ ...editFormErrors, breed: /[^a-zA-Z\s]/.test(text) ? 'Only letters allowed.' : '' }); };
  const handleEditColorChange = (text: string) => { const validText = text.replace(/[^a-zA-Z\s]/g, ''); const formatted = validText.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '); setEditFormData({ ...editFormData, color: formatted }); setEditFormErrors({ ...editFormErrors, color: /[^a-zA-Z\s]/.test(text) ? 'Only letters allowed.' : '' }); };
  const handleEditWeightChange = (text: string) => { if (text === '' || /^\d*\.?\d{0,2}$/.test(text)) { setEditFormData({ ...editFormData, weight: text }); setEditFormErrors({ ...editFormErrors, weight: '' }); } };

  const handleVaxNameChange = (text: string) => { const validText = text.replace(/[^a-zA-Z0-9\s-]/g, ''); setVaxForm({ ...vaxForm, vaccine_name: validText }); setVaxFormErrors({ ...vaxFormErrors, vaccine_name: /[^a-zA-Z0-9\s-]/.test(text) ? 'Invalid chars.' : '' }); };
  const handleVetNameChange = (text: string) => { const validText = text.replace(/[^a-zA-Z\s.]/g, ''); setVaxForm({ ...vaxForm, veterinarian: validText }); setVaxFormErrors({ ...vaxFormErrors, veterinarian: /[^a-zA-Z\s.]/.test(text) ? 'Invalid chars.' : '' }); };

  // --- DB FETCH ---
  // Updated to include email
  const fetchOwnerDetails = async (ownerId: string) => {
    if (!ownerId) return { name: 'Invalid Owner', barangay: 'Unknown', phone: '', email: '' };
    try { 
        const p = await getDoc(doc(db, 'user_profiles', ownerId)); 
        if (p.exists()) { 
            const d = p.data(); 
            return { 
                name: `${d.firstName||''} ${d.lastName||''}`.trim(), 
                barangay: (d.address||'').split(',')[0].trim() || 'Unknown', 
                phone: d.phone||d.phone_number||'None',
                email: d.email || 'None'
            }; 
        } 
        return { name: 'Not Found', barangay: 'Unknown', phone: '', email: '' }; 
    } catch { 
        return { name: 'Error', barangay: 'Unknown', phone: '', email: '' }; 
    }
  };
  
  // FIX: Updated to filter out admin accounts from the selection list
  const fetchUsersForDropdown = async () => { 
    try { 
        const s = await getDocs(collection(db, 'user_profiles')); 
        const u = s.docs
          .map(d => ({ 
              id: d.id, 
              name: `${d.data().firstName||''} ${d.data().lastName||''}`.trim() || 'Unnamed', 
              barangay: (d.data().address||'').split(',')[0].trim() || 'No Address',
              email: d.data().email || 'No Email',
              role: d.data().role // Include role for filtering
          }))
          // FILTER: Do not show the current user or anyone with the 'admin' role
          .filter(uProfile => uProfile && uProfile.role !== 'admin'); 

        u.sort((a,b)=>a.name.localeCompare(b.name)); 
        setUsersList(u); 
        setFilteredUsers(u); 
    } catch(e){console.error(e);} 
  };
  
  const fetchPets = async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true); 
    try { 
      const q = profile?.role === 'admin' ? query(collection(db, 'pets'), orderBy('created_at', 'desc')) : query(collection(db, 'pets'), where('owner_id', '==', user.uid), orderBy('created_at', 'desc')); 
      const s = await getDocs(q); 
      const d = s.docs.map(doc => ({ id: doc.id, owner_id: doc.data().owner_id, birthdate: doc.data().birthdate ? doc.data().birthdate.toDate() : null, ...doc.data() })) as Pet[]; 
      setPets(d);
      if (profile?.role === 'admin') { 
        const ids = [...new Set(d.map(p => p.owner_id).filter(id => id))]; 
        const m = { ...ownerDetailsMap }; 
        await Promise.all(ids.map(async (id) => { if (!m[id]) m[id] = await fetchOwnerDetails(id); })); 
        setOwnerDetailsMap(m); 
      }
    } catch(e){console.error(e);} 
    finally {setLoading(false);}
  };

  const fetchVaccinations = async (petId: string) => { 
    if (!user) return;
    try { 
      const q = query(collection(db, 'vaccination_records'), where('pet_id', '==', petId), orderBy('date_administered', 'desc')); 
      const s = await getDocs(q);
      const vaxData = s.docs.map(doc => {
        const data = doc.data();
        return { 
          id: doc.id, pet_id: data.pet_id, user_id: data.user_id,
          vaccine_name: data.vaccine_name || 'Unknown',
          date_administered: data.date_administered && data.date_administered.toDate ? data.date_administered.toDate() : (data.date_administered ? new Date(data.date_administered) : new Date()),
          next_due_date: data.next_due_date && data.next_due_date.toDate ? data.next_due_date.toDate() : null,
          veterinarian: data.veterinarian || null,
          vax_card_url: data.vax_card_url || null,
          created_at: data.created_at && data.created_at.toDate ? data.created_at.toDate() : null
        } as VaccinationRecord;
      });
      setVaccinations(vaxData); 
    } catch(e){ console.error("Error fetching vax:", e); } 
  };

  useEffect(() => { if (user) { fetchPets(); if (profile?.role === 'admin') { fetchUsersForDropdown(); } } }, [user, profile]);

  const onRefresh = useCallback(async () => { setRefreshing(true); await fetchPets(); if (profile?.role === 'admin') { fetchUsersForDropdown(); } setRefreshing(false); }, [user, profile]);

  // --- ACTIONS ---
  const handleAddPet = async () => {
    const finalOwnerId = profile?.role === 'admin' ? formData.owner_id : user?.uid;
    if (!finalOwnerId || !formData.name || !formData.species) { Alert.alert('Error', 'Missing required fields.'); return; }
    if (formErrors.name || formErrors.species || formErrors.breed || formErrors.color || formErrors.weight) { Alert.alert('Error', 'Fix validation errors.'); return; }
    setUploading(true);
    try {
      let imageUrl = null; if (image) { imageUrl = await uploadToCloudinary(image); if (!imageUrl) { setUploading(false); return; } }
      await addDoc(collection(db, 'pets'), {
        owner_id: finalOwnerId, name: formData.name, species: formData.species, breed: formData.breed || null, color: formData.color || null,
        birthdate: formData.birthdate, gender: formData.gender, weight: formData.weight ? parseFloat(formData.weight) : null, image_url: imageUrl, notes: formData.notes || null, 
        status: 'Healthy', 
        created_at: serverTimestamp()
      });
      Alert.alert('Success', 'Pet registered!'); setModalVisible(false); resetForm(); fetchPets();
    } catch (e: any) { Alert.alert('Error', e.message); } finally { setUploading(false); }
  };

  const handleSaveEdit = async () => {
    const isOwner = editingPet?.owner_id === user?.uid; if (profile?.role !== 'admin' && !isOwner) { Alert.alert('Permission Denied', 'Only edit your own pets.'); return; }
    if (!editFormData.name || !editFormData.species) { Alert.alert('Error', 'Name & Species required.'); return; }
    setUploading(true);
    try {
      let imageUrl = null; if (editImage) { imageUrl = await uploadToCloudinary(editImage); if (!imageUrl && editImage.startsWith('file')) { setUploading(false); return; } if (!imageUrl) imageUrl = editingPet!.image_url; }
      await updateDoc(doc(db, 'pets', editingPet!.id), {
        name: editFormData.name, species: editFormData.species, breed: editFormData.breed || null, color: editFormData.color || null,
        birthdate: editFormData.birthdate, gender: editFormData.gender, weight: editFormData.weight ? parseFloat(editFormData.weight) : null, image_url: imageUrl, notes: editFormData.notes || null, status: editFormData.status || 'Healthy'
      });
      Alert.alert('Success', 'Pet info updated!'); setEditModalVisible(false); fetchPets();
      if (selectedPet && selectedPet.id === editingPet!.id) { 
          // @ts-ignore
          setSelectedPet({ ...selectedPet, ...editFormData, weight: editFormData.weight ? parseFloat(editFormData.weight) : null, image_url: imageUrl }); 
      }
    } catch (e: any) { Alert.alert('Error', e.message); } finally { setUploading(false); }
  };

  const handleQuickStatusUpdate = async (newStatus: PetStatus) => {
    if (!selectedPet || !user) return;
    const isOwner = selectedPet.owner_id === user.uid; if (!isOwner) { Alert.alert("Permission Denied", "Only the owner can update status."); return; }
    try { await updateDoc(doc(db, 'pets', selectedPet.id), { status: newStatus }); setSelectedPet({ ...selectedPet, status: newStatus }); fetchPets(); setShowDetailStatusDropdown(false); } catch { Alert.alert("Error", "Failed to update status"); }
  };

  // --- VACCINATION ACTIONS (FIXED) ---
  const handleOpenVaxModal = () => {
      setEditingVax(null);
      setVaxForm({ vaccine_name: '', date_administered: new Date().toISOString().split('T')[0], next_due_date: '', veterinarian: '' });
      setVaxImage(null);
      setVaxModalVisible(true);
  };

  const handleEditVax = (vax: VaccinationRecord) => {
      setEditingVax(vax);
      setVaxForm({
          vaccine_name: vax.vaccine_name,
          date_administered: vax.date_administered ? new Date(vax.date_administered).toISOString().split('T')[0] : '',
          next_due_date: vax.next_due_date ? new Date(vax.next_due_date).toISOString().split('T')[0] : '',
          veterinarian: vax.veterinarian || '',
      });
      /* @ts-ignore */
      setVaxImage(vax.vax_card_url || null);
      setVaxModalVisible(true);
  };

  const handleSaveVaccination = async () => {
    const isOwner = selectedPet?.owner_id === user?.uid; if (profile?.role !== 'admin' && !isOwner) { Alert.alert('Permission Denied', 'Only add to own pets.'); return; }
    if (!vaxForm.vaccine_name || !vaxForm.date_administered) { Alert.alert('Error', 'Missing fields'); return; }
    setUploading(true);
    try { 
        let vaxCardUrl = null; 
        if (vaxImage) { 
            vaxCardUrl = await uploadToCloudinary(vaxImage); 
            if (!vaxCardUrl && vaxImage.startsWith('file')) { setUploading(false); return; }
            if (!vaxCardUrl && editingVax) vaxCardUrl = editingVax.vax_card_url;
        } else if (editingVax) { vaxCardUrl = editingVax.vax_card_url; }

        const data = { 
            pet_id: selectedPet!.id, user_id: user!.uid, vaccine_name: vaxForm.vaccine_name, 
            date_administered: new Date(vaxForm.date_administered), next_due_date: vaxForm.next_due_date ? new Date(vaxForm.next_due_date) : null, 
            veterinarian: vaxForm.veterinarian || null, vax_card_url: vaxCardUrl, created_at: serverTimestamp() 
        };

        if (editingVax) { await updateDoc(doc(db, 'vaccination_records', editingVax.id), data); Alert.alert('Success', 'Vaccination updated!'); } 
        else { await addDoc(collection(db, 'vaccination_records'), data); Alert.alert('Success', 'Vax added!'); }

        setVaxModalVisible(false); setVaxImage(null); setVaxFormErrors({ vaccine_name: '', veterinarian: '' }); fetchVaccinations(selectedPet!.id);
    } catch (e: any) { Alert.alert('Error', e.message); } finally { setUploading(false); }
  };

  const handleDeleteVaccination = async (vax: VaccinationRecord) => { 
      const isOwner = selectedPet?.owner_id === user?.uid; if (profile?.role !== 'admin' && !isOwner) return; 
      Alert.alert("Delete", "Sure?", [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: async () => { try { await deleteDoc(doc(db, 'vaccination_records', vax.id)); fetchVaccinations(vax.pet_id); } catch (e: any) { Alert.alert("Error", e.message); } } }]); 
  };

  const openEditModal = (pet: Pet) => {
    const isOwner = pet.owner_id === user?.uid; if (profile?.role !== 'admin' && !isOwner) return;
    setEditingPet(pet);
    const standardSpecies = ['Dog', 'Cat']; const isCustom = !standardSpecies.includes(pet.species); setIsEditCustomSpecies(isCustom);
    setEditFormData({ 
      /* @ts-ignore */
      owner_id: pet.owner_id, name: pet.name, species: pet.species, breed: pet.breed || '', color: pet.color || '', 
      birthdate: pet.birthdate ? (pet.birthdate.toDate ? pet.birthdate.toDate() : new Date(pet.birthdate)) : new Date(), 
      gender: pet.gender || 'Male', weight: pet.weight ? pet.weight.toString() : '', notes: pet.notes || '', status: pet.status || 'Healthy'
    });
    /* @ts-ignore */
    setEditImage(pet.image_url || null); setEditFormErrors({ name: '', species: '', breed: '', color: '', weight: '' }); setEditModalVisible(true);
  };

  const resetForm = () => { setFormData({ owner_id: '', name: '', species: '', breed: '', color: '', birthdate: new Date(), gender: 'Male', weight: '', notes: '', status: 'Healthy' }); setImage(null); setFormErrors({ name: '', species: '', breed: '', color: '', weight: '', owner: '' }); setIsCustomSpecies(false); setShowSpeciesDropdown(false); setShowAddStatusDropdown(false); setOwnerSearchText(''); setFilteredUsers(usersList); setShowOwnerDropdown(false); };
  
  const handlePetPress = (pet: Pet) => { 
      setSelectedPet(pet); 
      setOpenMenuPetId(null); 
      fetchVaccinations(pet.id); 
      setShowDetailStatusDropdown(false); 
  };
  
  const closePetModal = () => { setModalVisible(false); resetForm(); };
  const closeVaxModal = () => { setVaxModalVisible(false); setVaxImage(null); setVaxFormErrors({ vaccine_name: '', veterinarian: '' }); setEditingVax(null); };
  const handleDeletePet = async (pet: Pet) => { const isOwner = pet.owner_id === user?.uid; if (profile?.role !== 'admin' && !isOwner) return; Alert.alert("Delete", `Delete ${pet.name}?`, [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: async () => { try { const q = query(collection(db, 'vaccination_records'), where('pet_id', '==', pet.id)); const s = await getDocs(q); await Promise.all(s.docs.map(d => deleteDoc(d.ref))); await deleteDoc(doc(db, 'pets', pet.id)); fetchPets(); if (selectedPet?.id === pet.id) setSelectedPet(null); } catch (e: any) { Alert.alert("Error", e.message); } } }]); };

  // --- FILTER & SEARCH LOGIC ---
  const filteredPets = useMemo(() => {
    const isAdmin = profile?.role === 'admin';
    let currentPets = pets;
    // Step 1: Apply Barangay Filter (if selected)
    if (isAdmin && selectedBarangay) {
      currentPets = currentPets.filter(pet => { 
          const details = ownerDetailsMap[pet.owner_id]; 
          const petBarangay = details?.barangay || 'Unknown'; 
          return petBarangay.toLowerCase().trim() === selectedBarangay.toLowerCase().trim(); 
      });
    }
    
    // Step 2: Apply Search Term (Name or Owner)
    if (!searchTerm) return currentPets;
    
    const lowerCaseSearch = searchTerm.toLowerCase();
    return currentPets.filter(pet => {
      // Search by Pet Name
      if (pet.name && pet.name.toLowerCase().includes(lowerCaseSearch)) return true;
      // Search by Species/Breed
      if (pet.species && pet.species.toLowerCase().includes(lowerCaseSearch)) return true;
      if (pet.breed && pet.breed.toLowerCase().includes(lowerCaseSearch)) return true;
      // Search by Owner Name (Crucial for duplicates)
      const details = ownerDetailsMap[pet.owner_id]; 
      const ownerName = details?.name || '';
      const ownerEmail = details?.email || '';
      if (ownerName.toLowerCase().includes(lowerCaseSearch)) return true;
      if (ownerEmail.toLowerCase().includes(lowerCaseSearch)) return true;
      
      return false;
    });
  }, [pets, searchTerm, ownerDetailsMap, profile, selectedBarangay]);

  // --- RENDER ---
  const isAdminView = profile?.role === 'admin';
  if (selectedPet) { 
    const isOwner = selectedPet.owner_id === user?.uid; 
    const canModify = isAdminView || isOwner; 
    const sortedVax = [...vaccinations].filter(v=>v.vax_card_url).sort((a,b)=>(b.created_at?.toDate().getTime()||0)-(a.created_at?.toDate().getTime()||0));
    const latestVax = sortedVax[0]; const prevVax = sortedVax.slice(1);
    const getStatusColor = (s:string) => { switch(s){ case 'Healthy':return '#28a745'; case 'Sick':return '#fd7e14'; case 'Deceased':return '#6c757d'; default:return '#28a745'; }};

    return ( 
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerLeft}><TouchableOpacity onPress={() => setSelectedPet(null)} style={styles.iconButton}><X size={24} color="#ffffff" /></TouchableOpacity></View>
          <View style={styles.headerCenter}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              {selectedPet.image_url ? (
                <Image source={{ uri: selectedPet.image_url }} style={{ width: 30, height: 30, borderRadius: 15, marginRight: 8, borderWidth: 1, borderColor: 'white' }} />
              ) : (
                <View style={{ width: 30, height: 30, borderRadius: 15, marginRight: 8, borderWidth: 1, borderColor: 'white', backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' }}>
                    <PawPrint size={18} color="#fff" />
                </View>
              )}
              <Text style={styles.headerTitle}>{selectedPet.name}</Text>
            </View>
          </View>
          <View style={styles.headerRight} />
        </View>

        <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 200 }}>
          <View style={styles.detailCard}>
            <View style={[styles.detailRow, { zIndex: 50 }]}>
                <Text style={styles.detailLabel}>Status:</Text>
                {isOwner ? (
                    <View style={{ flex: 1 }}>
                        <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8f9fa', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, alignSelf: 'flex-start', borderWidth: 1, borderColor: '#dee2e6' }} onPress={() => setShowDetailStatusDropdown(!showDetailStatusDropdown)}>
                            <Text style={{ color: getStatusColor(selectedPet.status || 'Healthy'), fontWeight: '700', fontSize: 14, marginRight: 4 }}>{selectedPet.status || 'Healthy'}</Text>
                            {showDetailStatusDropdown ? <ChevronUp size={16} color="#495057" /> : <ChevronDown size={16} color="#495057" />}
                        </TouchableOpacity>
                        {showDetailStatusDropdown && (
                          <View style={{ position: 'absolute', top: 35, left: 0, backgroundColor: 'white', borderRadius: 6, borderWidth: 1, borderColor: '#dee2e6', zIndex: 100, width: 120, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 3.84, elevation: 5 }}>
                            {STATUS_OPTIONS.map((status) => (<TouchableOpacity key={status} style={{ padding: 10, borderBottomWidth: 1, borderBottomColor: '#f1f3f5' }} onPress={() => { handleQuickStatusUpdate(status); }}><Text style={{ color: getStatusColor(status), fontWeight: '600' }}>{status}</Text></TouchableOpacity>))}
                          </View>
                        )}
                    </View>
                ) : (<Text style={[styles.detailValue, { color: getStatusColor(selectedPet.status || 'Healthy'), fontWeight: '700' }]}>{selectedPet.status || 'Healthy'}</Text>)}
            </View>
            <View style={styles.detailRow}><Text style={styles.detailLabel}>Species:</Text><Text style={styles.detailValue}>{selectedPet.species}</Text></View>
            {!!selectedPet.breed && <View style={styles.detailRow}><Text style={styles.detailLabel}>Breed:</Text><Text style={styles.detailValue}>{selectedPet.breed}</Text></View>}
            {!!selectedPet.color && <View style={styles.detailRow}><Text style={styles.detailLabel}>Color:</Text><Text style={styles.detailValue}>{selectedPet.color}</Text></View>}
            <View style={styles.detailRow}><Text style={styles.detailLabel}>Age:</Text><View style={{flex: 1}}><Text style={styles.detailValue}>{calculateAge(selectedPet.birthdate)}</Text>{!!selectedPet.birthdate && (<Text style={{fontSize: 12, color: '#6c757d', fontStyle: 'italic'}}>(Born: {selectedPet.birthdate.toDate ? selectedPet.birthdate.toDate().toLocaleDateString() : new Date(selectedPet.birthdate).toLocaleDateString()})</Text>)}</View></View>
            <View style={styles.detailRow}><Text style={styles.detailLabel}>Gender:</Text><Text style={styles.detailValue}>{selectedPet.gender || 'Not specified'}</Text></View>
            {!!selectedPet.weight && <View style={styles.detailRow}><Text style={styles.detailLabel}>Weight:</Text><Text style={styles.detailValue}>{selectedPet.weight} kg</Text></View>}
            {!!selectedPet.notes && <View style={styles.detailRow}><Text style={styles.detailLabel}>Notes:</Text><Text style={styles.detailValue}>{selectedPet.notes}</Text></View>}
            {/* Display Owner Email in Detail view for Admins */}
            {!!selectedPet.owner_id && isAdminView ? (
                <View style={[styles.detailRow, { borderBottomWidth: 0, flexDirection: 'column' }]}>
                    <Text style={[styles.detailLabel, {width: '100%', marginBottom: 4}]}>Owner Info:</Text>
                    <View style={{flex: 1, paddingLeft: 4}}>
                        <Text style={[styles.detailValue, {fontWeight: '600'}]}>{ownerDetailsMap[selectedPet.owner_id]?.name || 'Loading...'}</Text>
                        <Text style={{fontSize: 12, color: '#0745a7'}}>📧 {ownerDetailsMap[selectedPet.owner_id]?.email || ''}</Text>
                    </View>
                </View>
            ) : null}
          </View>
          
          {(isAdminView || isOwner) && (
            <TouchableOpacity style={[styles.submitButton, { marginBottom: 10 }]} onPress={handleOpenVaxModal}>
              <Text style={styles.submitButtonText}>Add Vaccination Record</Text>
            </TouchableOpacity>
          )}

          {latestVax && latestVax.vax_card_url && (
            <View style={{ marginBottom: 20 }}>
              <Text style={styles.sectionTitleSmall}>Current Vaccination Card</Text>
              <TouchableOpacity style={styles.vaxCardPreview} onPress={() => setViewVaxImage(latestVax.vax_card_url!)}>
                <Image source={{ uri: latestVax.vax_card_url }} style={styles.vaxCardImage} />
                <View style={styles.vaxCardOverlay}><ImageIcon color="#fff" size={24} /><Text style={styles.vaxCardText}>View Card</Text></View>
              </TouchableOpacity>
              {prevVax.length > 0 && (<TouchableOpacity style={styles.historyButton} onPress={() => setShowVaxHistory(true)}><History size={20} color="#0745a7" /><Text style={styles.historyButtonText}>Previous Vax Cards ({prevVax.length})</Text></TouchableOpacity>)}
            </View>
          )}
          
          <View style={styles.sectionHeader}><Syringe size={20} color="#0745a7" /><Text style={styles.sectionTitle}>Vaccination History</Text></View>
          {vaccinations.length === 0 ? (<View style={styles.emptyContainer}><Text style={styles.emptyText}>No records</Text></View>) : (
            vaccinations.map((vax) => (
                <View key={vax.id} style={[styles.vaccineCard, { zIndex: 1 }]}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.vaccineName}>{vax.vaccine_name}</Text>
                      {!!vax.date_administered && <Text style={styles.vaccineDate}>Administered: {new Date(vax.date_administered).toLocaleDateString()}</Text>}
                      {!!vax.next_due_date && <Text style={styles.vaccineDue}>Next due: {new Date(vax.next_due_date).toLocaleDateString()}</Text>}
                      {!!vax.veterinarian && <Text style={styles.vaccineVet}>By: {vax.veterinarian}</Text>}
                    </View>
                    {(isAdminView || isOwner) && (
                        <View style={{flexDirection: 'row', alignItems: 'center'}}>
                            <TouchableOpacity style={{padding: 8}} onPress={() => handleEditVax(vax)}><Pencil size={18} color="#0745a7" /></TouchableOpacity>
                            <TouchableOpacity style={{padding: 8}} onPress={() => handleDeleteVaccination(vax)}><Trash2 size={18} color="#dc3545" /></TouchableOpacity>
                        </View>
                    )}
                  </View>
                </View>
              ))
          )}
        </ScrollView>
            
        <Modal animationType="slide" transparent={true} visible={vaxModalVisible} onRequestClose={closeVaxModal} >
          <KeyboardAvoidingView style={styles.modalContainer} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}><Text style={styles.modalTitle}>{editingVax ? 'Edit Vaccination' : 'Add Vaccination'}</Text><TouchableOpacity onPress={closeVaxModal}><X size={24} color="#495057" /></TouchableOpacity></View>
              <ScrollView style={styles.modalForm}>
                <View style={styles.inputContainer}><Text style={styles.label}>Vaccine Name *</Text><TextInput style={styles.input} placeholder="e.g., Rabies" value={vaxForm.vaccine_name} onChangeText={handleVaxNameChange} />{vaxFormErrors.vaccine_name ? <Text style={styles.errorText}>{vaxFormErrors.vaccine_name}</Text> : null}</View>
                <View style={styles.inputContainer}><Text style={styles.label}>Date Administered *</Text><TouchableOpacity style={styles.input} onPress={() => setShowDateAdminPicker(true)}><Text>{vaxForm.date_administered || 'Select date'}</Text></TouchableOpacity></View>
                <View style={styles.inputContainer}><Text style={styles.label}>Next Due Date</Text><TouchableOpacity style={styles.input} onPress={() => setShowNextDuePicker(true)}><Text>{vaxForm.next_due_date || 'Select date'}</Text></TouchableOpacity></View>
                <View style={styles.inputContainer}><Text style={styles.label}>Veterinarian</Text><TextInput style={styles.input} placeholder="Vet name" value={vaxForm.veterinarian} onChangeText={handleVetNameChange} />{vaxFormErrors.veterinarian ? <Text style={styles.errorText}>{vaxFormErrors.veterinarian}</Text> : null}</View>
                <View style={styles.inputContainer}><Text style={styles.label}>Vaccination Card Image</Text><View style={{ alignItems: 'flex-start' }}>{vaxImage ? (<View style={styles.vaxImageSelectedContainer}><Image source={{ uri:vaxImage }} style={styles.vaxImagePreview} /><TouchableOpacity style={styles.removeImageButton} onPress={() => setVaxImage(null)}><X size={16} color="#fff" /></TouchableOpacity></View>) : (<View style={styles.imageSelectionRow}><TouchableOpacity onPress={pickVaxImage} style={styles.selectionButton}><ImageIcon size={24} color="#0745a7" /><Text style={styles.selectionButtonText}>Gallery</Text></TouchableOpacity><TouchableOpacity onPress={takeVaxPhoto} style={styles.selectionButton}><Camera size={24} color="#0745a7" /><Text style={styles.selectionButtonText}>Camera</Text></TouchableOpacity></View>)}</View></View>
                <TouchableOpacity style={styles.submitButton} onPress={handleSaveVaccination} disabled={uploading}>{uploading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitButtonText}>{editingVax ? 'Update Vaccination' : 'Add Vaccination'}</Text>}</TouchableOpacity>
              </ScrollView>
              {showDateAdminPicker && (<DateTimePicker value={vaxForm.date_administered ? new Date(vaxForm.date_administered) : new Date()} mode="date" display="calendar" onChange={(event, selectedDate) => { setShowDateAdminPicker(false); if (selectedDate) { setVaxForm({ ...vaxForm, date_administered: selectedDate.toISOString().split('T')[0], }); } }} />)}
              {showNextDuePicker && (<DateTimePicker value={vaxForm.next_due_date ? new Date(vaxForm.next_due_date) : new Date()} mode="date" display="calendar" onChange={(event, selectedDate) => { setShowNextDuePicker(false); if (selectedDate) { setVaxForm({ ...vaxForm, next_due_date: selectedDate.toISOString().split('T')[0], }); } }} />)}
            </View>
          </KeyboardAvoidingView>
        </Modal>
            
        <Modal animationType="fade" transparent={true} visible={!!viewVaxImage} onRequestClose={() => setViewVaxImage(null)}>
          <View style={styles.fullImageModal}><TouchableOpacity style={styles.closeFullImage} onPress={() => setViewVaxImage(null)}><X size={30} color="#fff" /></TouchableOpacity>{viewVaxImage && <Image source={{ uri: viewVaxImage }} style={styles.fullImage} resizeMode="contain" />}</View>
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
                      <Text style={styles.historyDate}>Updated: {rec.date_administered ? new Date(rec.date_administered).toLocaleDateString() : 'N/A'}</Text>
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

  return ( 
    <View style={styles.container}> 
      <View style={styles.header}> 
        {isSearchActive ? ( 
          <View style={styles.searchBarContainer}>
            {/* UPDATED: Dynamic Placeholder to show current context */}
            <TextInput 
              style={styles.searchInput} 
              placeholder={selectedBarangay ? `Search in ${selectedBarangay}...` : "Search pets or owner..."} 
              placeholderTextColor="#cccccc" 
              value={searchTerm} 
              onChangeText={setSearchTerm} 
              autoFocus={true} 
            />
            <TouchableOpacity onPress={() => { setIsSearchActive(false); setSearchTerm(''); }} style={styles.searchIcon}><X size={24} color="#ffffff" /></TouchableOpacity>
          </View> 
        ) : ( 
          <>
            <View style={styles.headerTextContainer}>
              {isAdminView && selectedBarangay ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <TouchableOpacity onPress={() => setSelectedBarangay(null)}><ChevronLeft size={28} color="#ffffff" /></TouchableOpacity>
                  <View><Text style={styles.headerTitle}>{selectedBarangay}</Text><Text style={styles.headerSubtitle}>Biñan, Laguna</Text></View>
                </View>
              ) : (
                <View><Text style={styles.headerTitle}>{isAdminView ? 'List of all Pets' : 'My Pets'}</Text><Text style={styles.headerSubtitle}>{isAdminView ? 'Verified Record Management' : 'Registered and Verified'}</Text></View>
              )}
            </View>
            <View style={styles.headerRight}>
                {/* Filter Button for Admin */}
                {isAdminView && (
                    <TouchableOpacity onPress={() => setFilterModalVisible(true)} style={[styles.iconButton, {marginRight: 8}]}>
                        <ListFilter size={24} color={selectedBarangay ? "#ffd700" : "#ffffff"} /> 
                    </TouchableOpacity>
                )}
                <TouchableOpacity onPress={() => setIsSearchActive(true)} style={styles.iconButton}><Search size={24} color="#ffffff" /></TouchableOpacity>
            </View>
          </> 
        )}
      </View> 
        
      <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 100 }} ref={scrollViewRef} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0745a7']} />} onScroll={(e) => { if (!selectedBarangay && !selectedPet) { lastScrollY.current = e.nativeEvent.contentOffset.y; } }} scrollEventThrottle={16} contentOffset={!selectedBarangay && !selectedPet ? { x: 0, y: lastScrollY.current } : { x: 0, y: 0 }} > 
        {/* Show Grid ONLY if no barangay selected AND no search term. If searching, show Pet List. */}
        {isAdminView && !selectedBarangay && !searchTerm ? (
            <View>
              <View style={styles.barangayGrid}>
                {BARANGAYS.map((brgy) => {
                  const totalPets = pets.filter(p => { const owner = ownerDetailsMap[p.owner_id]; return owner?.barangay?.trim().toLowerCase() === brgy.trim().toLowerCase(); }).length;
                  return (
                    <TouchableOpacity key={brgy} style={styles.barangayCard} onPress={() => { setSelectedBarangay(brgy); setSearchTerm(''); setIsSearchActive(false); }}>
                       <View style={{flexDirection: 'row', alignItems: 'center', marginBottom: 6}}>
                           <MapPin size={20} color="#0745a7" style={{ marginRight: 6 }} />
                           <Text style={styles.barangayText}>{brgy}</Text>
                       </View>
                       <View style={{backgroundColor: '#e8f0fe', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12}}>
                           <Text style={styles.barangayCount}>{totalPets} Registered Pets</Text>
                       </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
        ) : (
            <>
              {loading ? (
                <View style={styles.loadingContainer}><ActivityIndicator size="large" color="#0745a7" /><Text style={styles.loadingText}>Loading pets...</Text></View>
              ) : filteredPets.length === 0 && !searchTerm ? ( 
                <View style={styles.emptyContainer}><PawPrint size={64} color="#6c757d" /><Text style={styles.emptyText}>No pets found</Text>{isAdminView && <Text style={styles.emptySubtext}>in {selectedBarangay}</Text>}{!isAdminView && <Text style={styles.emptySubtext}>Visit the vet admin to register your pet.</Text>}</View> 
              ) : filteredPets.length === 0 && searchTerm ? (
                <View style={styles.emptyContainer}><Search size={64} color="#6c757d" /><Text style={styles.emptyText}>No results</Text></View>
              ) : ( 
                filteredPets.map((pet) => { 
                  const isOwner = pet.owner_id === user?.uid; const canModify = isAdminView || isOwner; const isMenuOpen = openMenuPetId === pet.id; const details = ownerDetailsMap[pet.owner_id]; 
                  return (
                    <View key={pet.id} style={[styles.petCard, { zIndex: isMenuOpen ? 1000 : 1 }]}> 
                      <TouchableOpacity style={styles.petContentArea} onPress={() => handlePetPress(pet)} activeOpacity={0.7}> 
                        <View style={styles.petIcon}> 
                          {/* @ts-ignore */}
                          {pet.image_url ? (
                            <Image source={{ uri: pet.image_url }} style={{ width: 60, height: 60, borderRadius: 30 }} /> 
                          ) : (
                            <PawPrint size={32} color="#0745a7" />
                          )}
                        </View> 
                        <View style={styles.petInfo}> 
                          <Text style={styles.petName}>{pet.name}</Text> 
                          <Text style={styles.petDetails}>{pet.species} {pet.breed ? `• ${pet.breed}` : ''}</Text> 
                          <Text style={styles.petAge}>{calculateAge(pet.birthdate)} old</Text> 
                          {isAdminView && (
                            <View style={{marginTop: 6, borderTopWidth: 1, borderTopColor: '#f1f3f5', paddingTop: 4}}>
                                <Text style={styles.petOwner}>Owner: {details?.name || 'Loading...'}</Text>
                                {/* Display Email in Admin Pet Card */}
                                <Text style={{fontSize: 12, color: '#0745a7', marginTop: 1}}>📧 {details?.email || ''}</Text>
                                <Text style={[styles.petBarangay, { color: '#495057', fontSize: 12, marginTop: 2 }]}>📞 {details?.phone || 'No contact info'}</Text>
                                {!selectedBarangay && (<Text style={styles.petBarangay}>📍 {details?.barangay || 'Unknown'}</Text>)}
                            </View>
                          )}
                        </View> 
                      </TouchableOpacity> 
                      {canModify && (
                        <View style={styles.menuWrapper}>
                          <TouchableOpacity onPress={() => setOpenMenuPetId(isMenuOpen ? null : pet.id)} style={styles.menuIconButton} hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}><MoreVertical size={24} color="#6c757d" /></TouchableOpacity>
                          {isMenuOpen && (
                            <View style={styles.dropdownMenu}>
                              <TouchableOpacity style={styles.dropdownItem} onPress={() => { setOpenMenuPetId(null); openEditModal(pet); }}><Pencil size={16} color="#333" /><Text style={styles.dropdownText}>Edit</Text></TouchableOpacity>
                              {isAdminView && (<><View style={styles.dropdownDivider} /><TouchableOpacity style={styles.dropdownItem} onPress={() => { setOpenMenuPetId(null); handleDeletePet(pet); }}><Trash2 size={16} color="#dc3545" /><Text style={[styles.dropdownText, { color: '#dc3545' }]}>Delete</Text></TouchableOpacity></>)}
                            </View>
                          )}
                        </View>
                      )}
                    </View> 
                  ); 
                })
              )}
            </>
        )}
      </ScrollView> 
        
      {(isAdminView || user) && (<TouchableOpacity style={styles.fab} onPress={modalVisible ? closePetModal : () => setModalVisible(true)}><Plus size={28} color="#ffffff" /></TouchableOpacity>)}
        
      {/* ADD PET MODAL */}
      <Modal animationType="slide" transparent={true} visible={modalVisible} onRequestClose={closePetModal}>
        <KeyboardAvoidingView style={styles.modalContainer} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}><Text style={styles.modalTitle}>Register New Pet</Text><TouchableOpacity onPress={closePetModal}><X size={24} color="#495057" /></TouchableOpacity></View>
            <ScrollView style={styles.modalForm} keyboardShouldPersistTaps="handled">
              
              {/* Only show owner selection if Admin */}
              {isAdminView && (
                <View style={[styles.inputContainer, { zIndex: 200 }]}> 
                  <Text style={styles.label}>Owner *</Text>
                  <View style={styles.searchableDropdownContainer}>
                    <View style={styles.searchInputWrapper}>
                      <Search size={20} color="#6c757d" style={{marginRight: 8}} />
                      <TextInput style={styles.dropdownSearchInput} placeholder="Type Owner Name or Email..." value={ownerSearchText} onChangeText={handleOwnerSearch} onFocus={() => { setShowOwnerDropdown(true); if(!ownerSearchText) setFilteredUsers(usersList); }} />
                      {ownerSearchText.length > 0 && (<TouchableOpacity onPress={() => { setOwnerSearchText(''); setFormData({...formData, owner_id: ''}); setFilteredUsers(usersList); }}><X size={20} color="#6c757d" /></TouchableOpacity>)}
                    </View>
                    {showOwnerDropdown && (
                      <View style={[styles.dropdownList, { maxHeight: 200 }]}>
                        <ScrollView nestedScrollEnabled={true} keyboardShouldPersistTaps="handled">
                          {filteredUsers.length > 0 ? (filteredUsers.map((userOption) => (
                            <TouchableOpacity key={userOption.id} style={styles.dropdownItem} onPress={() => selectOwner(userOption)}>
                                <View>
                                    <Text style={styles.dropdownItemText}>{userOption.name}</Text>
                                    {/* Display Email in Search Results */}
                                    <Text style={{fontSize: 11, color: '#0745a7', fontWeight: '500'}}>📧 {userOption.email}</Text>
                                    <Text style={{fontSize: 10, color: '#666'}}>📍 {userOption.barangay}</Text>
                                </View>
                            </TouchableOpacity>
                          ))) : (<View style={{padding: 12, alignItems: 'center'}}><Text style={{color: '#6c757d'}}>No owner found.</Text></View>)}
                        </ScrollView>
                      </View>
                    )}
                  </View>
                </View>
              )}

              <View style={styles.inputContainer}>
                  <Text style={styles.label}>Pet Photo</Text>
                  <View style={{ alignItems: 'flex-start' }}>
                    {image ? (
                        <View style={styles.vaxImageSelectedContainer}>
                            <Image source={{ uri: image }} style={styles.vaxImagePreview} />
                            <TouchableOpacity style={styles.removeImageButton} onPress={() => setImage(null)}>
                                <X size={16} color="#fff" />
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <View style={styles.imageSelectionRow}>
                            <TouchableOpacity onPress={() => pickImage(false)} style={styles.selectionButton}>
                                <ImageIcon size={24} color="#0745a7" />
                                <Text style={styles.selectionButtonText}>Gallery</Text>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => takeImage(false)} style={styles.selectionButton}>
                                <Camera size={24} color="#0745a7" />
                                <Text style={styles.selectionButtonText}>Camera</Text>
                            </TouchableOpacity>
                        </View>
                    )}
                  </View>
              </View>

              {/* FIXED: DISABLED DROPDOWN FOR NEW PETS */}
              <View style={[styles.inputContainer, { zIndex: 100 }]}>
                <Text style={styles.label}>Initial Status</Text>
                <TextInput style={[styles.input, {backgroundColor: '#e9ecef', color: '#6c757d'}]} value="Healthy" editable={false} />
              </View>

              <View style={styles.inputContainer}><Text style={styles.label}>Pet Name *</Text><TextInput style={styles.input} placeholder="Enter pet name" value={formData.name} onChangeText={handleNameChange} />{formErrors.name ? <Text style={styles.errorText}>{formErrors.name}</Text> : null}</View>
              <View style={[styles.inputContainer, { zIndex: 90 }]}> 
                <Text style={styles.label}>Species *</Text>
                <TouchableOpacity style={styles.dropdownHeader} onPress={() => setShowSpeciesDropdown(!showSpeciesDropdown)}><Text style={styles.dropdownHeaderText}>{isCustomSpecies ? '(Others) Please specify' : (formData.species || 'Select Species')}</Text>{showSpeciesDropdown ? <ChevronUp size={20} color="#495057" /> : <ChevronDown size={20} color="#495057" />}</TouchableOpacity>
                {showSpeciesDropdown && (
                  <View style={styles.dropdownList}>
                    {['Dog', 'Cat', '(Others) Please specify'].map((item) => (<TouchableOpacity key={item} style={styles.dropdownItem} onPress={() => { if (item === '(Others) Please specify') { setIsCustomSpecies(true); setFormData({ ...formData, species: '' }); } else { setIsCustomSpecies(false); setFormData({ ...formData, species: item }); } setShowSpeciesDropdown(false); }}><Text style={styles.dropdownItemText}>{item}</Text></TouchableOpacity>))}
                  </View>
                )}
                {isCustomSpecies && (<TextInput style={[styles.input, { marginTop: 10 }]} placeholder="Type species (e.g. Bird)" value={formData.species} onChangeText={handleSpeciesChange} />)}
                {formErrors.species ? <Text style={styles.errorText}>{formErrors.species}</Text> : null}
              </View>
              
              <View style={[styles.inputContainer, { zIndex: 80 }]}>
                <Text style={styles.label}>Breed</Text>
                <TextInput style={styles.input} placeholder="Enter breed" value={formData.breed} onChangeText={handleBreedChange} onFocus={() => setActiveInput('breed')} />
                {activeInput === 'breed' && uniqueBreeds.length > 0 && (
                    <View style={styles.dropdownList}>
                        {uniqueBreeds.filter(b => b.toLowerCase().includes((formData.breed || '').toLowerCase())).slice(0, 3).map((suggestion, index) => (
                            <TouchableOpacity key={index} style={styles.dropdownItem} onPress={() => { setFormData({...formData, breed: suggestion}); setActiveInput(null); }}><Text style={styles.dropdownItemText}>{suggestion}</Text></TouchableOpacity>
                        ))}
                    </View>
                )}
                {formErrors.breed ? <Text style={styles.errorText}>{formErrors.breed}</Text> : null}
              </View>

              <View style={[styles.inputContainer, { zIndex: 70 }]}>
                <Text style={styles.label}>Color</Text>
                <TextInput style={styles.input} placeholder="Enter color" value={formData.color} onChangeText={handleColorChange} onFocus={() => setActiveInput('color')} />
                {activeInput === 'color' && uniqueColors.length > 0 && (
                    <View style={styles.dropdownList}>
                        {uniqueColors.filter(c => c.toLowerCase().includes((formData.color || '').toLowerCase())).slice(0, 3).map((suggestion, index) => (
                            <TouchableOpacity key={index} style={styles.dropdownItem} onPress={() => { setFormData({...formData, color: suggestion}); setActiveInput(null); }}><Text style={styles.dropdownItemText}>{suggestion}</Text></TouchableOpacity>
                        ))}
                    </View>
                )}
                {formErrors.color ? <Text style={styles.errorText}>{formErrors.color}</Text> : null}
              </View>
              
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Birthdate</Text>
                <TouchableOpacity style={styles.input} onPress={() => setShowBirthdatePicker(true)}>
                    <Text>{formData.birthdate ? formData.birthdate.toLocaleDateString() : 'Select Date'}</Text>
                    <Calendar size={20} color="#6c757d" style={{position: 'absolute', right: 12, top: 12}}/>
                </TouchableOpacity>
                {showBirthdatePicker && (
                    <DateTimePicker value={formData.birthdate || new Date()} mode="date" display="default" maximumDate={new Date()} onChange={(event, selectedDate) => { setShowBirthdatePicker(false); if (selectedDate) setFormData({ ...formData, birthdate: selectedDate }); }} />
                )}
              </View>

              <View style={styles.inputContainer}><Text style={styles.label}>Gender</Text><View style={styles.genderContainer}>{['Male', 'Female'].map((g) => (<TouchableOpacity key={g} style={[styles.genderButton, formData.gender === g && styles.genderButtonActive]} onPress={() => setFormData({ ...formData, gender: g as 'Male' | 'Female' })}><Text style={[styles.genderText, formData.gender === g && styles.genderTextActive]}>{g}</Text></TouchableOpacity>))}</View></View>
              
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Weight</Text>
                <View style={styles.weightInputGroup}><TextInput style={styles.weightInput} placeholder="0.0" keyboardType="numeric" value={formData.weight} onChangeText={handleWeightChange} /><Text style={styles.weightSuffix}>kg</Text></View>
                {formErrors.weight ? <Text style={styles.errorText}>{formErrors.weight}</Text> : null}
              </View>
              
              <View style={styles.inputContainer}><Text style={styles.label}>Notes</Text><TextInput style={[styles.input, styles.textArea]} placeholder="Additional notes" value={formData.notes} onChangeText={(text) => setFormData({ ...formData, notes: text })} multiline /></View>
              <TouchableOpacity style={styles.submitButton} onPress={handleAddPet} disabled={uploading}>{uploading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitButtonText}>Add Pet</Text>}</TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
        
      {/* Edit Modal */}
      <Modal animationType="slide" transparent={true} visible={editModalVisible} onRequestClose={() => setEditModalVisible(false)}>
        <KeyboardAvoidingView style={styles.modalContainer} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}><Text style={styles.modalTitle}>Edit Pet Info</Text><TouchableOpacity onPress={() => setEditModalVisible(false)}><X size={24} color="#495057" /></TouchableOpacity></View>
            <ScrollView style={styles.modalForm} keyboardShouldPersistTaps="handled">
              <View style={styles.inputContainer}>
                  <Text style={styles.label}>Pet Photo</Text>
                  <View style={{ alignItems: 'flex-start' }}>
                    {editImage ? (
                        <View style={styles.vaxImageSelectedContainer}>
                            <Image source={{ uri: editImage }} style={styles.vaxImagePreview} />
                            <TouchableOpacity style={styles.removeImageButton} onPress={() => setEditImage(null)}><X size={16} color="#fff" /></TouchableOpacity>
                        </View>
                    ) : (
                        <View style={styles.imageSelectionRow}>
                            <TouchableOpacity onPress={() => pickImage(true)} style={styles.selectionButton}><ImageIcon size={24} color="#0745a7" /><Text style={styles.selectionButtonText}>Gallery</Text></TouchableOpacity>
                            <TouchableOpacity onPress={() => takeImage(true)} style={styles.selectionButton}><Camera size={24} color="#0745a7" /><Text style={styles.selectionButtonText}>Camera</Text></TouchableOpacity>
                        </View>
                    )}
                  </View>
              </View>

              <View style={[styles.inputContainer, { zIndex: 100 }]}>
                <Text style={styles.label}>Status</Text>
                <TouchableOpacity style={styles.dropdownHeader} onPress={() => setShowAddStatusDropdown(!showAddStatusDropdown)}>
                  <Text style={styles.dropdownHeaderText}>{editFormData.status}</Text>{showAddStatusDropdown ? <ChevronUp size={20} color="#495057" /> : <ChevronDown size={20} color="#495057" />}
                </TouchableOpacity>
                {showAddStatusDropdown && (
                  <View style={styles.dropdownList}>
                    {STATUS_OPTIONS.map((status) => (<TouchableOpacity key={status} style={styles.dropdownItem} onPress={() => { /* @ts-ignore */ setEditFormData({ ...editFormData, status: status }); setShowAddStatusDropdown(false); }}><Text style={styles.dropdownItemText}>{status}</Text></TouchableOpacity>))}
                  </View>
                )}
              </View>

              <View style={styles.inputContainer}><Text style={styles.label}>Pet Name *</Text><TextInput style={styles.input} placeholder="Enter pet name" value={editFormData.name} onChangeText={handleEditNameChange} />{editFormErrors.name ? <Text style={styles.errorText}>{editFormErrors.name}</Text> : null}</View>
              
              <View style={[styles.inputContainer, { zIndex: 90 }]}> 
                <Text style={styles.label}>Species *</Text>
                <TouchableOpacity style={styles.dropdownHeader} onPress={() => setShowEditSpeciesDropdown(!showEditSpeciesDropdown)}><Text style={styles.dropdownHeaderText}>{isEditCustomSpecies ? '(Others) Please specify' : (editFormData.species || 'Select Species')}</Text>{showEditSpeciesDropdown ? <ChevronUp size={20} color="#495057" /> : <ChevronDown size={20} color="#495057" />}</TouchableOpacity>
                {showEditSpeciesDropdown && (
                  <View style={styles.dropdownList}>
                    {['Dog', 'Cat', '(Others) Please specify'].map((item) => (<TouchableOpacity key={item} style={styles.dropdownItem} onPress={() => { if (item === '(Others) Please specify') { setIsEditCustomSpecies(true); setEditFormData({ ...editFormData, species: '' }); } else { setIsEditCustomSpecies(false); setEditFormData({ ...editFormData, species: item }); } setShowEditSpeciesDropdown(false); }}><Text style={styles.dropdownItemText}>{item}</Text></TouchableOpacity>))}</View>
                )}
                {isEditCustomSpecies && (<TextInput style={[styles.input, { marginTop: 10 }]} placeholder="Type species (e.g. Bird)" value={editFormData.species} onChangeText={handleEditSpeciesChange} />)}
                {editFormErrors.species ? <Text style={styles.errorText}>{editFormErrors.species}</Text> : null}
              </View>
              
              <View style={[styles.inputContainer, { zIndex: 80 }]}>
                <Text style={styles.label}>Breed</Text>
                <TextInput style={styles.input} placeholder="Enter breed" value={editFormData.breed} onChangeText={handleEditBreedChange} onFocus={() => setActiveInput('breed')} />
                {activeInput === 'breed' && uniqueBreeds.length > 0 && (
                    <View style={styles.dropdownList}>
                        {uniqueBreeds.filter(b => b.toLowerCase().includes((editFormData.breed || '').toLowerCase())).slice(0, 3).map((suggestion, index) => (
                            <TouchableOpacity key={index} style={styles.dropdownItem} onPress={() => { setEditFormData({...editFormData, breed: suggestion}); setActiveInput(null); }}><Text style={styles.dropdownItemText}>{suggestion}</Text></TouchableOpacity>
                        ))}
                    </View>
                )}
                {editFormErrors.breed ? <Text style={styles.errorText}>{editFormErrors.breed}</Text> : null}
              </View>

              <View style={[styles.inputContainer, { zIndex: 70 }]}>
                <Text style={styles.label}>Color</Text>
                <TextInput style={styles.input} placeholder="Enter color" value={editFormData.color} onChangeText={handleEditColorChange} onFocus={() => setActiveInput('color')} />
                {activeInput === 'color' && uniqueColors.length > 0 && (
                    <View style={styles.dropdownList}>
                        {uniqueColors.filter(c => c.toLowerCase().includes((editFormData.color || '').toLowerCase())).slice(0, 3).map((suggestion, index) => (
                            <TouchableOpacity key={index} style={styles.dropdownItem} onPress={() => { setEditFormData({...editFormData, color: suggestion}); setActiveInput(null); }}><Text style={styles.dropdownItemText}>{suggestion}</Text></TouchableOpacity>
                        ))}
                    </View>
                )}
                {editFormErrors.color ? <Text style={styles.errorText}>{editFormErrors.color}</Text> : null}
              </View>
              
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Birthdate</Text>
                <TouchableOpacity style={styles.input} onPress={() => setShowEditBirthdatePicker(true)}><Text>{editFormData.birthdate instanceof Date ? editFormData.birthdate.toLocaleDateString() : 'Select Date'}</Text><Calendar size={20} color="#6c757d" style={{position: 'absolute', right: 12, top: 12}}/></TouchableOpacity>
                {showEditBirthdatePicker && (<DateTimePicker value={editFormData.birthdate instanceof Date ? editFormData.birthdate : new Date()} mode="date" display="default" maximumDate={new Date()} onChange={(event, selectedDate) => { setShowEditBirthdatePicker(false); if (selectedDate) setEditFormData({ ...editFormData, birthdate: selectedDate }); }} />)}
              </View>

              <View style={styles.inputContainer}><Text style={styles.label}>Gender</Text><View style={styles.genderContainer}>{['Male', 'Female'].map((g) => (<TouchableOpacity key={g} style={[styles.genderButton, editFormData.gender === g && styles.genderButtonActive]} onPress={() => setEditFormData({ ...formData, gender: g as 'Male' | 'Female' })}><Text style={[styles.genderText, editFormData.gender === g && styles.genderTextActive]}>{g}</Text></TouchableOpacity>))}</View></View>
              <View style={styles.inputContainer}><Text style={styles.label}>Weight (kg)</Text><TextInput style={styles.input} placeholder="Enter weight" keyboardType="numeric" value={editFormData.weight} onChangeText={handleEditWeightChange} />{editFormErrors.weight ? <Text style={styles.errorText}>{editFormErrors.weight}</Text> : null}</View>
              <View style={styles.inputContainer}><Text style={styles.label}>Notes</Text><TextInput style={[styles.input, styles.textArea]} placeholder="Additional notes" value={editFormData.notes} onChangeText={(text) => setEditFormData({ ...editFormData, notes: text })} multiline /></View>
              <TouchableOpacity style={styles.submitButton} onPress={handleSaveEdit} disabled={uploading}>{uploading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitButtonText}>Save Changes</Text>}</TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* NEW: FILTER MODAL */}
      <Modal animationType="slide" transparent={true} visible={filterModalVisible} onRequestClose={() => setFilterModalVisible(false)}>
        <View style={styles.modalContainer}>
          <View style={[styles.modalContent, { maxHeight: '60%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filter by Barangay</Text>
              <TouchableOpacity onPress={() => setFilterModalVisible(false)}><X size={24} color="#495057" /></TouchableOpacity>
            </View>
            <ScrollView>
              <TouchableOpacity 
                  style={[styles.dropdownItem, { justifyContent: 'space-between', backgroundColor: !selectedBarangay ? '#e8f0fe' : '#fff' }]}
                  onPress={() => { setSelectedBarangay(null); setFilterModalVisible(false); }}
              >
                  <Text style={[styles.dropdownText, { fontWeight: !selectedBarangay ? 'bold' : 'normal', color: !selectedBarangay ? '#0745a7' : '#333' }]}>Show All (Grid View)</Text>
                  {!selectedBarangay && <Check size={18} color="#0745a7" />}
              </TouchableOpacity>
              <View style={styles.dropdownDivider} />
              {BARANGAYS.map((brgy) => (
                  <TouchableOpacity 
                      key={brgy}
                      style={[styles.dropdownItem, { justifyContent: 'space-between', backgroundColor: selectedBarangay === brgy ? '#e8f0fe' : '#fff' }]}
                      onPress={() => { setSelectedBarangay(brgy); setFilterModalVisible(false); }}
                  >
                      <Text style={[styles.dropdownText, { fontWeight: selectedBarangay === brgy ? 'bold' : 'normal', color: selectedBarangay === brgy ? '#0745a7' : '#333' }]}>{brgy}</Text>
                      {selectedBarangay === brgy && <Check size={18} color="#0745a7" />}
                  </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View> 
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  header: { backgroundColor: '#0745a7', paddingHorizontal: 20, paddingTop: 60, paddingBottom: 15, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomLeftRadius: 30, borderBottomRightRadius: 30, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 5, elevation: 8, zIndex: 1 },
  headerTextContainer: { flex: 1, justifyContent: 'center', alignItems: 'flex-start' },
  headerLeft: { width: 40, alignItems: 'flex-start', justifyContent: 'center' }, headerCenter: { flex: 1, alignItems: 'center', justifyContent: 'center' }, headerRight: { paddingLeft: 10, justifyContent: 'center', alignItems: 'center', flexDirection: 'row' },
  headerTitle: { fontSize: 22, fontWeight: 'bold', color: '#ffffff', textAlign: 'left' }, headerSubtitle: { fontSize: 13, color: '#e8f5e8', marginTop: 2, textAlign: 'left' },
  searchBarContainer: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#3563b7', borderRadius: 8, paddingHorizontal: 10, height: 40 }, searchInput: { flex: 1, color: '#ffffff', fontSize: 16, padding: 0 }, searchIcon: { padding: 5 }, iconButton: { padding: 5 },
  content: { flex: 1, padding: 20 }, loadingContainer: { padding: 40, alignItems: 'center' }, loadingText: { fontSize: 16, color: '#6c757d', marginTop: 10 }, emptyContainer: { padding: 40, alignItems: 'center' }, emptyText: { fontSize: 18, fontWeight: '600', color: '#495057', marginTop: 16 }, emptySubtext: { fontSize: 14, color: '#6c757d', marginTop: 4 }, searchResultLabel: { fontSize: 14, color: '#6c757d', marginBottom: 10, fontStyle: 'italic' },
  barangayGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingBottom: 40 }, 
  barangayCard: { width: '48%', backgroundColor: '#fff', padding: 16, borderRadius: 16, marginBottom: 16, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 4, borderWidth: 1, borderColor: '#f0f0f0' }, 
  barangayText: { fontSize: 16, fontWeight: '700', color: '#333', textAlign: 'center' }, 
  barangayCount: { fontSize: 12, color: '#0745a7', fontWeight: '600' },
  petCard: { backgroundColor: '#ffffff', borderRadius: 12, padding: 16, marginBottom: 12, flexDirection: 'row', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 2 }, petContentArea: { flex: 1, flexDirection: 'row', alignItems: 'center' }, menuWrapper: { marginLeft: 8, position: 'relative', justifyContent: 'center', alignItems: 'center' }, menuIconButton: { padding: 8, zIndex: 10 }, dropdownMenu: { position: 'absolute', right: 0, top: 30, backgroundColor: 'white', borderRadius: 8, paddingVertical: 4, width: 120, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4, elevation: 5, zIndex: 9999 }, dropdownItem: { flexDirection: 'row', alignItems: 'center', padding: 10, gap: 8 }, dropdownText: { fontSize: 14, fontWeight: '500', color: '#333' }, dropdownDivider: { height: 1, backgroundColor: '#f1f3f5', marginHorizontal: 8 },
  petIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#dce7f2ff', justifyContent: 'center', alignItems: 'center', marginRight: 16, overflow: 'hidden' }, petInfo: { flex: 1 }, petName: { fontSize: 18, fontWeight: '700', color: '#212529', marginBottom: 4 }, petDetails: { fontSize: 14, color: '#495057', marginBottom: 2 }, petAge: { fontSize: 13, color: '#6c757d' }, petOwner: { fontSize: 13, fontWeight: '600', color: '#0745a7', marginTop: 4 }, petBarangay: { fontSize: 12, color: '#0745a7', marginTop: 2, fontStyle: 'italic' },
  fab: { position: 'absolute', right: 20, bottom: 80, width: 60, height: 60, borderRadius: 30, backgroundColor: '#0745a7', justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 8 },
  modalContainer: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.5)' }, modalContent: { backgroundColor: '#ffffff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '90%' }, modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }, modalTitle: { fontSize: 22, fontWeight: '700', color: '#212529' }, modalForm: { maxHeight: '100%' },
  inputContainer: { marginBottom: 16 }, label: { fontSize: 14, fontWeight: '500', color: '#495057', marginBottom: 8 }, input: { backgroundColor: '#f8f9fa', borderWidth: 1, borderColor: '#dee2e6', borderRadius: 8, padding: 12, fontSize: 16 }, textArea: { height: 80, textAlignVertical: 'top' }, genderContainer: { flexDirection: 'row', gap: 12 }, genderButton: { flex: 1, padding: 12, borderRadius: 8, borderWidth: 2, borderColor: '#dee2e6', backgroundColor: '#ffffff', alignItems: 'center' }, genderButtonActive: { borderColor: '#0745a7', backgroundColor: '#c3cbf5ff' }, genderText: { fontSize: 14, fontWeight: '500', color: '#6c757d' }, genderTextActive: { color: '#0745a7', fontWeight: '600' }, submitButton: { backgroundColor: '#0745a7', borderRadius: 8, padding: 16, alignItems: 'center', marginTop: 8, marginBottom: 20 }, submitButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  detailCard: { backgroundColor: '#ffffff', borderRadius: 12, padding: 16, marginBottom: 20 }, detailRow: { flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f1f3f5' }, detailLabel: { fontSize: 14, fontWeight: '600', color: '#495057', width: 100 }, detailValue: { fontSize: 14, color: '#212529', flex: 1 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 8 }, sectionTitle: { fontSize: 18, fontWeight: '700', color: '#212529' }, vaccineCard: { backgroundColor: '#ffffff', borderRadius: 12, padding: 16, marginBottom: 12 }, vaccineName: { fontSize: 16, fontWeight: '700', color: '#212529', marginBottom: 4 }, vaccineDate: { fontSize: 14, color: '#495057', marginBottom: 2 }, vaccineDue: { fontSize: 14, color: '#0745a7', fontWeight: '500', marginBottom: 2 }, vaccineVet: { fontSize: 13, color: '#6c757d' }, errorText: { color: 'red', fontSize: 12, marginTop: 4 },
  placeholderImage: { width: 100, height: 100, borderRadius: 50, backgroundColor: '#c3cbf5ff', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#dee2e6', borderStyle: 'dashed' }, sectionTitleSmall: { fontSize: 16, fontWeight: '600', color: '#495057', marginBottom: 8 }, vaxImagePicker: { width: 150, height: 100, borderRadius: 8, borderWidth: 1, borderColor: '#0745a7', borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center', backgroundColor: '#f0f4ff', overflow: 'hidden' }, vaxImagePreview: { width: '100%', height: '100%' }, placeholderVaxImage: { alignItems: 'center' }, vaxCardPreview: { height: 180, backgroundColor: '#333', borderRadius: 12, overflow: 'hidden', position: 'relative', justifyContent: 'center', alignItems: 'center', marginBottom: 8 }, vaxCardImage: { width: '100%', height: '100%', opacity: 0.8 }, vaxCardOverlay: { position: 'absolute', justifyContent: 'center', alignItems: 'center' }, vaxCardText: { color: 'white', fontWeight: '600', marginTop: 4 }, historyButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 10, backgroundColor: '#e8f0fe', borderRadius: 8, gap: 8 }, historyButtonText: { color: '#0745a7', fontWeight: '600' }, fullImageModal: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center' }, fullImage: { width: '100%', height: '80%' }, closeFullImage: { position: 'absolute', top: 50, right: 30, zIndex: 10 }, historyCardItem: { flexDirection: 'row', padding: 10, borderBottomWidth: 1, borderBottomColor: '#eee', alignItems: 'center' }, historyImage: { width: 60, height: 60, borderRadius: 8, backgroundColor: '#ddd' }, historyDate: { fontSize: 14, fontWeight: '600', color: '#333' }, historyVaccine: { fontSize: 13, color: '#666' }, imageSelectionRow: { flexDirection: 'row', gap: 12 }, selectionButton: { width: 100, height: 80, borderRadius: 8, borderWidth: 1, borderColor: '#0745a7', borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center', backgroundColor: '#f0f4ff' }, selectionButtonText: { fontSize: 12, color: '#0745a7', marginTop: 4, fontWeight: '500' }, vaxImageSelectedContainer: { width: 150, height: 100, borderRadius: 8, overflow: 'hidden', position: 'relative', borderWidth: 1, borderColor: '#dee2e6' }, removeImageButton: { position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 12, width: 24, height: 24, justifyContent: 'center', alignItems: 'center' },
  dropdownHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8f9fa', borderWidth: 1, borderColor: '#dee2e6', borderRadius: 8, padding: 12 }, dropdownHeaderText: { fontSize: 16, color: '#212529' }, dropdownList: { marginTop: 4, backgroundColor: '#fff', borderWidth: 1, borderColor: '#dee2e6', borderRadius: 8, overflow: 'hidden' }, dropdownItemText: { fontSize: 16, color: '#212529' }, searchableDropdownContainer: { position: 'relative' }, searchInputWrapper: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8f9fa', borderWidth: 1, borderColor: '#dee2e6', borderRadius: 8, paddingHorizontal: 12, height: 50 }, dropdownSearchInput: { flex: 1, fontSize: 16, color: '#212529', height: '100%' },
  
  // NEW: Weight Input Styles
  weightInputGroup: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8f9fa', borderWidth: 1, borderColor: '#dee2e6', borderRadius: 8, paddingHorizontal: 12, height: 50 },
  weightInput: { flex: 1, fontSize: 16, color: '#212529', padding: 0, height: '100%' },
  weightSuffix: { fontSize: 16, fontWeight: '600', color: '#6c757d', marginLeft: 8 },
});