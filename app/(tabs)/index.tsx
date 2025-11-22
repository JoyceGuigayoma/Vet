import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
} from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/firebaseConfig';
import { collection, query, where, orderBy, getDocs } from 'firebase/firestore';
import {
  Calendar,
  Megaphone,
  AlertCircle,
  BookOpen,
  Heart,
  ShoppingBasket,
  Home as HomeIcon,
  X,
  ChevronRight,
} from 'lucide-react-native';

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
  category: 'animal_health' | 'meat_control' | 'pounding';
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

export default function HomeScreen() {
  const { profile } = useAuth();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<
    'animal_health' | 'meat_control' | 'pounding' | null
  >(null);
  const [modules, setModules] = useState<EducationalModule[]>([]);
  const [selectedModule, setSelectedModule] = useState<EducationalModule | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [modulesLoading, setModulesLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const categories = [
    {
      id: 'animal_health' as const,
      title: 'Animal Health',
      description: 'Learn about common pet symptoms, conditions, and proper care',
      icon: Heart,
      color: '#dc3545',
    },
    {
      id: 'meat_control' as const,
      title: 'Meat Control',
      description:
        'Information about meat inspection, quality assurance, and food safety',
      icon: ShoppingBasket,
      color: '#ffc107',
    },
    {
      id: 'pounding' as const,
      title: 'Pounding & Rescue',
      description:
        'Support for stray animals, rescue efforts, and shelter information',
      icon: HomeIcon,
      color: '#17a2b8',
    },
  ];

  const clinicInfo = [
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
        'Please bring an ID that proves you are a resident of Biñan City.\nThis is required for the free consultation, medicine, anti-rabies vaccination, and deworming.',
    },
    {
      title: 'Anti-Rabies Vaccination',
      content:
        'For pets 3 months and older\nPregnant and sick animals are not allowed',
    },
    {
      title: 'Deworming',
      content:
        'For pets 1 month and older\nDo not feed 3 hours before treatment\nSick animals are not allowed',
    },
    {
      title: 'Vaccination Schedule',
      content:
        'Please wait for our official post regarding the vaccination schedule in your area.',
    },
    {
      title: 'Responsible Pet Ownership',
      content:
        'As responsible pet owners, we should be prepared to take our pets to the vet when they are sick or injured.\nNO ONLINE CONSULTATION',
    },
    {
      title: 'Free Spaying Program',
      content:
        'Please visit us during our Clinic Days to register for the free spaying program for female native cats.\nMonday–Tuesday\nWest Gate, Alonte Sports Arena\nFor Biñan Residents Only',
    },
    {
  title: 'Spaying Registration Notice',
  content:
    "For those who have already registered for the free spaying of female native cats, please wait for our call or text message regarding the schedule of your pet's operation.\nThank you for your patience and understanding.",
},

    {
      title: 'Shipping Permit / Health Certificate',
      content:
        'Shipping Permit, Veterinary Health Certificate\nFor dogs and cats, ensure that their rabies vaccination is up to date.\nIf they are to be transported locally, they must also be registered with the Bureau of Animal Industry.',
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
      const data: Announcement[] = snapshot.docs.map(
        (doc) =>
          ({
            id: doc.id,
            ...doc.data(),
          } as Announcement)
      );
      setAnnouncements(data);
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
      const data: EducationalModule[] = snapshot.docs.map(
        (doc) =>
          ({
            id: doc.id,
            ...doc.data(),
          } as EducationalModule)
      );
      setModules(data);
    } catch (error) {
      console.error('Error fetching modules:', error);
    } finally {
      setModulesLoading(false);
    }
  };

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAnnouncements();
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

  const handleCategoryPress = (
    categoryId: 'animal_health' | 'meat_control' | 'pounding'
  ) => {
    setSelectedCategory(categoryId);
    fetchModules(categoryId);
  };

  if (selectedModule) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => setSelectedModule(null)}
            style={styles.backButton}
          >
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
            <Text style={styles.moduleDetailContent}>
              {selectedModule.content}
            </Text>
          </View>
        </ScrollView>
      </View>
    );
  }

  if (selectedCategory) {
    const category = categories.find((c) => c.id === selectedCategory);
    const CategoryIcon = category?.icon || BookOpen;

    return (
      <View style={styles.container}>
        <View style={[styles.header, { backgroundColor: category?.color }]}>
          <TouchableOpacity
            onPress={() => setSelectedCategory(null)}
            style={styles.backButton}
          >
            <X size={24} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{category?.title}</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView style={styles.content}>
          <View style={styles.categoryDescCard}>
            <CategoryIcon size={32} color={category?.color} />
            <Text style={styles.categoryDescText}>{category?.description}</Text>
          </View>

          {modulesLoading ? (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Loading modules...</Text>
            </View>
          ) : modules.length === 0 ? (
            <View style={styles.emptyContainer}>
              <BookOpen size={48} color="#6c757d" />
              <Text style={styles.emptyText}>No modules available yet</Text>
              <Text style={styles.emptySubtext}>
                Check back later for educational content
              </Text>
            </View>
          ) : (
            modules.map((module, index) => (
              <TouchableOpacity
                key={module.id}
                style={styles.moduleCard}
                onPress={() => setSelectedModule(module)}
              >
                <View
                  style={[
                    styles.moduleNumber,
                    { backgroundColor: category?.color },
                  ]}
                >
                  <Text style={styles.moduleNumberText}>{index + 1}</Text>
                </View>
                <View style={styles.moduleInfo}>
                  <Text style={styles.moduleTitle}>{module.title}</Text>
                  <Text style={styles.modulePreview} numberOfLines={2}>
                    {module.content}
                  </Text>
                </View>
                <ChevronRight size={20} color="#6c757d" />
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Welcome back!</Text>
          <Text style={styles.userName}>
            {profile?.first_name || 'User'}
          </Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {profile?.role === 'admin' ? 'Admin' : 'Pet Owner'}
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#2c5f2d']}
          />
        }
      >
        <View style={styles.sectionHeader}>
          <Megaphone size={24} color="#2c5f2d" />
          <Text style={styles.sectionTitle}>Announcements & Updates</Text>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading announcements...</Text>
          </View>
        ) : announcements.length === 0 ? (
          <View style={styles.emptyContainer}>
            <AlertCircle size={48} color="#6c757d" />
            <Text style={styles.emptyText}>No announcements yet</Text>
            <Text style={styles.emptySubtext}>Check back later for updates</Text>
          </View>
        ) : (
          announcements.map((announcement) => (
            <View key={announcement.id} style={styles.card}>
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
                    {
                      backgroundColor: getPriorityColor(announcement.priority),
                    },
                  ]}
                />
              </View>

              <Text style={styles.cardTitle}>{announcement.title}</Text>
              <Text style={styles.cardContent}>{announcement.content}</Text>

              {announcement.event_date && (
                <View style={styles.eventDate}>
                  <Calendar size={16} color="#2c5f2d" />
                  <Text style={styles.eventDateText}>
                    {new Date(announcement.event_date).toLocaleDateString(
                      'en-US',
                      {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      }
                    )}
                  </Text>
                </View>
              )}

              {announcement.image_url && (
                <Image
                  source={{ uri: announcement.image_url }}
                  style={styles.cardImage}
                />
              )}

              <Text style={styles.cardDate}>
                Posted {new Date(announcement.created_at).toLocaleDateString()}
              </Text>
            </View>
          ))
        )}

        <View style={styles.sectionHeader}>
          <HomeIcon size={24} color="#2c5f2d" />
          <Text style={styles.sectionTitle}>Clinic Information</Text>
        </View>

        {clinicInfo.map((item, index) => (
          <View key={index} style={styles.infoCard}>
            <Text style={styles.infoCardTitle}>{item.title}</Text>
            <Text style={styles.infoCardText}>{item.content}</Text>
          </View>
        ))}

        <View style={styles.sectionHeader}>
          <BookOpen size={24} color="#2c5f2d" />
          <Text style={styles.sectionTitle}>Educational Resources</Text>
        </View>

        <View style={styles.introCard}>
          <Text style={styles.introText}>
            Explore our comprehensive educational modules designed to help you
            better understand animal health, food safety, and community animal
            welfare initiatives.
          </Text>
        </View>

        {categories.map((category) => {
          const Icon = category.icon;
          return (
            <TouchableOpacity
              key={category.id}
              style={styles.categoryCard}
              onPress={() => handleCategoryPress(category.id)}
            >
              <View
                style={[
                  styles.categoryIcon,
                  { backgroundColor: `${category.color}20` },
                ]}
              >
                <Icon size={32} color={category.color} />
              </View>
              <View style={styles.categoryInfo}>
                <Text style={styles.categoryTitle}>{category.title}</Text>
                <Text style={styles.categoryDescription}>
                  {category.description}
                </Text>
              </View>
              <ChevronRight size={20} color="#6c757d" />
            </TouchableOpacity>
          );
        })}

        <View style={styles.disclaimerCard}>
          <Text style={styles.disclaimerTitle}>Important Notice</Text>
          <Text style={styles.disclaimerText}>
            The information provided in these educational modules is for general
            knowledge purposes only and is not intended as a substitute for
            professional veterinary advice. Always consult with a licensed
            veterinarian for proper diagnosis and treatment of your pets.
          </Text>
        </View>

        <View style={styles.infoSection}>
          <Text style={styles.infoTitle}>About VetAssist Biñan</Text>
          <Text style={styles.infoText}>
            VetAssist Biñan is dedicated to promoting animal welfare, improving
            veterinary communication, and providing accessible educational
            resources for the Biñan City community. Stay informed about
            vaccination schedules, microchipping events, and clinic days through
            our announcements.
          </Text>
        </View>
      </ScrollView>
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
  cardDate: { fontSize: 12, color: '#6c757d' },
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
  infoCardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2c5f2d',
    marginBottom: 8,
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
  moduleCard: {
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
});
