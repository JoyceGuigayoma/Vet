import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
  Dimensions,
  FlatList,
  Animated,
  Alert,
  Modal,
  TextInput,
  Pressable,
  ActivityIndicator,
  Platform,
  BackHandler,
} from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/firebaseConfig';
import {
  collection,
  query,
  where,
  orderBy,
  getDocs,
  deleteDoc,
  doc,
  updateDoc,
  getDoc,
  limit,
  onSnapshot,
} from 'firebase/firestore';
import {
  Calendar,
  Megaphone,
  AlertCircle,
  BookOpen,
  Heart,
  X,
  Clock,
  MoreVertical,
  Trash2,
  Edit3,
  Image as ImageIcon,
  FileText,
  PlusCircle,
  Search,
  Bell,
  Info,
} from 'lucide-react-native';

import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';

// --- Import Notification Logic ---
import { registerForPushNotifications, sendAnnouncementNotification } from '@/lib/notifications';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CAROUSEL_WIDTH = SCREEN_WIDTH - 40;
const CAROUSEL_ITEM_WIDTH = CAROUSEL_WIDTH;
const CONTENT_PADDING = 10;

export interface Announcement {
  id: string;
  title: string;
  content: string;
  event_date?: string;
  event_time?: string;
  event_location: string;
  category: string;
  priority: string;
  image_url?: string | null;
  published: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

interface AnnouncementEditModalProps {
  editingAnnouncement: Announcement | null;
  isModalVisible: boolean;
  setIsModalVisible: React.Dispatch<React.SetStateAction<boolean>>;
  setEditingAnnouncement: React.Dispatch<React.SetStateAction<Announcement | null>>;
  handleSaveAnnouncement: (id: string, updatedData: Partial<Announcement>) => void;
}

export interface EducationalModule {
  id: string;
  category: 'animal_health' | 'city_ordinance';
  title: string;
  content: string;
  image_url?: string | null;
  video_url?: string;
  orderIndex: number;
  published: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

interface ClinicInfoItem {
  id: string;
  title: string;
  content: string;
}

interface OrdinanceSection {
  title: string;
  content: string;
}

interface StaticMetadata {
  city_ordinance_excerpt: string | null;
  ordinance_signature_image_url: string | null;
  ordinance_present: string[];
  ordinance_absent: string[];
  ordinance_title: string | null;
  ordinance_content: string | null;
  ordinance_authors: string[];
  ordinance_co_authors: string[];
  ordinance_sections: OrdinanceSection[];
}

interface ClinicInfoEditModalProps {
  editingItem: ClinicInfoItem | null;
  isModalVisible: boolean;
  setIsModalVisible: React.Dispatch<React.SetStateAction<boolean>>;
  setEditingItem: React.Dispatch<React.SetStateAction<ClinicInfoItem | null>>;
  handleSaveClinicInfo: (id: string, title: string, content: string) => void;
}

interface ModuleEditModalProps {
  editingModule: EducationalModule | null;
  isModalVisible: boolean;
  setIsModalVisible: React.Dispatch<React.SetStateAction<boolean>>;
  setEditingModule: React.Dispatch<React.SetStateAction<EducationalModule | null>>;
  handleSaveModule: (id: string, updatedData: Partial<EducationalModule>) => void;
}

interface OrdinanceEditModalProps {
  staticMetadata: StaticMetadata;
  isModalVisible: boolean;
  setIsModalVisible: React.Dispatch<React.SetStateAction<boolean>>;
  handleSave: (updatedData: Partial<StaticMetadata>) => Promise<void>;
}

interface NotificationItem {
  id: string;
  type: 'announcement' | 'module' | 'ordinance' | 'clinic_info';
  title: string;
  content: string;
  date: Date;
  displayDate: string;
  data: any;
}

// --- HELPER: Robust Date Parser ---
const getDateFromDoc = (data: any): Date => {
  if (data?.created_at?.toDate) return data.created_at.toDate();
  if (data?.createdAt?.toDate) return data.createdAt.toDate();
  if (data?.updated_at?.toDate) return data.updated_at.toDate();
  if (data?.updatedAt?.toDate) return data.updatedAt.toDate();

  if (typeof data?.created_at === 'string') return new Date(data.created_at);
  if (typeof data?.createdAt === 'string') return new Date(data.createdAt);
  if (typeof data?.updated_at === 'string') return new Date(data.updated_at);
  if (typeof data?.updatedAt === 'string') return new Date(data.updatedAt);

  return new Date();
};

// --- Image Utility Functions ---
const uploadImageToCloudinary = async (uri: string): Promise<string> => {
  const CLOUDINARY_CLOUD_NAME = 'dndjugopc';
  const CLOUDINARY_UPLOAD_PRESET = 'vetassistbinan';

  const formData = new FormData();
  formData.append('file', {
    uri,
    type: 'image/jpeg',
    name: 'module_image.jpg',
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
      throw new Error(`Cloudinary upload failed with status ${response.status}: ${errorBody}`);
    }

    const data = await response.json();
    return data.secure_url;
  } catch (error) {
    console.error('Cloudinary Upload Error:', error);
    throw new Error(`Failed to upload image to Cloudinary: ${error instanceof Error ? error.message : String(error)}`);
  }
};

const pickImage = async () => {
  let result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.7,
  });
  if (!result.canceled && result.assets && result.assets.length > 0) {
    return result.assets[0].uri;
  }
  return null;
};

const takePhoto = async () => {
  const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
  if (permissionResult.granted === false) {
    Alert.alert("Permission Denied", "Camera permission is required to take photos.");
    return null;
  }
  let result = await ImagePicker.launchCameraAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.7,
  });
  if (!result.canceled && result.assets && result.assets.length > 0) {
    return result.assets[0].uri;
  }
  return null;
};

const handleImageSourceSelection = (
  setNewLocalFileUri: React.Dispatch<React.SetStateAction<string | null>>,
  setPreviewImageUri: React.Dispatch<React.SetStateAction<string | null>>,
) => {
  Alert.alert(
    "Select Image Source",
    "Choose where to get the image from.",
    [
      { text: "Choose from Library", onPress: async () => {
        const uri = await pickImage();
        if (uri) { setNewLocalFileUri(uri); setPreviewImageUri(uri); }
      }},
      { text: "Take Photo", onPress: async () => {
        const uri = await takePhoto();
        if (uri) { setNewLocalFileUri(uri); setPreviewImageUri(uri); }
      }},
      { text: "Cancel", style: 'cancel' },
    ],
    { cancelable: true }
  );
};

const parseNames = (text: string): string[] => 
  text.split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0);

const namesToString = (names: string[]): string =>
  names.join('\n');


// --- AnnouncementEditModal Component ---
const AnnouncementEditModal: React.FC<AnnouncementEditModalProps> = ({
  editingAnnouncement,
  isModalVisible,
  setIsModalVisible,
  setEditingAnnouncement,
  handleSaveAnnouncement,
}) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
    
  // --- DATE/TIME PICKER STATE ---
  const [eventDate, setEventDate] = useState<Date | null>(null);
    
  // Split into Start and End
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [endTime, setEndTime] = useState<Date | null>(null);
    
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showStartTimePicker, setShowStartTimePicker] = useState(false);
  const [showEndTimePicker, setShowEndTimePicker] = useState(false);

  const [eventLocation, setEventLocation] = useState('');
  const [priority, setPriority] = useState('');
  const [previewImageUri, setPreviewImageUri] = useState<string | null>(null);
  const [newLocalFileUri, setNewLocalFileUri] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const resetForm = useCallback(() => {
    setTitle('');
    setContent('');
    setEventDate(null);
    setStartTime(null);
    setEndTime(null);
    setShowDatePicker(false);
    setShowStartTimePicker(false);
    setShowEndTimePicker(false);
    setEventLocation('');
    setPriority(''); 
    setPreviewImageUri(null);
    setNewLocalFileUri(null);
    setIsUploading(false);
  }, []);

  useEffect(() => {
    if (isModalVisible && editingAnnouncement) {
      setTitle(editingAnnouncement.title);
      setContent(editingAnnouncement.content);
      
      // Handle Date
      if (editingAnnouncement.event_date) {
        setEventDate(new Date(editingAnnouncement.event_date));
      } else {
        setEventDate(null);
      }
      
      // Handle Time
      setStartTime(null); 
      setEndTime(null);

      setEventLocation(editingAnnouncement.event_location || '');
      setPriority(editingAnnouncement.priority || 'medium');
      setPreviewImageUri(editingAnnouncement.image_url || null);
      setNewLocalFileUri(null);
    } else if (!isModalVisible) {
      resetForm();
    }
  }, [isModalVisible, editingAnnouncement, resetForm]);

  const handleClose = () => {
    resetForm();
    setEditingAnnouncement(null);
    setIsModalVisible(false);
  };

  const handleImageSelection = () => {
    handleImageSourceSelection(setNewLocalFileUri, setPreviewImageUri);
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(false);
    if (selectedDate) {
      setEventDate(selectedDate);
    }
  };

  const onStartTimeChange = (event: any, selectedTime?: Date) => {
    setShowStartTimePicker(false);
    if (selectedTime) {
      setStartTime(selectedTime);
    }
  };

  const onEndTimeChange = (event: any, selectedTime?: Date) => {
    setShowEndTimePicker(false);
    if (selectedTime) {
      setEndTime(selectedTime);
    }
  };

  const handleSave = async () => {
    if (!editingAnnouncement || isUploading) { handleClose(); return; }

    let finalImageUrl: string | null | undefined = editingAnnouncement.image_url;

    if (newLocalFileUri) {
      setIsUploading(true);
      try {
        finalImageUrl = await uploadImageToCloudinary(newLocalFileUri);
        setNewLocalFileUri(null);
        setPreviewImageUri(finalImageUrl);
      } catch (error) {
        setIsUploading(false);
        return; 
      }
    } else if (previewImageUri === null) {
      finalImageUrl = null;
    } else {
      finalImageUrl = editingAnnouncement.image_url;
    }

    // Format Date to String
    const formattedDate = eventDate ? eventDate.toISOString().split('T')[0] : undefined;
    
    // Combine Start and End Time into a single string for display (e.g., "9:00 AM - 5:00 PM")
    let formattedTime: string | undefined = undefined;

    if (startTime && endTime) {
      const startStr = startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const endStr = endTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      formattedTime = `${startStr} - ${endStr}`;
    } else if (startTime) {
      formattedTime = startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else {
      // If user didn't touch pickers, keep old string
      formattedTime = editingAnnouncement.event_time || undefined;
    }

    const updatedData: any = {
      title: title.trim(),
      content: content.trim(),
      event_date: formattedDate,
      event_time: formattedTime,
      event_location: eventLocation.trim() || undefined,
      priority: priority,
      image_url: finalImageUrl,
    };
    
    Object.keys(updatedData).forEach(key => updatedData[key] === undefined && delete updatedData[key]);
    
    handleSaveAnnouncement(editingAnnouncement.id, updatedData);
    setIsUploading(false);
  };


  return (
    <Modal
      visible={isModalVisible} 
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
    >
      <View style={styles.centeredView}>
        <View style={styles.modalView}>
          <ScrollView>
            <Text style={[styles.modalTitle, { color: '#dc3545' }]}>Edit Announcement</Text>

            <Text style={styles.label}>Title</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              maxLength={150}
              editable={!isUploading}
            />

            <Text style={styles.label}>Content</Text>
            <TextInput
              style={[styles.input, styles.contentInput, { height: 100 }]}
              value={content}
              onChangeText={setContent}
              multiline={true}
              numberOfLines={4}
              editable={!isUploading}
            />

            <View style={styles.modalSubSection}>
              <Text style={styles.modalSubSectionTitle}>Event Details (Optional)</Text>
              
              {/* --- DATE PICKER --- */}
              <Text style={styles.label}>Event Date</Text>
              <TouchableOpacity onPress={() => setShowDatePicker(true)} disabled={isUploading}>
                <View style={[styles.input, { justifyContent: 'center' }]}>
                  <Text style={{ color: eventDate ? '#000' : '#555' }}>
                    {eventDate ? eventDate.toDateString() : (editingAnnouncement?.event_date || 'Select Date')}
                  </Text>
                </View>
              </TouchableOpacity>
              {showDatePicker && (
                <DateTimePicker
                  value={eventDate || new Date()}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  onChange={onDateChange}
                  minimumDate={new Date()}
                />
              )}

              {/* --- TIME PICKERS (Row Layout) --- */}
              <View style={{flexDirection: 'row', gap: 10}}>
                <View style={{flex: 1}}>
                  <Text style={styles.label}>Start Time</Text>
                  <TouchableOpacity onPress={() => setShowStartTimePicker(true)} disabled={isUploading}>
                    <View style={[styles.input, { justifyContent: 'center' }]}>
                      <Text style={{ color: startTime ? '#000' : '#555' }}>
                        {startTime 
                          ? startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
                          : 'Start'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                  {showStartTimePicker && (
                    <DateTimePicker
                      value={startTime || new Date()}
                      mode="time"
                      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                      onChange={onStartTimeChange}
                    />
                  )}
                </View>

                <View style={{flex: 1}}>
                  <Text style={styles.label}>End Time</Text>
                  <TouchableOpacity onPress={() => setShowEndTimePicker(true)} disabled={isUploading}>
                    <View style={[styles.input, { justifyContent: 'center' }]}>
                      <Text style={{ color: endTime ? '#000' : '#555' }}>
                        {endTime 
                          ? endTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
                          : 'End'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                  {showEndTimePicker && (
                    <DateTimePicker
                      value={endTime || new Date()}
                      mode="time"
                      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                      onChange={onEndTimeChange}
                    />
                  )}
                </View>
              </View>

              <Text style={styles.label}>Event Location</Text>
              <TextInput
                style={styles.input}
                value={eventLocation}
                onChangeText={setEventLocation}
                placeholder="E.g. City Plaza"
                editable={!isUploading}
              />
            </View>
            
            <Text style={[styles.label, {marginTop: 15}]}>Announcement Image (Optional)</Text>
            <View style={styles.imageInputContainer}>
              {previewImageUri && (
                <View style={styles.imagePreviewContainer}>
                  <Image source={{ uri: previewImageUri }} style={styles.imagePreview} />
                  {newLocalFileUri && <Text style={styles.imagePreviewText}>New image selected</Text>}
                  <TouchableOpacity 
                    style={styles.removeImageButton} 
                    onPress={() => { 
                      setPreviewImageUri(null); 
                      setNewLocalFileUri(null);
                    }}
                    disabled={isUploading}
                  >
                    <X size={18} color="#dc3545" />
                    <Text style={styles.removeImageButtonText}>Remove Image</Text>
                  </TouchableOpacity>
                </View>
              )}
              
              {!previewImageUri && (
                <TouchableOpacity 
                  style={styles.imageSelectButton} 
                  onPress={handleImageSelection}
                  disabled={isUploading}
                >
                  <ImageIcon size={20} color="#0745a7" />
                  <Text style={styles.imageSelectButtonText}>Select/Take Photo</Text>
                </TouchableOpacity>
              )}
            </View>


            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.actionButton, styles.cancelButton]}
                onPress={handleClose}
                disabled={isUploading}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionButton, styles.saveButton, isUploading && styles.disabledButton]}
                onPress={handleSave}
                disabled={isUploading}
              >
                <Edit3 size={18} color="#ffffff" />
                <Text style={styles.saveButtonText}>
                  {isUploading ? 'Uploading...' : 'Save Changes'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

// --- OrdinanceEditModal Component ---
const OrdinanceEditModal: React.FC<OrdinanceEditModalProps> = ({
  staticMetadata,
  isModalVisible,
  setIsModalVisible,
  handleSave,
}) => {
  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [authors, setAuthors] = useState('');
  const [coAuthors, setCoAuthors] = useState('');
  const [present, setPresent] = useState('');
  const [absent, setAbsent] = useState('');
  const [sections, setSections] = useState<OrdinanceSection[]>([]);
    
  const [previewSignatureImageUri, setPreviewSignatureImageUri] = useState<string | null>(null);
  const [newLocalFileUri, setNewLocalFileUri] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
    
  const resetForm = useCallback(() => {
    setTitle('');
    setExcerpt('');
    setContent('');
    setAuthors('');
    setCoAuthors('');
    setPresent('');
    setAbsent('');
    setSections([]);
    setPreviewSignatureImageUri(null);
    setNewLocalFileUri(null);
    setIsUploading(false);
  }, []);

  useEffect(() => {
    if (isModalVisible) {
      setTitle(staticMetadata.ordinance_title || '');
      setExcerpt(staticMetadata.city_ordinance_excerpt || '');
      setContent(staticMetadata.ordinance_content || '');
      setAuthors(namesToString(staticMetadata.ordinance_authors));
      setCoAuthors(namesToString(staticMetadata.ordinance_co_authors));
      setPresent(namesToString(staticMetadata.ordinance_present));
      setAbsent(namesToString(staticMetadata.ordinance_absent));
      setSections(staticMetadata.ordinance_sections || []);
      setPreviewSignatureImageUri(staticMetadata.ordinance_signature_image_url || null);
      setNewLocalFileUri(null);
    } else {
      resetForm();
    }
  }, [isModalVisible, staticMetadata, resetForm]);

  const handleClose = () => {
    setIsModalVisible(false);
  };

  const handleAddSection = () => {
    setSections([...sections, { title: '', content: '' }]);
  };

  const handleUpdateSection = (index: number, key: keyof OrdinanceSection, value: string) => {
    const newSections = [...sections];
    newSections[index] = {
      ...newSections[index],
      [key]: value
    };
    setSections(newSections);
  };

  const handleDeleteSection = (index: number) => {
    setSections(sections.filter((_, i) => i !== index));
  };

  const handleImageSelection = () => {
    handleImageSourceSelection(setNewLocalFileUri, setPreviewSignatureImageUri);
  };

  const handleSaveOrdinance = async () => {
    if (isUploading) { return; }

    let finalImageUrl: string | null | undefined = staticMetadata.ordinance_signature_image_url;

    if (newLocalFileUri) {
      setIsUploading(true);
      try {
        finalImageUrl = await uploadImageToCloudinary(newLocalFileUri);
        setNewLocalFileUri(null); 
        setPreviewSignatureImageUri(finalImageUrl);
      } catch (error) {
        setIsUploading(false);
        return; 
      }
    } else if (previewSignatureImageUri === null) {
      finalImageUrl = null;
    } else {
      finalImageUrl = staticMetadata.ordinance_signature_image_url;
    }
    
    const updatedData: Partial<StaticMetadata> = {
      ordinance_title: title.trim() || null,
      city_ordinance_excerpt: excerpt.trim() || null,
      ordinance_content: content.trim() || null,
      ordinance_authors: parseNames(authors),
      ordinance_co_authors: parseNames(coAuthors),
      ordinance_present: parseNames(present),
      ordinance_absent: parseNames(absent),
      ordinance_sections: sections.filter(s => s.title.trim() && s.content.trim()),
      ordinance_signature_image_url: finalImageUrl,
    };
    
    await handleSave(updatedData);
    setIsUploading(false);
  };
    
  const NameInput: React.FC<{ label: string, value: string, onChangeText: (text: string) => void }> = ({ label, value, onChangeText }) => (
    <View style={{ marginBottom: 15, padding: 10, backgroundColor: '#f9f9f9', borderRadius: 8 }}>
      <Text style={styles.label}>{label} (One name per line)</Text>
      <TextInput
        style={[styles.input, styles.contentInput, { height: 80 }]}
        value={value}
        onChangeText={onChangeText}
        multiline={true}
        numberOfLines={4}
        editable={!isUploading}
        placeholder={"E.g., Juan Dela Cruz\nMaria Santos"}
      />
    </View>
  );


  return (
    <Modal
      visible={isModalVisible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
    >
      <View style={styles.centeredView}>
        <View style={styles.modalView}>
          <ScrollView>
            <Text style={[styles.modalTitle, { color: '#007bff' }]}>Edit City Ordinance Details</Text>

            <Text style={styles.label}>Ordinance Title</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              maxLength={250}
              editable={!isUploading}
            />

            <Text style={styles.label}>Excerpt (Short Summary)</Text>
            <TextInput
              style={[styles.input, styles.contentInput, { height: 80 }]}
              value={excerpt}
              onChangeText={setExcerpt}
              multiline={true}
              numberOfLines={3}
              editable={!isUploading}
            />
            
            <Text style={styles.label}>Full Ordinance Content (Optional)</Text>
            <TextInput
              style={[styles.input, styles.contentInput, { height: 150 }]}
              value={content}
              onChangeText={setContent}
              multiline={true}
              numberOfLines={6}
              editable={!isUploading}
            />

            <View style={styles.modalSubSection}>
              <Text style={styles.modalSubSectionTitle}>Authors & Officials</Text>
              <NameInput label="Primary Author(s)" value={authors} onChangeText={setAuthors} />
              <NameInput label="Co-Author(s)" value={coAuthors} onChangeText={setCoAuthors} />
              <NameInput label="Officials Present" value={present} onChangeText={setPresent} />
              <NameInput label="Officials Absent" value={absent} onChangeText={setAbsent} />
            </View>
            
            <View style={styles.modalSubSection}>
              <Text style={styles.modalSubSectionTitle}>Ordinance Sections</Text>
              {sections.map((section, index) => (
                <View key={index} style={styles.sectionEditCard}>
                  <View style={styles.sectionHeaderEdit}>
                    <Text style={styles.sectionEditTitleText}>Section {index + 1}</Text>
                    <TouchableOpacity onPress={() => handleDeleteSection(index)} disabled={isUploading}>
                      <Trash2 size={18} color="#dc3545" />
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.label}>Section Title</Text>
                  <TextInput
                    style={styles.input}
                    value={section.title}
                    onChangeText={(text) => handleUpdateSection(index, 'title', text)}
                    editable={!isUploading}
                  />
                  <Text style={styles.label}>Section Content</Text>
                  <TextInput
                    style={[styles.input, styles.contentInput, { height: 80 }]}
                    value={section.content}
                    onChangeText={(text) => handleUpdateSection(index, 'content', text)}
                    multiline={true}
                    numberOfLines={3}
                    editable={!isUploading}
                  />
                </View>
              ))}
              <TouchableOpacity style={styles.addSectionButton} onPress={handleAddSection} disabled={isUploading}>
                <PlusCircle size={20} color="#28a745" />
                <Text style={styles.addSectionButtonText}>Add New Section</Text>
              </TouchableOpacity>
            </View>
            
            <Text style={[styles.label, {marginTop: 15}]}>Official Signature Image (Single Image)</Text>
            <View style={styles.imageInputContainer}>
              {previewSignatureImageUri && (
                <View style={styles.imagePreviewContainer}>
                  <Image source={{ uri: previewSignatureImageUri }} style={styles.imagePreview} /> 
                  {newLocalFileUri && <Text style={styles.imagePreviewText}>New image selected</Text>}
                  <TouchableOpacity 
                    style={styles.removeImageButton} 
                    onPress={() => { 
                      setPreviewSignatureImageUri(null);
                      setNewLocalFileUri(null);
                    }}
                    disabled={isUploading}
                  >
                    <X size={18} color="#dc3545" />
                    <Text style={styles.removeImageButtonText}>Remove Image</Text>
                  </TouchableOpacity>
                </View>
              )}
              
              {!previewSignatureImageUri && (
                <TouchableOpacity 
                  style={styles.imageSelectButton} 
                  onPress={handleImageSelection}
                  disabled={isUploading}
                >
                  <ImageIcon size={20} color="#0745a7" />
                  <Text style={styles.imageSelectButtonText}>Select/Take Photo</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.actionButton, styles.cancelButton]}
                onPress={handleClose}
                disabled={isUploading}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionButton, styles.saveButton, isUploading && styles.disabledButton]}
                onPress={handleSaveOrdinance}
                disabled={isUploading}
              >
                <Edit3 size={18} color="#ffffff" />
                <Text style={styles.saveButtonText}>
                  {isUploading ? 'Uploading...' : 'Save Changes'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

// --- ModuleEditModal Component ---
const ModuleEditModal: React.FC<ModuleEditModalProps> = ({
  editingModule,
  isModalVisible, 
  setIsModalVisible,
  setEditingModule,
  handleSaveModule,
}) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [previewImageUri, setPreviewImageUri] = useState<string | null>(null);
  const [newLocalFileUri, setNewLocalFileUri] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const resetForm = useCallback(() => {
    setTitle('');
    setContent('');
    setPreviewImageUri(null);
    setNewLocalFileUri(null);
    setIsUploading(false);
  }, []);

  useEffect(() => {
    if (isModalVisible && editingModule) {
      setTitle(editingModule.title);
      setContent(editingModule.content);
      setPreviewImageUri(editingModule.image_url || null);
      setNewLocalFileUri(null);
    } else if (!isModalVisible) {
      resetForm();
    }
  }, [isModalVisible, editingModule, resetForm]);

  const handleClose = () => {
    resetForm();
    setEditingModule(null);
    setIsModalVisible(false);
  };

  const handleImageSelection = () => {
    handleImageSourceSelection(setNewLocalFileUri, setPreviewImageUri);
  };
    
  const handleSave = async () => {
    if (!editingModule || isUploading) { handleClose(); return; }

    let finalImageUrl: string | null | undefined = editingModule.image_url;

    if (newLocalFileUri) {
      setIsUploading(true);
      try {
        finalImageUrl = await uploadImageToCloudinary(newLocalFileUri);
        setNewLocalFileUri(null); 
        setPreviewImageUri(finalImageUrl);
      } catch (error) {
        setIsUploading(false);
        return; 
      }
    } else if (previewImageUri === null) {
      finalImageUrl = null; // Fix for undefined error
    } else {
      finalImageUrl = editingModule.image_url;
    }
    
    handleSaveModule(editingModule.id, {
      title: title.trim(),
      content: content.trim(),
      image_url: finalImageUrl,
    });
    
    setIsUploading(false);
  };

  return (
    <Modal
      visible={isModalVisible} 
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
    >
      <View style={styles.centeredView}>
        <View style={styles.modalView}>
          <ScrollView>
            <Text style={styles.modalTitle}>Edit Educational Module</Text>

            <Text style={styles.label}>Title</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              maxLength={100}
              editable={!isUploading}
            />

            <Text style={styles.label}>Content</Text>
            <TextInput
              style={[styles.input, styles.contentInput]}
              value={content}
              onChangeText={setContent}
              multiline={true}
              numberOfLines={4}
              editable={!isUploading}
            />
            
            <Text style={[styles.label, {marginTop: 15}]}>Module Image</Text>
            <View style={styles.imageInputContainer}>
              {previewImageUri && (
                <View style={styles.imagePreviewContainer}>
                  <Image source={{ uri: previewImageUri }} style={styles.imagePreview} />
                  {newLocalFileUri && <Text style={styles.imagePreviewText}>New image selected</Text>}
                  <TouchableOpacity 
                    style={styles.removeImageButton} 
                    onPress={() => { 
                      setPreviewImageUri(null); 
                      setNewLocalFileUri(null);
                    }}
                    disabled={isUploading}
                  >
                    <X size={18} color="#dc3545" />
                    <Text style={styles.removeImageButtonText}>Remove Image</Text>
                  </TouchableOpacity>
                </View>
              )}
              
              {!previewImageUri && (
                <TouchableOpacity 
                  style={styles.imageSelectButton} 
                  onPress={handleImageSelection}
                  disabled={isUploading}
                >
                  <ImageIcon size={20} color="#0745a7" />
                  <Text style={styles.imageSelectButtonText}>Select/Take Photo</Text>
                </TouchableOpacity>
              )}
            </View>


            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.actionButton, styles.cancelButton]}
                onPress={handleClose}
                disabled={isUploading}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionButton, styles.saveButton, isUploading && styles.disabledButton]}
                onPress={handleSave}
                disabled={isUploading}
              >
                <Edit3 size={18} color="#ffffff" />
                <Text style={styles.saveButtonText}>
                  {isUploading ? 'Uploading...' : 'Save Changes'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

// --- ClinicInfoEditModal Component ---
const ClinicInfoEditModal: React.FC<ClinicInfoEditModalProps> = ({
  editingItem,
  isModalVisible,
  setIsModalVisible,
  setEditingItem,
  handleSaveClinicInfo,
}) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
    
  const resetForm = useCallback(() => {
    setTitle('');
    setContent('');
  }, []);

  useEffect(() => {
    if (isModalVisible && editingItem) {
      setTitle(editingItem.title);
      setContent(editingItem.content);
    } else if (!isModalVisible) {
      resetForm();
    }
  }, [isModalVisible, editingItem, resetForm]);

  const handleClose = () => {
    resetForm();
    setEditingItem(null); 
    setIsModalVisible(false); 
  };
    
  const handleSave = () => {
    if (editingItem) {
      handleSaveClinicInfo(editingItem.id, title, content);
    } else {
      handleClose(); 
    }
  };

  return (
    <Modal
      visible={isModalVisible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
    >
      <View style={styles.centeredView}>
        <View style={styles.modalView}>
          <Text style={styles.modalTitle}>Edit Clinic Information</Text>

          <Text style={styles.label}>Title</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            maxLength={100}
          />

          <Text style={styles.label}>Content</Text>
          <TextInput
            style={[styles.input, styles.contentInput]}
            value={content}
            onChangeText={setContent}
            multiline={true}
            numberOfLines={4}
          />

          <View style={styles.modalActions}>
            <TouchableOpacity
              style={[styles.actionButton, styles.cancelButton]}
              onPress={handleClose}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, styles.saveButton]}
              onPress={handleSave} 
            >
              <Edit3 size={18} color="#ffffff" />
              <Text style={styles.saveButtonText}>Save Changes</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default function HomeScreen() {
  const { profile, user } = useAuth();
  const isAdmin = profile?.role === 'admin'; 

  // --- ADDED: Register user for Push Notifications on Mount ---
  useEffect(() => {
    if (user?.uid) {
      registerForPushNotifications(user.uid);
    }
  }, [user]);
  
  const [latestAnnouncement, setLatestAnnouncement] = useState<Announcement | null>(null);
  const [previousAnnouncements, setPreviousAnnouncements] = useState<Announcement[]>([]);
  const [showAllAnnouncements, setShowAllAnnouncements] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<'animal_health' | 'city_ordinance' | null>(null);
  const [modules, setModules] = useState<EducationalModule[]>([]);
  const [selectedModule, setSelectedModule] = useState<EducationalModule | null>(null);
  const [loading, setLoading] = useState(true);
  const [modulesLoading, setModulesLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  
  const [clinicInfoState, setClinicInfoState] = useState<ClinicInfoItem[]>([] as ClinicInfoItem[]); 
  const [currentIndex, setCurrentIndex] = useState(0); 
  const flatListRef = useRef<FlatList>(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  const [openModuleMenuId, setOpenModuleMenuId] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<ClinicInfoItem | null>(null); 
  const [isModalVisible, setIsModalVisible] = useState(false); 
  const [openClinicInfoMenuId, setOpenClinicInfoMenuId] = useState<string | null>(null); 
  const [editingModule, setEditingModule] = useState<EducationalModule | null>(null); 
  const [isModuleEditModalVisible, setIsModuleEditModalVisible] = useState(false); 
  
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
  const [isAnnouncementEditModalVisible, setIsAnnouncementEditModalVisible] = useState(false);
  const [openAnnouncementMenuId, setOpenAnnouncementMenuId] = useState<string | null>(null); 
  
  const [isOrdinanceEditModalVisible, setIsOrdinanceEditModalVisible] = useState(false);
  const [openOrdinanceMenu, setOpenOrdinanceMenu] = useState(false); 

  const [staticMetadata, setStaticMetadata] = useState<StaticMetadata>({
    city_ordinance_excerpt: null,
    ordinance_signature_image_url: null, 
    ordinance_present: [],
    ordinance_absent: [],
    ordinance_title: null,
    ordinance_content: null,
    ordinance_authors: [],
    ordinance_co_authors: [],
    ordinance_sections: [],
  });
  
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // --- Notifications State (Real-time) ---
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isNotificationModalVisible, setIsNotificationModalVisible] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]); // "Read" state

  // Individual state for merging
  const [announcementsList, setAnnouncementsList] = useState<NotificationItem[]>([]);
  const [modulesList, setModulesList] = useState<NotificationItem[]>([]);
  const [ordinancesList, setOrdinancesList] = useState<NotificationItem[]>([]);
  const [clinicInfoList, setClinicInfoList] = useState<NotificationItem[]>([]);

  // 👇 ADDED: State for showing simple notification details (Announcements/Clinic Info)
  const [selectedNotificationItem, setSelectedNotificationItem] = useState<NotificationItem | null>(null);

  // --- ADDED: NEW REFS FOR SCROLL PRESERVATION ---
  const mainScrollViewRef = useRef<ScrollView>(null);
  const lastScrollY = useRef(0);

  // --- ADDED: BACK BUTTON HANDLER ---
  useEffect(() => {
    const backAction = () => {
      // 1. If Module Detail/Modal is open -> close it
      if (selectedModule) {
        setSelectedModule(null);
        return true; 
      }

      // 2. If viewing All Announcements -> go back to Home
      if (showAllAnnouncements) {
        setShowAllAnnouncements(false);
        return true; 
      }

      // 3. If a Category is selected (Animal Health / City Ordinance) -> go back to Home
      if (selectedCategory) {
        setSelectedCategory(null);
        setSearchQuery(''); 
        setIsSearchActive(false);
        return true; 
      }

      // Default behavior (exit app if none of the above are true)
      return false;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction
    );

    return () => backHandler.remove();
  }, [selectedModule, showAllAnnouncements, selectedCategory]);
  // ----------------------------------

  const categories = [
    {
      id: 'animal_health' as const,
      title: 'Animal Health',
      description: 'Learn about preventive care, vaccinations, and proper pet care.',
      icon: Heart,
      color: '#dc3545',
    },
    {
      id: 'city_ordinance' as const,
      title: 'City Ordinance',
      description: 'View the official rules and regulations for pet ownership in Biñan City.', 
      icon: FileText,
      color: '#007bff',
    },
  ];

  const fetchClinicInfo = async () => {
    try {
      const q = query(collection(db, 'clinic_information'), orderBy('orderIndex', 'asc')); 
      const snapshot = await getDocs(q);
      const data: ClinicInfoItem[] = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      } as ClinicInfoItem));
      
      setClinicInfoState(data);
    } catch (error) {
      console.error('Error fetching clinic information:', error);
    }
  };

  const fetchAnnouncements = async () => {
    try {
      const q = query(
        collection(db, 'announcements'),
        where('published', '==', true),
        orderBy('created_at', 'desc')
      );
      const snapshot = await getDocs(q);
      
      const data: Announcement[] = snapshot.docs.map((doc) => {
        const docData = doc.data();
        const createdAt = docData.created_at;
        const dateString = 
          createdAt && typeof createdAt.toDate === 'function'
            ? createdAt.toDate().toDateString()
            : createdAt || new Date().toISOString();
        return {
          id: doc.id,
          ...docData,
          created_at: dateString,
        } as Announcement;
      });

      if (data.length > 0) {
        setLatestAnnouncement(data[0]);
        setPreviousAnnouncements(data.slice(1));
      } else {
        setLatestAnnouncement(null); 
        setPreviousAnnouncements([]);
      }
    } catch (error) {
      console.error('Error fetching announcements:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };
  
  const fetchModules = async (category: 'animal_health' | 'city_ordinance', searchKeyword: string = '') => {
    setModulesLoading(true);
    try {
      let collectionName: string;
      let queryConstraints: any[] = [];
      
      if (category === 'animal_health') {
        collectionName = 'educational_modules';
        queryConstraints = [
          where('category', '==', 'animal_health'),
          where('published', '==', true),
          orderBy('orderIndex', 'asc')
        ];
      } else if (category === 'city_ordinance') {
        collectionName = 'ordinance';
        queryConstraints = [
          where('published', '==', true),
          orderBy('created_at', 'desc') 
        ];
      } else {
        setModules([]);
        setModulesLoading(false);
        return;
      }

      const q = query(
        collection(db, collectionName),
        ...queryConstraints
      );
      
      const snapshot = await getDocs(q);
      
      const data: EducationalModule[] = snapshot.docs
        .map((doc) => {
          const docData = doc.data();
          if (doc.id === 'static_ordinance_details') return null; 

          const moduleCategory = 
            category === 'city_ordinance' 
              ? 'city_ordinance' 
              : (docData.category as 'animal_health' | 'city_ordinance' || 'animal_health');

          return {
            id: doc.id,
            ...docData,
            category: moduleCategory,
          } as EducationalModule;
        })
        .filter((item): item is EducationalModule => item !== null);
        
      const filteredData = data.filter(module => 
        module.title.toLowerCase().includes(searchKeyword.toLowerCase()) ||
        module.content.toLowerCase().includes(searchKeyword.toLowerCase())
      );

      setModules(filteredData);
    } catch (error) {
      console.error('Error fetching modules:', error);
    } finally {
      setModulesLoading(false);
    }
  };
  
  const fetchStaticMetadata = async () => {
    try {
      const staticDocRef = doc(db, 'ordinance', 'static_ordinance_details');
      const staticDocSnap = await getDoc(staticDocRef); 

      if (staticDocSnap.exists()) {
        const docData = staticDocSnap.data(); 

        const parseNames = (data: any) => 
          Array.isArray(data) 
            ? data.filter(n => typeof n === 'string' && n.length > 0)
            : (data as string)?.split(',').map(s => s.trim()).filter(n => n.length > 0) || [];

        const presentNames = parseNames(docData.ordinance_present);
        const absentNames = parseNames(docData.ordinance_absent);
        const authors = parseNames(docData.ordinance_authors);
        const coAuthors = parseNames(docData.ordinance_co_authors);
        
        const sections = Array.isArray(docData.ordinance_sections) 
          ? docData.ordinance_sections.filter((s: any) => s && s.title && s.content)
          : [];
        
        setStaticMetadata({
          city_ordinance_excerpt: docData.city_ordinance_excerpt || null,
          ordinance_signature_image_url: docData.ordinance_image_url || null, 
          ordinance_present: presentNames,
          ordinance_absent: absentNames,
          ordinance_title: docData.ordinance_title || null,
          ordinance_content: docData.ordinance_content || null,
          ordinance_authors: authors,
          ordinance_co_authors: coAuthors,
          ordinance_sections: sections as OrdinanceSection[],
        });
      } else {
        console.log("Static metadata document 'static_ordinance_details' not found in 'ordinance' collection.");
        setStaticMetadata({
          city_ordinance_excerpt: null,
          ordinance_signature_image_url: null, 
          ordinance_present: [],
          ordinance_absent: [],
          ordinance_title: null,
          ordinance_content: null,
          ordinance_authors: [],
          ordinance_co_authors: [],
          ordinance_sections: [],
        });
      }
    } catch (error) {
      console.error('Error fetching static metadata:', error);
    }
  };

  // --- 1. PERSISTENCE: Load Read IDs from Storage ---
  useEffect(() => {
    const loadReadStatus = async () => {
      try {
        // Key can be unique per user if user.uid exists, else global
        const key = user?.uid ? `@read_notifications_${user.uid}` : '@read_notifications';
        const jsonValue = await AsyncStorage.getItem(key);
        if (jsonValue != null) {
          setReadNotificationIds(JSON.parse(jsonValue));
        }
      } catch(e) {
        console.error("Failed to load read status", e);
      }
    };
    loadReadStatus();
  }, [user?.uid]);

  // --- 2. PERSISTENCE: Save function ---
  const markNotificationAsRead = async (id: string) => {
    if (!readNotificationIds.includes(id)) {
      const newIds = [...readNotificationIds, id];
      setReadNotificationIds(newIds);
      try {
        const key = user?.uid ? `@read_notifications_${user.uid}` : '@read_notifications';
        await AsyncStorage.setItem(key, JSON.stringify(newIds));
      } catch (e) {
        console.error("Failed to save read status", e);
      }
    }
  };

  // --- REAL-TIME LISTENERS ---
  useEffect(() => {
    setNotificationsLoading(true);

    // 1. Announcements Listener
    const annQ = query(collection(db, 'announcements'), where('published', '==', true), orderBy('created_at', 'desc'), limit(3));
    const unsubscribeAnn = onSnapshot(annQ, (snapshot) => {
      console.log("Snapshot: Announcements updated, count:", snapshot.size);
      const list: NotificationItem[] = [];
      snapshot.forEach(doc => {
        const data = doc.data();
        const createdAt = getDateFromDoc(data);
        list.push({
          id: doc.id,
          type: 'announcement',
          title: data.title,
          content: data.content,
          date: createdAt,
          displayDate: createdAt.toLocaleDateString(),
          data: { id: doc.id, ...data }
        });
      });
      setAnnouncementsList(list);
    });

    // 2. Educational Modules Listener
    const modQ = query(collection(db, 'educational_modules'), where('published', '==', true), orderBy('created_at', 'desc'), limit(3));
    const unsubscribeMod = onSnapshot(modQ, (snapshot) => {
      console.log("Snapshot: Modules updated, count:", snapshot.size);
      const list: NotificationItem[] = [];
      snapshot.forEach(doc => {
        const data = doc.data();
        const createdAt = getDateFromDoc(data);
        list.push({
          id: doc.id,
          type: 'module',
          title: data.title,
          content: data.content,
          date: createdAt,
          displayDate: createdAt.toLocaleDateString(),
          data: { id: doc.id, ...data, category: 'animal_health' }
        });
      });
      setModulesList(list);
    });

    // 3. Ordinances Listener
    const ordQ = query(collection(db, 'ordinance'), where('published', '==', true), orderBy('created_at', 'desc'), limit(3));
    const unsubscribeOrd = onSnapshot(ordQ, (snapshot) => {
      console.log("Snapshot: Ordinances updated, count:", snapshot.size);
      const list: NotificationItem[] = [];
      snapshot.forEach(doc => {
        const data = doc.data();
        const createdAt = getDateFromDoc(data);
        
        let title = data.title;
        // If it's the static doc, it might not have a standard title field, so we use ordinance_title
        if (doc.id === 'static_ordinance_details') {
          title = data.ordinance_title || "Official City Ordinance Update";
        }

        list.push({
          id: doc.id,
          type: 'ordinance',
          title: title || "New Ordinance",
          content: data.content || data.city_ordinance_excerpt || "Updated ordinance details available.",
          date: createdAt,
          displayDate: createdAt.toLocaleDateString(),
          data: { id: doc.id, ...data, category: 'city_ordinance' }
        });
      });
      setOrdinancesList(list);
    });

    // 4. Clinic Info Listener
    const clinicQ = query(collection(db, 'clinic_information'));
    const unsubscribeClinic = onSnapshot(clinicQ, (snapshot) => {
      console.log("Snapshot: Clinic Info updated, count:", snapshot.size);
      const list: NotificationItem[] = [];
      snapshot.forEach(doc => {
        const data = doc.data();
        const createdAt = getDateFromDoc(data);
        list.push({
          id: doc.id,
          type: 'clinic_info',
          title: `New Clinic Info: ${data.title}`,
          content: data.content,
          date: createdAt,
          displayDate: createdAt.toLocaleDateString(),
          data: { id: doc.id, ...data }
        });
      });
      // Client-side sort for clinic info since DB field is unreliable
      list.sort((a, b) => b.date.getTime() - a.date.getTime());
      setClinicInfoList(list.slice(0, 3)); // Take top 3 after sorting
    });

    return () => {
      unsubscribeAnn();
      unsubscribeMod();
      unsubscribeOrd();
      unsubscribeClinic();
    };
  }, []);

  // --- MERGE EFFECT ---
  useEffect(() => {
    const combined = [
      ...announcementsList,
      ...modulesList,
      ...ordinancesList,
      ...clinicInfoList
    ];
    
    // Sort descending
    combined.sort((a, b) => b.date.getTime() - a.date.getTime());
    
    setNotifications(combined);
    // UNREAD COUNT Logic: only items NOT in the readIds array
    const unreadItems = combined.filter(item => !readNotificationIds.includes(item.id));
    setUnreadCount(unreadItems.length);
    
    setNotificationsLoading(false); 
  }, [announcementsList, modulesList, ordinancesList, clinicInfoList, readNotificationIds]);
  
  const handleSaveStaticOrdinance = async (updatedData: Partial<StaticMetadata>) => {
    try {
      const staticDocRef = doc(db, 'ordinance', 'static_ordinance_details');
      
      const dbUpdateData: any = {
        ...updatedData,
        updated_at: new Date().toISOString(), 
      };

      if ('ordinance_signature_image_url' in updatedData) {
        dbUpdateData.ordinance_image_url = updatedData.ordinance_signature_image_url;
        delete dbUpdateData.ordinance_signature_image_url;
      }

      await updateDoc(staticDocRef, dbUpdateData);

      setStaticMetadata(prev => ({
        ...prev, 
        ...updatedData
      }));
      
      Alert.alert('Success', `City Ordinance Details saved successfully!`);
      
    } catch (error) {
      console.error('Error saving static ordinance details:', error);
      Alert.alert('Error', 'Failed to save changes to the database. Please try again.');
    } finally {
      setIsOrdinanceEditModalVisible(false);
      setOpenOrdinanceMenu(false); 
    }
  };

  const handleDeleteStaticOrdinance = () => {
    Alert.alert(
      'Confirm Reset',
      'Are you sure you want to reset the static City Ordinance details to empty? This document is required for the application structure. Deleting it completely is not recommended, so we will reset all its content instead.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Reset Content', 
          style: 'destructive', 
          onPress: async () => {
            try {
              const staticDocRef = doc(db, 'ordinance', 'static_ordinance_details');
              await updateDoc(staticDocRef, {
                city_ordinance_excerpt: null,
                ordinance_image_url: null, 
                ordinance_present: [],
                ordinance_absent: [],
                ordinance_title: null,
                ordinance_content: null,
                ordinance_authors: [],
                ordinance_co_authors: [],
                ordinance_sections: [],
                updated_at: new Date().toISOString(),
              });
              fetchStaticMetadata(); 
              setOpenOrdinanceMenu(false);
              Alert.alert('Success', 'Static Ordinance details have been reset (cleared).');
            } catch (error) {
              console.error('Error resetting static ordinance:', error);
              Alert.alert('Error', 'Failed to reset static ordinance content. Please try again.');
            }
          },
        },
      ]
    );
  };

  const deleteModule = async (moduleId: string, moduleTitle: string, moduleCategory: 'animal_health' | 'city_ordinance') => {
    Alert.alert(
      'Confirm Deletion',
      `Are you sure you want to delete the module: "${moduleTitle}"? This action cannot be undone.`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setModulesLoading(true);
            try {
              const collectionToDeleteFrom = moduleCategory === 'city_ordinance' ? 'ordinance' : 'educational_modules';
              
              await deleteDoc(doc(db, collectionToDeleteFrom, moduleId));

              setModules((prevModules) => prevModules.filter((mod) => mod.id !== moduleId));
              setOpenModuleMenuId(null); 

              Alert.alert('Success', `Module "${moduleTitle}" deleted successfully.`);
            } catch (error) {
              console.error('Error deleting module:', error);
              Alert.alert('Error', 'Failed to delete module. Please try again.');
            } finally {
              setModulesLoading(false);
            }
          },
        },
      ]
    );
  };
  
  const handleEditAnnouncement = (announcement: Announcement) => {
    setEditingAnnouncement(announcement);
    setIsAnnouncementEditModalVisible(true);
    setOpenAnnouncementMenuId(null);
  };

  const deleteAnnouncement = async (announcementId: string, announcementTitle: string) => {
    Alert.alert(
      'Confirm Deletion',
      `Are you sure you want to delete the announcement: "${announcementTitle}"? This action cannot be undone.`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setRefreshing(true);
            try {
              await deleteDoc(doc(db, 'announcements', announcementId));

              await fetchAnnouncements(); 

              setOpenAnnouncementMenuId(null); 
              Alert.alert('Success', `Announcement "${announcementTitle}" deleted successfully.`);
            } catch (error) {
              console.error('Error deleting announcement:', error);
              Alert.alert('Error', 'Failed to delete announcement. Please try again.');
            } finally {
              setRefreshing(false);
            }
          },
        },
      ]
    );
  };

  const handleSaveAnnouncement = async (id: string, updatedData: Partial<Announcement>) => {
    try {
      const announcementDocRef = doc(db, 'announcements', id);
      
      await updateDoc(announcementDocRef, {
        ...updatedData,
        updated_at: new Date().toISOString(), 
      });

      // --- ADDED: Send Push Notification Trigger ---
      // This runs immediately after the Firestore update
      if (updatedData.title || updatedData.content) {
          const titleToSend = updatedData.title || editingAnnouncement?.title || "Announcement Updated";
          const bodyToSend = updatedData.content || "Check the app for details.";
          
          await sendAnnouncementNotification(
            "📢 " + titleToSend, 
            bodyToSend
          );
      }
      // ---------------------------------------------

      await fetchAnnouncements();
      
      Alert.alert('Success', `Announcement "${(updatedData as any).title || 'announcement'}" saved and notified!`);
      
    } catch (error) {
      console.error('Error saving announcement:', error);
      Alert.alert('Error', 'Failed to save announcement changes to the database. Please try again.');
    } finally {
      setEditingAnnouncement(null);
      setIsAnnouncementEditModalVisible(false);
    }
  };


  const handleEditModule = (module: EducationalModule) => {
    setEditingModule(module);
    setIsModuleEditModalVisible(true);
    setOpenModuleMenuId(null);
  };
  
  const handleEditStaticOrdinance = () => {
    setIsOrdinanceEditModalVisible(true);
    setOpenOrdinanceMenu(false);
  };

  const handleEditClinicInfo = (item: ClinicInfoItem) => {
    setEditingItem(item); 
    setIsModalVisible(true);
    setOpenClinicInfoMenuId(null); 
  };

  const handleSaveClinicInfo = async (id: string, updatedTitle: string, updatedContent: string) => {
    try {
      const clinicDocRef = doc(db, 'clinic_information', id);
      
      await updateDoc(clinicDocRef, {
        title: updatedTitle,
        content: updatedContent,
        updatedAt: new Date().toISOString(), 
      });

      setClinicInfoState(prevInfo => prevInfo.map(item => 
        item.id === id ? { ...item, title: updatedTitle, content: updatedContent } : item
      ));
      
      Alert.alert('Success', `Clinic info for "${updatedTitle}" saved successfully!`);
      
    } catch (error) {
      console.error('Error saving clinic information:', error);
      Alert.alert('Error', 'Failed to save changes to the database. Please try again.');
    } finally {
      setEditingItem(null);
      setIsModalVisible(false);
    }
  };
  
  const deleteClinicInfo = async (itemId: string, itemTitle: string) => {
    Alert.alert(
      'Confirm Deletion',
      `Are you sure you want to delete the clinic info item: "${itemTitle}"? This action cannot be undone.`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteDoc(doc(db, 'clinic_information', itemId));

              setClinicInfoState((prevInfo) =>
                prevInfo.filter((item) => item.id !== itemId)
              );
              setOpenClinicInfoMenuId(null); 

              Alert.alert('Success', `Clinic info "${itemTitle}" deleted successfully.`);
            } catch (error) {
              console.error('Error deleting clinic information:', error);
              Alert.alert('Error', 'Failed to delete clinic information. Please try again.');
            }
          },
        },
      ]
    );
  };
  
  const handleSearchChange = (text: string) => {
    setSearchQuery(text);
    if (selectedCategory) {
      fetchModules(selectedCategory, text);
    }
  };

  const toggleSearch = () => {
    const newState = !isSearchActive;
    setIsSearchActive(newState);
    setSearchQuery(''); 
    if (selectedCategory && newState === false) {
      fetchModules(selectedCategory, '');
    }
  };

  const handleNotificationClick = (item: NotificationItem) => {
    // 1. Mark as read immediately & Persist
    markNotificationAsRead(item.id);
    
    // 2. Hide Notification List
    setIsNotificationModalVisible(false);
    
    // 3. Logic based on Type
    if (item.type === 'module') {
      setSelectedModule(item.data); // Open Module View
    } else if (item.type === 'ordinance') {
      // Special case for static ordinance details -> Go to category view
      if (item.id === 'static_ordinance_details') {
        setSelectedCategory('city_ordinance');
      } else {
        setSelectedModule(item.data); // Open Ordinance View
      }
    } else if (item.type === 'announcement' || item.type === 'clinic_info') {
      // 🔥 UPDATED: Open Simple Notification Modal instead of Redirecting
      setSelectedNotificationItem(item);
    }
  };

  useEffect(() => {
    fetchAnnouncements();
    fetchClinicInfo(); 
    fetchStaticMetadata();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAnnouncements();
    fetchClinicInfo(); 
    fetchStaticMetadata();
    if (selectedCategory) {
      fetchModules(selectedCategory, searchQuery); 
    }
  };

  const handleScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
    { useNativeDriver: false }
  );

  const handleMomentumScrollEnd = (event: any) => {
    const index = Math.round(event.nativeEvent.contentOffset.x / CAROUSEL_ITEM_WIDTH);
    setCurrentIndex(index);
  };

  const getCategoryIcon = (category: string | undefined) => {
    switch (category) {
      case 'vaccination':
        return '💉';
      case 'microchipping':
        return '🔖';
      case 'clinic_day':
        return '🏥';
      default:
        return '📢';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high':
        return '#dc3545';
      case 'medium':
        return '#ffc107';
      case 'low':
        return '#28a745';
      default:
        return '#6c757d';
    }
  };

  const handleCategoryPress = (categoryId: 'animal_health' | 'city_ordinance') => {
    setSelectedCategory(categoryId);
    setSearchQuery(''); 
    setIsSearchActive(false); 
    fetchModules(categoryId);
  };

  const renderAnnouncementCard = (announcement: Announcement, isLatest: boolean = false) => (
    <View key={announcement.id} style={[styles.card, isLatest && styles.latestCard, announcement.category === 'animal_health' && styles.animalHealthCard]}>
      
      <View style={styles.announcementCardHeader}>
        <View style={styles.announcementInfoLeft}>
          <Megaphone size={18} color="#0745a7" />
          <Text style={styles.announcementHeaderText}>ANNOUNCEMENT</Text>
        </View>
        
        {isAdmin && (
          <View style={styles.announcementMenuContainer}>
            <TouchableOpacity
              style={styles.menuButton}
              onPress={() => setOpenAnnouncementMenuId(openAnnouncementMenuId === announcement.id ? null : announcement.id)}
            >
              <MoreVertical size={20} color="#6c757d" />
            </TouchableOpacity>
            {openAnnouncementMenuId === announcement.id && (
              <View style={[styles.menuDropdown, styles.announcementDropdown]}>
                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={() => handleEditAnnouncement(announcement)}
                >
                  <Edit3 size={16} color="#0745a7" />
                  <Text style={{fontSize: 14, color: '#0745a7', fontWeight: '600'}}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={() => deleteAnnouncement(announcement.id, announcement.title)}
                >
                  <Trash2 size={16} color="#dc3545" />
                  <Text style={styles.menuItemTextDanger}>Delete</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </View>
      
      {isLatest && (
        <View style={styles.latestBadge}>
          <Text style={styles.latestBadgeText}>LATEST</Text>
        </View>
      )}
      
      <View style={styles.cardHeader}>
        <View style={styles.categoryBadge}>
          <Text style={styles.categoryBadgeIcon}>
            {getCategoryIcon(announcement.category)}
          </Text>
          <Text style={styles.categoryText}>
            {(announcement.category || 'GENERAL').replace('_', ' ').toUpperCase()}
          </Text>
        </View>
      </View>

      <Text style={[styles.cardTitle, announcement.category === 'animal_health' && styles.animalHealthTitle]}>{announcement.title}</Text>
      <Text style={[styles.cardContent, announcement.category === 'animal_health' && styles.animalHealthContent]} numberOfLines={isLatest ? undefined : 3}>
        {announcement.content}
      </Text>

      {(announcement.event_date || announcement.event_time) && (
        <View style={styles.eventInfoBox}>
          <View style={styles.eventInfoRow}>
            <Calendar size={16} color="#0745a7" />
            <Text style={styles.eventInfoText}>
              {announcement.event_date
                ? new Date(announcement.event_date).toLocaleDateString('en-US', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })
                : 'Date Not Specified'}
            </Text>
          </View>
          {(announcement.event_time || announcement.event_location) && (
            <View style={styles.eventInfoRow}>
              {announcement.event_time && <Clock size={16} color="#0745a7" />}
              <Text style={styles.eventInfoText}>
                {announcement.event_time ? announcement.event_time : ''}
                {announcement.event_time && announcement.event_location && ' | '}
                {announcement.event_location ? announcement.event_location : ''}
              </Text>
            </View>
          )}
        </View>
      )}

      {announcement.image_url && (
        <View style={styles.imageContainer}>
          <Image source={{ uri: announcement.image_url }} style={styles.image} />
        </View>
      )}
    </View>
  );

  const renderClinicInfoCard = (item: ClinicInfoItem) => (
    <View style={styles.infoCard}>
      {isAdmin && (
        <View style={styles.clinicInfoMenuContainer}>
          <TouchableOpacity
            style={styles.menuButton}
            onPress={() => setOpenClinicInfoMenuId(openClinicInfoMenuId === item.id ? null : item.id)}
          >
            <MoreVertical size={20} color="#6c757d" />
          </TouchableOpacity>
          {openClinicInfoMenuId === item.id && (
            <View style={[styles.menuDropdown, styles.clinicInfoDropdown]}>
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => handleEditClinicInfo(item)} 
              >
                <Edit3 size={16} color="#0745a7" />
                <Text style={{fontSize: 14, color: '#0745a7', fontWeight: '600'}}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => deleteClinicInfo(item.id, item.title)}
              >
                <Trash2 size={16} color="#dc3545" />
                <Text style={styles.menuItemTextDanger}>Delete</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}
      <Text style={styles.infoCardTitle}>{item.title}</Text>
      <Text style={styles.infoCardText}>{item.content}</Text>
    </View>
  );

  const renderGridModuleCard = (module: EducationalModule) => (
    <Pressable 
      key={module.id}
      onPress={() => setSelectedModule(module)} 
      style={({ pressed }) => [ 
        styles.gridModuleCard, 
        pressed ? styles.pressed : styles.pressable 
      ]} 
    >
      {isAdmin && ( 
        <View style={styles.gridModuleMenu}> 
          <TouchableOpacity 
            onPress={() => setOpenModuleMenuId(openModuleMenuId === module.id ? null : module.id)} 
            style={styles.menuButton} 
          > 
            <MoreVertical size={20} color="#ffffff" /> 
          </TouchableOpacity> 
          {openModuleMenuId === module.id && ( 
            <View style={styles.menuDropdown}> 
              <TouchableOpacity style={styles.menuItem} onPress={() => handleEditModule(module)} > 
                <Edit3 size={14} color="#0745a7" /> 
                <Text style={{fontSize: 13, color: '#0745a7', fontWeight: '600'}}>Edit</Text> 
              </TouchableOpacity> 
              <TouchableOpacity style={styles.menuItem} onPress={() => deleteModule(module.id, module.title, module.category)} > 
                <Trash2 size={14} color="#dc3545" /> 
                <Text style={styles.menuItemTextDanger}>Delete</Text> 
              </TouchableOpacity> 
            </View> 
          )} 
        </View> 
      )}
      {module.image_url && (
        <Image source={{ uri: module.image_url }} style={styles.gridModuleImage} />
      )}
      <View style={styles.gridModuleTextContainer}>
        <Text style={styles.gridModuleTitle} numberOfLines={2}>{module.title}</Text>
        <Text style={styles.gridModuleContent} numberOfLines={3}>{module.content}</Text>
      </View>
    </Pressable>
  );
  
  const renderOrdinanceModuleCard = (module: EducationalModule) => (
    <Pressable 
      key={module.id}
      onPress={() => setSelectedModule(module)} 
      style={({ pressed }) => [ 
        styles.ordinanceModuleCard, 
        pressed ? styles.pressed : styles.pressable 
      ]} 
    >
      {isAdmin && ( 
        <View style={styles.gridModuleMenu}> 
          <TouchableOpacity 
            onPress={() => setOpenModuleMenuId(openModuleMenuId === module.id ? null : module.id)} 
            style={styles.menuButton} 
          > 
            <MoreVertical size={20} color="#ffffff" /> 
          </TouchableOpacity> 
          {openModuleMenuId === module.id && ( 
            <View style={styles.menuDropdown}> 
              <TouchableOpacity style={styles.menuItem} onPress={() => handleEditModule(module)} > 
                <Edit3 size={14} color="#0745a7" /> 
                <Text style={{fontSize: 13, color: '#0745a7', fontWeight: '600'}}>Edit</Text> 
              </TouchableOpacity> 
              <TouchableOpacity style={styles.menuItem} onPress={() => deleteModule(module.id, module.title, module.category)} > 
                <Trash2 size={14} color="#dc3545" /> 
                <Text style={styles.menuItemTextDanger}>Delete</Text> 
              </TouchableOpacity> 
            </View> 
          )} 
        </View> 
      )}
      {module.image_url && (
        <Image source={{ uri: module.image_url }} style={styles.ordinanceModuleImage} />
      )}
      <View style={styles.ordinanceModuleContent}>
        <Text style={styles.ordinanceModuleTitle} numberOfLines={2}>{module.title}</Text>
        <Text style={styles.ordinanceModuleExcerpt} numberOfLines={3}>{module.content}</Text>
      </View>
    </Pressable>
  );

  // --- ADDED: Simple Notification Modal Component (Rendered conditionally) ---
  const SimpleNotificationModal = () => {
    if (!selectedNotificationItem) return null;
    const { title, content, type, data } = selectedNotificationItem;
    
    return (
        <Modal
            visible={!!selectedNotificationItem}
            animationType="fade"
            transparent={true}
            onRequestClose={() => setSelectedNotificationItem(null)}
        >
            <View style={styles.centeredView}>
                <View style={[styles.modalView, { backgroundColor: type === 'announcement' ? '#fffdf5' : '#fff' }]}>
                    <View style={styles.modalHeader}>
                        <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
                            {type === 'announcement' ? (
                                <Megaphone size={24} color="#856404" />
                            ) : (
                                <Info size={24} color="#0745a7" />
                            )}
                            <Text style={[styles.modalTitle, {marginBottom: 0, fontSize: 18}]}>
                                {type === 'announcement' ? 'Announcement' : 'Clinic Update'}
                            </Text>
                        </View>
                        <TouchableOpacity onPress={() => setSelectedNotificationItem(null)}>
                            <X size={24} color="#6c757d" />
                        </TouchableOpacity>
                    </View>
                    
                    <ScrollView style={{maxHeight: 400}}>
                        {/* Image for Announcements if present */}
                        {type === 'announcement' && data.image_url && (
                            <Image 
                                source={{ uri: data.image_url }} 
                                style={{ width: '100%', height: 200, borderRadius: 8, marginBottom: 15 }} 
                                resizeMode="cover"
                            />
                        )}

                        <Text style={{fontSize: 20, fontWeight: 'bold', marginBottom: 10, color: '#212529'}}>
                            {title.replace('New Clinic Info: ', '').replace('📢 ', '')}
                        </Text>
                        
                        <Text style={{fontSize: 16, color: '#495057', lineHeight: 24, marginBottom: 15}}>
                            {content}
                        </Text>

                        {/* Event Details for Announcements */}
                        {type === 'announcement' && (data.event_date || data.event_time || data.event_location) && (
                            <View style={styles.eventInfoBox}>
                                {data.event_date && (
                                    <View style={styles.eventInfoRow}>
                                        <Calendar size={16} color="#0745a7" />
                                        <Text style={styles.eventInfoText}>{new Date(data.event_date).toDateString()}</Text>
                                    </View>
                                )}
                                {(data.event_time || data.event_location) && (
                                    <View style={styles.eventInfoRow}>
                                        <Clock size={16} color="#0745a7" />
                                        <Text style={styles.eventInfoText}>
                                            {data.event_time ? data.event_time : ''}
                                            {data.event_time && data.event_location && ' | '}
                                            {data.event_location ? data.event_location : ''}
                                        </Text>
                                    </View>
                                )}
                            </View>
                        )}
                    </ScrollView>

                    {/* REMOVED THE BOTTOM CLOSE BUTTON HERE */}
                </View>
            </View>
        </Modal>
    );
  };

  if (selectedModule) {
    return (
      <Modal
        visible={!!selectedModule}
        animationType="slide"
        onRequestClose={() => setSelectedModule(null)}
      >
        <View style={styles.moduleDetailContainer}>
          <View style={styles.moduleDetailHeader}>
            <TouchableOpacity onPress={() => setSelectedModule(null)} style={styles.backButton}>
              <X size={24} color="#ffffff" />
            </TouchableOpacity>
            <Text style={styles.moduleDetailTitle}>{selectedModule.title}</Text>
            <View style={{ width: 24 }} />
          </View>
          <ScrollView contentContainerStyle={styles.moduleDetailContentContainer}>
            <View style={styles.moduleDetailBody}>
              <Text style={styles.moduleDetailCategory}>
                {selectedModule.category === 'animal_health' ? 'ANIMAL HEALTH MODULE' : 
                 selectedModule.category === 'city_ordinance' ? 'CITY ORDINANCE DOCUMENT' :
                 // @ts-ignore
                 selectedModule.category === 'announcement' ? 'ANNOUNCEMENT DETAILS' :
                 // @ts-ignore
                 selectedModule.category === 'clinic_info' ? 'CLINIC INFORMATION' :
                 'EDUCATIONAL RESOURCE'}
              </Text>
              {selectedModule.image_url && (
                <Image source={{ uri: selectedModule.image_url }} style={styles.moduleDetailImage} />
              )}
              <Text style={styles.moduleDetailContent}>{selectedModule.content}</Text>
            </View>
          </ScrollView>
        </View>
      </Modal>
    );
  }

  if (selectedCategory) { 
    const category = categories.find((c) => c.id === selectedCategory); 
    const CategoryIcon = category?.icon || BookOpen; 
    
    const hasOrdinanceDetails = 
      staticMetadata.ordinance_title || 
      staticMetadata.city_ordinance_excerpt || 
      staticMetadata.ordinance_present.length > 0 || 
      staticMetadata.ordinance_content || 
      staticMetadata.ordinance_sections.length > 0;
      
    return (
      <View style={styles.container}>
        <View style={[styles.header, { backgroundColor: category?.color || '#0745a7' }]}>
          <TouchableOpacity onPress={() => { setSelectedCategory(null); setSearchQuery(''); setIsSearchActive(false); }} style={styles.backButton}>
            <X size={24} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{category?.title}</Text>
          
          {selectedCategory === 'animal_health' && (
            <TouchableOpacity onPress={toggleSearch} style={styles.searchButton}>
              <Search size={24} color="#ffffff" />
            </TouchableOpacity>
          )}
          {selectedCategory !== 'animal_health' && <View style={{ width: 24 }} />}
        </View>

        {selectedCategory === 'animal_health' && isSearchActive && (
          <View style={styles.searchBarContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder="Search modules by title or content..."
              placeholderTextColor="#6c757d"
              value={searchQuery}
              onChangeText={handleSearchChange}
              autoFocus={true}
            />
            <TouchableOpacity onPress={() => { setSearchQuery(''); handleSearchChange(''); }} style={styles.clearSearchButton}>
              <X size={20} color="#6c757d" />
            </TouchableOpacity>
          </View>
        )}


        <ScrollView 
          contentContainerStyle={{ paddingHorizontal: CONTENT_PADDING }} 
          refreshControl={<RefreshControl refreshing={modulesLoading} onRefresh={() => fetchModules(selectedCategory, searchQuery)} colors={[category?.color || '#dc3545']} />} 
        >
          <View style={styles.spacer} />
          <View style={[styles.categoryDescCard, { borderColor: category?.color || '#f0f0f0' }]}>
            <CategoryIcon size={32} color={category?.color || '#0745a7'} />
            <Text style={styles.categoryDescText}>{category?.description}</Text>
          </View>

          {category?.id === 'city_ordinance' && hasOrdinanceDetails && ( 
            <View style={styles.ordinanceDetailsSection}> 
              {isAdmin && (
                <View style={styles.staticOrdinanceMenuContainer}>
                  <TouchableOpacity 
                    style={styles.menuButton} 
                    onPress={() => setOpenOrdinanceMenu(prev => !prev)}
                  >
                    <MoreVertical size={22} color="#007bff" />
                  </TouchableOpacity>
                  {openOrdinanceMenu && (
                    <View style={[styles.menuDropdown, styles.staticOrdinanceDropdown]}>
                      <TouchableOpacity 
                        style={styles.menuItem} 
                        onPress={handleEditStaticOrdinance}
                      >
                        <Edit3 size={16} color="#0745a7" />
                        <Text style={{fontSize: 14, color: '#0745a7', fontWeight: '600'}}>Edit Details</Text>
                      </TouchableOpacity>
                      <TouchableOpacity 
                        style={styles.menuItem} 
                        onPress={handleDeleteStaticOrdinance} 
                      >
                        <Trash2 size={16} color="#dc3545" />
                        <Text style={styles.menuItemTextDanger}>Reset</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}
              
              <Text style={styles.ordinanceDetailsTitle}>{staticMetadata.ordinance_title || 'Official City Ordinance Document'}</Text> 
              
              {staticMetadata.city_ordinance_excerpt && (
                <View style={styles.ordinanceExcerptBox}>
                  <FileText size={24} color="#0745a7" />
                  <Text style={styles.ordinanceExcerptText}>{staticMetadata.city_ordinance_excerpt}</Text>
                </View>
              )}
              
              {(staticMetadata.ordinance_authors.length > 0 || staticMetadata.ordinance_co_authors.length > 0) && (
                <View style={styles.authorsSection}>
                  <Text style={styles.authorsTitle}>Authorship</Text>
                  <Text style={styles.authorsSubtitle}>Primary Author(s):</Text>
                  <Text style={styles.authorsText}>{staticMetadata.ordinance_authors.join(', ') || 'N/A'}</Text>
                  {staticMetadata.ordinance_co_authors.length > 0 && (
                    <>
                      <Text style={[styles.authorsSubtitle, { marginTop: 10 }]}>Co-Author(s):</Text>
                      <Text style={styles.authorsText}>{staticMetadata.ordinance_co_authors.join(', ')}</Text>
                    </>
                  )}
                </View>
              )}

              {(staticMetadata.ordinance_present.length > 0 || staticMetadata.ordinance_absent.length > 0) && (
                <View style={styles.sessionAttendees}>
                  <Text style={styles.attendeesTitle}>Session Attendees</Text>
                  <View style={styles.attendeesList}>
                    <Text style={styles.attendeesSubtitle}>Present:</Text>
                    <Text style={styles.attendeesNames}>{staticMetadata.ordinance_present.join(', ')}</Text>
                    {staticMetadata.ordinance_absent.length > 0 && (
                      <>
                        <Text style={[styles.attendeesSubtitle, { color: '#dc3545', marginTop: 10 }]}>Absent:</Text>
                        <Text style={styles.attendeesNames}>{staticMetadata.ordinance_absent.join(', ')}</Text>
                      </>
                    )}
                  </View>
                </View>
              )}
              
              {staticMetadata.ordinance_content && (
                <View style={styles.ordinanceMainContent}>
                  <Text style={styles.ordinanceTitleFull}>{staticMetadata.ordinance_title || 'FULL ORDINANCE TEXT'}</Text>
                  <Text style={styles.ordinanceContentFull}>{staticMetadata.ordinance_content}</Text>
                </View>
              )}

              {staticMetadata.ordinance_sections.length > 0 && (
                <View style={styles.sectionsContainer}>
                  <Text style={[styles.sectionTitleText, { fontSize: 18, marginBottom: 15, borderBottomWidth: 1, paddingBottom: 5, borderColor: '#ced4da' }]}>Detailed Sections</Text>
                  {staticMetadata.ordinance_sections.map((section, index) => (
                    <View key={index} style={styles.sectionCard}>
                      <Text style={styles.sectionTitleText}>{section.title}</Text>
                      <Text style={styles.sectionContentText}>{section.content}</Text>
                    </View>
                  ))}
                </View>
              )}
              
              {staticMetadata.ordinance_signature_image_url && ( 
                <View style={styles.ordinanceImageContainer}>
                  <Text style={styles.ordinanceImageCaption}>Official Signature Image</Text>
                  <Image source={{ uri: staticMetadata.ordinance_signature_image_url }} style={styles.ordinanceImage} /> 
                </View>
              )}
              
            </View>
          )} 

          {modulesLoading ? (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Loading modules...</Text>
            </View>
          ) : modules.length === 0 ? (
            selectedCategory === 'animal_health' && searchQuery.length > 0 ? (
               <View style={styles.emptyContainer}>
                <AlertCircle size={40} color="#6c757d" />
                <Text style={styles.emptyText}>No Results Found</Text>
                <Text style={styles.emptySubtext}>Try a different keyword or clear the search.</Text>
              </View>
            ) :
            selectedCategory === 'city_ordinance' ? null : (
              <View style={styles.emptyContainer}>
                <AlertCircle size={40} color="#6c757d" />
                <Text style={styles.emptyText}>No Modules Found</Text>
                <Text style={styles.emptySubtext}>Check back later for content</Text>
              </View>
            )
          ) : (
            <>
              {selectedCategory === 'animal_health' ? (
                <View style={styles.moduleGrid}>
                  {modules.map((module) => renderGridModuleCard(module))}
                </View>
              ) : (
                <View>
                  {modules.map((module) => renderOrdinanceModuleCard(module))}
                </View>
              )}
            </>
          )}
          <View style={{ height: 40 }} />
        </ScrollView>
        {isAdmin && (
          <>
            <ModuleEditModal 
              editingModule={editingModule} 
              isModalVisible={isModuleEditModalVisible} 
              setIsModalVisible={setIsModuleEditModalVisible} 
              setEditingModule={setEditingModule} 
              handleSaveModule={async (id, data) => { 
                try { 
                  const collectionToSaveTo = editingModule?.category === 'city_ordinance' ? 'ordinance' : 'educational_modules'; 
                  const moduleDocRef = doc(db, collectionToSaveTo, id); 
                  
                  // Remove undefined keys from data
                  const safeData: any = { ...data, updated_at: new Date().toISOString() };
                  Object.keys(safeData).forEach(key => safeData[key] === undefined && delete safeData[key]);

                  await updateDoc(moduleDocRef, safeData); 
                  
                  setModules(prevModules => prevModules.map(mod => mod.id === id ? { ...mod, ...data as EducationalModule } : mod )); 
                  Alert.alert('Success', `Module "${(data as any).title || 'module'}" saved successfully!`); 
                } catch (error) { 
                  console.error('Error saving module:', error); 
                  Alert.alert('Error', 'Failed to save module changes. Please try again.'); 
                } finally { 
                  setEditingModule(null); 
                  setIsModuleEditModalVisible(false); 
                } 
              }} 
            />
            <OrdinanceEditModal 
              staticMetadata={staticMetadata}
              isModalVisible={isOrdinanceEditModalVisible}
              setIsModalVisible={setIsOrdinanceEditModalVisible}
              handleSave={handleSaveStaticOrdinance}
            />
          </>
        )}
      </View>
    );
  }

  if (showAllAnnouncements) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setShowAllAnnouncements(false)} style={styles.backButton}>
            <X size={24} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>All Announcements</Text>
          <View style={{ width: 24 }} />
        </View>
        <ScrollView 
          contentContainerStyle={{ paddingHorizontal: CONTENT_PADDING }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#dc3545']} />}
        >
          <View style={styles.spacer} />
          {previousAnnouncements.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Megaphone size={40} color="#6c757d" />
              <Text style={styles.emptyText}>No Previous Announcements</Text>
              <Text style={styles.emptySubtext}>New announcements will appear here.</Text>
            </View>
          ) : (
            previousAnnouncements.map((announcement) => renderAnnouncementCard(announcement))
          )}
          <View style={{ height: 40 }} />
        </ScrollView>
        {/* ADDED: Modal inside the View All Announcements block */}
        <AnnouncementEditModal 
          editingAnnouncement={editingAnnouncement}
          isModalVisible={isAnnouncementEditModalVisible}
          setIsModalVisible={setIsAnnouncementEditModalVisible}
          setEditingAnnouncement={setEditingAnnouncement}
          handleSaveAnnouncement={handleSaveAnnouncement}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* --- FIX: HEADER MOVED OUTSIDE SCROLLVIEW (Fixed at Top) --- */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>VetAssist Biñan</Text>
          <Text style={styles.headerSubtitle}>Veterinary & Pet Care Education</Text>
        </View>
        
        {/* Notification Bell */}
        <TouchableOpacity 
          style={{ position: 'relative', padding: 5 }} 
          onPress={() => setIsNotificationModalVisible(true)}
        >
          <Bell size={24} color="#ffffff" />
          {unreadCount > 0 && (
            <View style={styles.notificationBadge}>
              <Text style={styles.notificationBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
      
      {/* --- SCROLLVIEW WRAPS CONTENT ONLY --- */}
      <ScrollView 
        ref={mainScrollViewRef} 
        style={{ flex: 1 }} // Updated style to fill remaining space
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#dc3545']} />}
        onScroll={(e) => { 
          lastScrollY.current = e.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
        contentOffset={{ x: 0, y: lastScrollY.current }}
      >
        <View style={styles.content}>
          
          {/* --- WELCOME HEADER SECTION --- */}
          <View style={styles.welcomeContainer}>
            <Text style={styles.welcomeLabel}>Welcome back,</Text>
            <Text style={styles.welcomeName}>
              {profile?.firstName ? profile.firstName : 'Pet Owner'}! 👋
            </Text>
          </View>
          {/* ------------------------------- */}
          
          {loading ? (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Loading announcements...</Text>
            </View>
          ) : latestAnnouncement ? (
            <View style={styles.section}>
              {renderAnnouncementCard(latestAnnouncement, true)}
              
              {previousAnnouncements.length > 0 && (
                <TouchableOpacity onPress={() => setShowAllAnnouncements(true)} style={styles.viewAllButton}>
                  <Text style={styles.viewAllButtonText}>View All Announcements ({previousAnnouncements.length})</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <View style={styles.emptyContainer}>
              <Megaphone size={40} color="#6c757d" />
              <Text style={styles.emptyText}>No Announcements Yet</Text>
              <Text style={styles.emptySubtext}>Check back later for updates</Text>
            </View>
          )}
          
          <View style={styles.sectionHeader}>
            <AlertCircle size={24} color="#dc3545" />
            <Text style={styles.sectionTitle}>Clinic Information</Text>
          </View>
          
          {clinicInfoState.length === 0 ? (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Loading clinic info...</Text>
            </View>
          ) : (
            <View style={styles.carouselContainer}>
              <FlatList
                ref={flatListRef}
                data={clinicInfoState}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onScroll={handleScroll}
                onMomentumScrollEnd={handleMomentumScrollEnd}
                scrollEventThrottle={16}
                snapToInterval={CAROUSEL_ITEM_WIDTH}
                decelerationRate="fast"
                contentContainerStyle={styles.carouselContent}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <View style={styles.carouselItem}>
                    {renderClinicInfoCard(item)}
                  </View>
                )}
                getItemLayout={(data, index) => ({
                  length: CAROUSEL_ITEM_WIDTH,
                  offset: CAROUSEL_ITEM_WIDTH * index,
                  index,
                })}
              />
            </View>
          )}
          
          {clinicInfoState.length > 1 && (
            <View style={styles.pagination}>
              {clinicInfoState.map((_, index) => (
                <View 
                  key={index} 
                  style={[
                    styles.paginationDot, 
                    index === currentIndex && styles.paginationDotActive
                  ]} 
                />
              ))}
            </View>
          )}

          <View style={styles.sectionHeader}>
            <BookOpen size={24} color="#0745a7" />
            <Text style={styles.sectionTitle}>Educational Resources</Text>
          </View>

          <View style={styles.introCard}>
            <Text style={styles.infoText}>
              Explore our resources on Animal Health and City Ordinances to help you care for your pets responsibly and stay compliant with local laws.
            </Text>
          </View>

          {categories.map((cat) => {
            const CategoryIcon = cat.icon;
            return (
              <TouchableOpacity
                key={cat.id}
                style={styles.categoryCard}
                onPress={() => handleCategoryPress(cat.id)}
              >
                <View style={[styles.categoryIconContainer, { backgroundColor: cat.color }]}>
                  <CategoryIcon size={30} color="#ffffff" />
                </View>
                <View style={styles.categoryInfo}>
                  <Text style={styles.categoryTitle}>{cat.title}</Text>
                  <Text style={styles.categoryDescription} numberOfLines={2}>
                    {cat.description}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
          
          
          
          <View style={styles.aboutSection}>
            <Text style={styles.aboutTitle}>About VetAssist Biñan</Text>
            <Text style={styles.aboutText}>
              This application is developed to help pet owners in Biñan City stay updated on city announcements, clinic schedules, pet health tips, and local ordinances related to pet ownership and animal welfare.
            </Text>
          </View>

          <View style={{ height: 40 }} />
        </View>
      </ScrollView>
      
      {/* --- MODALS (Placed outside ScrollView context) --- */}
      <ClinicInfoEditModal
        editingItem={editingItem}
        isModalVisible={isModalVisible}
        setIsModalVisible={setIsModalVisible}
        setEditingItem={setEditingItem}
        handleSaveClinicInfo={handleSaveClinicInfo}
      />
      
      <AnnouncementEditModal 
        editingAnnouncement={editingAnnouncement}
        isModalVisible={isAnnouncementEditModalVisible}
        setIsModalVisible={setIsAnnouncementEditModalVisible}
        setEditingAnnouncement={setEditingAnnouncement}
        handleSaveAnnouncement={handleSaveAnnouncement}
      />

      {/* --- Notifications Modal --- */}
      <Modal
        visible={isNotificationModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsNotificationModalVisible(false)}
      >
        <View style={styles.centeredView}>
          <View style={[styles.modalView, { maxHeight: '70%', padding: 0 }]}>
            <View style={styles.notificationHeader}>
              <Text style={styles.notificationTitle}>Notifications</Text>
              <TouchableOpacity onPress={() => setIsNotificationModalVisible(false)}>
                <X size={24} color="#6c757d" />
              </TouchableOpacity>
            </View>
            
            {notificationsLoading && notifications.length === 0 ? (
              <ActivityIndicator size="large" color="#0745a7" style={{marginTop: 20, marginBottom: 20}} />
            ) : (
              <FlatList
                data={notifications}
                keyExtractor={(item) => item.id}
                contentContainerStyle={{ padding: 15 }}
                refreshControl={
                  <RefreshControl 
                    refreshing={notificationsLoading} 
                    onRefresh={() => {
                      setNotificationsLoading(false);
                    }} 
                    colors={['#0745a7']} 
                  />
                }
                ListEmptyComponent={
                  <View style={{ alignItems: 'center', padding: 20 }}>
                    <Text style={{ color: '#6c757d' }}>No new notifications.</Text>
                  </View>
                }
                renderItem={({ item }) => {
                  const isRead = readNotificationIds.includes(item.id);
                  
                  return (
                    <TouchableOpacity 
                      style={[
                        styles.notificationItem, 
                        { backgroundColor: isRead ? 'transparent' : '#f0f7ff' } 
                      ]} 
                      onPress={() => handleNotificationClick(item)}
                    >
                      <View style={[styles.notificationIconBox, { 
                        backgroundColor: 
                          item.type === 'announcement' ? '#fff3cd' : 
                          item.type === 'clinic_info' ? '#e2e3e5' : 
                          '#e9f3ff' 
                      }]}>
                        {item.type === 'announcement' ? (
                          <Megaphone size={20} color="#856404" />
                        ) : item.type === 'clinic_info' ? (
                          <Info size={20} color="#383d41" />
                        ) : item.type === 'ordinance' ? (
                          <FileText size={20} color="#0745a7" />
                        ) : (
                          <BookOpen size={20} color="#0745a7" />
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'}}>
                          <Text style={styles.notificationType}>
                            {item.type === 'announcement' ? 'NEW ANNOUNCEMENT' : 
                             item.type === 'clinic_info' ? 'NEW CLINIC INFO' :
                             item.type === 'ordinance' ? 'NEW ORDINANCE' :
                             'NEW MODULE'}
                          </Text>
                          {!isRead && (
                            <View style={styles.unreadDot} />
                          )}
                        </View>
                        
                        <Text style={[
                          styles.notificationItemTitle, 
                          { fontWeight: isRead ? '600' : '800' } 
                        ]}>
                          {item.title}
                        </Text>
                        
                        <Text style={styles.notificationDate}>{item.displayDate}</Text>
                        <Text style={styles.notificationItemContent} numberOfLines={2}>{item.content}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                }}
              />
            )}
          </View>
        </View>
      </Modal>

      {/* --- Simple Notification Detail Modal --- */}
      <SimpleNotificationModal />

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 60, // Increased slightly for status bar
    paddingBottom: 15, // Increased to accommodate the curve
    backgroundColor: '#0745a7',
    borderBottomLeftRadius: 30, // The curve
    borderBottomRightRadius: 30, // The curve
    shadowColor: '#000', // Optional: adds depth like Profile screen
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 8,
    zIndex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  headerSubtitle: { 
    fontSize: 14,
    color: '#e8f5e8',
    marginTop: 4, 
  },
  backButton: {
    padding: 5,
  },
  searchButton: { 
    padding: 5,
  },
  searchBarContainer: { 
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  searchInput: { 
    flex: 1,
    height: 40,
    backgroundColor: '#f1f3f5',
    borderRadius: 8,
    paddingHorizontal: 15,
    fontSize: 16,
    color: '#212529',
  },
  clearSearchButton: { 
    padding: 8,
    marginLeft: 10,
  },
  content: {
    padding: CONTENT_PADDING,
  },
  // --- WELCOME STYLES ---
  welcomeContainer: {
    marginBottom: 20,
    marginTop: 10,
  },
  welcomeLabel: {
    fontSize: 16,
    color: '#6c757d',
    fontWeight: '600',
  },
  welcomeName: {
    fontSize: 32,
    fontWeight: '800', 
    fontFamily: 'serif',
    color: '#212529',
    marginTop: -5,
  },
  // -----------------------
  spacer: {
    height: 10,
  },
  section: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 15,
    marginTop: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#212529',
  },
  loadingContainer: {
    padding: 20,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#6c757d',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#495057',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#6c757d',
    marginTop: 4
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  latestCard: {
    borderWidth: 2,
    borderColor: '#0745a7',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  latestBadge: {
    position: 'absolute',
    top: 2, 
    right: 16,
    backgroundColor: '#0745a7',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    zIndex: 1,
  },
  latestBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#ffffff',
    letterSpacing: 1,
  },
  announcementCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5, 
    paddingBottom: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  announcementInfoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  announcementHeaderText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0745a7',
  },
  announcementMenuContainer: {
    position: 'absolute',
    top: 8, 
    right: 0,
    zIndex: 10,
  },
  announcementDropdown: {
    top: 35, 
    right: 0,
    width: 120,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    marginTop: 5, 
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e9ecef',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  categoryBadgeIcon: {
    marginRight: 4,
    fontSize: 14,
  },
  categoryText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#495057',
  },
  priorityIndicator: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#212529',
    marginBottom: 8,
  },
  cardContent: {
    fontSize: 14,
    color: '#495057',
    lineHeight: 20,
    marginBottom: 10,
  },
  eventInfoBox: {
    backgroundColor: '#e9f3ff',
    padding: 10,
    borderRadius: 8,
    marginTop: 10,
  },
  eventInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  eventInfoText: {
    fontSize: 13,
    color: '#0745a7',
    fontWeight: '600',
  },
  imageContainer: {
    marginTop: 10,
    alignItems: 'center',
    borderRadius: 8,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: 180,
    resizeMode: 'cover',
  },
  viewAllButton: {
    padding: 10,
    backgroundColor: '#e9f3ff',
    borderRadius: 8,
    alignItems: 'center',
  },
  viewAllButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0745a7',
  },
  carouselContainer: {
    height: 150, 
    marginBottom: 10,
  },
  carouselContent: {
    paddingHorizontal: 10, 
  },
  carouselItem: {
    width: CAROUSEL_ITEM_WIDTH,
    paddingHorizontal: CONTENT_PADDING,
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginBottom: 20,
  },
  paginationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#adb5bd',
  },
  paginationDotActive: {
    backgroundColor: '#0745a7',
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  infoCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    height: '100%', 
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 1.5,
    justifyContent: 'center',
    position: 'relative',
  },
  infoCardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#212529',
    marginBottom: 8,
    marginTop: 4,
  },
  infoCardText: {
    fontSize: 14,
    color: '#495057',
    lineHeight: 20,
  },
  clinicInfoMenuContainer: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    gap: 8,
    zIndex: 10,
  },
  editButton: { padding: 4 },
  menuButton: { padding: 4 },
  menuDropdown: {
    position: 'absolute',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 20,
    minWidth: 120,
    padding: 5,
    right: 0,
    top: 40
  },
  clinicInfoDropdown: {
    top: 30,
    right: 0,
    width: 120,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 1,
    gap: 8,
    justifyContent: 'flex-start',
  },
  menuItemTextDanger: {
    fontSize: 14,
    color: '#dc3545',
    fontWeight: '600',
  },
  centeredView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalView: {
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
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
    width: '100%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#212529',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#495057',
    marginTop: 10,
    marginBottom: 5,
  },
  input: {
    backgroundColor: '#f1f3f5',
    borderRadius: 8,
    padding: 10,
    fontSize: 16,
    color: '#212529',
    borderWidth: 1,
    borderColor: '#ced4da',
  },
  contentInput: {
    height: 100,
    textAlignVertical: 'top',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
    gap: 10,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    justifyContent: 'center',
  },
  cancelButton: {
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  cancelButtonText: { color: '#212529', fontWeight: '700' },
  saveButton: {
    backgroundColor: '#0745a7',
  },
  saveButtonText: { color: '#ffffff', fontWeight: '700' },
  disabledButton: { opacity: 0.6 },
  imageInputContainer: { marginTop: 8 },
  imagePreviewContainer: { marginBottom: 8, alignItems: 'center' },
  imagePreview: { width: 140, height: 110, borderRadius: 8, marginBottom: 6 },
  imagePreviewText: { fontSize: 12, color: '#6c757d' },
  imageSelectButton: {
    backgroundColor: '#e9f3ff',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center'
  },
  imageSelectButtonText: { color: '#0745a7', fontWeight: '700' },
  removeImageButton: {
    backgroundColor: '#fef3f4',
    borderRadius: 8,
    padding: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#f0ad4e',
    marginTop: 5,
  },
  removeImageButtonText: {
    color: '#dc3545',
    fontWeight: '600',
    fontSize: 12,
  },
  categoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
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
  categoryIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  categoryInfo: {
    flex: 1
  },
  categoryTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#212529'
  },
  categoryDescription: {
    fontSize: 14,
    color: '#6c757d',
    marginTop: 4
  },
  disclaimerCard: {
    backgroundColor: '#fff3cd',
    borderRadius: 12,
    padding: 16,
    marginTop: 20,
    borderLeftWidth: 5,
    borderLeftColor: '#ffc107',
  },
  disclaimerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#856404',
    marginBottom: 4
  },
  disclaimerText: {
    fontSize: 12,
    color: '#856404'
  },
  aboutSection: {
    marginTop: 20,
    padding: 10
  },
  aboutTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#212529',
    marginBottom: 8
  },
  aboutText: {
    fontSize: 14,
    color: '#495057',
    lineHeight: 20
  },
  moduleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  gridModuleCard: {
    width: '48%', 
    backgroundColor: '#ffffff',
    borderRadius: 12,
    marginBottom: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
    position: 'relative',
  },
  gridModuleImage: {
    width: '100%',
    height: 100,
    resizeMode: 'cover',
  },
  gridModuleTextContainer: {
    padding: 10,
  },
  gridModuleTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#212529',
    marginBottom: 4,
  },
  gridModuleContent: {
    fontSize: 12,
    color: '#495057',
  },
  gridModuleMenu: {
    position: 'absolute',
    top: 5,
    right: 5,
    zIndex: 10,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 5,
  },
  pressed: {
    opacity: 0.7,
  },
  moduleDetailContainer: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  moduleDetailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 15,
    backgroundColor: '#0745a7',
  },
  moduleDetailTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
    flexShrink: 1,
  },
  moduleDetailContentContainer: {
    padding: 20,
  },
  moduleDetailBody: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  moduleDetailCategory: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6c757d',
    marginBottom: 10,
    textAlign: 'center',
  },
  moduleDetailImage: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    marginBottom: 15,
    resizeMode: 'cover',
  },
  moduleDetailContent: {
    fontSize: 16,
    color: '#495057',
    lineHeight: 24,
  },
  categoryDescCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    borderLeftWidth: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  categoryDescText: {
    flex: 1,
    fontSize: 14,
    color: '#495057',
    lineHeight: 20,
  },
  introCard: {
    backgroundColor: '#e9f3ff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12, 
    borderLeftWidth: 5,
    borderLeftColor: '#0745a7',
  },
  infoText: {
    fontSize: 14,
    color: '#0745a7',
    lineHeight: 20,
  },
  ordinanceDetailsSection: { 
    backgroundColor: '#ffffff', 
    borderRadius: 15,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#007bff20', 
    shadowColor: '#007bff',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4, 
    position: 'relative', 
  },
  staticOrdinanceMenuContainer: { 
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 10,
  },
  staticOrdinanceDropdown: { 
    top: 35,
    right: 0,
    width: 140,
  },
  ordinanceDetailsTitle: { 
    fontSize: 22, 
    fontWeight: '900', 
    color: '#007bff',
    marginBottom: 20,
    borderBottomWidth: 3,
    borderBottomColor: '#007bff',
    paddingBottom: 10,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  ordinanceExcerptBox: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#e9f3ff', 
    padding: 15,
    borderRadius: 10,
    marginBottom: 25,
    borderLeftWidth: 6,
    borderLeftColor: '#007bff',
    alignItems: 'flex-start',
  },
  ordinanceExcerptText: {
    flex: 1,
    fontSize: 15,
    color: '#495057',
    lineHeight: 22,
    fontStyle: 'italic',
  },
  authorsSection: {
    padding: 15,
    marginBottom: 20, 
    backgroundColor: '#f0f4ff',
    borderRadius: 10,
    borderLeftWidth: 6,
    borderLeftColor: '#007bff',
  },
  authorsTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#007bff',
    marginBottom: 10, 
    borderBottomWidth: 1,
    borderBottomColor: '#ced4da',
    paddingBottom: 5,
  },
  authorsSubtitle: {
    fontWeight: '800',
    color: '#212529',
    fontSize: 15, 
  },
  authorsText: {
    fontSize: 15,
    color: '#495057',
    lineHeight: 22,
    marginTop: 2, 
    marginBottom: 5,
  },
  sessionAttendees: {
    backgroundColor: '#f8f9fa',
    borderRadius: 10,
    padding: 18,
    borderWidth: 1,
    borderColor: '#ced4da',
    marginBottom: 20, 
  },
  attendeesTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#212529',
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
    paddingBottom: 8,
  },
  attendeesList: {
    paddingLeft: 5,
  },
  attendeesSubtitle: {
    fontSize: 15, 
    fontWeight: '800',
    color: '#007bff',
    marginTop: 8,
  },
  attendeesNames: {
    fontSize: 15,
    color: '#495057',
    marginTop: 2,
    lineHeight: 22,
  },
  ordinanceMainContent: {
    paddingVertical: 15, 
    marginBottom: 25,
    borderTopWidth: 2, 
    borderTopColor: '#e9ecef',
    borderBottomWidth: 2, 
    borderBottomColor: '#e9ecef',
  },
  ordinanceTitleFull: {
    fontSize: 24,
    fontWeight: '900',
    color: '#212529',
    marginBottom: 15,
    marginTop: 10,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  ordinanceContentFull: {
    fontSize: 16,
    color: '#495057',
    lineHeight: 25,
    marginBottom: 10, 
    paddingHorizontal: 5,
    textAlign: 'justify', 
  },
  sectionsContainer: {
    marginTop: 10,
    marginBottom: 10, 
  },
  sectionCard: {
    backgroundColor: '#fcfcfc', 
    borderRadius: 10, 
    padding: 15, 
    marginBottom: 12, 
    borderWidth: 1,
    borderColor: '#e9ecef',
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  sectionTitleText: { 
    fontSize: 17, 
    fontWeight: '800',
    marginBottom: 8,
    color: '#212529'
  },
  sectionContentText: { 
    fontSize: 15, 
    color: '#495057', 
    lineHeight: 22, 
    textAlign: 'justify', 
  },
  ordinanceImageContainer: { 
    marginTop: 20, 
    alignItems: 'center'
  },
  ordinanceImageCaption: { 
    fontSize: 12, 
    color: '#6c757d', 
    marginBottom: 8 
  },
  ordinanceImage: { 
    width: '100%', 
    height: 250, 
    borderRadius: 10, 
    resizeMode: 'cover',
  },
  ordinanceModuleCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    marginBottom: 16,
    overflow: 'hidden',
    borderLeftWidth: 6, 
    borderLeftColor: '#007bff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3, 
    position: 'relative', 
  },
  ordinanceModuleImage: {
    width: '100%',
    height: 180, 
    resizeMode: 'cover',
  },
  ordinanceModuleContent: {
    padding: 16,
  },
  ordinanceModuleTitle: {
    fontSize: 19, 
    fontWeight: '800', 
    color: '#212529',
    marginBottom: 8,
  },
  ordinanceModuleExcerpt: {
    fontSize: 14,
    color: '#495057',
    lineHeight: 20,
  },
  animalHealthCard: {
    backgroundColor: '#fff7f7', 
    borderLeftWidth: 5, 
    borderLeftColor: '#dc3545',
  },
  animalHealthTitle: {
    color: '#dc3545',
  },
  animalHealthContent: {
    color: '#495057',
  },
  modalSubSection: {
    marginTop: 20,
    marginBottom: 5,
    padding: 15,
    backgroundColor: '#f0f4ff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ced4da',
  },
  modalSubSectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0745a7',
    marginBottom: 15,
    paddingBottom: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#ced4da',
  },
  sectionEditCard: {
    backgroundColor: '#ffffff',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  sectionHeaderEdit: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionEditTitleText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#212529',
  },
  addSectionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e9fbee',
    padding: 12,
    borderRadius: 8,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#28a745',
    gap: 8,
  },
  addSectionButtonText: {
    color: '#28a745',
    fontWeight: '700',
    fontSize: 16,
  },
  pressable: {
  },
  // --- Notification Styles ---
  notificationBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: '#dc3545',
    borderRadius: 10,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#0745a7',
  },
  notificationBadgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: 'bold',
  },
  notificationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  notificationTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#212529',
  },
  notificationItem: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f3f5',
    paddingBottom: 15,
    paddingHorizontal: 10, 
    paddingTop: 10, 
    borderRadius: 8, 
  },
  notificationIconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationType: {
    fontSize: 10,
    fontWeight: '700',
    color: '#6c757d',
    marginBottom: 2,
  },
  notificationDate: {
    fontSize: 10,
    color: '#adb5bd',
    marginBottom: 2,
  },
  notificationItemTitle: {
    fontSize: 14,
    color: '#212529',
    marginBottom: 2,
  },
  notificationItemContent: {
    fontSize: 12,
    color: '#6c757d',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#0745a7',
    marginLeft: 6,
  },
});