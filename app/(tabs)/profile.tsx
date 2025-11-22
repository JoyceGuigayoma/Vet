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
} from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'expo-router';
import { UserCircle, LogOut, Shield, Calendar, X, Settings, FileText, Bell } from 'lucide-react-native';
import { getFirestore, doc, setDoc, updateDoc, addDoc, collection, getDoc } from 'firebase/firestore';
import { getAuth, signOut as firebaseSignOut } from 'firebase/auth';
import { app } from '@/lib/firebaseConfig'; // your Firebase initialization file
import { serverTimestamp } from 'firebase/firestore';



const db = getFirestore(app);
const auth = getAuth(app);

export default function ProfileScreen() {
  const { user, profile, refreshProfile } = useAuth();
  const router = useRouter();
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [announcementModalVisible, setAnnouncementModalVisible] = useState(false);
  const [moduleModalVisible, setModuleModalVisible] = useState(false);

  const [profileForm, setProfileForm] = useState({
    full_name: profile?.full_name || '',
    phone_number: profile?.phone_number || '',
    address: profile?.address || '',
  });

  const [announcementForm, setAnnouncementForm] = useState({
    title: '',
    content: '',
    category: 'general' as 'vaccination' | 'microchipping' | 'clinic_day' | 'general',
    priority: 'medium' as 'high' | 'medium' | 'low',
    event_date: '',
  });

  const [moduleForm, setModuleForm] = useState({
    category: 'animal_health' as 'animal_health' | 'meat_control' | 'pounding',
    title: '',
    content: '',
  });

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

  const handleUpdateProfile = async () => {
    try {
      const profileRef = doc(db, 'user_profiles', user!.uid);
      await updateDoc(profileRef, {
        full_name: profileForm.full_name,
        phone_number: profileForm.phone_number,
        address: profileForm.address,
        updated_at: new Date(),
      });

      Alert.alert('Success', 'Profile updated successfully!');
      setEditModalVisible(false);
      await refreshProfile();
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to update profile');
    }
  };

  const handleCreateAnnouncement = async () => {
    if (!announcementForm.title || !announcementForm.content) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    try {
      await addDoc(collection(db, 'announcements'), {
        title: announcementForm.title,
        content: announcementForm.content,
        category: announcementForm.category,
        priority: announcementForm.priority,
        event_date: announcementForm.event_date || null,
        published: true,
        created_by: user!.uid,
        created_at: serverTimestamp(),
      });

      Alert.alert('Success', 'Announcement published successfully!');
      setAnnouncementModalVisible(false);
      setAnnouncementForm({
        title: '',
        content: '',
        category: 'general',
        priority: 'medium',
        event_date: '',
      });
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to create announcement');
    }
  };

  const handleCreateModule = async () => {
    if (!moduleForm.title || !moduleForm.content) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    try {
      await addDoc(collection(db, 'educational_modules'), {
        category: moduleForm.category,
        title: moduleForm.title,
        content: moduleForm.content,
        published: true,
        created_by: user!.uid,
        created_at: new Date(),
      });

      Alert.alert('Success', 'Educational module published successfully!');
      setModuleModalVisible(false);
      setModuleForm({
        category: 'animal_health',
        title: '',
        content: '',
      });
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to create module');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.profileHeader}>
          <View style={styles.avatarContainer}>
            <UserCircle size={64} color="#ffffff" />
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{profile?.full_name}</Text>
            <View style={styles.roleBadge}>
              <Shield size={14} color="#ffffff" />
              <Text style={styles.roleText}>
                {profile?.role === 'admin' ? 'Administrator' : 'Pet Owner'}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <ScrollView style={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account Information</Text>

          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Email</Text>
              <Text style={styles.infoValue}>{user?.email}</Text>
            </View>
            {profile?.phone_number && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Phone</Text>
                <Text style={styles.infoValue}>{profile.phone_number}</Text>
              </View>
            )}
            {profile?.address && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Address</Text>
                <Text style={styles.infoValue}>{profile.address}</Text>
              </View>
            )}
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Member Since</Text>
              <Text style={styles.infoValue}>
                {new Date(profile?.created_at || '').toLocaleDateString()}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.button}
            onPress={() => {
              setProfileForm({
                full_name: profile?.full_name || '',
                phone_number: profile?.phone_number || '',
                address: profile?.address || '',
              });
              setEditModalVisible(true);
            }}
          >
            <Settings size={20} color="#2c5f2d" />
            <Text style={styles.buttonText}>Edit Profile</Text>
          </TouchableOpacity>
        </View>

        {profile?.role === 'admin' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Admin Actions</Text>

            <TouchableOpacity
              style={styles.adminButton}
              onPress={() => setAnnouncementModalVisible(true)}
            >
              <Bell size={20} color="#ffffff" />
              <Text style={styles.adminButtonText}>Create Announcement</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.adminButton}
              onPress={() => setModuleModalVisible(true)}
            >
              <FileText size={20} color="#ffffff" />
              <Text style={styles.adminButtonText}>Create Educational Module</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.section}>
          <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
            <LogOut size={20} color="#dc3545" />
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>VetAssist Biñan v1.0</Text>
          <Text style={styles.footerSubtext}>Biñan City Veterinary Office</Text>
        </View>
      </ScrollView>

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
                <X size={24} color="#495057" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalForm}>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Full Name</Text>
                <TextInput
                  style={styles.input}
                  value={profileForm.full_name}
                  onChangeText={(text) => setProfileForm({ ...profileForm, full_name: text })}
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Phone Number</Text>
                <TextInput
                  style={styles.input}
                  value={profileForm.phone_number}
                  onChangeText={(text) => setProfileForm({ ...profileForm, phone_number: text })}
                  keyboardType="phone-pad"
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Address</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={profileForm.address}
                  onChangeText={(text) => setProfileForm({ ...profileForm, address: text })}
                  multiline
                  numberOfLines={3}
                />
              </View>

              <TouchableOpacity style={styles.submitButton} onPress={handleUpdateProfile}>
                <Text style={styles.submitButtonText}>Update Profile</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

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
                <X size={24} color="#495057" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalForm}>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Title *</Text>
                <TextInput
                  style={styles.input}
                  value={announcementForm.title}
                  onChangeText={(text) => setAnnouncementForm({ ...announcementForm, title: text })}
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Content *</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={announcementForm.content}
                  onChangeText={(text) => setAnnouncementForm({ ...announcementForm, content: text })}
                  multiline
                  numberOfLines={4}
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Category</Text>
                <View style={styles.categoryGrid}>
                  {['general', 'vaccination', 'microchipping', 'clinic_day'].map((cat) => (
                    <TouchableOpacity
                      key={cat}
                      style={[
                        styles.categoryChip,
                        announcementForm.category === cat && styles.categoryChipActive,
                      ]}
                      onPress={() => setAnnouncementForm({ ...announcementForm, category: cat as any })}
                    >
                      <Text
                        style={[
                          styles.categoryChipText,
                          announcementForm.category === cat && styles.categoryChipTextActive,
                        ]}
                      >
                        {cat.replace('_', ' ').toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Event Date (Optional)</Text>
                <TextInput
                  style={styles.input}
                  value={announcementForm.event_date}
                  onChangeText={(text) => setAnnouncementForm({ ...announcementForm, event_date: text })}
                  placeholder="YYYY-MM-DD"
                />
              </View>

              <TouchableOpacity style={styles.submitButton} onPress={handleCreateAnnouncement}>
                <Text style={styles.submitButtonText}>Publish Announcement</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        transparent={true}
        visible={moduleModalVisible}
        onRequestClose={() => setModuleModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Educational Module</Text>
              <TouchableOpacity onPress={() => setModuleModalVisible(false)}>
                <X size={24} color="#495057" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalForm}>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Category</Text>
                <View style={styles.categoryGrid}>
                  {['animal_health', 'meat_control', 'pounding'].map((cat) => (
                    <TouchableOpacity
                      key={cat}
                      style={[
                        styles.categoryChip,
                        moduleForm.category === cat && styles.categoryChipActive,
                      ]}
                      onPress={() => setModuleForm({ ...moduleForm, category: cat as any })}
                    >
                      <Text
                        style={[
                          styles.categoryChipText,
                          moduleForm.category === cat && styles.categoryChipTextActive,
                        ]}
                      >
                        {cat.replace('_', ' ').toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Title *</Text>
                <TextInput
                  style={styles.input}
                  value={moduleForm.title}
                  onChangeText={(text) => setModuleForm({ ...moduleForm, title: text })}
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Content *</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={moduleForm.content}
                  onChangeText={(text) => setModuleForm({ ...moduleForm, content: text })}
                  multiline
                  numberOfLines={6}
                />
              </View>

              <TouchableOpacity style={styles.submitButton} onPress={handleCreateModule}>
                <Text style={styles.submitButtonText}>Publish Module</Text>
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
    backgroundColor: '#2c5f2d',
    paddingTop: 60,
    paddingBottom: 24,
    paddingHorizontal: 20,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatarContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 8,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    alignSelf: 'flex-start',
  },
  roleText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#ffffff',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#212529',
    marginBottom: 12,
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
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f3f5',
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6c757d',
    width: 100,
  },
  infoValue: {
    fontSize: 14,
    color: '#212529',
    flex: 1,
  },
  button: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#2c5f2d',
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2c5f2d',
  },
  adminButton: {
    backgroundColor: '#2c5f2d',
    borderRadius: 8,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 12,
  },
  adminButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#ffffff',
  },
  signOutButton: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#dc3545',
  },
  signOutText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#dc3545',
  },
  footer: {
    alignItems: 'center',
    paddingTop: 20,
    paddingBottom: 40,
  },
  footerText: {
    fontSize: 14,
    color: '#6c757d',
    marginBottom: 4,
  },
  footerSubtext: {
    fontSize: 12,
    color: '#adb5bd',
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#212529',
  },
  modalForm: {
    maxHeight: '100%',
  },
  inputContainer: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#495057',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#dee2e6',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#e9ecef',
    borderWidth: 1,
    borderColor: '#dee2e6',
  },
  categoryChipActive: {
    backgroundColor: '#2c5f2d',
    borderColor: '#2c5f2d',
  },
  categoryChipText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#495057',
  },
  categoryChipTextActive: {
    color: '#ffffff',
  },
  submitButton: {
    backgroundColor: '#2c5f2d',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 20,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});
