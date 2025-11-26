import React, { useEffect, useState, useRef } from 'react';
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
  // Imported Modal and TextInput
  Modal, 
  TextInput,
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
} from 'firebase/firestore';
import {
  Calendar,
  Megaphone,
  AlertCircle,
  BookOpen,
  Heart,
  Home as HomeIcon,
  X,
  Clock,
  MoreVertical,
  Trash2,
  Edit3, // Used for the edit button
} from 'lucide-react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CAROUSEL_WIDTH = SCREEN_WIDTH - 40;
const CAROUSEL_ITEM_WIDTH = CAROUSEL_WIDTH;

export interface Announcement {
  id: string;
  title: string;
  content: string;
  category: 'vaccination' | 'microchipping' | 'clinic_day' | 'general';
  event_date?: string;
  image_url?: string;
  priority: 'high' | 'medium' | 'low';
  published: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface EducationalModule {
  id: string;
  category: 'animal_health';
  title: string;
  content: string;
  image_url?: string;
  video_url?: string;
  order_index: number;
  published: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

interface ClinicInfoItem {
  title: string;
  content: string;
}

// --- NEW PROPS INTERFACE FOR THE MODAL ---
interface ClinicInfoEditModalProps {
    editingItem: ClinicInfoItem | null;
    isModalVisible: boolean;
    setIsModalVisible: React.Dispatch<React.SetStateAction<boolean>>;
    setEditingItem: React.Dispatch<React.SetStateAction<ClinicInfoItem | null>>;
    handleSaveClinicInfo: (title: string, content: string) => void;
}

// --- MODAL COMPONENT (MOVED OUTSIDE) ---
const ClinicInfoEditModal: React.FC<ClinicInfoEditModalProps> = ({
    editingItem,
    isModalVisible,
    setIsModalVisible,
    setEditingItem,
    handleSaveClinicInfo,
}) => {
    // Hooks are now called unconditionally at the top level of this component
    // We rely on 'editingItem' to control the input values, not the rendering
    const [title, setTitle] = useState(editingItem?.title || '');
    const [content, setContent] = useState(editingItem?.content || '');

    // Use useEffect to reset state when a *new* item is passed for editing
    useEffect(() => {
        if (editingItem) {
            setTitle(editingItem.title);
            setContent(editingItem.content);
        }
    }, [editingItem]);

    const handleClose = () => {
        setEditingItem(null); // Clear the item being edited
        setIsModalVisible(false); // Close the modal
    };
    
    // This condition is now safe because all Hooks in *this* component have been called
    if (!editingItem) {
        return null; 
    }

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
                            onPress={() => handleSaveClinicInfo(title, content)}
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
// ------------------------------------------

export default function HomeScreen() {
  const { profile } = useAuth();
  const isAdmin = profile?.role === 'admin'; 
  const [latestAnnouncement, setLatestAnnouncement] = useState<Announcement | null>(null);
  const [previousAnnouncements, setPreviousAnnouncements] = useState<Announcement[]>([]);
  const [showAllAnnouncements, setShowAllAnnouncements] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<'animal_health' | null>(null);
  const [modules, setModules] = useState<EducationalModule[]>([]);
  const [selectedModule, setSelectedModule] = useState<EducationalModule | null>(null);
  const [loading, setLoading] = useState(true);
  const [modulesLoading, setModulesLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  // State to manage which module's menu is open (Admin feature)
  const [openModuleMenuId, setOpenModuleMenuId] = useState<string | null>(null);

  // States for Clinic Info editing
  const [editingItem, setEditingItem] = useState<ClinicInfoItem | null>(null); 
  const [isModalVisible, setIsModalVisible] = useState(false); 

  const categories = [
    {
      id: 'animal_health' as const,
      title: 'Animal Health',
      description: 'Learn about preventive care, vaccinations, and proper pet care',
      icon: Heart,
      color: '#dc3545',
    },
  ];

  const clinicInfo: ClinicInfoItem[] = [
    {
      title: 'Free Services',
      content: '\nCheck-up\nMedication\nAnti-Rabies\nDeworming',
    },
    {
      title: 'Regular Clinic Schedule',
      content:
        'Monday–Tuesday\n8:00 AM – 12:00 NN\nWest Gate\nAlonte Sports Arena\nBarangay Zapote, Biñan City\nFor Biñan Residents Only',
    },
    {
      title: 'Resident Requirement',
      content:
        'Bring an ID proving you are a resident of Biñan City for free consultation and services.',
    },
    {
      title: 'Anti-Rabies Vaccination',
      content:
        'Pets must be 3 months or older and healthy. Pregnant or sick animals are not allowed. Yearly vaccination is required by law.',
    },
    {
      title: 'Deworming',
      content:
        'Start at 1½ months, repeat every 1½ months until 1 year, then twice a year after 1 year. Sick pets are not allowed.',
    },
    {
      title: 'Pet Diet Guidelines',
      content:
        'First 10–14 days: mother’s milk for immunity. After 2 weeks: alternative milk. At 18–21 days: soft diet (dry food + milk).',
    },
    {
      title: 'Tick and Flea Management',
      content:
        'Use anti-tick/flea shampoo or soap. Let saturate 5 minutes before rinsing. Bathe pets 1–2 times per month.',
    },
  ];

  const fetchAnnouncements = async () => {
    try {
      const q = query(
        collection(db, 'announcements'),
        where('published', '==', true),
        orderBy('created_at', 'desc')
      );
      const snapshot = await getDocs(q);
      const data: Announcement[] = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      } as Announcement));

      if (data.length > 0) {
        setLatestAnnouncement(data[0]);
        setPreviousAnnouncements(data.slice(1));
      }
    } catch (error) {
      console.error('Error fetching announcements:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchModules = async (category: string) => {
    setModulesLoading(true);
    try {
      const q = query(
        collection(db, 'educational_modules'),
        where('category', '==', category),
        where('published', '==', true),
        orderBy('order_index', 'asc')
      );
      const snapshot = await getDocs(q);
      const data: EducationalModule[] = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      } as EducationalModule));
      setModules(data);
    } catch (error) {
      console.error('Error fetching modules:', error);
    } finally {
      setModulesLoading(false);
    }
  };

  // --- ADMIN FUNCTION: DELETE MODULE ---
  const deleteModule = async (moduleId: string, moduleTitle: string) => {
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
              // 1. Delete the document from Firestore
              await deleteDoc(doc(db, 'educational_modules', moduleId));

              // 2. Update the local state
              setModules((prevModules) => prevModules.filter((mod) => mod.id !== moduleId));
              setOpenModuleMenuId(null); // Close the menu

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
  // ------------------------------------------

  // --- ADMIN FUNCTION: EDIT CLINIC INFO HANDLERS ---
  const handleEditClinicInfo = (item: ClinicInfoItem) => {
    // 1. Set the item data into state (to pre-fill the form)
    setEditingItem(item); 
    // 2. Show the modal
    setIsModalVisible(true);
  };

  const handleSaveClinicInfo = (updatedTitle: string, updatedContent: string) => {
    if (!editingItem) return;

    // TODO: 
    // 1. **Implement Firestore update logic here.**
    //    The static 'clinicInfo' array would need to be replaced with data fetched 
    //    from Firestore for updates to persist and reflect globally.
    
    // 2. Update local state (if using a dynamic array) and close the modal.

    Alert.alert('Success', `Clinic info for "${updatedTitle}" saved! (Backend update needed)`);
    
    setEditingItem(null);
    setIsModalVisible(false);
  };
  // ------------------------------------------

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAnnouncements();
    if (selectedCategory) {
      fetchModules(selectedCategory);
    }
  };

  const getCategoryIcon = (category: string) => {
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

  const handleCategoryPress = (categoryId: 'animal_health') => {
    setSelectedCategory(categoryId);
    fetchModules(categoryId);
  };

  const handleScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
    { useNativeDriver: false }
  );

  const handleMomentumScrollEnd = (event: any) => {
    const index = Math.round(event.nativeEvent.contentOffset.x / CAROUSEL_ITEM_WIDTH);
    setCurrentIndex(index);
  };

  const renderAnnouncementCard = (announcement: Announcement, isLatest: boolean = false) => (
    <View style={[styles.card, isLatest && styles.latestCard]}>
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
            {announcement.category.replace('_', ' ').toUpperCase()}
          </Text>
        </View>
        <View
          style={[
            styles.priorityIndicator,
            { backgroundColor: getPriorityColor(announcement.priority) },
          ]}
        />
      </View>

      <Text style={styles.cardTitle}>{announcement.title}</Text>
      <Text style={styles.cardContent} numberOfLines={isLatest ? undefined : 3}>
        {announcement.content}
      </Text>

      {announcement.event_date && (
        <View style={styles.eventDate}>
          <Calendar size={16} color="#2c5f2d" />
          <Text style={styles.eventDateText}>
            {new Date(announcement.event_date).toLocaleDateString('en-US', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </Text>
        </View>
      )}

      {announcement.image_url && (
        <Image source={{ uri: announcement.image_url }} style={styles.cardImage} />
      )}

      <View style={styles.cardFooter}>
        <Clock size={14} color="#6c757d" />
        <Text style={styles.cardDate}>
          Posted {new Date(announcement.created_at).toLocaleDateString()}
        </Text>
      </View>
    </View>
  );

  const renderClinicInfoCard = (item: ClinicInfoItem) => (
    <View style={styles.infoCard}>
      {/* Admin Edit Button */}
      {isAdmin && (
        <TouchableOpacity style={styles.editButton} onPress={() => handleEditClinicInfo(item)}>
          <Edit3 size={18} color="#2c5f2d" />
        </TouchableOpacity>
      )}
      <Text style={styles.infoCardTitle}>{item.title}</Text>
      <Text style={styles.infoCardText}>{item.content}</Text>
    </View>
  );

  // -------------------- RENDER LOGIC --------------------

  // Module Detail View
  if (selectedModule) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setSelectedModule(null)} style={styles.backButton}>
            <X size={24} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {selectedModule.title}
          </Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView style={styles.content}>
          <View style={styles.moduleDetailCard}>
            <Text style={styles.moduleDetailTitle}>{selectedModule.title}</Text>
            {selectedModule.image_url && (
              <Image
                source={{ uri: selectedModule.image_url }}
                style={styles.moduleDetailImage}
              />
            )}
            <Text style={styles.moduleDetailContent}>{selectedModule.content}</Text>
          </View>
        </ScrollView>
      </View>
    );
  }

  // Educational Category View
  if (selectedCategory) {
    const category = categories.find((c) => c.id === selectedCategory);
    const CategoryIcon = category?.icon || BookOpen;

    return (
      <View style={styles.container}>
        <View style={[styles.header, { backgroundColor: category?.color }]}>
          <TouchableOpacity onPress={() => setSelectedCategory(null)} style={styles.backButton}>
            <X size={24} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{category?.title}</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView style={styles.content} refreshControl={<RefreshControl refreshing={modulesLoading} onRefresh={() => fetchModules(selectedCategory)} colors={['#dc3545']} />}>
          <View style={styles.categoryDescCard}>
            <CategoryIcon size={32} color={category?.color} />
            <Text style={styles.categoryDescText}>{category?.description}</Text>
          </View>

          {modulesLoading && modules.length === 0 ? (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Loading modules...</Text>
            </View>
          ) : modules.length === 0 ? (
            <View style={styles.emptyContainer}>
              <BookOpen size={48} color="#6c757d" />
              <Text style={styles.emptyText}>No modules available yet</Text>
              <Text style={styles.emptySubtext}>Check back later for educational content</Text>
            </View>
          ) : (
            modules.map((module, index) => (
              <View key={module.id} style={styles.moduleCardContainer}>
                <TouchableOpacity
                  style={styles.moduleCard}
                  onPress={() => setSelectedModule(module)}
                >
                  <View style={[styles.moduleNumber, { backgroundColor: category?.color }]}>
                    <Text style={styles.moduleNumberText}>{index + 1}</Text>
                  </View>
                  <View style={styles.moduleInfo}>
                    <Text style={styles.moduleTitle}>{module.title}</Text>
                    <Text style={styles.modulePreview} numberOfLines={2}>
                      {module.content}
                    </Text>
                  </View>
                </TouchableOpacity>

                {/* --- ADMIN DELETE MENU --- */}
                {isAdmin && (
                  <View style={styles.moduleMenu}>
                    <TouchableOpacity
                      onPress={() => setOpenModuleMenuId(openModuleMenuId === module.id ? null : module.id)}
                      style={styles.menuButton}
                    >
                      <MoreVertical size={20} color="#6c757d" />
                    </TouchableOpacity>
                    {openModuleMenuId === module.id && (
                      <View style={styles.menuDropdown}>
                        <TouchableOpacity
                          style={styles.menuItem}
                          onPress={() => deleteModule(module.id, module.title)}
                        >
                          <Trash2 size={16} color="#dc3545" />
                          <Text style={styles.menuItemText}>Delete</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                )}
                {/* --------------------------- */}
              </View>
            ))
          )}
        </ScrollView>
      </View>
    );
  }

  // All Announcements View
  if (showAllAnnouncements) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => setShowAllAnnouncements(false)}
            style={styles.backButton}
          >
            <X size={24} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Previous Announcements</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView
          style={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2c5f2d']} />}
        >
          {loading && previousAnnouncements.length === 0 ? (
             <View style={styles.loadingContainer}>
               <Text style={styles.loadingText}>Loading announcements...</Text>
             </View>
          ) : previousAnnouncements.length === 0 ? (
            <View style={styles.emptyContainer}>
              <AlertCircle size={48} color="#6c757d" />
              <Text style={styles.emptyText}>No previous announcements</Text>
              <Text style={styles.emptySubtext}>All announcements will appear here</Text>
            </View>
          ) : (
            previousAnnouncements.map((announcement) => (
              <View key={announcement.id}>{renderAnnouncementCard(announcement, false)}</View>
            ))
          )}
        </ScrollView>
      </View>
    );
  }

  // Main Home Screen View
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Welcome to VetAssist Biñan!</Text>
          <Text style={styles.userName}>{profile?.firstName}</Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{isAdmin ? 'Admin' : 'Pet Owner'}</Text>
        </View>
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2c5f2d']} />}
      >
        <View style={styles.sectionHeader}>
          <Megaphone size={24} color="#2c5f2d" />
          <Text style={styles.sectionTitle}>Latest Announcement</Text>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading announcements...</Text>
          </View>
        ) : latestAnnouncement ? (
          <>
            {renderAnnouncementCard(latestAnnouncement, true)}
            {previousAnnouncements.length > 0 && (
              <TouchableOpacity style={styles.viewAllButton} onPress={() => setShowAllAnnouncements(true)}>
                <Text style={styles.viewAllButtonText}>
                  View All Previous Announcements ({previousAnnouncements.length})
                </Text>
              </TouchableOpacity>
            )}
          </>
        ) : (
          <View style={styles.emptyContainer}>
            <AlertCircle size={48} color="#6c757d" />
            <Text style={styles.emptyText}>No announcements yet</Text>
            <Text style={styles.emptySubtext}>Check back later for updates</Text>
          </View>
        )}

        <View style={styles.sectionHeader}>
          <HomeIcon size={24} color="#2c5f2d" />
          <Text style={styles.sectionTitle}>Clinic Information</Text>
        </View>

        <View style={styles.carouselContainer}>
          <FlatList
            ref={flatListRef}
            data={clinicInfo}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={handleScroll}
            onMomentumScrollEnd={handleMomentumScrollEnd}
            scrollEventThrottle={16}
            snapToInterval={CAROUSEL_ITEM_WIDTH}
            decelerationRate="fast"
            contentContainerStyle={styles.carouselContent}
            keyExtractor={(item, index) => `clinic-${index}`}
            renderItem={({ item }) => <View style={styles.carouselItem}>{renderClinicInfoCard(item)}</View>}
            getItemLayout={(data, index) => ({ length: CAROUSEL_ITEM_WIDTH, offset: CAROUSEL_ITEM_WIDTH * index, index })}
          />
        </View>

        {clinicInfo.length > 1 && (
          <View style={styles.pagination}>
            {clinicInfo.map((_, index) => (
              <View key={index} style={[styles.paginationDot, index === currentIndex && styles.paginationDotActive]} />
            ))}
          </View>
        )}

        <View style={styles.sectionHeader}>
          <BookOpen size={24} color="#2c5f2d" />
          <Text style={styles.sectionTitle}>Educational Resources</Text>
        </View>

        <View style={styles.introCard}>
          <Text style={styles.introText}>
            Explore our Animal Health modules to help you care for your pets responsibly. Learn about vaccination, deworming, proper diet, and parasite control.
          </Text>
        </View>

        {categories.map((category) => {
          const Icon = category.icon;
          return (
            <TouchableOpacity key={category.id} style={styles.categoryCard} onPress={() => handleCategoryPress(category.id)}>
              <View style={[styles.categoryIcon, { backgroundColor: `${category.color}20` }]}>
                <Icon size={32} color={category.color} />
              </View>
              <View style={styles.categoryInfo}>
                <Text style={styles.categoryTitle}>{category.title}</Text>
                <Text style={styles.categoryDescription}>{category.description}</Text>
              </View>
            </TouchableOpacity>
          );
        })}

        <View style={styles.disclaimerCard}>
          <Text style={styles.disclaimerTitle}>Important Notice</Text>
          <Text style={styles.disclaimerText}>
            The information here is for general knowledge and is not a substitute for professional veterinary advice. Always consult a licensed veterinarian for proper diagnosis and treatment.
          </Text>
        </View>

        <View style={styles.infoSection}>
          <Text style={styles.infoTitle}>About VetAssist Biñan</Text>
          <Text style={styles.infoText}>
            This app is designed to provide Biñan residents with quick access to pet care information, clinic schedules, and vaccination programs under Biñan City Ordinance No. 4-2017 and RA 9482.
          </Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* RENDER THE MODAL UNCONDITIONALLY */}
      {isAdmin && (
        <ClinicInfoEditModal
            editingItem={editingItem}
            isModalVisible={isModalVisible}
            setIsModalVisible={setIsModalVisible}
            setEditingItem={setEditingItem}
            handleSaveClinicInfo={handleSaveClinicInfo}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  header: {
    backgroundColor: '#2c5f2d',
    padding: 20,
    paddingTop: 60,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  greeting: { fontSize: 14, color: '#e8f5e8', marginBottom: 4 },
  userName: { fontSize: 24, fontWeight: 'bold', color: '#ffffff' },
  badge: {
    backgroundColor: '#e8f5e8',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  badgeText: { fontSize: 12, fontWeight: '600', color: '#2c5f2d' },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    flex: 1,
    textAlign: 'center',
  },
  content: { flex: 1, padding: 20 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    marginTop: 8,
    gap: 8,
  },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: '#212529' },
  loadingContainer: { padding: 40, alignItems: 'center' },
  loadingText: { fontSize: 16, color: '#6c757d' },
  emptyContainer: { padding: 40, alignItems: 'center' },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#495057',
    marginTop: 16,
  },
  emptySubtext: { fontSize: 14, color: '#6c757d', marginTop: 4 },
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
    borderColor: '#2c5f2d',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  latestBadge: {
    position: 'absolute',
    top: -8,
    right: 16,
    backgroundColor: '#2c5f2d',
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
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e8f5e8',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 6,
  },
  categoryBadgeIcon: { fontSize: 14 },
  categoryText: { fontSize: 11, fontWeight: '600', color: '#2c5f2d' },
  priorityIndicator: { width: 12, height: 12, borderRadius: 6 },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#212529',
    marginBottom: 8,
  },
  cardContent: {
    fontSize: 14,
    color: '#495057',
    lineHeight: 20,
    marginBottom: 12,
  },
  eventDate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#e8f5e8',
    padding: 8,
    borderRadius: 8,
    marginBottom: 12,
  },
  eventDateText: { fontSize: 13, fontWeight: '500', color: '#2c5f2d' },
  cardImage: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    marginBottom: 12,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardDate: { fontSize: 12, color: '#6c757d' },
  viewAllButton: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#e8f5e8',
  },
  viewAllButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2c5f2d',
  },
  carouselContainer: {
    position: 'relative',
    marginBottom: 8,
  },
  carouselContent: {
    paddingLeft: 0,
  },
  carouselItem: {
    width: CAROUSEL_ITEM_WIDTH,
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginBottom: 24,
  },
  paginationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#d1d5db',
  },
  paginationDotActive: {
    backgroundColor: '#2c5f2d',
    width: 24,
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
    position: 'relative', 
    paddingTop: 20, 
  },
  editButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    padding: 4,
    zIndex: 5,
  },
  infoCardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2c5f2d',
    marginBottom: 8,
    paddingRight: 30, 
  },
  infoCardText: { fontSize: 14, color: '#495057', lineHeight: 20 },
  introCard: {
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
  introText: { fontSize: 14, color: '#495057', lineHeight: 20 },
  categoryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  categoryIcon: {
    width: 64,
    height: 64,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  categoryInfo: { flex: 1 },
  categoryTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#212529',
    marginBottom: 4,
  },
  categoryDescription: { fontSize: 14, color: '#495057', lineHeight: 18 },
  categoryDescCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  categoryDescText: { flex: 1, fontSize: 14, color: '#495057', lineHeight: 20 },
  moduleCardContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    position: 'relative', // To position the menu dropdown
  },
  moduleCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
    flex: 1, // Take up remaining space
    marginRight: 8, // Space for the menu icon
  },
  moduleNumber: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  moduleNumberText: { fontSize: 18, fontWeight: '700', color: '#ffffff' },
  moduleInfo: { flex: 1 },
  moduleTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#212529',
    marginBottom: 4,
  },
  modulePreview: { fontSize: 13, color: '#6c757d', lineHeight: 18 },
  moduleMenu: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    zIndex: 10,
  },
  menuButton: {
    padding: 8,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuDropdown: {
    position: 'absolute',
    top: 40, // Position below the button
    right: 0,
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
    minWidth: 100,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 4,
    gap: 8,
  },
  menuItemText: {
    fontSize: 14,
    color: '#dc3545',
    fontWeight: '600',
  },
  moduleDetailCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
  },
  moduleDetailTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#212529',
    marginBottom: 16,
  },
  moduleDetailContent: { fontSize: 15, color: '#495057', lineHeight: 24 },
  moduleDetailImage: {
    width: '100%',
    height: 250,
    borderRadius: 8,
    marginBottom: 16,
    resizeMode: 'cover',
  },
  disclaimerCard: {
    backgroundColor: '#fff3cd',
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#ffc107',
  },
  disclaimerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#856404',
    marginBottom: 8,
  },
  disclaimerText: { fontSize: 13, color: '#856404', lineHeight: 18 },
  infoSection: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginTop: 8,
    marginBottom: 20,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#212529',
    marginBottom: 12,
  },
  infoText: { fontSize: 14, color: '#495057', lineHeight: 20 },
  
  // --- MODAL STYLES ---
  centeredView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)', 
  },
  modalView: {
    margin: 20,
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 35,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
    width: '90%',
    maxWidth: 500,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#212529',
    marginBottom: 20,
  },
  label: {
    alignSelf: 'flex-start',
    fontSize: 14,
    fontWeight: '600',
    color: '#495057',
    marginTop: 8,
    marginBottom: 4,
  },
  input: {
    width: '100%',
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#ced4da',
    fontSize: 16,
    color: '#212529',
  },
  contentInput: {
    height: 100,
    textAlignVertical: 'top',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 20,
    gap: 10,
  },
  actionButton: {
    flex: 1,
    borderRadius: 10,
    padding: 12,
    elevation: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  cancelButton: {
    backgroundColor: '#6c757d',
  },
  cancelButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  saveButton: {
    backgroundColor: '#2c5f2d',
  },
  saveButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
});