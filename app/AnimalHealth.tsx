import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity } from 'react-native';
import { X } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { db } from '@/lib/firebaseConfig';
import { collection, query, where, orderBy, getDocs } from 'firebase/firestore';

interface ModuleSection {
  title: string;
  content: string;
}

interface AnimalHealthModule {
  id: string;
  title: string;
  sections: ModuleSection[];
}

export default function AnimalHealthScreen() {
  const router = useRouter();
  const [module, setModule] = useState<AnimalHealthModule | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchModule = async () => {
    try {
      const q = query(
        collection(db, "educational_modules"),
        where("category", "==", "animal_health"),
        orderBy("order_index", "asc")
      );

      const snapshot = await getDocs(q);

      if (!snapshot.empty) {
        const data = snapshot.docs[0].data() as AnimalHealthModule;
        setModule({
          id: snapshot.docs[0].id,
          title: data.title,
          sections: data.sections,
        });
      }
    } catch (error) {
      console.error("Error loading module:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchModule();
  }, []);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#dc3545" />
      </View>
    );
  }

  if (!module) {
    return (
      <View style={styles.center}>
        <Text>No module found.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: '#dc3545' }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <X size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{module.title}</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.contentContainer}>
        {module.sections.map((sec, index) => (
          <View key={index} style={styles.section}>
            <Text style={styles.sectionTitle}>{sec.title}</Text>
            <Text style={styles.sectionText}>{sec.content}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },

  header: {
    height: 60,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  backButton: {
    padding: 5,
  },

  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },

  contentContainer: {
    padding: 15,
  },

  section: {
    marginBottom: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    backgroundColor: '#fafafa',
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#dc3545',
  },

  sectionText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#333',
  },

  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
