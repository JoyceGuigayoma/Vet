import React, { useState, useEffect, useCallback } from 'react';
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
    KeyboardAvoidingView,
    Dimensions,
    RefreshControl,
    Linking 
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker'; 
import { Picker } from '@react-native-picker/picker';
import Svg, { Path, G } from 'react-native-svg';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy'; 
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
    ImageIcon,
    Camera,
    Calendar,
    Clock,
    MapPin,
    Plus,
    Trash2,
    Users,
    RefreshCw,
    PawPrint,
    MessageSquare,
    BookOpen,
    Edit3,
    Save,
    Send,
    BarChart2,
    ChevronRight,
    Info,
    Download,
    ExternalLink,
    Syringe,
    Filter,
    CheckCircle,
    List 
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
    getDoc,
    writeBatch
} from 'firebase/firestore';
import { getAuth, signOut as firebaseSignOut, deleteUser } from 'firebase/auth'; 
import { app } from '@/lib/firebaseConfig';
import * as ImagePicker from 'expo-image-picker';

const db = getFirestore(app);
const auth = getAuth(app);

const CLOUDINARY_URL = 'https://api.cloudinary.com/393884947157793/dndjugopc/image/upload';
const CLOUDINARY_CLOUD_NAME = 'dndjugopc';
const CLOUDINARY_UPLOAD_PRESET = 'vetassistbinan'; 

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

interface FeedbackData {
    id: string;
    userId: string;
    userName: string;
    content: string;
    createdAt: any;
    adminReply?: string;
    replyAt?: any;
    category?: string;
    status?: 'Pending' | 'Resolved';
}

const PIE_COLORS = [
    '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', 
    '#FF9F40', '#C9CBCF', '#E7E9ED', '#71B37C', '#EC932F',
    '#5D6D7E', '#A569BD', '#45B39D', '#F5B041', '#E74C3C'
];

export default function ProfileScreen() {
    const { user, profile, refreshProfile } = useAuth();
    const router = useRouter();

    const [editModalVisible, setEditModalVisible] = useState(false);
    const [announcementModalVisible, setAnnouncementModalVisible] = useState(false);
    const [moduleModalVisible, setModuleModalVisible] = useState(false);
    const [clinicInfoModalVisible, setClinicInfoModalVisible] = useState(false);
    const [ordinanceModalVisible, setOrdinanceModalVisible] = useState(false);
      
    const [feedbackModalVisible, setFeedbackModalVisible] = useState(false);
    const [feedbackText, setFeedbackText] = useState('');
    const [feedbacksList, setFeedbacksList] = useState<FeedbackData[]>([]);
    const [loadingFeedback, setLoadingFeedback] = useState(false);
    const [replyInputs, setReplyInputs] = useState<{ [key: string]: string }>({});
    
    const [feedbackCategory, setFeedbackCategory] = useState('Suggestion'); 
    const [adminFilterStatus, setAdminFilterStatus] = useState<'Pending' | 'Resolved'>('Pending'); 

    const [termsModalVisible, setTermsModalVisible] = useState(false);
    const [termsContent, setTermsContent] = useState('');
    const [isEditingTerms, setIsEditingTerms] = useState(false);
    const [loadingTerms, setLoadingTerms] = useState(false);

    const [stats, setStats] = useState({
        users: 0,
        announcements: 0,
        modules: 0,
        pets: 0, 
        clinicInfo: 0
    });
    const [loadingStats, setLoadingStats] = useState(false);

    const [petStatsModalVisible, setPetStatsModalVisible] = useState(false);
    const [petStatsData, setPetStatsData] = useState<{label: string, count: number, percentage: number, color: string}[]>([]);
    const [petCategoryData, setPetCategoryData] = useState<{label: string, count: number, percentage: number, color: string}[]>([]);
    
    const [vaxDueNextWeekTotal, setVaxDueNextWeekTotal] = useState(0);
    const [vaxDueByBarangay, setVaxDueByBarangay] = useState<{label: string, count: number, color: string, pets?: any[]}[]>([]);
    const [vaxDetailModalVisible, setVaxDetailModalVisible] = useState(false);
    const [selectedBarangayVax, setSelectedBarangayVax] = useState<string>('');
    const [petsDueInBarangay, setPetsDueInBarangay] = useState<any[]>([]);

    const [loadingPetStats, setLoadingPetStats] = useState(false);
  
    const [errors, setErrors] = useState<{ [key: string]: string }>({});
      
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [showTimePicker, setShowTimePicker] = useState(false);
    const [activeTimePicker, setActiveTimePicker] = useState<'start' | 'end' | null>(null);

    const [moduleImageUri, setModuleImageUri] = useState<string | null>(null);
    const [ordinanceImageUri, setOrdinanceImageUri] = useState<string | null>(null);
    const [announcementImageUri, setAnnouncementImageUri] = useState<string | null>(null);

    const [refreshing, setRefreshing] = useState(false);

    const [profileForm, setProfileForm] = useState({
        first_name: profile?.firstName || '',
        last_name: profile?.lastName || '',
        phone_number: profile?.phone || '',
        address: profile?.address || '',
    });

    const [announcementForm, setAnnouncementForm] = useState({
        title: '',
        content: '',
        event_date: '',
        event_time_start: '',
        event_time_end: '',
        event_location: '',
    });

    const [manageAnnouncementsModalVisible, setManageAnnouncementsModalVisible] = useState(false);
    const [announcementList, setAnnouncementList] = useState<any[]>([]);
    const [editingAnnouncementId, setEditingAnnouncementId] = useState<string | null>(null);
    const [loadingAnnouncements, setLoadingAnnouncements] = useState(false);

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

    // --- AUDIT TRAIL HELPER ---
    const logAuditTrail = async (action: string, details: string) => {
        try {
            await addDoc(collection(db, 'audit_trails'), {
                admin_id: user?.uid,
                admin_name: `${profile?.firstName} ${profile?.lastName}`,
                action: action,
                details: details,
                timestamp: serverTimestamp(),
                role: profile?.role
            });
        } catch (error) {
            console.error("Audit trail logging failed:", error);
        }
    };

    const fetchDashboardStats = async () => {
        if (profile?.role !== 'admin') return;
        setLoadingStats(true);
        try {
            const usersSnapshot = await getDocs(collection(db, 'user_profiles'));
            const announcementsSnapshot = await getDocs(collection(db, 'announcements'));
            const modulesSnapshot = await getDocs(collection(db, 'educational_modules'));
            const petsSnapshot = await getDocs(collection(db, 'pets')); 
            const clinicInfoSnapshot = await getDocs(collection(db, 'clinic_information'));

            let activePetsCount = 0;
            petsSnapshot.forEach(doc => {
                if (doc.data().status !== 'Deceased') {
                    activePetsCount++;
                }
            });

            setStats({
                users: usersSnapshot.size,
                announcements: announcementsSnapshot.size,
                modules: modulesSnapshot.size,
                pets: activePetsCount,
                clinicInfo: clinicInfoSnapshot.size
            });
        } catch (error) {
            console.error("Error fetching stats:", error);
        } finally {
            setLoadingStats(false);
        }
    };

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        try {
            await refreshProfile(); 
            if (profile?.role === 'admin') {
                await fetchDashboardStats(); 
            }
        } catch (error) {
            console.error("Refresh error:", error);
        } finally {
            setRefreshing(false);
        }
    }, [refreshProfile, profile?.role]);

    const fetchPetStatsPerBarangay = async () => {
        setLoadingPetStats(true);
        setPetStatsModalVisible(true);
        await fetchDashboardStats();
        try {
            const usersSnap = await getDocs(collection(db, 'user_profiles'));
            const userAddressMap: { [key: string]: string } = {};
            const activeUserIds = new Set();
            usersSnap.forEach(doc => { 
                if (doc.data().address) {
                    userAddressMap[doc.id] = doc.data().address;
                    activeUserIds.add(doc.id);
                }
            });

            const petsSnap = await getDocs(collection(db, 'pets'));
            const addressStatsMap: { [key: string]: number } = {};
            const categoryStatsMap: { [key: string]: number } = {}; 
            const petOwnerMap: {[key: string]: string} = {};
            const petStatusMap: {[key: string]: string} = {};
            const petInfoMap: {[key: string]: any} = {}; 
            let totalPets = 0;

            petsSnap.forEach(doc => {
                const data = doc.data();
                const ownerId = data.owner_id || data.userId || data.created_by; 
                
                // SKIP IF OWNER ACCOUNT IS DELETED
                if (!ownerId || !activeUserIds.has(ownerId)) return;
                if (data.status === 'Deceased') return; 

                petOwnerMap[doc.id] = ownerId;
                petStatusMap[doc.id] = data.status || 'Healthy';
                petInfoMap[doc.id] = { id: doc.id, ...data };

                const barangayName = userAddressMap[ownerId].split(',')[0].trim();
                addressStatsMap[barangayName] = (addressStatsMap[barangayName] || 0) + 1;

                let species = data.category || data.species || 'Unspecified';
                species = species.charAt(0).toUpperCase() + species.slice(1).toLowerCase();
                categoryStatsMap[species] = (categoryStatsMap[species] || 0) + 1;
                totalPets++;
            });

            const formattedAddressData = Object.keys(addressStatsMap).map((key, index) => ({
                label: key, count: addressStatsMap[key], percentage: totalPets > 0 ? (addressStatsMap[key] / totalPets) * 100 : 0, color: PIE_COLORS[index % PIE_COLORS.length]
            })).sort((a, b) => b.count - a.count);
            setPetStatsData(formattedAddressData);

            const formattedCategoryData = Object.keys(categoryStatsMap).map((key, index) => ({
                label: key, count: categoryStatsMap[key], percentage: totalPets > 0 ? (categoryStatsMap[key] / totalPets) * 100 : 0, color: PIE_COLORS[(index + 5) % PIE_COLORS.length] 
            })).sort((a, b) => b.count - a.count);
            setPetCategoryData(formattedCategoryData);

            const vaxSnap = await getDocs(collection(db, 'vaccination_records'));
            let vaxDueCount = 0;
            const vaxBarangayMap: { [key: string]: number } = {};
            const vaxBarangayDetails: { [key: string]: any[] } = {}; 
            const today = new Date(); const nextWeek = new Date(); nextWeek.setDate(today.getDate() + 7);

            vaxSnap.forEach(doc => {
                const data = doc.data();
                const petId = data.pet_id;
                const ownerId = petOwnerMap[petId];

                if (data.next_due_date && ownerId && activeUserIds.has(ownerId)) {
                    const dueDate = data.next_due_date.toDate ? data.next_due_date.toDate() : new Date(data.next_due_date);
                    const dDate = new Date(dueDate.setHours(0,0,0,0));
                    if (dDate >= new Date(today.setHours(0,0,0,0)) && dDate <= new Date(nextWeek.setHours(23,59,59,999))) {
                        if (petStatusMap[petId] === 'Deceased') return;
                        vaxDueCount++;
                        
                        const vaxBarangay = userAddressMap[ownerId].split(',')[0].trim();
                        vaxBarangayMap[vaxBarangay] = (vaxBarangayMap[vaxBarangay] || 0) + 1;
                        
                        if (!vaxBarangayDetails[vaxBarangay]) vaxBarangayDetails[vaxBarangay] = [];
                        vaxBarangayDetails[vaxBarangay].push({ ...petInfoMap[petId], next_due: dDate.toLocaleDateString() });
                    }
                }
            });
            setVaxDueNextWeekTotal(vaxDueCount);
            const formattedVaxData = Object.keys(vaxBarangayMap).map((key, index) => ({ 
                label: key, 
                count: vaxBarangayMap[key], 
                color: PIE_COLORS[index % PIE_COLORS.length],
                pets: vaxBarangayDetails[key] 
            })).sort((a, b) => b.count - a.count);
            setVaxDueByBarangay(formattedVaxData);
        } catch (error) { console.error(error); Alert.alert("Error", "Failed to load pet statistics."); } finally { setLoadingPetStats(false); }
    };

    const generateAnalyticsPDF = async () => {
        try {
            const date = new Date().toLocaleDateString();
            const areaRows = petStatsData.map(item => `<tr><td>${item.label}</td><td>${item.count}</td><td>${item.percentage.toFixed(1)}%</td></tr>`).join('');
            const categoryRows = petCategoryData.map(item => `<tr><td>${item.label}</td><td>${item.count}</td><td>${item.percentage.toFixed(1)}%</td></tr>`).join('');
            const vaxRows = vaxDueByBarangay.map(item => `<tr><td>${item.label}</td><td>${item.count}</td></tr>`).join('');

            const htmlContent = `
                <html><head><meta name="viewport" content="width=device-width, initial-scale=1.0"><style>body{font-family:'Helvetica',sans-serif;padding:20px}h1{color:#0745a7;text-align:center}h3{text-align:center;color:#555}.summary-box{display:flex;justify-content:space-around;background:#f8f9fa;padding:15px;border-radius:8px;margin-bottom:30px}.stat-item{text-align:center}.stat-num{font-size:24px;color:#0745a7;font-weight:bold}.stat-label{font-size:12px;color:#666}table{width:100%;border-collapse:collapse;margin-bottom:25px}th,td{border:1px solid #ddd;padding:12px}th{background:#0745a7;color:#fff}tr:nth-child(even){background:#f2f2f2}.section-title{font-size:18px;font-weight:bold;color:#333;border-bottom:2px solid #0745a7;padding-bottom:5px;margin-bottom:10px}.urgent-box{border:2px solid #dc3545;background:#fff5f5;padding:15px;border-radius:8px;margin-bottom:25px}.urgent-title{color:#dc3545;font-weight:bold}</style></head>
                <body>
                    <h1>VetAssist Biñan</h1><h3>Analytics Report - ${date}</h3>
                    <div class="summary-box"><div class="stat-item"><div class="stat-num">${stats.users}</div><div class="stat-label">Total Users</div></div><div class="stat-item"><div class="stat-num">${stats.pets}</div><div class="stat-label">Active Pets</div></div><div class="stat-item"><div class="stat-num">${stats.modules}</div><div class="stat-label">Animal Health</div></div><div class="stat-item"><div class="stat-num">${stats.announcements}</div><div class="stat-label">Events</div></div></div>
                    <div class="urgent-box"><div class="urgent-title">Upcoming Vaccinations (Next 7 Days)</div><div>Total Due: <strong>${vaxDueNextWeekTotal}</strong></div></div>
                    <div class="section-title">Vaccination Dues by Barangay</div><table><thead><tr><th>Barangay</th><th>Count</th></tr></thead><tbody>${vaxRows.length > 0 ? vaxRows : '<tr><td colspan="2">No data</td></tr>'}</tbody></table>
                    <div class="section-title">Registered Pets by Barangay</div><table><thead><tr><th>Barangay</th><th>Count</th><th>Percentage</th></tr></thead><tbody>${areaRows}</tbody></table>
                    <div class="section-title">Registered Pets by Category</div><table><thead><tr><th>Category</th><th>Count</th><th>Percentage</th></tr></thead><tbody>${categoryRows}</tbody></table>
                </body></html>`;

            const { uri } = await Print.printToFileAsync({ html: htmlContent });
            const fs = FileSystem as any; 
            const newFileUri = (fs.documentDirectory || fs.cacheDirectory) + 'VetAssist-Analytics.pdf';
            await fs.moveAsync({ from: uri, to: newFileUri });
            await Sharing.shareAsync(newFileUri, { UTI: '.pdf', mimeType: 'application/pdf', dialogTitle: 'Download VetAssist Analytics' });
        } catch (error) { Alert.alert("Error", "Could not generate report."); }
    };

    const handleOpenAdvanceSettings = async () => {
        const url = 'https://vetassistadmin.netlify.app/';
        const supported = await Linking.canOpenURL(url);
        if (supported) { await Linking.openURL(url); } else { Alert.alert("Error", "Cannot open URL"); }
    };

    useEffect(() => {
        if (profile?.role === 'admin') {
            fetchDashboardStats();
        }
    }, [profile]);

    const onChangeDate = (event: any, selectedDate?: Date) => {
        setShowDatePicker(Platform.OS === 'ios');
        if (selectedDate) {
            const dateString = selectedDate.toISOString().split('T')[0];
            setAnnouncementForm({ ...announcementForm, event_date: dateString });
        }
        if (Platform.OS === 'android') { setShowDatePicker(false); }
    };

    const onChangeTime = (event: any, selectedTime?: Date) => {
        setShowTimePicker(Platform.OS === 'ios');
        if (selectedTime) {
            const timeString = selectedTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }); 
            setAnnouncementForm(prev => {
                if (activeTimePicker === 'start') { return { ...prev, event_time_start: timeString }; } 
                else if (activeTimePicker === 'end') { return { ...prev, event_time_end: timeString }; }
                return prev;
            });
        }
        if (Platform.OS === 'android') { setShowTimePicker(false); setActiveTimePicker(null); }
    };

    const openTimePicker = (type: 'start' | 'end') => { setActiveTimePicker(type); setShowTimePicker(true); };

    const uploadImage = async (uri: string): Promise<string> => {
        const formData = new FormData();
        formData.append('file', { uri, type: 'image/jpeg', name: 'upload.jpg', } as any);
        formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
        const uploadUrl = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;
        try {
            const response = await fetch(uploadUrl, { method: 'POST', body: formData, });
            if (!response.ok) throw new Error('Cloudinary failed');
            const data = await response.json();
            return data.secure_url;
        } catch (error) { throw new Error(`Failed to upload image`); }
    };
      
    const imageHandler = async (type: 'library' | 'camera', setImageUri: React.Dispatch<React.SetStateAction<string | null>>) => {
        let result: ImagePicker.ImagePickerResult;
        if (type === 'library') {
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (status !== 'granted') { Alert.alert('Permission required'); return; }
            result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, aspect: [4, 3], quality: 0.7, });
        } else {
            const { status } = await ImagePicker.requestCameraPermissionsAsync();
            if (status !== 'granted') { Alert.alert('Permission required'); return; }
            result = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [4, 3], quality: 0.7, });
        }
        if (!result.canceled) { setImageUri(result.assets[0].uri); }
    };
      
    const pickModuleImage = () => imageHandler('library', setModuleImageUri);
    const takeModulePhoto = () => imageHandler('camera', setModuleImageUri);
    const pickOrdinanceImage = () => imageHandler('library', setOrdinanceImageUri);
    const takeOrdinancePhoto = () => imageHandler('camera', setOrdinanceImageUri);
    const pickAnnouncementImage = () => imageHandler('library', setAnnouncementImageUri);
    const takeAnnouncementPhoto = () => imageHandler('camera', setAnnouncementImageUri);

    const handleSignOut = async () => {
        Alert.alert('Sign Out', 'Are you sure?', [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign Out', style: 'destructive', onPress: async () => { try { await firebaseSignOut(auth); router.replace('/auth/sign-in'); } catch (error: any) { Alert.alert('Error', error.message); } }, },]);
    };

    const fetchTerms = async () => {
        setLoadingTerms(true);
        try {
            const docRef = doc(db, 'app_settings', 'terms_conditions');
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) { setTermsContent(docSnap.data().content || DEFAULT_TERMS); } else { setTermsContent(DEFAULT_TERMS); }
        } catch (error) { setTermsContent(DEFAULT_TERMS); } finally { setLoadingTerms(false); }
    };

    const handleSaveTerms = async () => {
        try {
            const docRef = doc(db, 'app_settings', 'terms_conditions');
            await setDoc(docRef, { content: termsContent, updatedAt: serverTimestamp(), updatedBy: user!.uid });
            
            await logAuditTrail('Update Terms & Conditions', 'Admin updated the global App Terms and Conditions.');
            
            Alert.alert("Success", "Terms updated."); setIsEditingTerms(false);
        } catch (error: any) { Alert.alert("Error", error.message); }
    };

    const fetchFeedbacks = async () => {
        setLoadingFeedback(true);
        try {
            const feedbackRef = collection(db, 'app_feedbacks');
            let q = profile?.role === 'admin' ? query(feedbackRef, orderBy('createdAt', 'desc')) : query(feedbackRef, where('userId', '==', user?.uid), orderBy('createdAt', 'desc'));
            const snapshot = await getDocs(q);
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as FeedbackData[];
            
            const now = new Date(); const oneWeekAgo = new Date(); oneWeekAgo.setDate(now.getDate() - 7);
            const validFeedbacks: FeedbackData[] = [];
            for (const item of data) {
                let shouldDelete = false;
                if (item.status === 'Resolved' && item.replyAt) {
                    const replyDate = item.replyAt.toDate ? item.replyAt.toDate() : new Date(item.replyAt);
                    if (replyDate < oneWeekAgo) {
                        shouldDelete = true;
                        try { await deleteDoc(doc(db, 'app_feedbacks', item.id)); } catch (err) { console.error(err); }
                    }
                }
                if (!shouldDelete) validFeedbacks.push(item);
            }
            setFeedbacksList(validFeedbacks);
        } catch (error) { console.error("Error fetching feedbacks:", error); } finally { setLoadingFeedback(false); }
    };

    const handleOpenFeedback = () => { setFeedbackModalVisible(true); fetchFeedbacks(); };

    const handleSubmitFeedback = async () => {
        if (!feedbackText.trim()) { Alert.alert('Empty', 'Please enter your feedback.'); return; }
        try {
            await addDoc(collection(db, 'app_feedbacks'), {
                userId: user?.uid, userName: `${profile?.firstName} ${profile?.lastName}`, content: feedbackText.trim(), category: feedbackCategory, status: 'Pending', createdAt: serverTimestamp(), adminReply: null, replyAt: null
            });
            Alert.alert('Success', 'Feedback sent.'); setFeedbackText(''); setFeedbackCategory('Suggestion'); fetchFeedbacks(); 
        } catch (error: any) { Alert.alert('Error', error.message); }
    };

    const handleReplyToFeedback = async (feedbackId: string) => {
        const replyText = replyInputs[feedbackId];
        if (!replyText || !replyText.trim()) { Alert.alert('Empty', 'Please enter a reply.'); return; }
        try {
            const feedbackRef = doc(db, 'app_feedbacks', feedbackId);
            await updateDoc(feedbackRef, { adminReply: replyText.trim(), status: 'Resolved', replyAt: serverTimestamp() });
            
            await logAuditTrail('Feedback Reply', `Replied to feedback ID: ${feedbackId}`);
            
            Alert.alert('Success', 'Reply sent!'); setReplyInputs(prev => ({ ...prev, [feedbackId]: '' })); fetchFeedbacks();
        } catch (error: any) { Alert.alert('Error', error.message); }
    };

    const handleFeedback = () => { handleOpenFeedback(); };
    const handleTerms = () => { setTermsModalVisible(true); fetchTerms(); setIsEditingTerms(false); };

    const handleDeleteAccount = () => {
        Alert.alert("Delete Account", "Are you sure? This cannot be undone.", [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete Everything', style: 'destructive', onPress: async () => {
            const user = auth.currentUser;
            if (!user) return;
            try {
                // DELETE ALL PETS LINKED TO USER
                const petsQuery = query(collection(db, 'pets'), where('owner_id', '==', user.uid));
                const petsSnapshot = await getDocs(petsQuery);
                const petIds = petsSnapshot.docs.map(doc => doc.id);
                
                await Promise.all(petsSnapshot.docs.map(p => deleteDoc(doc(db, 'pets', p.id))));

                // DELETE ALL VACCINATION RECORDS LINKED TO THOSE PETS
                if (petIds.length > 0) {
                  const vaxQuery = query(collection(db, 'vaccination_records'), where('pet_id', 'in', petIds));
                  const vaxSnapshot = await getDocs(vaxQuery);
                  await Promise.all(vaxSnapshot.docs.map(v => deleteDoc(doc(db, 'vaccination_records', v.id))));
                }

                await deleteDoc(doc(db, 'user_profiles', user.uid));
                await deleteUser(user);
                router.replace('/auth/sign-in');
            } catch (error: any) { Alert.alert('Error', error.message); }
        },},]);
    };

    const handleOpenEditProfile = () => {
        setErrors({}); 
        setProfileForm({ first_name: profile?.firstName || '', last_name: profile?.lastName || '', phone_number: profile?.phone || '', address: profile?.address || '',});
        setEditModalVisible(true); 
    };

    const handleFirstNameChange = (text: string) => { setProfileForm(prev => ({ ...prev, first_name: text })); if (errors.first_name) setErrors(prev => ({ ...prev, first_name: '' })); };
    const handleLastNameChange = (text: string) => { setProfileForm(prev => ({ ...prev, last_name: text })); if (errors.last_name) setErrors(prev => ({ ...prev, last_name: '' })); };
    const handlePhoneChange = (text: string) => { let digitsOnly = text.replace(/[^0-9]/g, ''); if (digitsOnly.length > 11) digitsOnly = digitsOnly.slice(0, 11); setProfileForm(prev => ({ ...prev, phone_number: digitsOnly })); if (errors.phone_number) setErrors(prev => ({ ...prev, phone_number: '' })); };

    const handleUpdateProfile = async () => {
        setErrors({}); let currentErrors: { [key: string]: string } = {}; let isValid = true;
        if (!profileForm.first_name.trim()) { currentErrors.first_name = 'Required.'; isValid = false; }
        if (!profileForm.last_name.trim()) { currentErrors.last_name = 'Required.'; isValid = false; }
        if (!profileForm.phone_number) { currentErrors.phone_number = 'Required.'; isValid = false; } 
        if (!profileForm.address.trim()) { currentErrors.address = 'Required.'; isValid = false; }
        if (!isValid) { setErrors(currentErrors); return; }

        try {
            const profileRef = doc(db, 'user_profiles', user!.uid);
            await updateDoc(profileRef, { firstName: profileForm.first_name.trim(), lastName: profileForm.last_name.trim(), phone_number: profileForm.phone_number, address: profileForm.address.trim(), updated_at: serverTimestamp(), });
            Alert.alert('Success', 'Profile updated!'); setEditModalVisible(false); await refreshProfile();
        } catch (error: any) { Alert.alert('Error', error.message); }
    };

    const fetchAnnouncements = async () => {
        setLoadingAnnouncements(true);
        try {
            const q = query(collection(db, 'announcements'), orderBy('created_at', 'desc'));
            const snapshot = await getDocs(q);
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setAnnouncementList(data);
        } catch (e) {
            console.error(e);
        } finally {
            setLoadingAnnouncements(false);
        }
    };

    const handleOpenAnnouncementModal = () => {
        setAnnouncementForm({ title: '', content: '', event_date: '', event_time_start: '', event_time_end: '', event_location: '', });
        setAnnouncementImageUri(null);
        setEditingAnnouncementId(null);
        setAnnouncementModalVisible(true);
    };

    const handleEditAnnouncement = (item: any) => {
        setEditingAnnouncementId(item.id);
        setAnnouncementForm({
            title: item.title,
            content: item.content,
            event_date: item.event_date || '',
            event_time_start: item.event_time_start || '',
            event_time_end: item.event_time_end || '',
            event_location: item.event_location || '',
        });
        setAnnouncementImageUri(item.image_url || null);
        setManageAnnouncementsModalVisible(false); 
        setAnnouncementModalVisible(true); 
    };

    const handleDeleteAnnouncement = (id: string) => {
        Alert.alert("Delete", "Are you sure you want to delete this announcement?", [
            { text: "Cancel", style: "cancel" },
            { 
                text: "Delete", 
                style: 'destructive',
                onPress: async () => {
                    try {
                        await deleteDoc(doc(db, 'announcements', id));
                        
                        await logAuditTrail('Delete Announcement', `Deleted announcement with ID: ${id}`);
                        
                        fetchAnnouncements();
                        fetchDashboardStats();
                    } catch (e: any) {
                        Alert.alert("Error", e.message);
                    }
                } 
            }
        ]);
    };

    const handleSaveAnnouncement = async (isDraft: boolean) => {
        if (!announcementForm.title || !announcementForm.content) { 
            Alert.alert('Error', 'Please fill in Title and Content'); 
            return; 
        }

        let combinedTime = '';
        if (announcementForm.event_time_start) {
            combinedTime += announcementForm.event_time_start;
            if (announcementForm.event_time_end) { combinedTime += ` - ${announcementForm.event_time_end}`; }
        }

        try {
            let imageUrl = announcementImageUri;
            if (announcementImageUri && !announcementImageUri.startsWith('http')) {
                imageUrl = await uploadImage(announcementImageUri); 
            }

            const announcementData = {
                title: announcementForm.title,
                content: announcementForm.content,
                image_url: imageUrl,
                event_date: announcementForm.event_date || null,
                event_time: combinedTime || null,
                event_time_start: announcementForm.event_time_start || null,
                event_time_end: announcementForm.event_time_end || null,
                event_location: announcementForm.event_location || null,
                published: !isDraft, 
                updated_at: serverTimestamp(),
                ...(editingAnnouncementId ? {} : { 
                    created_by: user!.uid,
                    created_at: serverTimestamp() 
                })
            };

            if (editingAnnouncementId) {
                await updateDoc(doc(db, 'announcements', editingAnnouncementId), announcementData);
                await logAuditTrail('Update Announcement', `Updated announcement titled: ${announcementForm.title}`);
            } else {
                await addDoc(collection(db, 'announcements'), announcementData);
                await logAuditTrail('Create Announcement', `Created announcement titled: ${announcementForm.title} (Status: ${isDraft ? 'Draft' : 'Published'})`);
            }

            if (!isDraft) {
                await sendAnnouncementNotification(announcementForm.title, announcementForm.content);
            }

            const action = isDraft ? 'saved as Draft' : 'Published';
            Alert.alert('Success', `Announcement ${action} successfully!`);
            
            setAnnouncementModalVisible(false);
            setAnnouncementImageUri(null);
            setAnnouncementForm({ title: '', content: '', event_date: '', event_time_start: '', event_time_end: '', event_location: '', });
            setEditingAnnouncementId(null);
            
            fetchDashboardStats();
            fetchAnnouncements(); 
        } catch (error: any) {
            console.error('Failed to save announcement:', error);
            Alert.alert('Error', error.message || 'Failed to save announcement');
        }
    };

    const handleCreateModule = async () => {
        if (!moduleForm.title || !moduleForm.content) { Alert.alert('Error', 'Required fields missing'); return; }
        if (!moduleImageUri) { Alert.alert('Image Missing', 'Select image.'); return; }
        try {
            let imageUrl = await uploadImage(moduleImageUri);
            const modulesRef = collection(db, 'educational_modules');
            const q = query(modulesRef, where('category', '==', moduleForm.category), where('published', '==', true), orderBy('orderIndex', 'desc'), limit(1));
            const snapshot = await getDocs(q);
            const maxOrderIndex = snapshot.empty ? 0 : (snapshot.docs[0].data().orderIndex || 0) as number; 
            await addDoc(modulesRef, { category: moduleForm.category, title: moduleForm.title, content: moduleForm.content, image_url: imageUrl, published: true, created_by: user!.uid, created_at: serverTimestamp(), orderIndex: maxOrderIndex + 1, });
            
            await logAuditTrail('Publish Module', `Published new Health Module: ${moduleForm.title}`);
            
            await sendAnnouncementNotification(`New Module: ${moduleForm.title}`, moduleForm.content);
            Alert.alert('Success', 'Module published!'); setModuleModalVisible(false); setModuleImageUri(null); setModuleForm({ category: 'animal_health', title: '', content: '', }); fetchDashboardStats();
        } catch (error: any) { Alert.alert('Error', error.message); }
    };

    const handleCreateClinicInfo = async () => {
        if (!clinicInfoForm.title || !clinicInfoForm.content) { Alert.alert('Error', 'Missing fields'); return; }
        try {
            const clinicInfoRef = collection(db, 'clinic_information');
            const q = query(clinicInfoRef, orderBy('orderIndex', 'desc'), limit(1));
            const snapshot = await getDocs(q);
            const maxOrderIndex = snapshot.empty ? 0 : (snapshot.docs[0].data().orderIndex || 0) as number;
            await addDoc(clinicInfoRef, { title: clinicInfoForm.title, content: clinicInfoForm.content, published: true, created_by: user!.uid, created_at: serverTimestamp(), orderIndex: maxOrderIndex + 1, });
            
            await logAuditTrail('Publish Clinic Info', `Published new Clinic Information card: ${clinicInfoForm.title}`);
            
            await sendAnnouncementNotification(`Clinic Update: ${clinicInfoForm.title}`, clinicInfoForm.content);
            Alert.alert('Success', 'Info published!'); setClinicInfoModalVisible(false); setClinicInfoForm({ title: '', content: '' }); fetchDashboardStats();
        } catch (error: any) { Alert.alert('Error', error.message); }
    };
      
    const handleAddAuthor = (isCoAuthor: boolean) => { const name = isCoAuthor ? newCoAuthor : newAuthor; if (name.trim()) { if (isCoAuthor) { setCoAuthorsList(prev => [...prev, name.trim()]); setNewCoAuthor(''); } else { setAuthorsList(prev => [...prev, name.trim()]); setNewAuthor(''); } } };
    const handleRemoveAuthor = (index: number) => setAuthorsList(prev => prev.filter((_, i) => i !== index));
    const handleRemoveCoAuthor = (index: number) => setCoAuthorsList(prev => prev.filter((_, i) => i !== index));

    const handleAddSection = () => { if (newSectionTitle.trim() && newSectionContent.trim()) { setOrdinanceSections(prev => [...prev, { title: newSectionTitle.trim(), content: newSectionContent.trim() }]); setNewSectionTitle(''); setNewSectionContent(''); } else { Alert.alert('Missing Fields', 'Enter Title and Content.'); } };
    const handleRemoveSection = (index: number) => setOrdinanceSections(prev => prev.filter((_, i) => i !== index));

    const handleCreateOrdinance = async () => {
        if (!ordinanceForm.title || !ordinanceForm.excerpt) { Alert.alert('Error', 'Missing title/excerpt.'); return; } 
        if (authorsList.length === 0) { Alert.alert('Error', 'Add author.'); return; } 
        try { 
            let imageUrl: string | null = null; if (ordinanceImageUri) { imageUrl = await uploadImage(ordinanceImageUri); } 
            await setDoc(doc(db, 'ordinance', 'static_ordinance_details'), {
                ordinance_title: ordinanceForm.title, city_ordinance_excerpt: ordinanceForm.excerpt, ordinance_content: ordinanceForm.content, ordinance_authors: authorsList, ordinance_co_authors: coAuthorsList, ordinance_present: ordinanceForm.present.split(',').map(s => s.trim()).filter(n => n.length > 0), ordinance_absent: ordinanceForm.absent.split(',').map(s => s.trim()).filter(n => n.length > 0), ordinance_sections: ordinanceSections, ordinance_image_url: imageUrl, category: 'city_ordinance', published: true, created_by: user!.uid, created_at: serverTimestamp(),
            }); 
            
            await logAuditTrail('Update City Ordinance', `Updated City Ordinance: ${ordinanceForm.title}`);
            
            await sendAnnouncementNotification(`New Ordinance: ${ordinanceForm.title}`, ordinanceForm.excerpt);
            Alert.alert('Success', `Ordinance published!`); setOrdinanceModalVisible(false); setOrdinanceImageUri(null); setOrdinanceForm({ title: '', excerpt: '', content: '', present: '', absent: '', }); setAuthorsList([]); setCoAuthorsList([]); setOrdinanceSections([]); fetchDashboardStats();
        } catch (error: any) { Alert.alert('Error', error.message); } 
    };

    const renderFeedbackItem = ({ item }: { item: FeedbackData }) => {
        const isAdmin = profile?.role === 'admin';
        const statusColor = item.status === 'Resolved' ? '#28a745' : '#f57c00';
        return (
            <View style={styles.feedbackItem}>
                <View style={styles.feedbackHeader}>
                    <View>
                        <Text style={styles.feedbackUser}>{item.userName}</Text>
                        <Text style={styles.feedbackDate}>{item.createdAt?.seconds ? new Date(item.createdAt.seconds * 1000).toLocaleDateString() : 'Just now'}</Text>
                    </View>
                    <View style={{alignItems: 'flex-end'}}>
                        <View style={[styles.badge, {backgroundColor: statusColor + '20', borderColor: statusColor}]}>
                            <Text style={[styles.badgeText, {color: statusColor}]}>{item.status || 'Pending'}</Text>
                        </View>
                        <Text style={[styles.feedbackDate, {marginTop: 2}]}>{item.category || 'General'}</Text>
                    </View>
                </View>
                <View style={styles.feedbackContentBubble}><Text style={styles.feedbackContentText}>{item.content}</Text></View>
                {item.adminReply ? (
                    <View style={styles.adminReplyContainer}>
                        <View style={{flexDirection: 'row', alignItems: 'center', marginBottom: 2}}><CheckCircle size={12} color="#28a745" style={{marginRight: 4}}/><Text style={styles.adminReplyLabel}>Admin Reply:</Text></View>
                        <View style={styles.adminReplyBubble}><Text style={styles.adminReplyText}>{item.adminReply}</Text></View>
                    </View>
                ) : (
                    isAdmin ? (
                        <View style={styles.replyInputContainer}>
                            <TextInput style={styles.replyInput} placeholder="Type reply..." value={replyInputs[item.id] || ''} onChangeText={(text) => setReplyInputs(prev => ({ ...prev, [item.id]: text }))} multiline />
                            <TouchableOpacity style={styles.replyButton} onPress={() => handleReplyToFeedback(item.id)}><Send size={18} color="#fff" /></TouchableOpacity>
                        </View>
                    ) : ( <Text style={styles.waitingForReply}>Status: {item.status || 'Pending'} - Waiting for admin action...</Text> )
                )}
            </View>
        );
    };

    const filteredFeedbackList = profile?.role === 'admin' ? feedbacksList.filter(item => { const status = item.status || 'Pending'; return status === adminFilterStatus; }) : feedbacksList;

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Profile</Text>
                <View style={styles.roleBadgeContainer}>
                    <Shield size={14} color="#ffffff" /><Text style={styles.roleText}>{profile?.role === 'admin' ? 'Administrator' : 'Pet Owner'}</Text>
                </View>
            </View>

            <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 40 }} refreshControl={ <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0745a7']} /> }>
                <View style={styles.profileSectionCenter}>
                    <View style={styles.avatarContainerLarge}><UserCircle size={100} color="#0745a7" /></View>
                    <Text style={styles.profileNameLarge}>{profile?.firstName} {profile?.lastName}</Text>
                    {profile?.role === 'admin' && (<Text style={styles.profileEmail}>{user?.email}</Text>)}
                </View>

                {profile?.role === 'admin' ? (
                    <View style={styles.adminContainer}>
                        <TouchableOpacity style={styles.cardButton} onPress={handleOpenEditProfile}><Settings size={22} color="#212529" /><Text style={styles.cardButtonText}>My Account</Text></TouchableOpacity>
                        <TouchableOpacity style={styles.cardButton} onPress={handleFeedback}><MessageSquare size={22} color="#212529" /><Text style={styles.cardButtonText}>User Feedbacks</Text></TouchableOpacity>
                        <TouchableOpacity style={styles.cardButton} onPress={handleTerms}><BookOpen size={22} color="#212529" /><Text style={styles.cardButtonText}>Terms & Conditions</Text></TouchableOpacity>

                        <Text style={styles.sectionHeader}>ADMIN MANAGEMENT</Text>

                        <TouchableOpacity style={styles.cardButton} onPress={fetchPetStatsPerBarangay}><BarChart2 size={22} color="#0745a7" /><Text style={[styles.cardButtonText, {color: '#0745a7'}]}>Usage Analytics</Text></TouchableOpacity>
                        
                        <TouchableOpacity style={styles.cardButton} onPress={() => { fetchAnnouncements(); setManageAnnouncementsModalVisible(true); }}>
                            <List size={22} color="#212529" />
                            <Text style={styles.cardButtonText}>Manage Announcements (Drafts)</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.cardButton} onPress={() => setModuleModalVisible(true)}><HeartPulse size={22} color="#212529" /><Text style={styles.cardButtonText}>Publish Animal Health</Text></TouchableOpacity>
                        <TouchableOpacity style={styles.cardButton} onPress={() => setOrdinanceModalVisible(true)}><FileText size={22} color="#212529" /><Text style={styles.cardButtonText}>Publish City Ordinance</Text></TouchableOpacity>
                        <TouchableOpacity style={styles.cardButton} onPress={() => setClinicInfoModalVisible(true)}><FileText size={22} color="#212529" /><Text style={styles.cardButtonText}>Publish Clinic Info</Text></TouchableOpacity>
                        <TouchableOpacity style={styles.cardButton} onPress={handleOpenAdvanceSettings}><ExternalLink size={22} color="#212529" /><Text style={styles.cardButtonText}>Advance Settings</Text></TouchableOpacity>
                    </View>
                ) : (
                    <View style={styles.ownerContainer}>
                        <Text style={styles.sectionTitleOwner}>Account Information</Text>
                        <View style={styles.infoCard}>
                            <View style={styles.infoRow}><Text style={styles.infoLabel}>Email</Text><Text style={styles.infoValue}>{user?.email}</Text></View>
                            <View style={styles.infoRow}><Text style={styles.infoLabel}>Phone</Text><Text style={styles.infoValue}>{profile?.phone || 'N/A'}</Text></View>
                            <View style={[styles.infoRow, {borderBottomWidth: 0}]}><Text style={styles.infoLabel}>Address</Text><Text style={styles.infoValue}>{profile?.address || 'N/A'}</Text></View>
                        </View>

                        <Text style={styles.sectionTitleOwner}>Settings & Support</Text>
                        <View style={styles.settingsListContainer}>
                            <TouchableOpacity style={styles.settingsListItem} onPress={handleOpenEditProfile}><Settings size={20} color="#0745a7" /><Text style={styles.settingsListText}>Edit Profile</Text></TouchableOpacity>
                            <View style={styles.divider} />
                            <TouchableOpacity style={styles.settingsListItem} onPress={handleFeedback}><MessageSquare size={20} color="#0745a7" /><Text style={styles.settingsListText}>Feedback</Text></TouchableOpacity>
                            <View style={styles.divider} />
                            <TouchableOpacity style={styles.settingsListItem} onPress={handleTerms}><BookOpen size={20} color="#0745a7" /><Text style={styles.settingsListText}>Terms & Conditions</Text></TouchableOpacity>
                        </View>
                    </View>
                )}

                <View style={{ paddingHorizontal: 20, marginTop: 20 }}>
                    <TouchableOpacity style={[styles.button, styles.signOutButton]} onPress={handleSignOut}><LogOut size={20} color="#ffffff" /><Text style={styles.buttonText}>Sign Out</Text></TouchableOpacity>
                    <TouchableOpacity style={{alignItems: 'center', marginTop: 15}} onPress={handleDeleteAccount}><Text style={{color: '#dc3545', fontSize: 14}}>Delete Account</Text></TouchableOpacity>
                </View>
            </ScrollView>
            
            <Modal animationType="slide" transparent={true} visible={termsModalVisible} onRequestClose={() => setTermsModalVisible(false)}>
                <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalContainer}>
                    <View style={[styles.modalContent, { height: '80%' }]}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Terms & Conditions</Text>
                            <View style={{flexDirection: 'row', gap: 10}}>
                                {profile?.role === 'admin' && !isEditingTerms && (<TouchableOpacity onPress={() => setIsEditingTerms(true)}><Edit3 size={24} color="#0745a7" /></TouchableOpacity>)}
                                <TouchableOpacity onPress={() => setTermsModalVisible(false)}><X size={24} color="#212529" /></TouchableOpacity>
                            </View>
                        </View>
                        {loadingTerms ? (<ActivityIndicator size="large" color="#0745a7" style={{marginTop: 50}} />) : (
                            <View style={{flex: 1}}>
                                {isEditingTerms ? (
                                    <View style={{flex: 1}}>
                                        <Text style={styles.label}>Edit Terms (Admin)</Text>
                                        <TextInput style={[styles.input, {flex: 1, textAlignVertical: 'top'}]} value={termsContent} onChangeText={setTermsContent} multiline />
                                        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                                            <TouchableOpacity style={[styles.submitButton, { flex: 1, backgroundColor: '#6c757d', marginTop: 0 }]} onPress={() => { setIsEditingTerms(false); fetchTerms(); }}><Text style={styles.submitButtonText}>Cancel</Text></TouchableOpacity>
                                            <TouchableOpacity style={[styles.submitButton, { flex: 1, marginTop: 0 }]} onPress={handleSaveTerms}><View style={{flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center'}}><Save size={20} color="#fff" /><Text style={styles.submitButtonText}>Save Changes</Text></View></TouchableOpacity>
                                        </View>
                                    </View>
                                ) : ( <ScrollView style={{flex: 1}}><Text style={styles.termsText}>{termsContent}</Text></ScrollView> )}
                            </View>
                        )}
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            <Modal animationType="slide" transparent={true} visible={feedbackModalVisible} onRequestClose={() => setFeedbackModalVisible(false)}>
                <View style={styles.modalContainer}>
                    <View style={[styles.modalContent, {height: '80%'}]}>
                        <View style={styles.modalHeader}><Text style={styles.modalTitle}>{profile?.role === 'admin' ? 'User Feedbacks' : 'Send Feedback'}</Text><TouchableOpacity onPress={() => setFeedbackModalVisible(false)}><X size={24} color="#212529" /></TouchableOpacity></View>
                        {profile?.role === 'admin' ? (
                            <View style={{flex: 1}}>
                                <View style={styles.filterContainer}>
                                    <TouchableOpacity style={[styles.filterTab, adminFilterStatus === 'Pending' && styles.activeFilterTab]} onPress={() => setAdminFilterStatus('Pending')}><Text style={[styles.filterTabText, adminFilterStatus === 'Pending' && styles.activeFilterTabText]}>Pending</Text></TouchableOpacity>
                                    <TouchableOpacity style={[styles.filterTab, adminFilterStatus === 'Resolved' && styles.activeFilterTab]} onPress={() => setAdminFilterStatus('Resolved')}><Text style={[styles.filterTabText, adminFilterStatus === 'Resolved' && styles.activeFilterTabText]}>Resolved</Text></TouchableOpacity>
                                </View>
                                {loadingFeedback ? (<ActivityIndicator size="large" color="#0745a7" style={{marginTop: 20}} />) : (<FlatList data={filteredFeedbackList} keyExtractor={(item) => item.id} renderItem={renderFeedbackItem} contentContainerStyle={{paddingBottom: 20}} ListEmptyComponent={<Text style={styles.emptyText}>No {adminFilterStatus.toLowerCase()} feedbacks.</Text>} />)}
                            </View>
                        ) : (
                            <View style={{flex: 1}}>
                                <View style={styles.inputContainer}>
                                    <Text style={styles.label}>Select Category</Text>
                                    <View style={[styles.input, styles.pickerWrapper]}><Picker selectedValue={feedbackCategory} onValueChange={(itemValue) => setFeedbackCategory(itemValue)} style={{ width: '100%' }}><Picker.Item label="Suggestion" value="Suggestion" /><Picker.Item label="Inquiry" value="Inquiry" /><Picker.Item label="Bug Report" value="Bug Report" /><Picker.Item label="Complaint" value="Complaint" /></Picker></View>
                                    <Text style={styles.label}>Details</Text>
                                    <TextInput style={[styles.input, styles.textArea]} placeholder="Type suggestion..." value={feedbackText} onChangeText={setFeedbackText} multiline numberOfLines={4} />
                                    <TouchableOpacity style={styles.submitButton} onPress={handleSubmitFeedback}><Text style={styles.submitButtonText}>Submit Feedback</Text></TouchableOpacity>
                                </View>
                                <View style={styles.menuDivider} />
                                <Text style={[styles.sectionTitle, {fontSize: 16, marginTop: 10}]}>My Previous Feedback</Text>
                                {loadingFeedback ? (<ActivityIndicator size="small" color="#0745a7" />) : (<FlatList data={feedbacksList} keyExtractor={(item) => item.id} renderItem={renderFeedbackItem} contentContainerStyle={{paddingBottom: 20}} ListEmptyComponent={<Text style={styles.emptyText}>Empty list.</Text>} />)}
                            </View>
                        )}
                    </View>
                </View>
            </Modal>

            <Modal animationType="slide" transparent={true} visible={editModalVisible} onRequestClose={() => setEditModalVisible(false)}>
                <View style={styles.modalContainer}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}><Text style={styles.modalTitle}>Edit Profile</Text><TouchableOpacity onPress={() => setEditModalVisible(false)}><X size={24} color="#212529" /></TouchableOpacity></View>
                        <ScrollView contentContainerStyle={{paddingBottom: 10}}>
                            <Text style={styles.label}>First Name</Text><TextInput style={[styles.input, errors.first_name && styles.inputError]} placeholder="Juan" value={profileForm.first_name} onChangeText={handleFirstNameChange} />{errors.first_name && <Text style={styles.errorText}>{errors.first_name}</Text>}
                            <Text style={styles.label}>Last Name</Text><TextInput style={[styles.input, errors.last_name && styles.inputError]} placeholder="De La Cruz" value={profileForm.last_name} onChangeText={handleLastNameChange} />{errors.last_name && <Text style={styles.errorText}>{errors.last_name}</Text>}
                            <Text style={styles.label}>Phone Number</Text><TextInput style={[styles.input, errors.phone_number && styles.inputError]} placeholder="09xxxxxxxxx" value={profileForm.phone_number} onChangeText={handlePhoneChange} keyboardType="phone-pad" maxLength={11} />{errors.phone_number && <Text style={styles.errorText}>{errors.phone_number}</Text>}
                            <Text style={styles.label}>Address</Text><View style={[styles.input, styles.pickerWrapper, errors.address && styles.inputError]}><Picker selectedValue={profileForm.address} onValueChange={(itemValue) => { setProfileForm(prev => ({ ...prev, address: itemValue })); if (errors.address) setErrors(prev => ({ ...prev, address: '' })); }} style={{ width: '100%' }}><Picker.Item label="Select Barangay..." value="" color="#999" />{BARANGAY_LIST.map((barangay, index) => ( <Picker.Item key={index} label={barangay} value={barangay} /> ))}</Picker></View>{errors.address && <Text style={styles.errorText}>{errors.address}</Text>}
                            <TouchableOpacity style={styles.submitButton} onPress={handleUpdateProfile}><Text style={styles.submitButtonText}>Save Changes</Text></TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            <Modal animationType="slide" transparent={true} visible={manageAnnouncementsModalVisible} onRequestClose={() => setManageAnnouncementsModalVisible(false)}>
                <View style={styles.modalContainer}>
                    <View style={[styles.modalContent, {height: '80%'}]}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Manage Announcements</Text>
                            <TouchableOpacity onPress={() => setManageAnnouncementsModalVisible(false)}><X size={24} color="#212529" /></TouchableOpacity>
                        </View>
                        {loadingAnnouncements ? (
                            <ActivityIndicator size="large" color="#0745a7" style={{marginTop: 50}} />
                        ) : (
                            <FlatList
                                data={announcementList}
                                keyExtractor={(item) => item.id}
                                contentContainerStyle={{paddingBottom: 20}}
                                ListEmptyComponent={<Text style={styles.emptyText}>No announcements found.</Text>}
                                renderItem={({ item }) => (
                                    <View style={[styles.feedbackItem, {borderLeftWidth: 4, borderLeftColor: item.published ? '#28a745' : '#6c757d'}]}>
                                        <View style={styles.feedbackHeader}>
                                            <Text style={[styles.feedbackUser, {flex: 1, marginRight: 10}]} numberOfLines={1}>{item.title}</Text>
                                            <View style={[styles.badge, {backgroundColor: item.published ? '#28a74520' : '#6c757d20', borderColor: item.published ? '#28a745' : '#6c757d'}]}>
                                                <Text style={[styles.badgeText, {color: item.published ? '#28a745' : '#6c757d'}]}>{item.published ? 'Published' : 'Draft'}</Text>
                                            </View>
                                        </View>
                                        <Text style={{fontSize: 12, color: '#999', marginBottom: 10}}>{new Date(item.created_at?.seconds * 1000).toLocaleDateString()}</Text>
                                        
                                        <View style={{flexDirection: 'row', justifyContent: 'flex-end', gap: 10}}>
                                            <TouchableOpacity 
                                                style={{flexDirection: 'row', alignItems: 'center', backgroundColor: '#e2e8f0', padding: 8, borderRadius: 6}}
                                                onPress={() => handleEditAnnouncement(item)}
                                            >
                                                <Edit3 size={16} color="#0745a7" />
                                                <Text style={{fontSize: 12, color: '#0745a7', fontWeight: 'bold', marginLeft: 4}}>Edit</Text>
                                            </TouchableOpacity>

                                            <TouchableOpacity 
                                                style={{flexDirection: 'row', alignItems: 'center', backgroundColor: '#fee2e2', padding: 8, borderRadius: 6}}
                                                onPress={() => handleDeleteAnnouncement(item.id)}
                                            >
                                                <Trash2 size={16} color="#dc3545" />
                                                <Text style={{fontSize: 12, color: '#dc3545', fontWeight: 'bold', marginLeft: 4}}>Delete</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                )}
                            />
                        )}
                        <TouchableOpacity 
                            style={[styles.submitButton, {marginTop: 10}]} 
                            onPress={() => {
                                setManageAnnouncementsModalVisible(false);
                                handleOpenAnnouncementModal();
                            }}
                        >
                            <Text style={styles.submitButtonText}>Create New Announcement</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            <Modal animationType="slide" transparent={true} visible={announcementModalVisible} onRequestClose={() => setAnnouncementModalVisible(false)}>
                <View style={styles.modalContainer}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>{editingAnnouncementId ? 'Edit Announcement' : 'Create Announcement'}</Text>
                            <TouchableOpacity onPress={() => setAnnouncementModalVisible(false)}><X size={24} color="#212529" /></TouchableOpacity>
                        </View>
                        <ScrollView contentContainerStyle={{paddingBottom: 10}}>
                            <View style={styles.inputContainer}>
                                <Text style={styles.label}>Announcement Picture (Optional)</Text>
                                {announcementImageUri && (
                                    <View style={styles.imagePreviewContainer}>
                                        <Image source={{ uri: announcementImageUri }} style={styles.imagePreview} />
                                        <TouchableOpacity style={styles.imageClearButton} onPress={() => setAnnouncementImageUri(null)}><X size={18} color="#ffffff" /></TouchableOpacity>
                                    </View>
                                )}
                                <View style={styles.imagePickerButtons}>
                                    <TouchableOpacity style={styles.imageButton} onPress={pickAnnouncementImage}><ImageIcon size={20} color="#0745a7" /><Text style={styles.imageButtonText}>Select Image</Text></TouchableOpacity>
                                    <TouchableOpacity style={styles.imageButton} onPress={takeAnnouncementPhoto}><Camera size={20} color="#0745a7" /><Text style={styles.imageButtonText}>Take Photo</Text></TouchableOpacity>
                                </View>
                            </View>
                            <View style={styles.inputContainer}><Text style={styles.label}>Title</Text><TextInput style={styles.input} value={announcementForm.title} onChangeText={(text) => setAnnouncementForm({ ...announcementForm, title: text }) } /></View>
                            <View style={styles.inputContainer}><Text style={styles.label}>Content</Text><TextInput style={[styles.input, styles.textArea]} value={announcementForm.content} onChangeText={(text) => setAnnouncementForm({ ...announcementForm, content: text }) } multiline numberOfLines={4} /></View>
                            <View style={styles.inputContainer}><Text style={styles.label}>Event Location</Text><View style={styles.pickerDisplay}><MapPin size={20} color="#6c757d" /><TextInput style={styles.locationInput} value={announcementForm.event_location} onChangeText={(text) => setAnnouncementForm({ ...announcementForm, event_location: text }) } placeholder="Enter Event Location" /></View></View>
                            <View style={styles.inputContainer}>
                                <Text style={styles.label}>Event Date</Text>
                                <TouchableOpacity style={styles.pickerDisplay} onPress={() => setShowDatePicker(true)}><Calendar size={20} color="#6c757d" /><Text style={announcementForm.event_date ? styles.pickerDisplayText : styles.pickerPlaceholderText}>{announcementForm.event_date || 'Select Date (YYYY-MM-DD)'}</Text></TouchableOpacity>
                                {showDatePicker && (<DateTimePicker testID="datePicker" value={announcementForm.event_date ? new Date(announcementForm.event_date) : new Date()} mode="date" is24Hour={true} display="default" onChange={onChangeDate} />)}
                            </View>
                            <View style={{flexDirection: 'row', gap: 10}}>
                                <View style={[styles.inputContainer, {flex: 1}]}><Text style={styles.label}>Start Time</Text><TouchableOpacity style={styles.pickerDisplay} onPress={() => openTimePicker('start')}><Clock size={20} color="#6c757d" /><Text style={announcementForm.event_time_start ? styles.pickerDisplayText : styles.pickerPlaceholderText} numberOfLines={1}>{announcementForm.event_time_start || 'Start'}</Text></TouchableOpacity></View>
                                <View style={[styles.inputContainer, {flex: 1}]}><Text style={styles.label}>End Time</Text><TouchableOpacity style={styles.pickerDisplay} onPress={() => openTimePicker('end')}><Clock size={20} color="#6c757d" /><Text style={announcementForm.event_time_end ? styles.pickerDisplayText : styles.pickerPlaceholderText} numberOfLines={1}>{announcementForm.event_time_end || 'End'}</Text></TouchableOpacity></View>
                            </View>
                            {showTimePicker && (<DateTimePicker testID="timePicker" value={new Date()} mode="time" is24Hour={false} display="default" onChange={onChangeTime} />)}
                            
                            <View style={{ gap: 10, marginTop: 10 }}>
                                <TouchableOpacity 
                                    style={[styles.submitButton, { marginTop: 0, backgroundColor: '#6c757d' }]} 
                                    onPress={() => handleSaveAnnouncement(true)}
                                >
                                    <Text style={styles.submitButtonText}>Save as Draft</Text>
                                </TouchableOpacity>
                                
                                <TouchableOpacity 
                                    style={[styles.submitButton, { marginTop: 0 }]} 
                                    onPress={() => handleSaveAnnouncement(false)}
                                >
                                    <Text style={styles.submitButtonText}>
                                        {editingAnnouncementId ? 'Update & Publish' : 'Publish Now'}
                                    </Text>
                                </TouchableOpacity>
                            </View>

                        </ScrollView>
                    </View>
                </View>
            </Modal>

            <Modal animationType="slide" transparent={true} visible={moduleModalVisible} onRequestClose={() => setModuleModalVisible(false)}>
                <View style={styles.modalContainer}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}><Text style={styles.modalTitle}>Create Animal Health Module</Text><TouchableOpacity onPress={() => setModuleModalVisible(false)}><X size={24} color="#212529" /></TouchableOpacity></View>
                        <ScrollView contentContainerStyle={{paddingBottom: 10}}>
                            <View style={styles.inputContainer}><Text style={styles.label}>Category</Text><TextInput style={styles.input} value="Animal Health" editable={false} /></View>
                            <View style={styles.inputContainer}>
                                <Text style={styles.label}>Module Image (Required)</Text>
                                {moduleImageUri && (
                                    <View style={styles.imagePreviewContainer}><Image source={{ uri: moduleImageUri }} style={styles.imagePreview} /><TouchableOpacity style={styles.imageClearButton} onPress={() => setModuleImageUri(null)}><X size={18} color="#ffffff" /></TouchableOpacity></View>
                                )}
                                <View style={styles.imagePickerButtons}><TouchableOpacity style={styles.imageButton} onPress={pickModuleImage}><ImageIcon size={20} color="#0745a7" /><Text style={styles.imageButtonText}>Select Image</Text></TouchableOpacity><TouchableOpacity style={styles.imageButton} onPress={takeModulePhoto}><Camera size={20} color="#0745a7" /><Text style={styles.imageButtonText}>Take Photo</Text></TouchableOpacity></View>
                            </View>
                            <View style={styles.inputContainer}><Text style={styles.label}>Title</Text><TextInput style={styles.input} value={moduleForm.title} onChangeText={(text) => setModuleForm({ ...moduleForm, title: text }) } /></View>
                            <View style={styles.inputContainer}><Text style={styles.label}>Content</Text><TextInput style={[styles.input, styles.textArea]} value={moduleForm.content} onChangeText={(text) => setModuleForm({ ...moduleForm, content: text }) } multiline numberOfLines={4} /></View>
                            <TouchableOpacity style={styles.submitButton} onPress={handleCreateModule} ><Text style={styles.submitButtonText}>Publish Module</Text></TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            <Modal animationType="slide" transparent={true} visible={clinicInfoModalVisible} onRequestClose={() => setClinicInfoModalVisible(false)}>
                <View style={styles.modalContainer}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}><Text style={styles.modalTitle}>Create Clinic Information</Text><TouchableOpacity onPress={() => setClinicInfoModalVisible(false)}><X size={24} color="#212529" /></TouchableOpacity></View>
                        <ScrollView contentContainerStyle={{paddingBottom: 10}}>
                            <View style={styles.inputContainer}><Text style={styles.label}>Title</Text><TextInput style={styles.input} value={clinicInfoForm.title} onChangeText={(text) => setClinicInfoForm({ ...clinicInfoForm, title: text }) } /></View>
                            <View style={styles.inputContainer}><Text style={styles.label}>Content</Text><TextInput style={[styles.input, styles.textArea]} value={clinicInfoForm.content} onChangeText={(text) => setClinicInfoForm({ ...clinicInfoForm, content: text }) } multiline numberOfLines={4} /></View>
                            <TouchableOpacity style={styles.submitButton} onPress={handleCreateClinicInfo}><Text style={styles.submitButtonText}>Publish Clinic Info Card</Text></TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>
            
            <Modal animationType="slide" transparent={true} visible={ordinanceModalVisible} onRequestClose={() => setOrdinanceModalVisible(false)}>
                <View style={styles.modalContainer}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}><Text style={styles.modalTitle}>Update City Ordinance</Text><TouchableOpacity onPress={() => setOrdinanceModalVisible(false)}><X size={24} color="#212529" /></TouchableOpacity></View>
                        <ScrollView contentContainerStyle={{paddingBottom: 10}}>
                            <View style={styles.inputContainer}><Text style={styles.label}>Category</Text><TextInput style={styles.input} value={'city_ordinance'} editable={false} /></View> 
                            <View style={styles.inputContainer}><Text style={styles.label}>Ordinance Title/Number (Required)</Text><TextInput style={styles.input} value={ordinanceForm.title} onChangeText={(text) => setOrdinanceForm({ ...ordinanceForm, title: text }) } placeholder="e.g., City Ordinance No. 2023-05 (Animal Health)" /></View> 
                            <View style={styles.inputContainer}><Text style={styles.label}>Full Ordinance Content</Text><TextInput style={[styles.input, { height: 120, textAlignVertical: 'top' }]} value={ordinanceForm.content} onChangeText={(text) => setOrdinanceForm({ ...ordinanceForm, content: text }) } multiline numberOfLines={6} placeholder="Enter full text..." /></View> 
                            <View style={styles.inputContainer}><Text style={styles.label}>Excerpt / Summary (Required)</Text><TextInput style={[styles.input, styles.textArea]} value={ordinanceForm.excerpt} onChangeText={(text) => setOrdinanceForm({ ...ordinanceForm, excerpt: text }) } multiline numberOfLines={4} placeholder="Summary..." /></View> 
                            <Text style={[styles.label, {marginTop: 15}]}>Primary Authors (Required)</Text>
                            <View style={styles.authorManagerContainer}><TextInput style={styles.authorInput} value={newAuthor} onChangeText={setNewAuthor} placeholder="Author Name" /><TouchableOpacity style={styles.addButton} onPress={() => handleAddAuthor(false)}><Plus size={18} color="#ffffff" /></TouchableOpacity></View>
                            <View style={styles.authorsList}>{authorsList.map((author, index) => ( <View key={index} style={styles.authorItem}><Text style={styles.authorItemText}>{author}</Text><TouchableOpacity onPress={() => handleRemoveAuthor(index)}><X size={16} color="#dc3545" /></TouchableOpacity></View> ))}</View>
                            <Text style={[styles.label, {marginTop: 15}]}>Co-Authors (Optional)</Text>
                            <View style={styles.authorManagerContainer}><TextInput style={styles.authorInput} value={newCoAuthor} onChangeText={setNewCoAuthor} placeholder="Co-Author Name" /><TouchableOpacity style={styles.addButton} onPress={() => handleAddAuthor(true)}><Plus size={18} color="#ffffff" /></TouchableOpacity></View>
                            <View style={styles.authorsList}>{coAuthorsList.map((author, index) => ( <View key={index} style={styles.authorItem}><Text style={styles.authorItemText}>{author}</Text><TouchableOpacity onPress={() => handleRemoveCoAuthor(index)}><X size={16} color="#dc3545" /></TouchableOpacity></View> ))}</View>
                            <Text style={[styles.label, {marginTop: 15}]}>Sections / Articles (Optional)</Text>
                            <View style={styles.sectionManagerContainer}><TextInput style={styles.sectionTitleInput} value={newSectionTitle} onChangeText={setNewSectionTitle} placeholder="Section Title" /><TextInput style={[styles.sectionTitleInput, styles.textArea, {marginTop: 8}]} value={newSectionContent} onChangeText={setNewSectionContent} placeholder="Section Content" multiline numberOfLines={4} /><TouchableOpacity style={styles.addSectionButton} onPress={handleAddSection}><Text style={styles.addSectionButtonText}>Add Section</Text></TouchableOpacity><View style={styles.sectionsList}>{ordinanceSections.map((section, index) => ( <View key={index} style={styles.sectionItem}><Text style={styles.sectionItemTitle} numberOfLines={1}>{section.title}</Text><TouchableOpacity onPress={() => handleRemoveSection(index)}><Trash2 size={16} color="#dc3545" /></TouchableOpacity></View> ))}</View></View>
                            <View style={styles.inputContainer}><Text style={styles.label}>Picture (Optional)</Text>{ordinanceImageUri && ( <View style={styles.imagePreviewContainer}><Image source={{ uri: ordinanceImageUri }} style={styles.imagePreview} /><TouchableOpacity style={styles.imageClearButton} onPress={() => setOrdinanceImageUri(null)} ><X size={18} color="#ffffff" /></TouchableOpacity></View> )}<View style={styles.imagePickerButtons}><TouchableOpacity style={styles.imageButton} onPress={pickOrdinanceImage}><ImageIcon size={20} color="#0745a7" /><Text style={styles.imageButtonText}>Select Image</Text></TouchableOpacity><TouchableOpacity style={styles.imageButton} onPress={takeOrdinancePhoto}><Camera size={20} color="#0745a7" /><Text style={styles.imageButtonText}>Take Photo</Text></TouchableOpacity></View></View> 
                            <View style={styles.inputContainer}><Text style={styles.label}>Present (Optional)</Text><TextInput style={[styles.input, styles.textArea]} value={ordinanceForm.present} onChangeText={(text) => setOrdinanceForm({ ...ordinanceForm, present: text }) } multiline numberOfLines={2} placeholder="Officials..." /></View> 
                            <View style={styles.inputContainer}><Text style={styles.label}>Absent (Optional)</Text><TextInput style={[styles.input, styles.textArea]} value={ordinanceForm.absent} onChangeText={(text) => setOrdinanceForm({ ...ordinanceForm, absent: text }) } multiline numberOfLines={2} placeholder="Officials..." /></View> 
                            <TouchableOpacity style={styles.submitButton} onPress={handleCreateOrdinance}><Text style={styles.submitButtonText}>Update City Ordinance</Text></TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            <Modal animationType="slide" transparent={true} visible={petStatsModalVisible} onRequestClose={() => setPetStatsModalVisible(false)}>
                <View style={styles.modalContainer}>
                    <View style={[styles.modalContent, { height: '90%', backgroundColor: '#f8f9fa' }]}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Analytics</Text>
                            <View style={{ flexDirection: 'row', gap: 10 }}>
                                <TouchableOpacity onPress={generateAnalyticsPDF} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#e2e8f0', padding: 8, borderRadius: 8 }}><Download size={20} color="#0745a7" /></TouchableOpacity>
                                <TouchableOpacity onPress={() => setPetStatsModalVisible(false)}><X size={24} color="#212529" /></TouchableOpacity>
                            </View>
                        </View>
                        {loadingPetStats ? ( <ActivityIndicator size="large" color="#0745a7" style={{ marginTop: 50 }} /> ) : (
                            <ScrollView contentContainerStyle={{ paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
                                <View style={styles.modalStatsGrid}>
                                    <View style={styles.modalStatCard}><Users size={24} color="#0745a7" /><Text style={styles.modalStatNumber}>{stats.users}</Text><Text style={styles.modalStatLabel}>Total Users</Text></View>
                                    <View style={styles.modalStatCard}><Bell size={24} color="#f57c00" /><Text style={styles.modalStatNumber}>{stats.announcements}</Text><Text style={styles.modalStatLabel}>Events</Text></View>
                                    <View style={styles.modalStatCard}><HeartPulse size={24} color="#388e3c" /><Text style={styles.modalStatNumber}>{stats.modules}</Text><Text style={styles.modalStatLabel}>Animal Health</Text></View>
                                    <View style={styles.modalStatCard}><FileText size={24} color="#7b1fa2" /><Text style={styles.modalStatNumber}>{stats.clinicInfo}</Text><Text style={styles.modalStatLabel}>Clinic Info</Text></View>
                                </View>
                                <View style={[styles.analyticsCard, { borderColor: '#dc3545', borderWidth: 1 }]}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 15 }}><Syringe size={24} color="#dc3545" style={{ marginRight: 10 }} /><Text style={[styles.cardTitle, { marginBottom: 0, color: '#dc3545' }]}>Vaccination Due (Next 7 Days)</Text></View>
                                    <View style={{ flexDirection: 'row', justifyContent: 'center', marginBottom: 15 }}><View style={{ alignItems: 'center' }}><Text style={{ fontSize: 32, fontWeight: 'bold', color: '#dc3545' }}>{vaxDueNextWeekTotal}</Text><Text style={{ fontSize: 12, color: '#6c757d' }}>Total Pets Due</Text></View></View>
                                    {vaxDueByBarangay.length > 0 ? (
                                        <View style={styles.listContainer}>
                                            <Text style={{ fontSize: 14, fontWeight: '600', marginBottom: 10, color: '#333' }}>Breakdown by Barangay:</Text>
                                            {vaxDueByBarangay.map((item, index) => ( 
                                                <TouchableOpacity 
                                                    key={index} 
                                                    style={styles.progressRow}
                                                    onPress={() => {
                                                        setSelectedBarangayVax(item.label);
                                                        setPetsDueInBarangay(item.pets || []);
                                                        setVaxDetailModalVisible(true);
                                                    }}
                                                >
                                                    <View style={[styles.iconBox, { backgroundColor: item.color + '20' }]}>
                                                        <MapPin size={20} color={item.color} />
                                                    </View>
                                                    <View style={styles.progressContent}>
                                                        <View style={styles.progressHeader}>
                                                            <Text style={styles.progressLabel}>{item.label}</Text>
                                                            <View style={{flexDirection: 'row', alignItems: 'center'}}>
                                                                <Text style={styles.progressPercent}>{item.count} Due</Text>
                                                                <ChevronRight size={14} color="#adb5bd" />
                                                            </View>
                                                        </View>
                                                        <View style={styles.progressBarBackground}>
                                                            <View style={[styles.progressBarFill, { width: `${vaxDueNextWeekTotal > 0 ? (item.count / vaxDueNextWeekTotal) * 100 : 0}%`, backgroundColor: item.color }]} />
                                                        </View>
                                                    </View>
                                                </TouchableOpacity> 
                                            ))}
                                        </View>
                                    ) : ( <Text style={{ textAlign: 'center', fontStyle: 'italic', color: '#999' }}>No vaccinations due for the next 7 days.</Text> )}
                                </View>
                                <View style={styles.analyticsCard}>
                                    <Text style={styles.cardTitle}>Pets Distribution</Text>
                                    <View style={styles.donutContainer}>
                                        <View style={styles.legendContainer}>{petStatsData.slice(0, 4).map((item, index) => ( <View key={index} style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: item.color }]} /><View><Text style={styles.legendText} numberOfLines={1}>{item.label}</Text><Text style={styles.legendSubText}>{item.percentage.toFixed(1)}%</Text></View></View> ))}</View>
                                        <View style={styles.chartWrapper}>
                                            {petStatsData.length > 0 ? (<View style={{ alignItems: 'center', justifyContent: 'center' }}>
                                                <Svg width={160} height={160} viewBox="0 0 200 200"><G rotation="-90" origin="100, 100">{(() => { let startAngle = 0; return petStatsData.map((item, index) => { const percentage = item.percentage / 100; const angle = percentage * 360; const endAngle = startAngle + angle; const center = 100; const radius = 100; const x1 = center + radius * Math.cos((Math.PI * startAngle) / 180); const y1 = center + radius * Math.sin((Math.PI * startAngle) / 180); const x2 = center + radius * Math.cos((Math.PI * endAngle) / 180); const y2 = center + radius * Math.sin((Math.PI * endAngle) / 180); const largeArcFlag = angle > 180 ? 1 : 0; const pathData = `M${center},${center} L${x1},${y1} A${radius},${radius} 0 ${largeArcFlag},1 ${x2},${y2} Z`; startAngle += angle; return <Path key={index} d={pathData} fill={item.color} stroke="#fff" strokeWidth="2" />; }); })()}</G></Svg>
                                                <View style={styles.donutHole}><Text style={styles.donutCenterText}>{petStatsData.reduce((acc, curr) => acc + curr.count, 0)}</Text><Text style={styles.donutCenterLabel}>Pets</Text></View></View>) : ( <Text style={{color: '#999'}}>No Data</Text> )}
                                        </View>
                                    </View>
                                </View>
                                <View style={styles.analyticsCard}>
                                    <Text style={styles.cardTitle}>Pets by Category</Text>
                                    <View style={styles.listContainer}>{petCategoryData.map((item, index) => ( <View key={index} style={styles.progressRow}><View style={[styles.iconBox, { backgroundColor: item.color + '20' }]}><PawPrint size={20} color={item.color} /></View><View style={styles.progressContent}><View style={styles.progressHeader}><Text style={styles.progressLabel}>{item.label}</Text><Text style={styles.progressPercent}>{item.percentage.toFixed(1)}%</Text></View><View style={styles.progressBarBackground}><View style={[styles.progressBarFill, { width: `${item.percentage}%`, backgroundColor: item.color }]} /></View><Text style={styles.progressCount}>{item.count} {item.label}(s)</Text></View></View> ))}</View>
                                </View>
                                <View style={styles.analyticsCard}>
                                    <Text style={styles.cardTitle}>Most Registered Areas</Text>
                                    <View style={styles.listContainer}>{petStatsData.map((item, index) => ( <View key={index} style={styles.progressRow}><View style={[styles.iconBox, { backgroundColor: item.color + '20' }]}><MapPin size={20} color={item.color} /></View><View style={styles.progressContent}><View style={styles.progressHeader}><Text style={styles.progressLabel}>{item.label}</Text><Text style={styles.progressPercent}>{item.percentage.toFixed(1)}%</Text></View><View style={styles.progressBarBackground}><View style={[styles.progressBarFill, { width: `${item.percentage}%`, backgroundColor: item.color }]} /></View><Text style={styles.progressCount}>{item.count} Pets Registered</Text></View></View> ))}</View>
                                </View>
                            </ScrollView>
                        )}
                    </View>
                </View>
            </Modal>

            {/* NEW MODAL FOR VACCINATION DETAILS */}
            <Modal animationType="fade" transparent={true} visible={vaxDetailModalVisible} onRequestClose={() => setVaxDetailModalVisible(false)}>
                <View style={styles.modalContainer}>
                    <View style={[styles.modalContent, { maxHeight: '70%' }]}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Due in {selectedBarangayVax}</Text>
                            <TouchableOpacity onPress={() => setVaxDetailModalVisible(false)}><X size={24} color="#212529" /></TouchableOpacity>
                        </View>
                        <FlatList
                            data={petsDueInBarangay}
                            keyExtractor={(item) => item.id}
                            renderItem={({ item }) => (
                                <View style={styles.feedbackItem}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                        <PawPrint size={20} color="#0745a7" />
                                        <View>
                                            <Text style={{ fontWeight: 'bold', fontSize: 16 }}>{item.name}</Text>
                                            <Text style={{ color: '#666', fontSize: 12 }}>{item.category || item.species} • Due: {item.next_due}</Text>
                                        </View>
                                    </View>
                                </View>
                            )}
                            ListEmptyComponent={<Text style={styles.emptyText}>No pets found.</Text>}
                        />
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8f9fa' },
    header: { 
        backgroundColor: '#0745a7', 
        paddingTop: 50, 
        paddingBottom: 15, 
        paddingHorizontal: 20, 
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30,
        alignItems: 'center',
        justifyContent: 'flex-start',
        shadowColor: '#000', 
        shadowOffset: { width: 0, height: 4 }, 
        shadowOpacity: 0.3, 
        shadowRadius: 5, 
        elevation: 8,
        zIndex: 1
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: 'rgba(255, 255, 255, 0.9)', 
        letterSpacing: 1,
        marginTop: 10
    },
    roleBadgeContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 12,
        marginTop: 8,
        gap: 6
    },
    roleText: {
        color: '#ffffff',
        fontSize: 12,
        fontWeight: '600'
    },
    profileSectionCenter: {
        alignItems: 'center',
        marginTop: 20, 
        marginBottom: 20,
        zIndex: 10
    },
    avatarContainerLarge: {
        backgroundColor: '#f8f9fa', 
        borderRadius: 75, 
        width: 130, 
        height: 130,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 5,
        borderWidth: 4, 
        borderColor: '#f8f9fa',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 15, 
        zIndex: 20,    
    },
    profileNameLarge: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#212529',
        marginTop: 12,
        textAlign: 'center'
    },
    profileEmail: {
        fontSize: 14,
        color: '#6c757d',
        marginTop: 2,
        textAlign: 'center'
    },
    adminContainer: {
        paddingHorizontal: 20,
    },
    cardButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#ffffff',
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        gap: 15,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 2,
    },
    cardButtonText: {
        fontSize: 16,
        fontWeight: '500',
        color: '#212529',
    },
    sectionHeader: {
        fontSize: 14,
        fontWeight: 'bold',
        color: '#6c757d',
        marginTop: 10,
        marginBottom: 10,
        textTransform: 'uppercase',
        letterSpacing: 0.5
    },
    ownerContainer: {
        paddingHorizontal: 20,
    },
    sectionTitleOwner: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#212529',
        marginTop: 5,
        marginBottom: 10,
    },
    infoCard: {
        backgroundColor: '#ffffff',
        borderRadius: 12,
        padding: 16,
        marginBottom: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 3,
    },
    infoRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f3f5',
    },
    infoLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: '#adb5bd',
    },
    infoValue: {
        fontSize: 14,
        color: '#212529',
        textAlign: 'right',
        flex: 1,
        marginLeft: 20,
    },
    settingsListContainer: {
        backgroundColor: '#ffffff',
        borderRadius: 12,
        marginBottom: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 3,
    },
    settingsListItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        gap: 12,
    },
    settingsListText: {
        fontSize: 16,
        color: '#212529',
    },
    divider: {
        height: 1,
        backgroundColor: '#f1f3f5',
    },
    content: { flex: 1 },
    section: { marginBottom: 24, paddingHorizontal: 20 },
    sectionTitle: { fontSize: 18, fontWeight: '700', color: '#212529', marginBottom: 12 },
    button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 12, borderRadius: 10, marginTop: 10, backgroundColor: '#0745a7', gap: 10 },
    buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
    signOutButton: { backgroundColor: '#dc3545' },
    menuItemButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 15,
        paddingHorizontal: 15,
        backgroundColor: '#ffffff',
        borderBottomWidth: 1,
        borderBottomColor: '#f1f3f5',
        gap: 15
    },
    menuItemButtonText: {
        fontSize: 16,
        color: '#212529',
        fontWeight: '500'
    },
    menuDivider: { height: 1, backgroundColor: '#e9ecef', marginVertical: 5 },
    modalContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)' },
    modalContent: { width: '90%', backgroundColor: 'white', borderRadius: 20, padding: 25, alignItems: 'stretch', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 4, elevation: 5, maxHeight: '85%' },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
    modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#212529' },
    input: { backgroundColor: '#f1f3f5', borderRadius: 8, padding: 12, fontSize: 16, color: '#212529', borderWidth: 1, borderColor: '#ced4da', marginBottom: 10 },
    pickerWrapper: { padding: 0, justifyContent: 'center' },
    textArea: { height: 100, textAlignVertical: 'top' },
    submitButton: { backgroundColor: '#0745a7', padding: 14, borderRadius: 10, alignItems: 'center', marginTop: 20 },
    submitButtonText: { color: '#ffffff', fontSize: 18, fontWeight: '700' },
    inputContainer: { marginBottom: 5 },
    label: { fontSize: 14, fontWeight: '600', color: '#495057', marginBottom: 5, marginTop: 10 },
    pickerDisplay: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f1f3f5', borderRadius: 8, padding: 12, borderWidth: 1, borderColor: '#ced4da', marginBottom: 10, gap: 10 },
    pickerDisplayText: { fontSize: 16, color: '#212529' },
    pickerPlaceholderText: { fontSize: 16, color: '#6c757d' },
    locationInput: { flex: 1, fontSize: 16, padding: 0, color: '#212529' },
    imagePickerButtons: { flexDirection: 'row', gap: 10, marginTop: 5 },
    imageButton: { backgroundColor: '#ffffff', borderRadius: 8, padding: 12, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: '#0745a7' },
    imageButtonText: { fontSize: 14, fontWeight: '600', color: '#0745a7' },
    imagePreviewContainer: { alignItems: 'center', marginBottom: 10, position: 'relative' },
    imagePreview: { width: 150, height: 120, borderRadius: 8, resizeMode: 'cover' },
    imageClearButton: { position: 'absolute', top: 5, right: 5, backgroundColor: '#dc3545', borderRadius: 15, width: 30, height: 30, justifyContent: 'center', alignItems: 'center' },
    authorManagerContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 5, gap: 8 },
    authorInput: { flex: 1, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#ced4da', borderRadius: 6, padding: 10, fontSize: 16 },
    addButton: { backgroundColor: '#28a745', borderRadius: 6, padding: 10, justifyContent: 'center', alignItems: 'center' },
    authorsList: { marginBottom: 10 },
    authorItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#e9ecef', padding: 8, borderRadius: 6, marginBottom: 4 },
    authorItemText: { fontSize: 14, color: '#212529', flexShrink: 1 },
    sectionManagerContainer: { backgroundColor: '#f8f9fa', borderRadius: 8, padding: 16, borderWidth: 1, borderColor: '#dee2e6', marginBottom: 16 },
    sectionTitleInput: { backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#ced4da', borderRadius: 6, padding: 10, fontSize: 16 },
    addSectionButton: { backgroundColor: '#28a745', borderRadius: 6, padding: 12, justifyContent: 'center', alignItems: 'center', marginTop: 10 },
    addSectionButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
    sectionsList: { marginTop: 20, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#e9ecef' },
    sectionItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#e9ecef', padding: 10, borderRadius: 6, marginBottom: 8 },
    sectionItemTitle: { fontSize: 15, fontWeight: '600', color: '#212529', flexShrink: 1, marginRight: 10 },
    inputError: { borderColor: '#dc3545', borderWidth: 1 },
    errorText: { color: '#dc3545', fontSize: 12, marginTop: -8, marginBottom: 10, marginLeft: 4 },
    feedbackItem: { backgroundColor: '#f8f9fa', padding: 12, borderRadius: 10, marginBottom: 15, borderWidth: 1, borderColor: '#e9ecef' },
    feedbackHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
    feedbackUser: { fontWeight: 'bold', color: '#0745a7', fontSize: 14 },
    feedbackDate: { fontSize: 12, color: '#999' },
    feedbackContentBubble: { backgroundColor: '#fff', padding: 10, borderRadius: 8, marginBottom: 10, borderWidth: 1, borderColor: '#eee' },
    feedbackContentText: { color: '#333', fontSize: 15 },
    adminReplyContainer: { marginTop: 5, paddingLeft: 10, borderLeftWidth: 3, borderLeftColor: '#28a745' },
    adminReplyLabel: { fontSize: 12, color: '#28a745', fontWeight: 'bold', marginBottom: 2 },
    adminReplyBubble: { backgroundColor: '#e8f5e9', padding: 8, borderRadius: 6 },
    adminReplyText: { color: '#1b5e20', fontSize: 14 },
    replyInputContainer: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 5 },
    replyInput: { flex: 1, backgroundColor: '#fff', borderWidth: 1, borderColor: '#ced4da', borderRadius: 20, paddingHorizontal: 15, paddingVertical: 8, fontSize: 14, maxHeight: 80 },
    replyButton: { backgroundColor: '#0745a7', width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
    waitingForReply: { fontSize: 12, color: '#999', fontStyle: 'italic', marginTop: 5 },
    emptyText: { textAlign: 'center', color: '#999', marginTop: 20, fontStyle: 'italic' },
    termsText: { fontSize: 14, lineHeight: 22, color: '#333', padding: 10 },
    filterContainer: {
        flexDirection: 'row',
        marginBottom: 15,
        backgroundColor: '#e9ecef',
        borderRadius: 8,
        padding: 4
    },
    filterTab: {
        flex: 1,
        paddingVertical: 8,
        alignItems: 'center',
        borderRadius: 6
    },
    activeFilterTab: {
        backgroundColor: '#fff',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 1,
        elevation: 1
    },
    filterTabText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#6c757d'
    },
    activeFilterTabText: {
        color: '#0745a7'
    },
    badge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 12,
        borderWidth: 1,
        alignSelf: 'flex-start'
    },
    badgeText: {
        fontSize: 10,
        fontWeight: 'bold',
        textTransform: 'uppercase'
    },
    analyticsCard: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 20,
        marginBottom: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 3,
    },
    cardTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#212529',
        marginBottom: 15,
    },
    modalStatsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        marginBottom: 20,
        gap: 10
    },
    modalStatCard: {
        width: '48%',
        backgroundColor: '#fff',
        padding: 15,
        borderRadius: 12,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 2,
    },
    modalStatNumber: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#212529',
        marginTop: 5
    },
    modalStatLabel: {
        fontSize: 12,
        color: '#6c757d'
    },
    donutContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    legendContainer: {
        flex: 1,
        marginRight: 10,
    },
    legendItem: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    legendDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        marginRight: 8,
    },
    legendText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#495057',
        width: 100,
    },
    legendSubText: {
        fontSize: 11,
        color: '#999',
    },
    chartWrapper: {
        width: 160,
        height: 160,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
    },
    donutHole: {
        position: 'absolute',
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: '#fff',
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 5,
        shadowColor: '#000',
        shadowOpacity: 0.1,
        shadowRadius: 5,
    },
    donutCenterText: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#212529',
    },
    donutCenterLabel: {
        fontSize: 10,
        color: '#6c757d',
    },
    listContainer: {
        marginTop: 5,
    },
    progressRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
    },
    iconBox: {
        width: 40,
        height: 40,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    progressContent: {
        flex: 1,
    },
    progressHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 6,
    },
    progressLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: '#212529',
    },
    progressPercent: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#495057',
    },
    progressBarBackground: {
        height: 8,
        backgroundColor: '#f1f3f5',
        borderRadius: 4,
        overflow: 'hidden',
        marginBottom: 4,
    },
    progressBarFill: {
        height: '100%',
        borderRadius: 4,
    },
    progressCount: {
        fontSize: 11,
        color: '#adb5bd',
    },
});