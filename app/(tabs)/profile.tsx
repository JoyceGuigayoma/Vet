import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    TextInput,
    Modal,
    Alert,
    Platform,
    Image,
    ActivityIndicator,
    FlatList, 
    KeyboardAvoidingView 
} from 'react-native';
// *** REQUIRED: Install this package using 'npm install @react-native-community/datetimepicker' ***
import DateTimePicker from '@react-native-community/datetimepicker'; 
// *** REQUIRED: Install this package using 'npx expo install @react-native-picker/picker' ***
import { Picker } from '@react-native-picker/picker';

// 👇 IMPORT THE NOTIFICATION FUNCTION HERE (Adjust path if needed)
import { sendAnnouncementNotification } from '@/lib/notifications'; 

import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'expo-router';
import {
    UserCircle,
    LogOut,
    Shield,
    X,
    Settings,
    FileText,
    Bell,
    HeartPulse,
    Image as ImageIcon,
    Camera,
    Calendar,
    Clock,
    MapPin,
    Plus,
    Trash2,
    BarChart2,
    Users,
    RefreshCw,
    PawPrint,
    MessageSquare, 
    BookOpen,      
    MoreVertical,
    Send,
    Edit3,
    Save
} from 'lucide-react-native';
import {
    getFirestore,
    doc,
    updateDoc,
    addDoc,
    collection,
    serverTimestamp,
    query,
    where,
    orderBy,
    limit,
    getDocs,
    setDoc,
    deleteDoc,
    getDoc 
} from 'firebase/firestore';
import { getAuth, signOut as firebaseSignOut, deleteUser } from 'firebase/auth'; 
import { app } from '@/lib/firebaseConfig';
import * as ImagePicker from 'expo-image-picker';

const db = getFirestore(app);
const auth = getAuth(app);

// --- CLOUDINARY CONFIGURATION ---
const CLOUDINARY_URL = 'https://api.cloudinary.com/393884947157793/dndjugopc/image/upload';
const CLOUDINARY_CLOUD_NAME = 'dndjugopc';
const CLOUDINARY_UPLOAD_PRESET = 'vetassistbinan'; 
// --------------------------------------------------------

// 👇 LIST OF BARANGAYS ADDED HERE
const BARANGAY_LIST = [
  "Biñan, Biñan City, Laguna",
  "Bungahan, Biñan City, Laguna",
  "Canlalay, Biñan City, Laguna",
  "Casile, Biñan City, Laguna",
  "Dela Paz, Biñan City, Laguna",
  "Ganado, Biñan City, Laguna",
  "Langkiwa, Biñan City, Laguna",
  "Loma, Biñan City, Laguna",
  "Malaban, Biñan City, Laguna",
  "Malamig, Biñan City, Laguna",
  "Mampalasan, Biñan City, Laguna",
  "Platero, Biñan City, Laguna",
  "Poblacion, Biñan City, Laguna",
  "San Antonio, Biñan City, Laguna",
  "San Francisco, Biñan City, Laguna",
  "San Jose, Biñan City, Laguna",
  "San Vicente, Biñan City, Laguna",
  "Santo Domingo, Biñan City, Laguna",
  "Santo Niño, Biñan City, Laguna",
  "Santo Tomas, Biñan City, Laguna",
  "Soro-soro, Biñan City, Laguna",
  "Timbao, Biñan City, Laguna",
  "Tubigan, Biñan City, Laguna",
  "Zapote, Biñan City, Laguna"
];

// *** DEFAULT TERMS CONTENT ***
const DEFAULT_TERMS = `
WELCOME TO VETASSIST BIÑAN

1. ACCEPTANCE OF TERMS
By accessing and using the VetAssist Biñan mobile application, you accept and agree to be bound by the terms and provision of this agreement.

2. SERVICE DESCRIPTION
VetAssist Biñan provides information regarding veterinary services, city ordinances, pet health modules, and clinic announcements for the City of Biñan.

3. USER RESPONSIBILITIES
- You agree to provide accurate and current information when creating your profile.
- You are responsible for maintaining the confidentiality of your account.
- Any abusive, threatening, or inappropriate behavior in feedback or interactions is strictly prohibited.

4. MEDICAL DISCLAIMER
The content provided in this app (educational modules, health tips) is for informational purposes only. It is NOT a substitute for professional veterinary advice, diagnosis, or treatment. Always seek the advice of your veterinarian with any questions you may have regarding a medical condition.

5. PRIVACY POLICY
We respect your privacy. Personal information (Name, Address, Phone) is collected solely for verification and service delivery purposes within Biñan City. We do not sell your data to third parties.

6. MODIFICATIONS
The App Administration reserves the right to modify these terms at any time. Users will be notified of significant changes through app announcements.

7. CONTACT
For concerns regarding these terms, please use the Feedback feature in the app.
`;

// *** TYPE DEFINITION FOR FEEDBACK ***
interface FeedbackData {
    id: string;
    userId: string;
    userName: string;
    content: string;
    createdAt: any;
    adminReply?: string;
    replyAt?: any;
}

export default function ProfileScreen() {
    const { user, profile, refreshProfile } = useAuth();
    const router = useRouter();

    const [editModalVisible, setEditModalVisible] = useState(false);
    const [announcementModalVisible, setAnnouncementModalVisible] = useState(false);
    const [moduleModalVisible, setModuleModalVisible] = useState(false);
    const [clinicInfoModalVisible, setClinicInfoModalVisible] = useState(false);
    const [ordinanceModalVisible, setOrdinanceModalVisible] = useState(false);
    
    // *** SETTINGS & FEEDBACK STATE ***
    const [settingsMenuVisible, setSettingsMenuVisible] = useState(false);
    const [feedbackModalVisible, setFeedbackModalVisible] = useState(false);
    const [feedbackText, setFeedbackText] = useState('');
    const [feedbacksList, setFeedbacksList] = useState<FeedbackData[]>([]);
    const [loadingFeedback, setLoadingFeedback] = useState(false);
    // For Admin Reply inputs: key is feedback ID, value is text
    const [replyInputs, setReplyInputs] = useState<{ [key: string]: string }>({});

    // *** TERMS AND CONDITIONS STATE ***
    const [termsModalVisible, setTermsModalVisible] = useState(false);
    const [termsContent, setTermsContent] = useState('');
    const [isEditingTerms, setIsEditingTerms] = useState(false);
    const [loadingTerms, setLoadingTerms] = useState(false);

    // --- DASHBOARD ANALYTICS STATE ---
    const [stats, setStats] = useState({
        users: 0,
        announcements: 0,
        modules: 0,
        pets: 0, 
        clinicInfo: 0
    });
    const [loadingStats, setLoadingStats] = useState(false);
     
    // --- NEW STATE FOR VALIDATION ERRORS ---
    const [errors, setErrors] = useState<{ [key: string]: string }>({});
     
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [showTimePicker, setShowTimePicker] = useState(false);
    // NEW: Track which time picker is active ('start' or 'end')
    const [activeTimePicker, setActiveTimePicker] = useState<'start' | 'end' | null>(null);

    const [moduleImageUri, setModuleImageUri] = useState<string | null>(null);
    const [ordinanceImageUri, setOrdinanceImageUri] = useState<string | null>(null);
    const [announcementImageUri, setAnnouncementImageUri] = useState<string | null>(null);

    const [profileForm, setProfileForm] = useState({
        first_name: profile?.firstName || '',
        last_name: profile?.lastName || '',
        phone_number: profile?.phone || '',
        address: profile?.address || '',
    });

    // UPDATED: Announcement Form now has separate start and end times
    const [announcementForm, setAnnouncementForm] = useState({
        title: '',
        content: '',
        event_date: '',
        event_time_start: '',
        event_time_end: '',
        event_location: '',
    });

    const [moduleForm, setModuleForm] = useState({
        category: 'animal_health' as 'animal_health' | 'meat_control' | 'pounding',
        title: '',
        content: '',
    });

    const [clinicInfoForm, setClinicInfoForm] = useState({
        title: '',
        content: '',
    });

    const [ordinanceForm, setOrdinanceForm] = useState({
        title: '',
        excerpt: '',
        content: '',
        present: '',
        absent: '',
    });
     
    const [authorsList, setAuthorsList] = useState<string[]>([]);
    const [coAuthorsList, setCoAuthorsList] = useState<string[]>([]);
    const [newAuthor, setNewAuthor] = useState('');
    const [newCoAuthor, setNewCoAuthor] = useState('');

    const [ordinanceSections, setOrdinanceSections] = useState<{ title: string, content: string }[]>([]);
    const [newSectionTitle, setNewSectionTitle] = useState('');
    const [newSectionContent, setNewSectionContent] = useState('');

    // --- NEW FUNCTION: FETCH DASHBOARD STATS ---
    const fetchDashboardStats = async () => {
        if (profile?.role !== 'admin') return;
        
        setLoadingStats(true);
        try {
            const usersSnapshot = await getDocs(collection(db, 'user_profiles'));
            const announcementsSnapshot = await getDocs(collection(db, 'announcements'));
            const modulesSnapshot = await getDocs(collection(db, 'educational_modules'));
            const petsSnapshot = await getDocs(collection(db, 'pets')); 
            const clinicInfoSnapshot = await getDocs(collection(db, 'clinic_information'));

            setStats({
                users: usersSnapshot.size,
                announcements: announcementsSnapshot.size,
                modules: modulesSnapshot.size,
                pets: petsSnapshot.size, 
                clinicInfo: clinicInfoSnapshot.size
            });
        } catch (error) {
            console.error("Error fetching stats:", error);
        } finally {
            setLoadingStats(false);
        }
    };

    useEffect(() => {
        if (profile?.role === 'admin') {
            fetchDashboardStats();
        }
    }, [profile]);

    // --- DATE AND TIME HANDLERS ---
    const onChangeDate = (event: any, selectedDate?: Date) => {
        setShowDatePicker(Platform.OS === 'ios');
        if (selectedDate) {
            const dateString = selectedDate.toISOString().split('T')[0];
            setAnnouncementForm({ ...announcementForm, event_date: dateString });
        }
        if (Platform.OS === 'android') {
            setShowDatePicker(false);
        }
    };

    // UPDATED: Handle Time Selection for Start or End
    const onChangeTime = (event: any, selectedTime?: Date) => {
        // Keep picker open on iOS, close on Android (unless user cancels)
        setShowTimePicker(Platform.OS === 'ios');
        
        if (selectedTime) {
            const timeString = selectedTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }); 
            
            setAnnouncementForm(prev => {
                if (activeTimePicker === 'start') {
                    return { ...prev, event_time_start: timeString };
                } else if (activeTimePicker === 'end') {
                    return { ...prev, event_time_end: timeString };
                }
                return prev;
            });
        }

        if (Platform.OS === 'android') {
            setShowTimePicker(false);
            // Reset active picker type only after selection is done on Android
            setActiveTimePicker(null);
        }
    };

    // Helper to open specific time picker
    const openTimePicker = (type: 'start' | 'end') => {
        setActiveTimePicker(type);
        setShowTimePicker(true);
    };

    // --- IMAGE HANDLERS ---
    const uploadImage = async (uri: string): Promise<string> => {
        const formData = new FormData();
        formData.append('file', {
            uri,
            type: 'image/jpeg',
            name: 'upload.jpg',
        } as any);
        formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

        const uploadUrl = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;

        try {
            const response = await fetch(uploadUrl, {
                method: 'POST',
                body: formData,
            });

            if (!response.ok) {
                const errorBody = await response.text();
                throw new Error(`Cloudinary upload failed: ${errorBody}`);
            }

            const data = await response.json();
            return data.secure_url;
        } catch (error) {
            console.error('Cloudinary Upload Error:', error);
            throw new Error(`Failed to upload image: ${error instanceof Error ? error.message : String(error)}`);
        }
    };
     
    const imageHandler = async (type: 'library' | 'camera', setImageUri: React.Dispatch<React.SetStateAction<string | null>>) => {
        let result: ImagePicker.ImagePickerResult;

        if (type === 'library') {
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permission required', 'We need camera roll permissions!');
                return;
            }
            result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsEditing: true,
                aspect: [4, 3],
                quality: 0.7,
            });
        } else {
            const { status } = await ImagePicker.requestCameraPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permission required', 'We need camera permissions!');
                return;
            }
            result = await ImagePicker.launchCameraAsync({
                allowsEditing: true,
                aspect: [4, 3],
                quality: 0.7,
            });
        }

        if (!result.canceled) {
            setImageUri(result.assets[0].uri);
        }
    };
     
    const pickModuleImage = () => imageHandler('library', setModuleImageUri);
    const takeModulePhoto = () => imageHandler('camera', setModuleImageUri);
    const pickOrdinanceImage = () => imageHandler('library', setOrdinanceImageUri);
    const takeOrdinancePhoto = () => imageHandler('camera', setOrdinanceImageUri);
    const pickAnnouncementImage = () => imageHandler('library', setAnnouncementImageUri);
    const takeAnnouncementPhoto = () => imageHandler('camera', setAnnouncementImageUri);


    // --- CORE FUNCTIONS ---

    const handleSignOut = async () => {
        Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Sign Out',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await firebaseSignOut(auth);
                        router.replace('/auth/sign-in');
                    } catch (error: any) {
                        Alert.alert('Error', error.message || 'Failed to sign out');
                    }
                },
            },
        ]);
    };

    // --- TERMS AND CONDITIONS FUNCTIONS ---
    const fetchTerms = async () => {
        setLoadingTerms(true);
        try {
            const docRef = doc(db, 'app_settings', 'terms_conditions');
            const docSnap = await getDoc(docRef);

            if (docSnap.exists()) {
                setTermsContent(docSnap.data().content || DEFAULT_TERMS);
            } else {
                setTermsContent(DEFAULT_TERMS);
            }
        } catch (error) {
            console.error("Error fetching terms:", error);
            setTermsContent(DEFAULT_TERMS);
        } finally {
            setLoadingTerms(false);
        }
    };

    const handleSaveTerms = async () => {
        try {
            const docRef = doc(db, 'app_settings', 'terms_conditions');
            await setDoc(docRef, {
                content: termsContent,
                updatedAt: serverTimestamp(),
                updatedBy: user!.uid
            });
            Alert.alert("Success", "Terms and Conditions updated successfully.");
            setIsEditingTerms(false);
        } catch (error: any) {
            Alert.alert("Error", "Failed to save changes: " + error.message);
        }
    };

    // --- FEEDBACK FUNCTIONS ---

    const fetchFeedbacks = async () => {
        setLoadingFeedback(true);
        try {
            const feedbackRef = collection(db, 'app_feedbacks');
            let q;

            if (profile?.role === 'admin') {
                // Admin sees ALL feedback
                q = query(feedbackRef, orderBy('createdAt', 'desc'));
            } else {
                // User sees ONLY their feedback
                q = query(
                    feedbackRef, 
                    where('userId', '==', user?.uid), 
                    orderBy('createdAt', 'desc')
                );
            }

            const snapshot = await getDocs(q);
            const data = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            })) as FeedbackData[];
            setFeedbacksList(data);
        } catch (error) {
            console.error("Error fetching feedbacks:", error);
        } finally {
            setLoadingFeedback(false);
        }
    };

    const handleOpenFeedback = () => {
        setSettingsMenuVisible(false); // Close settings menu
        setFeedbackModalVisible(true); // Open feedback modal
        fetchFeedbacks(); // Load data
    };

    const handleSubmitFeedback = async () => {
        if (!feedbackText.trim()) {
            Alert.alert('Empty', 'Please enter your feedback first.');
            return;
        }

        try {
            await addDoc(collection(db, 'app_feedbacks'), {
                userId: user?.uid,
                userName: `${profile?.firstName} ${profile?.lastName}`,
                content: feedbackText.trim(),
                createdAt: serverTimestamp(),
                adminReply: null, // No reply yet
                replyAt: null
            });

            Alert.alert('Success', 'Thank you! Your feedback has been sent.');
            setFeedbackText('');
            fetchFeedbacks(); // Refresh list
        } catch (error: any) {
            Alert.alert('Error', error.message || 'Failed to submit feedback.');
        }
    };

    const handleReplyToFeedback = async (feedbackId: string) => {
        const replyText = replyInputs[feedbackId];
        if (!replyText || !replyText.trim()) {
            Alert.alert('Empty', 'Please enter a reply.');
            return;
        }

        try {
            const feedbackRef = doc(db, 'app_feedbacks', feedbackId);
            await updateDoc(feedbackRef, {
                adminReply: replyText.trim(),
                replyAt: serverTimestamp()
            });

            Alert.alert('Success', 'Reply sent successfully!');
            // Clear the input for this item
            setReplyInputs(prev => ({ ...prev, [feedbackId]: '' }));
            fetchFeedbacks(); // Refresh list
        } catch (error: any) {
            Alert.alert('Error', error.message || 'Failed to send reply.');
        }
    };

    // --- OTHER MENU ACTIONS ---
    const handleFeedback = () => {
        // Redirecting to the main function
        handleOpenFeedback();
    };

    const handleTerms = () => {
        setSettingsMenuVisible(false);
        setTermsModalVisible(true);
        fetchTerms();
        setIsEditingTerms(false); // Reset to view mode
    };

    // *** UPDATED HANDLE DELETE ACCOUNT FUNCTION (OPTION 2 FIX) ***
    const handleDeleteAccount = () => {
        setSettingsMenuVisible(false);
        Alert.alert(
            "Delete Account", 
            "Are you sure you want to permanently delete your account? This action cannot be undone.", 
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        const user = auth.currentUser;

                        if (!user) {
                            Alert.alert("Error", "No user is currently signed in.");
                            return;
                        }

                        try {
                            // 1. Delete Firestore Data
                            await deleteDoc(doc(db, 'user_profiles', user.uid));

                            // 2. Delete Auth User
                            await deleteUser(user);

                            // 3. Success
                            Alert.alert("Account Deleted", "Your account has been successfully deleted.");
                            router.replace('/auth/sign-in');

                        } catch (error: any) {
                            // *** FIX: Check error code BEFORE logging as a crash/error ***
                            
                            if (error.code === 'auth/requires-recent-login') {
                                // Use console.warn instead of console.error to avoid Red Box
                                console.warn("Security Check: Recent login required for deletion.");
                                
                                Alert.alert(
                                    "Security Check Required",
                                    "For security reasons, you can only delete your account if you have signed in recently.\n\nPlease Sign Out, Log In again, and then immediately try deleting your account."
                                );
                            } 
                            else if (error.code === 'permission-denied') {
                                console.warn("Permission denied for deletion.");
                                Alert.alert("Permission Error", "You do not have permission to delete this data.");
                            }
                            else {
                                // Only log unexpected errors as actual errors
                                console.error("Delete Account Error:", error.code, error.message);
                                Alert.alert('Error', "Failed to delete account: " + error.message);
                            }
                        }
                    },
                },
            ]
        );
    };

    const handleOpenEditProfile = () => {
        setSettingsMenuVisible(false); // Close menu
        setErrors({}); 
        setProfileForm({ 
            first_name: profile?.firstName || '', 
            last_name: profile?.lastName || '', 
            phone_number: profile?.phone || '', 
            address: profile?.address || '',
        });
        setEditModalVisible(true); // Open Edit Modal
    };

    // --- INPUT HANDLERS ---
    const handleFirstNameChange = (text: string) => {
        const lettersAndSpaces = text.replace(/[^a-zA-Z\s]/g, '');
        const formatted = lettersAndSpaces
            .split(' ')
            .map(w => w.charAt(0).toUpperCase() + w.slice(1))
            .join(' ');
        setProfileForm(prev => ({ ...prev, first_name: formatted }));
        if (errors.first_name) setErrors(prev => ({ ...prev, first_name: '' }));
    };

    const handleLastNameChange = (text: string) => {
        const lettersAndSpaces = text.replace(/[^a-zA-Z\s]/g, '');
        const formatted = lettersAndSpaces
            .split(' ')
            .map(w => w.charAt(0).toUpperCase() + w.slice(1))
            .join(' ');
        setProfileForm(prev => ({ ...prev, last_name: formatted }));
        if (errors.last_name) setErrors(prev => ({ ...prev, last_name: '' }));
    };

    const handlePhoneChange = (text: string) => {
        let digitsOnly = text.replace(/[^0-9]/g, '');
        if (digitsOnly.length > 11) digitsOnly = digitsOnly.slice(0, 11);
        setProfileForm(prev => ({ ...prev, phone_number: digitsOnly }));
        if (errors.phone_number) setErrors(prev => ({ ...prev, phone_number: '' }));
    };

    // NOTE: handleAddressChange REMOVED (Replaced by Picker logic)

    const handleUpdateProfile = async () => {
        setErrors({});
        let currentErrors: { [key: string]: string } = {};
        let isValid = true;
        
        if (!profileForm.first_name.trim()) {
            currentErrors.first_name = 'First Name is required.';
            isValid = false;
        }

        if (!profileForm.last_name.trim()) {
            currentErrors.last_name = 'Last Name is required.';
            isValid = false;
        }

        if (!profileForm.phone_number) {
            currentErrors.phone_number = 'Phone Number is required.';
            isValid = false;
        } else if (profileForm.phone_number.length !== 11) {
            currentErrors.phone_number = 'Phone number must be exactly 11 digits.';
            isValid = false;
        } else if (!profileForm.phone_number.startsWith('09')) {
             currentErrors.phone_number = 'Phone number must start with 09.';
             isValid = false;
        }

        if (!profileForm.address.trim()) {
            currentErrors.address = 'Address is required.';
            isValid = false;
        }

        if (!isValid) {
            setErrors(currentErrors);
            return; 
        }

        try {
            const profileRef = doc(db, 'user_profiles', user!.uid);
            await updateDoc(profileRef, {
                firstName: profileForm.first_name.trim(),
                lastName: profileForm.last_name.trim(),
                phone_number: profileForm.phone_number,
                address: profileForm.address.trim(), // From Picker
                updated_at: serverTimestamp(),
            });

            Alert.alert('Success', 'Profile updated successfully!');
            setEditModalVisible(false);
            await refreshProfile();
        } catch (error: any) {
            Alert.alert('Error', error.message || 'Failed to update profile');
        }
    };

    // 👇 THIS FUNCTION IS WHERE THE NOTIFICATION MAGIC HAPPENS
    const handleCreateAnnouncement = async () => {
        if (!announcementForm.title || !announcementForm.content) {
            Alert.alert('Error', 'Please fill in Title and Content');
            return;
        }

        // Construct readable time string for compatibility
        let combinedTime = '';
        if (announcementForm.event_time_start) {
            combinedTime += announcementForm.event_time_start;
            if (announcementForm.event_time_end) {
                combinedTime += ` - ${announcementForm.event_time_end}`;
            }
        }

        let imageUrl: string | null = null;
        try {
            if (announcementImageUri) {
                 imageUrl = await uploadImage(announcementImageUri);
            }
            await addDoc(collection(db, 'announcements'), {
                title: announcementForm.title,
                content: announcementForm.content,
                image_url: imageUrl,
                event_date: announcementForm.event_date || null,
                // Save both separate fields and the combined string
                event_time: combinedTime || null,
                event_time_start: announcementForm.event_time_start || null,
                event_time_end: announcementForm.event_time_end || null,
                
                event_location: announcementForm.event_location || null,
                published: true,
                created_by: user!.uid,
                created_at: serverTimestamp(),
            });

            // 👇 TRIGGER THE NOTIFICATION HERE
            await sendAnnouncementNotification(
                announcementForm.title, 
                announcementForm.content
            );

            Alert.alert('Success', 'Announcement published and users notified!');
            
            // Clean up
            setAnnouncementModalVisible(false);
            setAnnouncementImageUri(null);
            setAnnouncementForm({
                title: '',
                content: '',
                event_date: '',
                event_time_start: '',
                event_time_end: '',
                event_location: '',
            });
            fetchDashboardStats();
        } catch (error: any) {
            console.error('Failed to create announcement:', error);
            Alert.alert('Error', error.message || 'Failed to create announcement');
        }
    };

    const handleCreateModule = async () => {
        if (!moduleForm.title || !moduleForm.content) {
            Alert.alert('Error', 'Please fill in all required fields');
            return;
        }
        
        if (!moduleImageUri) {
            Alert.alert('Image Missing', 'Please select or take an image for the module.');
            return;
        }

        let imageUrl: string | null = null;

        try {
            imageUrl = await uploadImage(moduleImageUri);
            const modulesRef = collection(db, 'educational_modules');
            const q = query(
                modulesRef,
                where('category', '==', moduleForm.category),
                where('published', '==', true),
                orderBy('orderIndex', 'desc'), 
                limit(1)
            );
            const snapshot = await getDocs(q);
            const maxOrderIndex = snapshot.empty ? 0 : (snapshot.docs[0].data().orderIndex || 0) as number; 

            await addDoc(modulesRef, {
                category: moduleForm.category,
                title: moduleForm.title,
                content: moduleForm.content,
                image_url: imageUrl,
                published: true,
                created_by: user!.uid,
                created_at: serverTimestamp(),
                orderIndex: maxOrderIndex + 1,
            });

            // 👇 TRIGGER NOTIFICATION FOR MODULE
            await sendAnnouncementNotification(
                `New Module: ${moduleForm.title}`, 
                moduleForm.content // Truncated body is fine, or simple message
            );

            Alert.alert('Success', 'Educational module published successfully!');
            setModuleModalVisible(false);
            setModuleImageUri(null);
            setModuleForm({
                category: 'animal_health',
                title: '',
                content: '',
            });
            fetchDashboardStats();
        } catch (error: any) {
            console.error('Failed to create module:', error);
            Alert.alert('Error', error.message || 'Failed to create module');
        }
    };

    const handleCreateClinicInfo = async () => {
        if (!clinicInfoForm.title || !clinicInfoForm.content) {
            Alert.alert('Error', 'Please fill in all required fields');
            return;
        }

        try {
            const collectionName = 'clinic_information';
            const clinicInfoRef = collection(db, collectionName);
            const q = query(
                clinicInfoRef,
                orderBy('orderIndex', 'desc'), 
                limit(1)
            );
            const snapshot = await getDocs(q);
            const maxOrderIndex = snapshot.empty ? 0 : (snapshot.docs[0].data().orderIndex || 0) as number;
            const nextIndex = maxOrderIndex + 1;
            
            const newDocData = {
                title: clinicInfoForm.title,
                content: clinicInfoForm.content,
                published: true,
                created_by: user!.uid,
                created_at: serverTimestamp(),
                orderIndex: nextIndex, 
            };

            await addDoc(clinicInfoRef, newDocData);

            // 👇 TRIGGER NOTIFICATION FOR CLINIC INFO
            await sendAnnouncementNotification(
                `Clinic Update: ${clinicInfoForm.title}`, 
                clinicInfoForm.content
            );

            Alert.alert('Success', 'Clinic Information published successfully!');
            setClinicInfoModalVisible(false);
            setClinicInfoForm({ title: '', content: '' });
            fetchDashboardStats();
        } catch (error: any) {
            Alert.alert('Error', error.message || 'Failed to create clinic information');
        }
    };
     
    const handleAddAuthor = (isCoAuthor: boolean) => {
        const name = isCoAuthor ? newCoAuthor : newAuthor;
        if (name.trim()) {
            if (isCoAuthor) {
                setCoAuthorsList(prev => [...prev, name.trim()]);
                setNewCoAuthor('');
            } else {
                setAuthorsList(prev => [...prev, name.trim()]);
                setNewAuthor('');
            }
        }
    };

    const handleRemoveAuthor = (index: number) => {
        setAuthorsList(prev => prev.filter((_, i) => i !== index));
    };

    const handleRemoveCoAuthor = (index: number) => {
        setCoAuthorsList(prev => prev.filter((_, i) => i !== index));
    };

    const handleAddSection = () => {
        if (newSectionTitle.trim() && newSectionContent.trim()) {
            setOrdinanceSections(prev => [
                ...prev,
                { title: newSectionTitle.trim(), content: newSectionContent.trim() }
            ]);
            setNewSectionTitle('');
            setNewSectionContent('');
        } else {
            Alert.alert('Missing Fields', 'Please enter both a Title and Content for the section.');
        }
    };

    const handleRemoveSection = (index: number) => {
        setOrdinanceSections(prev => prev.filter((_, i) => i !== index));
    };

    const handleCreateOrdinance = async () => {
        if (!ordinanceForm.title || !ordinanceForm.excerpt) { 
            Alert.alert('Error', 'Please fill in the Ordinance Title and Excerpt/Summary.'); 
            return; 
        } 
        if (authorsList.length === 0) { 
            Alert.alert('Error', 'Please add at least one primary author.'); 
            return; 
        } 
        
        let imageUrl: string | null = null; 
        
        try { 
            if (ordinanceImageUri) { 
                imageUrl = await uploadImage(ordinanceImageUri); 
            } 

            const ORDINANCE_ID = 'static_ordinance_details';
            const ordinanceDocRef = doc(db, 'ordinance', ORDINANCE_ID);

            const presentNames = ordinanceForm.present
                .split(',')
                .map(s => s.trim())
                .filter(n => n.length > 0);
            
            const absentNames = ordinanceForm.absent
                .split(',')
                .map(s => s.trim())
                .filter(n => n.length > 0);

            await setDoc(ordinanceDocRef, {
                ordinance_title: ordinanceForm.title,
                city_ordinance_excerpt: ordinanceForm.excerpt,
                ordinance_content: ordinanceForm.content,
                ordinance_authors: authorsList, 
                ordinance_co_authors: coAuthorsList, 
                ordinance_present: presentNames, 
                ordinance_absent: absentNames, 
                ordinance_sections: ordinanceSections, 
                ordinance_image_url: imageUrl, 
                
                category: 'city_ordinance',
                published: true,
                created_by: user!.uid,
                created_at: serverTimestamp(),
            }); 

            // 👇 TRIGGER NOTIFICATION FOR ORDINANCE
            await sendAnnouncementNotification(
                `New Ordinance: ${ordinanceForm.title}`, 
                ordinanceForm.excerpt // Use excerpt as body
            );

            Alert.alert('Success', `City Ordinance "${ordinanceForm.title}" published successfully!`); 
            setOrdinanceModalVisible(false); 
            setOrdinanceImageUri(null); 
            setOrdinanceForm({ 
                title: '', 
                excerpt: '', 
                content: '', 
                present: '', 
                absent: '', 
            }); 
            setAuthorsList([]); 
            setCoAuthorsList([]); 
            setOrdinanceSections([]); 
            fetchDashboardStats();
        } catch (error: any) { 
            console.error('Failed to create/update ordinance:', error); 
            Alert.alert('Error', error.message || 'Failed to publish ordinance'); 
        } 
    };

    // --- RENDER ITEM FOR FEEDBACK LIST ---
    const renderFeedbackItem = ({ item }: { item: FeedbackData }) => {
        const isAdmin = profile?.role === 'admin';
        
        return (
            <View style={styles.feedbackItem}>
                <View style={styles.feedbackHeader}>
                    <Text style={styles.feedbackUser}>{item.userName}</Text>
                    {isAdmin && (
                        <Text style={styles.feedbackDate}>
                           {item.createdAt?.seconds ? new Date(item.createdAt.seconds * 1000).toLocaleDateString() : 'Just now'}
                        </Text>
                    )}
                </View>
                <View style={styles.feedbackContentBubble}>
                    <Text style={styles.feedbackContentText}>{item.content}</Text>
                </View>
                
                {/* Admin Reply Section */}
                {item.adminReply ? (
                    <View style={styles.adminReplyContainer}>
                        <Text style={styles.adminReplyLabel}>Admin Reply:</Text>
                        <View style={styles.adminReplyBubble}>
                            <Text style={styles.adminReplyText}>{item.adminReply}</Text>
                        </View>
                    </View>
                ) : (
                    isAdmin ? (
                        <View style={styles.replyInputContainer}>
                            <TextInput
                                style={styles.replyInput}
                                placeholder="Type a reply..."
                                value={replyInputs[item.id] || ''}
                                onChangeText={(text) => setReplyInputs(prev => ({ ...prev, [item.id]: text }))}
                                multiline
                            />
                            <TouchableOpacity 
                                style={styles.replyButton}
                                onPress={() => handleReplyToFeedback(item.id)}
                            >
                                <Send size={18} color="#fff" />
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <Text style={styles.waitingForReply}>Waiting for admin reply...</Text>
                    )
                )}
            </View>
        );
    };

    return ( 
        <View style={styles.container}> 
            {/* Header */} 
            <View style={styles.header}> 
                <View style={styles.headerTopRow}>
                    <View style={styles.profileHeader}> 
                        <View style={styles.avatarContainer}> 
                            <UserCircle size={64} color="#ffffff" /> 
                        </View> 
                        <View style={styles.profileInfo}> 
                            <Text style={styles.profileName}> 
                                {profile?.firstName} {profile?.lastName} 
                            </Text> 
                            <View style={styles.roleBadge}> 
                                <Shield size={14} color="#ffffff" /> 
                                <Text style={styles.roleText}> 
                                    {profile?.role === 'admin' ? 'Administrator' : 'Pet Owner'} 
                                </Text> 
                            </View> 
                        </View> 
                    </View> 

                    {/* *** NEW: Settings Menu Button *** */}
                    <TouchableOpacity 
                        style={styles.settingsButtonHeader} 
                        onPress={() => setSettingsMenuVisible(true)}
                    >
                        <Settings size={28} color="#ffffff" />
                    </TouchableOpacity>
                </View>
            </View> 
            <ScrollView style={styles.content}> 

                {/* Account Information */} 
                <View style={styles.section}> 
                    <Text style={styles.sectionTitle}>Account Information</Text> 
                    <View style={styles.infoCard}> 
                        <View style={styles.infoRow}> 
                            <Text style={styles.infoLabel}>Email</Text> 
                            <Text style={styles.infoValue}>{user?.email}</Text> 
                        </View> 
                        <View style={styles.infoRow}> 
                            <Text style={styles.infoLabel}>Phone</Text> 
                            <Text style={styles.infoValue}>{profile?.phone || 'N/A'}</Text> 
                        </View> 
                        <View style={styles.infoRow}> 
                            <Text style={styles.infoLabel}>Address</Text> 
                            <Text style={styles.infoValue}>{profile?.address || 'N/A'}</Text> 
                        </View> 
                    </View> 
                </View>

                {/* Admin Actions */}
                {profile?.role === 'admin' && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Administrator Actions</Text>
                        
                        <TouchableOpacity 
                            style={styles.adminButton} 
                            onPress={() => setAnnouncementModalVisible(true)}
                        >
                            <Bell size={20} color="#ffffff" />
                            <Text style={styles.buttonText}>Publish Announcement</Text>
                        </TouchableOpacity>

                        <TouchableOpacity 
                            style={styles.adminButton} 
                            onPress={() => setModuleModalVisible(true)}
                        >
                            <HeartPulse size={20} color="#ffffff" />
                            <Text style={styles.buttonText}>Publish Animal Health</Text>
                        </TouchableOpacity>

                        <TouchableOpacity 
                            style={styles.adminButton} 
                            onPress={() => setOrdinanceModalVisible(true)}
                        >
                            <FileText size={20} color="#ffffff" />
                            <Text style={styles.buttonText}>Publish New City Ordinance</Text>
                        </TouchableOpacity>

                        <TouchableOpacity 
                            style={styles.adminButton} 
                            onPress={() => setClinicInfoModalVisible(true)}
                        >
                            <FileText size={20} color="#ffffff" />
                            <Text style={styles.buttonText}>Publish Clinic Info Card</Text>
                        </TouchableOpacity>
                    </View>
                )}

                {/* --- ANALYTICS DASHBOARD (ADMIN ONLY) --- */}
                {profile?.role === 'admin' && (
                    <View style={styles.section}>
                        <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12}}>
                            <Text style={styles.sectionTitle}>Analytics Dashboard</Text>
                            <TouchableOpacity onPress={fetchDashboardStats} disabled={loadingStats}>
                                {loadingStats ? (
                                    <ActivityIndicator size="small" color="#0745a7" />
                                ) : (
                                    <RefreshCw size={20} color="#0745a7" />
                                )}
                            </TouchableOpacity>
                        </View>
                        
                        <View style={styles.statsGrid}>
                            <View style={[styles.statCard, { backgroundColor: '#e3f2fd' }]}>
                                <Users size={24} color="#1976d2" />
                                <Text style={styles.statNumber}>{stats.users}</Text>
                                <Text style={styles.statLabel}>Total Users</Text>
                            </View>
                            
                            <View style={[styles.statCard, { backgroundColor: '#fff3e0' }]}>
                                <Bell size={24} color="#f57c00" />
                                <Text style={styles.statNumber}>{stats.announcements}</Text>
                                <Text style={styles.statLabel}>Events</Text>
                            </View>

                            <View style={[styles.statCard, { backgroundColor: '#e8f5e9' }]}>
                                <HeartPulse size={24} color="#388e3c" />
                                <Text style={styles.statNumber}>{stats.modules}</Text>
                                <Text style={styles.statLabel}>Modules</Text>
                            </View>

                            <View style={[styles.statCard, { backgroundColor: '#f3e5f5' }]}>
                                <PawPrint size={24} color="#7b1fa2" />
                                <Text style={styles.statNumber}>{stats.pets}</Text>
                                <Text style={styles.statLabel}>Registered Pets</Text>
                            </View>
                        </View>
                    </View>
                )}

                {/* Sign Out */}
                <View style={styles.section}>
                    <TouchableOpacity style={[styles.button, styles.signOutButton]} onPress={handleSignOut}>
                        <LogOut size={20} color="#ffffff" />
                        <Text style={styles.buttonText}>Sign Out</Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>

            {/* *** NEW: Settings Dropdown Menu Modal *** */}
            <Modal
                transparent={true}
                visible={settingsMenuVisible}
                animationType="fade"
                onRequestClose={() => setSettingsMenuVisible(false)}
            >
                <TouchableOpacity 
                    style={styles.settingsOverlay} 
                    activeOpacity={1} 
                    onPress={() => setSettingsMenuVisible(false)}
                >
                    <View style={styles.settingsMenu}>
                        <TouchableOpacity style={styles.menuItem} onPress={handleOpenEditProfile}>
                            <Settings size={20} color="#0745a7" />
                            <Text style={styles.menuItemText}>Edit Profile</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.menuItem} onPress={handleFeedback}>
                            <MessageSquare size={20} color="#0745a7" />
                            <Text style={styles.menuItemText}>Feedback</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.menuItem} onPress={handleTerms}>
                            <BookOpen size={20} color="#0745a7" />
                            <Text style={styles.menuItemText}>Terms & Conditions</Text>
                        </TouchableOpacity>

                        <View style={styles.menuDivider} />

                        <TouchableOpacity style={styles.menuItem} onPress={handleDeleteAccount}>
                            <Trash2 size={20} color="#dc3545" />
                            <Text style={[styles.menuItemText, { color: '#dc3545' }]}>Delete Account</Text>
                        </TouchableOpacity>
                    </View>
                </TouchableOpacity>
            </Modal>

            {/* *** TERMS AND CONDITIONS MODAL (UPDATED) *** */}
            <Modal
                animationType="slide"
                transparent={true}
                visible={termsModalVisible}
                onRequestClose={() => setTermsModalVisible(false)}
            >
                <KeyboardAvoidingView 
                    behavior={Platform.OS === "ios" ? "padding" : "height"}
                    style={styles.modalContainer}
                >
                    <View style={[styles.modalContent, { height: '80%' }]}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Terms & Conditions</Text>
                            <View style={{flexDirection: 'row', gap: 10}}>
                                {/* Only show Edit icon if NOT editing currently */}
                                {profile?.role === 'admin' && !isEditingTerms && (
                                    <TouchableOpacity onPress={() => setIsEditingTerms(true)}>
                                        <Edit3 size={24} color="#0745a7" />
                                    </TouchableOpacity>
                                )}
                                <TouchableOpacity onPress={() => setTermsModalVisible(false)}>
                                    <X size={24} color="#212529" />
                                </TouchableOpacity>
                            </View>
                        </View>

                        {loadingTerms ? (
                            <ActivityIndicator size="large" color="#0745a7" style={{marginTop: 50}} />
                        ) : (
                            <View style={{flex: 1}}>
                                {isEditingTerms ? (
                                    <View style={{flex: 1}}>
                                        <Text style={styles.label}>Edit Terms Content (Admin Only)</Text>
                                        <TextInput 
                                            style={[styles.input, {flex: 1, textAlignVertical: 'top'}]}
                                            value={termsContent}
                                            onChangeText={setTermsContent}
                                            multiline
                                        />
                                        
                                        {/* NEW: Buttons Row with Cancel (Left) and Save (Right) */}
                                        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                                            <TouchableOpacity 
                                                style={[styles.submitButton, { flex: 1, backgroundColor: '#6c757d', marginTop: 0 }]} 
                                                onPress={() => {
                                                    setIsEditingTerms(false);
                                                    fetchTerms(); // Reset changes
                                                }}
                                            >
                                                <Text style={styles.submitButtonText}>Cancel</Text>
                                            </TouchableOpacity>

                                            <TouchableOpacity 
                                                style={[styles.submitButton, { flex: 1, marginTop: 0 }]} 
                                                onPress={handleSaveTerms}
                                            >
                                                <View style={{flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center'}}>
                                                    <Save size={20} color="#fff" />
                                                    <Text style={styles.submitButtonText}>Save Changes</Text>
                                                </View>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                ) : (
                                    <ScrollView style={{flex: 1}}>
                                        <Text style={styles.termsText}>{termsContent}</Text>
                                    </ScrollView>
                                )}
                            </View>
                        )}
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            {/* *** NEW: FEEDBACK MODAL SYSTEM *** */}
            <Modal
                animationType="slide"
                transparent={true}
                visible={feedbackModalVisible}
                onRequestClose={() => setFeedbackModalVisible(false)}
            >
                <View style={styles.modalContainer}>
                    <View style={[styles.modalContent, {height: '80%'}]}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>
                                {profile?.role === 'admin' ? 'User Feedbacks' : 'Send Feedback'}
                            </Text>
                            <TouchableOpacity onPress={() => setFeedbackModalVisible(false)}>
                                <X size={24} color="#212529" />
                            </TouchableOpacity>
                        </View>

                        {/* CONTENT DEPENDING ON ROLE */}
                        {profile?.role === 'admin' ? (
                            // --- ADMIN VIEW: List of all feedbacks ---
                            <View style={{flex: 1}}>
                                {loadingFeedback ? (
                                    <ActivityIndicator size="large" color="#0745a7" style={{marginTop: 20}} />
                                ) : (
                                    <FlatList
                                        data={feedbacksList}
                                        keyExtractor={(item) => item.id}
                                        renderItem={renderFeedbackItem}
                                        contentContainerStyle={{paddingBottom: 20}}
                                        ListEmptyComponent={
                                            <Text style={styles.emptyText}>No feedbacks received yet.</Text>
                                        }
                                    />
                                )}
                            </View>
                        ) : (
                            // --- USER VIEW: Input form + History ---
                            <View style={{flex: 1}}>
                                <View style={styles.inputContainer}>
                                    <Text style={styles.label}>How can we improve the app?</Text>
                                    <TextInput
                                        style={[styles.input, styles.textArea]}
                                        placeholder="Type your suggestion or concern here..."
                                        value={feedbackText}
                                        onChangeText={setFeedbackText}
                                        multiline
                                        numberOfLines={4}
                                    />
                                    <TouchableOpacity 
                                        style={styles.submitButton} 
                                        onPress={handleSubmitFeedback}
                                    >
                                        <Text style={styles.submitButtonText}>Submit Feedback</Text>
                                    </TouchableOpacity>
                                </View>

                                <View style={styles.menuDivider} />
                                <Text style={[styles.sectionTitle, {fontSize: 16, marginTop: 10}]}>My Previous Feedback</Text>
                                
                                {loadingFeedback ? (
                                    <ActivityIndicator size="small" color="#0745a7" />
                                ) : (
                                    <FlatList
                                        data={feedbacksList}
                                        keyExtractor={(item) => item.id}
                                        renderItem={renderFeedbackItem}
                                        contentContainerStyle={{paddingBottom: 20}}
                                        ListEmptyComponent={
                                            <Text style={styles.emptyText}>You haven't sent any feedback yet.</Text>
                                        }
                                    />
                                )}
                            </View>
                        )}
                    </View>
                </View>
            </Modal>

            {/* Edit Profile Modal */}
            <Modal
                animationType="slide"
                transparent={true}
                visible={editModalVisible}
                onRequestClose={() => setEditModalVisible(false)}
            >
                <View style={styles.modalContainer}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Edit Profile</Text>
                            <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                                <X size={24} color="#212529" />
                            </TouchableOpacity>
                        </View>
                        <ScrollView contentContainerStyle={{paddingBottom: 10}}>
                            
                            {/* First Name */}
                            <Text style={styles.label}>First Name</Text>
                            <TextInput
                                style={[styles.input, errors.first_name && styles.inputError]}
                                placeholder="Juan"
                                value={profileForm.first_name}
                                onChangeText={handleFirstNameChange}
                            />
                            {errors.first_name && <Text style={styles.errorText}>{errors.first_name}</Text>}

                            {/* Last Name */}
                            <Text style={styles.label}>Last Name</Text>
                            <TextInput
                                style={[styles.input, errors.last_name && styles.inputError]}
                                placeholder="De La Cruz"
                                value={profileForm.last_name}
                                onChangeText={handleLastNameChange}
                            />
                            {errors.last_name && <Text style={styles.errorText}>{errors.last_name}</Text>}

                            {/* Phone Number */}
                            <Text style={styles.label}>Phone Number</Text>
                            <TextInput
                                style={[styles.input, errors.phone_number && styles.inputError]}
                                placeholder="09xxxxxxxxx"
                                value={profileForm.phone_number}
                                onChangeText={handlePhoneChange}
                                keyboardType="phone-pad"
                                maxLength={11}
                            />
                            {errors.phone_number && <Text style={styles.errorText}>{errors.phone_number}</Text>}

                            {/* Address - UPDATED TO DROPDOWN */}
                            <Text style={styles.label}>Address</Text>
                            <View style={[
                                styles.input, 
                                styles.pickerWrapper, 
                                errors.address && styles.inputError
                            ]}>
                                <Picker
                                    selectedValue={profileForm.address}
                                    onValueChange={(itemValue) => {
                                        setProfileForm(prev => ({ ...prev, address: itemValue }));
                                        if (errors.address) setErrors(prev => ({ ...prev, address: '' }));
                                    }}
                                    style={{ width: '100%' }}
                                >
                                    <Picker.Item label="Select Barangay..." value="" color="#999" />
                                    {BARANGAY_LIST.map((barangay, index) => (
                                        <Picker.Item key={index} label={barangay} value={barangay} />
                                    ))}
                                </Picker>
                            </View>
                            {errors.address && <Text style={styles.errorText}>{errors.address}</Text>}

                            <TouchableOpacity style={styles.submitButton} onPress={handleUpdateProfile}>
                                <Text style={styles.submitButtonText}>Save Changes</Text>
                            </TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            {/* Create Announcement Modal */}
            <Modal
                animationType="slide"
                transparent={true}
                visible={announcementModalVisible}
                onRequestClose={() => setAnnouncementModalVisible(false)}
            >
                <View style={styles.modalContainer}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Create Announcement</Text>
                            <TouchableOpacity onPress={() => setAnnouncementModalVisible(false)}>
                                <X size={24} color="#212529" />
                            </TouchableOpacity>
                        </View>
                        <ScrollView contentContainerStyle={{paddingBottom: 10}}>
                            
                            <View style={styles.inputContainer}>
                                <Text style={styles.label}>Announcement Picture (Optional)</Text>
                                {announcementImageUri && (
                                    <View style={styles.imagePreviewContainer}>
                                        <Image source={{ uri: announcementImageUri }} style={styles.imagePreview} />
                                        <TouchableOpacity 
                                            style={styles.imageClearButton} 
                                            onPress={() => setAnnouncementImageUri(null)}
                                        >
                                            <X size={18} color="#ffffff" />
                                        </TouchableOpacity>
                                    </View>
                                )}
                                <View style={styles.imagePickerButtons}>
                                    <TouchableOpacity style={styles.imageButton} onPress={pickAnnouncementImage}>
                                        <ImageIcon size={20} color="#0745a7" />
                                        <Text style={styles.imageButtonText}>Select Image</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity style={styles.imageButton} onPress={takeAnnouncementPhoto}>
                                        <Camera size={20} color="#0745a7" />
                                        <Text style={styles.imageButtonText}>Take Photo</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>

                            <View style={styles.inputContainer}>
                                <Text style={styles.label}>Title</Text>
                                <TextInput
                                    style={styles.input}
                                    value={announcementForm.title}
                                    onChangeText={(text) => setAnnouncementForm({ ...announcementForm, title: text }) }
                                />
                            </View>
                            <View style={styles.inputContainer}>
                                <Text style={styles.label}>Content</Text>
                                <TextInput
                                    style={[styles.input, styles.textArea]}
                                    value={announcementForm.content}
                                    onChangeText={(text) => setAnnouncementForm({ ...announcementForm, content: text }) }
                                    multiline
                                    numberOfLines={4}
                                />
                            </View>

                            <View style={styles.inputContainer}>
                                <Text style={styles.label}>Event Location</Text>
                                <View style={styles.pickerDisplay}>
                                    <MapPin size={20} color="#6c757d" />
                                    <TextInput
                                        style={styles.locationInput}
                                        value={announcementForm.event_location}
                                        onChangeText={(text) => setAnnouncementForm({ ...announcementForm, event_location: text }) }
                                        placeholder="Enter Event Location (e.g., Biñan City Hall)"
                                    />
                                </View>
                            </View>

                            <View style={styles.inputContainer}>
                                <Text style={styles.label}>Event Date</Text>
                                <TouchableOpacity style={styles.pickerDisplay} onPress={() => setShowDatePicker(true)} >
                                    <Calendar size={20} color="#6c757d" />
                                    <Text style={announcementForm.event_date ? styles.pickerDisplayText : styles.pickerPlaceholderText}>
                                        {announcementForm.event_date || 'Select Date (YYYY-MM-DD)'}
                                    </Text>
                                </TouchableOpacity>
                                {showDatePicker && (
                                    <DateTimePicker
                                        testID="datePicker"
                                        value={announcementForm.event_date ? new Date(announcementForm.event_date) : new Date()}
                                        mode="date"
                                        is24Hour={true}
                                        display="default"
                                        onChange={onChangeDate}
                                    />
                                )}
                            </View>

                            {/* UPDATED: Split Time into Start and End */}
                            <View style={{flexDirection: 'row', gap: 10}}>
                                <View style={[styles.inputContainer, {flex: 1}]}>
                                    <Text style={styles.label}>Start Time</Text>
                                    <TouchableOpacity 
                                        style={styles.pickerDisplay} 
                                        onPress={() => openTimePicker('start')}
                                    >
                                        <Clock size={20} color="#6c757d" />
                                        <Text style={announcementForm.event_time_start ? styles.pickerDisplayText : styles.pickerPlaceholderText} numberOfLines={1}>
                                            {announcementForm.event_time_start || 'Start'}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                                
                                <View style={[styles.inputContainer, {flex: 1}]}>
                                    <Text style={styles.label}>End Time</Text>
                                    <TouchableOpacity 
                                        style={styles.pickerDisplay} 
                                        onPress={() => openTimePicker('end')}
                                    >
                                        <Clock size={20} color="#6c757d" />
                                        <Text style={announcementForm.event_time_end ? styles.pickerDisplayText : styles.pickerPlaceholderText} numberOfLines={1}>
                                            {announcementForm.event_time_end || 'End'}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            </View>

                            {showTimePicker && (
                                <DateTimePicker
                                    testID="timePicker"
                                    value={new Date()} 
                                    mode="time"
                                    is24Hour={false} 
                                    display="default"
                                    onChange={onChangeTime}
                                />
                            )}
                            {/* -------------------------------------- */}

                            <TouchableOpacity style={styles.submitButton} onPress={handleCreateAnnouncement}>
                                <Text style={styles.submitButtonText}>Publish Announcement</Text>
                            </TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            {/* Create Educational Module Modal */}
            <Modal
                animationType="slide"
                transparent={true}
                visible={moduleModalVisible}
                onRequestClose={() => setModuleModalVisible(false)}
            >
                <View style={styles.modalContainer}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Create Animal Health Module</Text>
                            <TouchableOpacity onPress={() => setModuleModalVisible(false)}>
                                <X size={24} color="#212529" />
                            </TouchableOpacity>
                        </View>
                        <ScrollView contentContainerStyle={{paddingBottom: 10}}>
                            <View style={styles.inputContainer}>
                                <Text style={styles.label}>Category</Text>
                                <TextInput
                                    style={styles.input}
                                    value="Animal Health"
                                    editable={false}
                                />
                            </View>

                            {/* Image Input */}
                            <View style={styles.inputContainer}>
                                <Text style={styles.label}>Module Image (Required)</Text>
                                {moduleImageUri && (
                                    <View style={styles.imagePreviewContainer}>
                                        <Image source={{ uri: moduleImageUri }} style={styles.imagePreview} />
                                        <TouchableOpacity 
                                            style={styles.imageClearButton} 
                                            onPress={() => setModuleImageUri(null)}
                                        >
                                            <X size={18} color="#ffffff" />
                                        </TouchableOpacity>
                                    </View>
                                )}
                                <View style={styles.imagePickerButtons}>
                                    <TouchableOpacity style={styles.imageButton} onPress={pickModuleImage}>
                                        <ImageIcon size={20} color="#0745a7" />
                                        <Text style={styles.imageButtonText}>Select Image</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity style={styles.imageButton} onPress={takeModulePhoto}>
                                        <Camera size={20} color="#0745a7" />
                                        <Text style={styles.imageButtonText}>Take Photo</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>

                            <View style={styles.inputContainer}>
                                <Text style={styles.label}>Title</Text>
                                <TextInput
                                    style={styles.input}
                                    value={moduleForm.title}
                                    onChangeText={(text) => setModuleForm({ ...moduleForm, title: text }) }
                                />
                            </View>
                            <View style={styles.inputContainer}>
                                <Text style={styles.label}>Content</Text>
                                <TextInput
                                    style={[styles.input, styles.textArea]}
                                    value={moduleForm.content}
                                    onChangeText={(text) => setModuleForm({ ...moduleForm, content: text }) }
                                    multiline
                                    numberOfLines={4}
                                />
                            </View>
                            <TouchableOpacity style={styles.submitButton} onPress={handleCreateModule} >
                                <Text style={styles.submitButtonText}>Publish Module</Text>
                            </TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            {/* Create Clinic Information Modal */}
            <Modal
                animationType="slide"
                transparent={true}
                visible={clinicInfoModalVisible}
                onRequestClose={() => setClinicInfoModalVisible(false)}
            >
                <View style={styles.modalContainer}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Create Clinic Information</Text>
                            <TouchableOpacity onPress={() => setClinicInfoModalVisible(false)}>
                                <X size={24} color="#212529" />
                            </TouchableOpacity>
                        </View>
                        <ScrollView contentContainerStyle={{paddingBottom: 10}}>
                            <View style={styles.inputContainer}>
                                <Text style={styles.label}>Title</Text>
                                <TextInput
                                    style={styles.input}
                                    value={clinicInfoForm.title}
                                    onChangeText={(text) => setClinicInfoForm({ ...clinicInfoForm, title: text }) }
                                />
                            </View>
                            <View style={styles.inputContainer}>
                                <Text style={styles.label}>Content</Text>
                                <TextInput
                                    style={[styles.input, styles.textArea]}
                                    value={clinicInfoForm.content}
                                    onChangeText={(text) => setClinicInfoForm({ ...clinicInfoForm, content: text }) }
                                    multiline
                                    numberOfLines={4}
                                />
                            </View>
                            <TouchableOpacity style={styles.submitButton} onPress={handleCreateClinicInfo}>
                                <Text style={styles.submitButtonText}>Publish Clinic Info Card</Text>
                            </TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>
            
            {/* Create/Update City Ordinance Modal */}
            <Modal
                animationType="slide"
                transparent={true}
                visible={ordinanceModalVisible}
                onRequestClose={() => setOrdinanceModalVisible(false)}
            >
                <View style={styles.modalContainer}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Update City Ordinance</Text>
                            <TouchableOpacity onPress={() => setOrdinanceModalVisible(false)}>
                                <X size={24} color="#212529" />
                            </TouchableOpacity>
                        </View>
                        <ScrollView contentContainerStyle={{paddingBottom: 10}}>
                            
                            <View style={styles.inputContainer}> 
                                <Text style={styles.label}>Category</Text> 
                                <TextInput 
                                    style={styles.input} 
                                    value={'city_ordinance'} 
                                    editable={false} 
                                /> 
                            </View> 

                            <View style={styles.inputContainer}> 
                                <Text style={styles.label}>Ordinance Title/Number (Required)</Text> 
                                <TextInput 
                                    style={styles.input} 
                                    value={ordinanceForm.title} 
                                    onChangeText={(text) => setOrdinanceForm({ ...ordinanceForm, title: text }) } 
                                    placeholder="e.g., City Ordinance No. 2023-05 (Animal Health)" 
                                /> 
                            </View> 
                            
                            <View style={styles.inputContainer}> 
                                <Text style={styles.label}>Full Ordinance Content</Text> 
                                <TextInput 
                                    style={[styles.input, { height: 120, textAlignVertical: 'top' }]} 
                                    value={ordinanceForm.content} 
                                    onChangeText={(text) => setOrdinanceForm({ ...ordinanceForm, content: text }) } 
                                    multiline 
                                    numberOfLines={6} 
                                    placeholder="Enter the full text of the ordinance (Optional, but recommended)." 
                                /> 
                            </View> 

                            <View style={styles.inputContainer}> 
                                <Text style={styles.label}>Excerpt / Summary (Required for List View)</Text> 
                                <TextInput 
                                    style={[styles.input, styles.textArea]} 
                                    value={ordinanceForm.excerpt} 
                                    onChangeText={(text) => setOrdinanceForm({ ...ordinanceForm, excerpt: text }) } 
                                    multiline 
                                    numberOfLines={4} 
                                    placeholder="Provide a brief summary of the ordinance." 
                                /> 
                            </View> 

                            {/* Authors Manager */}
                            <Text style={[styles.label, {marginTop: 15}]}>Primary Authors (Required - Click + to Add)</Text>
                            <View style={styles.authorManagerContainer}>
                                <TextInput
                                    style={styles.authorInput}
                                    value={newAuthor}
                                    onChangeText={setNewAuthor}
                                    placeholder="Enter author's name"
                                />
                                <TouchableOpacity 
                                    style={styles.addButton} 
                                    onPress={() => handleAddAuthor(false)}
                                >
                                    <Plus size={18} color="#ffffff" />
                                </TouchableOpacity>
                            </View>
                            <View style={styles.authorsList}>
                                {authorsList.map((author, index) => (
                                    <View key={index} style={styles.authorItem}>
                                        <Text style={styles.authorItemText}>{author}</Text>
                                        <TouchableOpacity onPress={() => handleRemoveAuthor(index)}>
                                            <X size={16} color="#dc3545" />
                                        </TouchableOpacity>
                                    </View>
                                ))}
                            </View>
                            
                            <Text style={[styles.label, {marginTop: 15}]}>Co-Authors (Optional - Click + to Add)</Text>
                            <View style={styles.authorManagerContainer}>
                                <TextInput
                                    style={styles.authorInput}
                                    value={newCoAuthor}
                                    onChangeText={setNewCoAuthor}
                                    placeholder="Enter co-author's name"
                                />
                                <TouchableOpacity 
                                    style={styles.addButton} 
                                    onPress={() => handleAddAuthor(true)}
                                >
                                    <Plus size={18} color="#ffffff" />
                                </TouchableOpacity>
                            </View>
                            <View style={styles.authorsList}>
                                {coAuthorsList.map((author, index) => (
                                    <View key={index} style={styles.authorItem}>
                                        <Text style={styles.authorItemText}>{author}</Text>
                                        <TouchableOpacity onPress={() => handleRemoveCoAuthor(index)}>
                                            <X size={16} color="#dc3545" />
                                        </TouchableOpacity>
                                    </View>
                                ))}
                            </View>

                            {/* Sections Manager */}
                            <Text style={[styles.label, {marginTop: 15}]}>Sections / Articles (Optional)</Text>
                            <View style={styles.sectionManagerContainer}>
                                <TextInput
                                    style={styles.sectionTitleInput}
                                    value={newSectionTitle}
                                    onChangeText={setNewSectionTitle}
                                    placeholder="Section Title (e.g., Article I - General Provisions)"
                                />
                                <TextInput
                                    style={[styles.sectionTitleInput, styles.textArea, {marginTop: 8}]}
                                    value={newSectionContent}
                                    onChangeText={setNewSectionContent}
                                    placeholder="Section Content"
                                    multiline
                                    numberOfLines={4}
                                />
                                <TouchableOpacity 
                                    style={styles.addSectionButton} 
                                    onPress={handleAddSection}
                                >
                                    <Text style={styles.addSectionButtonText}>Add Section</Text>
                                </TouchableOpacity>
                                <View style={styles.sectionsList}>
                                    {ordinanceSections.map((section, index) => (
                                        <View key={index} style={styles.sectionItem}>
                                            <Text style={styles.sectionItemTitle} numberOfLines={1}>{section.title}</Text>
                                            <TouchableOpacity onPress={() => handleRemoveSection(index)}>
                                                <Trash2 size={16} color="#dc3545" />
                                            </TouchableOpacity>
                                        </View>
                                    ))}
                                </View>
                            </View>

                            {/* Image Input (Optional) */}
                            <View style={styles.inputContainer}> 
                                <Text style={styles.label}>Picture (Optional)</Text> 
                                {ordinanceImageUri && ( 
                                    <View style={styles.imagePreviewContainer}> 
                                        <Image source={{ uri: ordinanceImageUri }} style={styles.imagePreview} /> 
                                        <TouchableOpacity 
                                            style={styles.imageClearButton} 
                                            onPress={() => setOrdinanceImageUri(null)} 
                                        > 
                                            <X size={18} color="#ffffff" /> 
                                        </TouchableOpacity> 
                                    </View> 
                                )} 
                                <View style={styles.imagePickerButtons}> 
                                    <TouchableOpacity style={styles.imageButton} onPress={pickOrdinanceImage}> 
                                        <ImageIcon size={20} color="#0745a7" /> 
                                        <Text style={styles.imageButtonText}>Select Image</Text> 
                                    </TouchableOpacity> 
                                    <TouchableOpacity style={styles.imageButton} onPress={takeOrdinancePhoto}> 
                                        <Camera size={20} color="#0745a7" /> 
                                        <Text style={styles.imageButtonText}>Take Photo</Text> 
                                    </TouchableOpacity> 
                                </View> 
                            </View> 

                            {/* Present (Optional) */} 
                            <View style={styles.inputContainer}> 
                                <Text style={styles.label}>Present (Optional - List of Officials)</Text> 
                                <TextInput 
                                    style={[styles.input, styles.textArea]} 
                                    value={ordinanceForm.present} 
                                    onChangeText={(text) => setOrdinanceForm({ ...ordinanceForm, present: text }) } 
                                    multiline 
                                    numberOfLines={2} 
                                    placeholder="e.g., Mayor, Vice Mayor, Councilors A, B, C (separated by comma)" 
                                /> 
                            </View> 
                            
                            {/* Absent (Optional) */} 
                            <View style={styles.inputContainer}> 
                                <Text style={styles.label}>Absent (Optional - List of Officials)</Text> 
                                <TextInput 
                                    style={[styles.input, styles.textArea]} 
                                    value={ordinanceForm.absent} 
                                    onChangeText={(text) => setOrdinanceForm({ ...ordinanceForm, absent: text }) } 
                                    multiline 
                                    numberOfLines={2} 
                                    placeholder="e.g., Councilors X, Y (separated by comma)" 
                                /> 
                            </View> 

                            <TouchableOpacity style={styles.submitButton} onPress={handleCreateOrdinance}>
                                <Text style={styles.submitButtonText}>Update City Ordinance</Text>
                            </TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f8f9fa',
    },
    header: {
        backgroundColor: '#0745a7',
        paddingTop: 50,
        paddingBottom: 20,
        paddingHorizontal: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
        elevation: 8,
    },
    // *** NEW HEADER LAYOUT ***
    headerTopRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    settingsButtonHeader: {
        padding: 5,
    },
    // *************************
    profileHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1, 
    },
    avatarContainer: {
        marginRight: 15,
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        borderRadius: 50,
        padding: 5,
    },
    profileInfo: {
        flex: 1,
    },
    profileName: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#ffffff',
        marginBottom: 8
    },
    roleBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 16,
        alignSelf: 'flex-start'
    },
    roleText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#ffffff'
    },
    content: {
        flex: 1,
        padding: 20
    },
    section: {
        marginBottom: 24
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#212529',
        marginBottom: 12
    },
    infoCard: {
        backgroundColor: '#ffffff',
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2,
    },
    infoRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: '#e9ecef'
    },
    infoLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: '#6c757d'
    },
    infoValue: {
        fontSize: 14,
        color: '#212529',
        maxWidth: '60%',
        textAlign: 'right',
    },
    button: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
        borderRadius: 10,
        marginTop: 10,
        backgroundColor: '#0745a7', 
        gap: 10
    },
    buttonText: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '700'
    },
    signOutButton: {
        backgroundColor: '#dc3545', 
    },
    adminButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
        borderRadius: 10,
        marginTop: 10,
        gap: 10,
        backgroundColor: '#0745a7', 
    },
    // --- ANALYTICS DASHBOARD STYLES ---
    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
        justifyContent: 'space-between',
    },
    statCard: {
        width: '48%', 
        borderRadius: 12,
        padding: 16,
        alignItems: 'center',
        marginBottom: 8,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 2,
    },
    statNumber: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#212529',
        marginTop: 8,
    },
    statLabel: {
        fontSize: 12,
        color: '#6c757d',
        fontWeight: '600',
        marginTop: 4,
    },
    // ----------------------------------
    modalContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.5)',
    },
    modalContent: {
        width: '90%',
        backgroundColor: 'white',
        borderRadius: 20,
        padding: 25,
        alignItems: 'stretch',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 5,
        maxHeight: '85%',
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 15,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#212529',
    },
    input: {
        backgroundColor: '#f1f3f5',
        borderRadius: 8,
        padding: 12,
        fontSize: 16,
        color: '#212529',
        borderWidth: 1,
        borderColor: '#ced4da',
        marginBottom: 10,
    },
    
    // 👇 ADDED THIS WRAPPER FOR THE PICKER
    pickerWrapper: {
        padding: 0, 
        justifyContent: 'center',
    },

    textArea: {
        height: 100,
        textAlignVertical: 'top',
    },
    submitButton: {
        backgroundColor: '#0745a7',
        padding: 14,
        borderRadius: 10,
        alignItems: 'center',
        marginTop: 20,
    },
    submitButtonText: {
        color: '#ffffff',
        fontSize: 18,
        fontWeight: '700',
    },
    inputContainer: {
        marginBottom: 5,
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        color: '#495057',
        marginBottom: 5,
        marginTop: 10,
    },
    pickerDisplay: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f1f3f5',
        borderRadius: 8,
        padding: 12,
        borderWidth: 1,
        borderColor: '#ced4da',
        marginBottom: 10,
        gap: 10,
    },
    pickerDisplayText: {
        fontSize: 16,
        color: '#212529',
    },
    pickerPlaceholderText: {
        fontSize: 16,
        color: '#6c757d',
    },
    locationInput: {
        flex: 1,
        fontSize: 16,
        padding: 0, 
        color: '#212529',
    },
    imagePickerButtons: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 5,
    },
    imageButton: {
        backgroundColor: '#ffffff',
        borderRadius: 8,
        padding: 12,
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        borderWidth: 1,
        borderColor: '#0745a7'
    },
    imageButtonText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#0745a7'
    },
    imagePreviewContainer: {
        alignItems: 'center',
        marginBottom: 10,
        position: 'relative',
    },
    imagePreview: {
        width: 150,
        height: 120,
        borderRadius: 8,
        resizeMode: 'cover',
    },
    imageClearButton: {
        position: 'absolute',
        top: 5,
        right: 5,
        backgroundColor: '#dc3545',
        borderRadius: 15,
        width: 30,
        height: 30,
        justifyContent: 'center',
        alignItems: 'center',
    },
    authorManagerContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 5,
        gap: 8,
    },
    authorInput: {
        flex: 1,
        backgroundColor: '#ffffff',
        borderWidth: 1,
        borderColor: '#ced4da',
        borderRadius: 6,
        padding: 10,
        fontSize: 16,
    },
    addButton: {
        backgroundColor: '#28a745', 
        borderRadius: 6,
        padding: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    authorsList: {
        marginBottom: 10,
    },
    authorItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: '#e9ecef',
        padding: 8,
        borderRadius: 6,
        marginBottom: 4,
    },
    authorItemText: {
        fontSize: 14,
        color: '#212529',
        flexShrink: 1,
    },
    sectionManagerContainer: { 
        backgroundColor: '#f8f9fa', 
        borderRadius: 8, 
        padding: 16, 
        borderWidth: 1, 
        borderColor: '#dee2e6',
        marginBottom: 16,
    },
    sectionTitleInput: {
        backgroundColor: '#ffffff',
        borderWidth: 1,
        borderColor: '#ced4da',
        borderRadius: 6,
        padding: 10,
        fontSize: 16,
    },
    addSectionButton: {
        backgroundColor: '#28a745', 
        borderRadius: 6,
        padding: 12, 
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 10, 
    },
    addSectionButtonText: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '600',
    },
    sectionsList: {
        marginTop: 20,
        paddingTop: 10,
        borderTopWidth: 1,
        borderTopColor: '#e9ecef',
    },
    sectionItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: '#e9ecef',
        padding: 10,
        borderRadius: 6,
        marginBottom: 8,
    },
    sectionItemTitle: {
        fontSize: 15,
        fontWeight: '600',
        color: '#212529',
        flexShrink: 1,
        marginRight: 10,
    },
    inputError: {
        borderColor: '#dc3545',
        borderWidth: 1,
    },
    errorText: {
        color: '#dc3545',
        fontSize: 12,
        marginTop: -8,
        marginBottom: 10,
        marginLeft: 4,
    },
    // *** NEW STYLES FOR SETTINGS MENU ***
    settingsOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0)', // Transparent so you can see behind, but catches clicks
        justifyContent: 'flex-start',
        alignItems: 'flex-end',
    },
    settingsMenu: {
        marginTop: 90, // Position below header
        marginRight: 20,
        backgroundColor: 'white',
        borderRadius: 12,
        width: 200,
        shadowColor: "#000",
        shadowOffset: {
            width: 0,
            height: 2,
        },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
        elevation: 5,
        paddingVertical: 5,
    },
    menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 15,
        gap: 10,
    },
    menuItemText: {
        fontSize: 16,
        color: '#333',
        fontWeight: '500',
    },
    menuDivider: {
        height: 1,
        backgroundColor: '#e9ecef',
        marginVertical: 5,
    },
    // *** FEEDBACK ITEM STYLES ***
    feedbackItem: {
        backgroundColor: '#f8f9fa',
        padding: 12,
        borderRadius: 10,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: '#e9ecef'
    },
    feedbackHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 5
    },
    feedbackUser: {
        fontWeight: 'bold',
        color: '#0745a7',
        fontSize: 14
    },
    feedbackDate: {
        fontSize: 12,
        color: '#999'
    },
    feedbackContentBubble: {
        backgroundColor: '#fff',
        padding: 10,
        borderRadius: 8,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: '#eee'
    },
    feedbackContentText: {
        color: '#333',
        fontSize: 15
    },
    adminReplyContainer: {
        marginTop: 5,
        paddingLeft: 10,
        borderLeftWidth: 3,
        borderLeftColor: '#28a745'
    },
    adminReplyLabel: {
        fontSize: 12,
        color: '#28a745',
        fontWeight: 'bold',
        marginBottom: 2
    },
    adminReplyBubble: {
        backgroundColor: '#e8f5e9',
        padding: 8,
        borderRadius: 6
    },
    adminReplyText: {
        color: '#1b5e20',
        fontSize: 14
    },
    replyInputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginTop: 5
    },
    replyInput: {
        flex: 1,
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#ced4da',
        borderRadius: 20,
        paddingHorizontal: 15,
        paddingVertical: 8,
        fontSize: 14,
        maxHeight: 80
    },
    replyButton: {
        backgroundColor: '#0745a7',
        width: 36,
        height: 36,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center'
    },
    waitingForReply: {
        fontSize: 12,
        color: '#999',
        fontStyle: 'italic',
        marginTop: 5
    },
    emptyText: {
        textAlign: 'center',
        color: '#999',
        marginTop: 20,
        fontStyle: 'italic'
    },
    termsText: {
        fontSize: 14,
        lineHeight: 22,
        color: '#333',
        padding: 10,
    }
});