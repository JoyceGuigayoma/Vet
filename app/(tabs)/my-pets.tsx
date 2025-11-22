import React, { useEffect, useState } from 'react';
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
import { auth, db } from '@/lib/firebaseConfig';
import type { Pet, VaccinationRecord } from '@/lib/firebaseConfig';
import { useAuth } from '@/contexts/AuthContext';
import { PawPrint, Plus, X, Syringe, Pencil, Trash2 } from 'lucide-react-native';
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
  deleteDoc
} from 'firebase/firestore';
import DateTimePicker from '@react-native-community/datetimepicker';


export default function MyPetsScreen() {
  const { user } = useAuth();
  const [pets, setPets] = useState<Pet[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedPet, setSelectedPet] = useState<Pet | null>(null);
  const [vaccinations, setVaccinations] = useState<VaccinationRecord[]>([]);

  // Vaccination modal state
  const [vaxModalVisible, setVaxModalVisible] = useState(false);
  const [vaxForm, setVaxForm] = useState({
    vaccine_name: '',
    date_administered: '',
    next_due_date: '',
    veterinarian: '',
  });

const [editVaxModalVisible, setEditVaxModalVisible] = useState(false);
const [editingVax, setEditingVax] = useState<VaccinationRecord | null>(null);
const [editVaxForm, setEditVaxForm] = useState({
  vaccine_name: "",
  date_administered: "",
  next_due_date: "",
  veterinarian: "",
});

   const openEditVaxModal = (vax: VaccinationRecord) => {
    setEditingVax(vax);
    setEditVaxForm({
      vaccine_name: vax.vaccine_name,
      date_administered: vax.date_administered
        ? new Date(vax.date_administered).toISOString().split("T")[0]
        : "",
      next_due_date: vax.next_due_date
        ? new Date(vax.next_due_date).toISOString().split("T")[0]
        : "",
      veterinarian: vax.veterinarian || "",
    });
    setEditVaxModalVisible(true);
  };

  const handleSaveVaxEdit = async () => {
  if (!editingVax) return;

  try {
    const vaxRef = doc(db, "vaccinations", editingVax.id);
    await updateDoc(vaxRef, {
      vaccine_name: editVaxForm.vaccine_name,
      date_administered: editVaxForm.date_administered
        ? new Date(editVaxForm.date_administered)
        : null,
      next_due_date: editVaxForm.next_due_date
        ? new Date(editVaxForm.next_due_date)
        : null,
      veterinarian: editVaxForm.veterinarian || null,
    });

    Alert.alert("Success", "Vaccination record updated!");
    setEditVaxModalVisible(false);

    // ✅ Only call if selectedPet exists
    if (selectedPet) {
      fetchVaccinations(selectedPet.id);
    }
  } catch (error: any) {
    Alert.alert("Error", error.message || "Failed to update vaccination");
  }
};



  const [showDateAdminPicker, setShowDateAdminPicker] = useState(false);
  const [showNextDuePicker, setShowNextDuePicker] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    species: '',
    breed: '',
    age: '',
    gender: 'Male' as 'Male' | 'Female',
    weight: '',
    microchip_number: '',
    notes: '',
  });

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editFormData, setEditFormData] = useState(formData);
  const [editingPet, setEditingPet] = useState<Pet | null>(null);

  const fetchPets = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const petsRef = collection(db, 'pets');
      const q = query(
        petsRef,
        where('owner_id', '==', user.uid),
        orderBy('created_at', 'desc')
      );
      const snapshot = await getDocs(q);
      const petsData = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Pet[];
      setPets(petsData);
    } catch (error) {
      console.error('Error fetching pets:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchVaccinations = async (petId: string) => {
    if (!user) return;
    try {
      const vaxRef = collection(db, 'vaccination_records');
      const q = query(
        vaxRef,
        where('pet_id', '==', petId),
        where('user_id', '==', user.uid),
        orderBy('date_administered', 'desc')
      );
      const snapshot = await getDocs(q);

      const vaxData: VaccinationRecord[] = snapshot.docs.map((doc) => {
        const data = doc.data() as any; // Firestore timestamp object

        return {
          id: doc.id,
          vaccine_name: data.vaccine_name,
          veterinarian: data.veterinarian || null,
          date_administered: data.date_administered.toDate(), // convert Timestamp to JS Date
          next_due_date: data.next_due_date ? data.next_due_date.toDate() : null,
        } as VaccinationRecord;
      });

      setVaccinations(vaxData);
    } catch (error: any) {
      console.error('Error fetching vaccinations:', error);
      Alert.alert('Error', error.message || 'Failed to fetch vaccinations');
    }
  };

  useEffect(() => {
    fetchPets();
  }, [user]);

  const handleAddPet = async () => {
    if (!formData.name || !formData.species) {
      Alert.alert('Error', 'Please fill in at least pet name and species');
      return;
    }

    try {
      await addDoc(collection(db, 'pets'), {
        owner_id: user!.uid,
        name: formData.name,
        species: formData.species,
        breed: formData.breed || null,
        age: formData.age ? parseInt(formData.age) : null,
        gender: formData.gender,
        weight: formData.weight ? parseFloat(formData.weight) : null,
        microchip_number: formData.microchip_number || null,
        notes: formData.notes || null,
        created_at: serverTimestamp(),
      });

      Alert.alert('Success', 'Pet added successfully!');
      setModalVisible(false);
      fetchPets();
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to add pet');
    }
  };

  const handleAddVaccination = async () => {
    if (!selectedPet) return;

    if (!vaxForm.vaccine_name || !vaxForm.date_administered) {
      Alert.alert(
        'Error',
        'Please fill in at least vaccine name and date administered.'
      );
      return;
    }

    try {
      await addDoc(collection(db, 'vaccination_records'), {
        pet_id: selectedPet.id,
        user_id: user!.uid,
        vaccine_name: vaxForm.vaccine_name,
        date_administered: new Date(vaxForm.date_administered),
        next_due_date: vaxForm.next_due_date
          ? new Date(vaxForm.next_due_date)
          : null,
        veterinarian: vaxForm.veterinarian || null,
        created_at: serverTimestamp(),
      });

      Alert.alert('Success', 'Vaccination record added!');
      setVaxModalVisible(false);
      fetchVaccinations(selectedPet.id);
    } catch (error: any) {
      Alert.alert(
        'Error',
        error.message || 'Failed to add vaccination record.'
      );
    }
  };

  // Function to open edit modal
const openEditModal = (pet: Pet) => {
  setEditingPet(pet);
  setEditFormData({
    name: pet.name,
    species: pet.species,
    breed: pet.breed || '',
    age: pet.age ? pet.age.toString() : '',
    gender: pet.gender || 'Male',
    weight: pet.weight ? pet.weight.toString() : '',
    microchip_number: pet.microchip_number || '',
    notes: pet.notes || '',
  });
  setEditModalVisible(true);
};

// Function to handle saving the edited pet
const handleSaveEdit = async () => {
  if (!editingPet) return;

  try {
    const petRef = doc(db, 'pets', editingPet.id);
    await updateDoc(petRef, {
      name: editFormData.name,
      species: editFormData.species,
      breed: editFormData.breed || null,
      age: editFormData.age ? parseInt(editFormData.age) : null,
      gender: editFormData.gender,
      weight: editFormData.weight ? parseFloat(editFormData.weight) : null,
      microchip_number: editFormData.microchip_number || null,
      notes: editFormData.notes || null,
    });
    Alert.alert('Success', 'Pet info updated!');
    setEditModalVisible(false);
    fetchPets();
    if (editingPet) handlePetPress(editingPet);
  } catch (error: any) {
    Alert.alert('Error', error.message || 'Failed to update pet info');
  }
};

  const resetForm = () => {
    setFormData({
      name: '',
      species: '',
      breed: '',
      age: '',
      gender: 'Male',
      weight: '',
      microchip_number: '',
      notes: '',
    });
  };

  const handlePetPress = (pet: Pet) => {
    setSelectedPet(pet);
    fetchVaccinations(pet.id);
  };

  const closePetModal = () => {
    setModalVisible(false);
    // If you want to reset when closing:
    // resetForm();
  };

  const closeVaxModal = () => {
    setVaxModalVisible(false);
    // If you want to reset when closing:
    // setVaxForm({ vaccine_name: '', date_administered: '', next_due_date: '', veterinarian: '' });
  };

  const handleDeletePet = async (pet: Pet) => {
  Alert.alert(
    "Delete Pet",
    `Are you sure you want to delete ${pet.name}?`,
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            const user = auth.currentUser;
            if (!user) throw new Error("User not authenticated");

            console.log('Pet owner:', pet.owner_id, 'Current user:', user.uid);

            // 1️⃣ Delete related vaccination records
            const vaxRef = collection(db, 'vaccination_records');
            const vaxQuery = query(vaxRef, where('pet_id', '==', pet.id));
            const vaxSnapshot = await getDocs(vaxQuery);

            // Map deletions to an array of promises
            const deleteVaccinations = vaxSnapshot.docs.map((doc) => {
              console.log('Deleting vaccination:', doc.id, 'user_id:', doc.data().user_id);
              return deleteDoc(doc.ref);
            });

            // Wait for all vaccination deletions
            await Promise.all(deleteVaccinations);

            // 2️⃣ Delete the pet
            const petRef = doc(db, 'pets', pet.id);
            await deleteDoc(petRef);

            Alert.alert("Deleted", `${pet.name} and its vaccination records have been deleted.`);
            fetchPets(); // refresh pet list

            // Close detail screen if this pet is selected
            if (selectedPet?.id === pet.id) {
              setSelectedPet(null);
            }
          } catch (error: any) {
            console.error("Delete error:", error);
            Alert.alert("Error", error.message || "Failed to delete pet");
          }
        },
      },
    ]
  );
};


  // --- Render Selected Pet Detail Screen ---
  if (selectedPet) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
  <TouchableOpacity
    onPress={() => setSelectedPet(null)}
    style={styles.backButton}
  >
    <X size={24} color="#ffffff" />
  </TouchableOpacity>

  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flex: 1 }}>
    <Text style={styles.headerTitle}>{selectedPet.name}</Text>
    <TouchableOpacity onPress={() => openEditModal(selectedPet)}>
      <Pencil size={24} color="#ffffff" />
    </TouchableOpacity>
  </View>

  <View style={{ width: 24 }} />
</View>


        <ScrollView style={styles.content}>
          <View style={styles.detailCard}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Species:</Text>
              <Text style={styles.detailValue}>{selectedPet.species}</Text>
            </View>
            {selectedPet.breed && (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Breed:</Text>
                <Text style={styles.detailValue}>{selectedPet.breed}</Text>
              </View>
            )}
            {selectedPet.age && (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Age:</Text>
                <Text style={styles.detailValue}>{selectedPet.age} years</Text>
              </View>
            )}
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Gender:</Text>
              <Text style={styles.detailValue}>
                {selectedPet.gender || 'Not specified'}
              </Text>
            </View>
            {selectedPet.weight && (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Weight:</Text>
                <Text style={styles.detailValue}>{selectedPet.weight} kg</Text>
              </View>
            )}
            {selectedPet.microchip_number && (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Microchip:</Text>
                <Text style={styles.detailValue}>{selectedPet.microchip_number}</Text>
              </View>
            )}
            {selectedPet.notes && (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Notes:</Text>
                <Text style={styles.detailValue}>{selectedPet.notes}</Text>
              </View>
            )}
          </View>

          <TouchableOpacity
            style={[styles.submitButton, { marginBottom: 20 }]}
            onPress={() => setVaxModalVisible(true)}
          >
            <Text style={styles.submitButtonText}>Add Vaccination</Text>
          </TouchableOpacity>

          <View style={styles.sectionHeader}>
            <Syringe size={20} color="#2c5f2d" />
            <Text style={styles.sectionTitle}>Vaccination History</Text>
          </View>

          {vaccinations.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No vaccination records yet</Text>
            </View>
          ) : (
            vaccinations.map((vax) => 
  <View key={vax.id} style={styles.vaccineCard}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <View>
        <Text style={styles.vaccineName}>{vax.vaccine_name}</Text>
        {vax.date_administered && 
          <Text style={styles.vaccineDate}>
            Administered: {new Date(vax.date_administered).toLocaleDateString()}
          </Text>
        }
        {vax.next_due_date && 
          <Text style={styles.vaccineDue}>
            Next due: {new Date(vax.next_due_date).toLocaleDateString()}
          </Text>
        }
        {vax.veterinarian && 
          <Text style={styles.vaccineVet}>By: {vax.veterinarian}</Text>
        }
      </View>

      <TouchableOpacity onPress={() => openEditVaxModal(vax)}>
        <Pencil size={20} color="#2c5f2d" />
      </TouchableOpacity>
    </View>
  </View>
)

            )
          }
        </ScrollView>

       {/* Edit Vaccination Modal */}
<Modal
  animationType="slide"
  transparent={true}
  visible={editVaxModalVisible}
  onRequestClose={() => setEditVaxModalVisible(false)}
>
  <View style={styles.modalContainer}>
    <View style={styles.modalContent}>
      {/* Header */}
      <View style={styles.modalHeader}>
        <Text style={styles.modalTitle}>Edit Vaccination</Text>
        <TouchableOpacity onPress={() => setEditVaxModalVisible(false)}>
          <X size={24} color="#495057" />
        </TouchableOpacity>
      </View>

      {/* Scrollable Form */}
      <ScrollView style={styles.modalForm}>
        {/* Vaccine Name */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>Vaccine Name *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., Rabies"
            value={editVaxForm.vaccine_name}
            onChangeText={(text) =>
              setEditVaxForm({ ...editVaxForm, vaccine_name: text })
            }
          />
        </View>

        {/* Date Administered */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>Date Administered *</Text>
          <TextInput
            style={styles.input}
            placeholder="YYYY-MM-DD"
            value={editVaxForm.date_administered}
            onChangeText={(text) =>
              setEditVaxForm({ ...editVaxForm, date_administered: text })
            }
          />
        </View>

        {/* Next Due Date */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>Next Due Date</Text>
          <TextInput
            style={styles.input}
            placeholder="YYYY-MM-DD"
            value={editVaxForm.next_due_date}
            onChangeText={(text) =>
              setEditVaxForm({ ...editVaxForm, next_due_date: text })
            }
          />
        </View>

        {/* Veterinarian */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>Veterinarian</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter vet name"
            value={editVaxForm.veterinarian}
            onChangeText={(text) =>
              setEditVaxForm({ ...editVaxForm, veterinarian: text })
            }
          />
        </View>

        {/* Save Button */}
        <TouchableOpacity
          style={styles.submitButton}
          onPress={handleSaveVaxEdit}
        >
          <Text style={styles.submitButtonText}>Save Changes</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  </View>
</Modal>


        {/* Edit Pet Modal */}
<Modal
  animationType="slide"
  transparent={true}
  visible={editModalVisible}
  onRequestClose={() => setEditModalVisible(false)}
>
  <View style={styles.modalContainer}>
    <View style={styles.modalContent}>
      <View style={styles.modalHeader}>
        <Text style={styles.modalTitle}>Edit Pet Info</Text>
        <TouchableOpacity onPress={() => setEditModalVisible(false)}>
          <X size={24} color="#495057" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.modalForm}>
        {/* Pet Form Fields */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>Pet Name *</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter pet name"
            value={editFormData.name}
            onChangeText={(text) =>
              setEditFormData({ ...editFormData, name: text })
            }
          />
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.label}>Species *</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter species"
            value={editFormData.species}
            onChangeText={(text) =>
              setEditFormData({ ...editFormData, species: text })
            }
          />
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.label}>Breed</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter breed"
            value={editFormData.breed}
            onChangeText={(text) =>
              setEditFormData({ ...editFormData, breed: text })
            }
          />
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.label}>Age (years)</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter age"
            keyboardType="numeric"
            value={editFormData.age}
            onChangeText={(text) =>
              setEditFormData({ ...editFormData, age: text })
            }
          />
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.label}>Gender</Text>
          <View style={styles.genderContainer}>
            {['Male', 'Female'].map((g) => (
              <TouchableOpacity
                key={g}
                style={[
                  styles.genderButton,
                  editFormData.gender === g && styles.genderButtonActive,
                ]}
                onPress={() =>
                  setEditFormData({ ...editFormData, gender: g as 'Male' | 'Female' })
                }
              >
                <Text
                  style={[
                    styles.genderText,
                    editFormData.gender === g && styles.genderTextActive,
                  ]}
                >
                  {g}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.label}>Weight (kg)</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter weight"
            keyboardType="numeric"
            value={editFormData.weight}
            onChangeText={(text) =>
              setEditFormData({ ...editFormData, weight: text })
            }
          />
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.label}>Microchip Number</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter microchip number"
            value={editFormData.microchip_number}
            onChangeText={(text) =>
              setEditFormData({ ...editFormData, microchip_number: text })
            }
          />
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.label}>Notes</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Additional notes"
            value={editFormData.notes}
            onChangeText={(text) =>
              setEditFormData({ ...editFormData, notes: text })
            }
            multiline
          />
        </View>

        <TouchableOpacity
          style={styles.submitButton}
          onPress={handleSaveEdit}
        >
          <Text style={styles.submitButtonText}>Save Changes</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  </View>
</Modal>

        {/* Vaccination Modal */}
        <Modal
          animationType="slide"
          transparent={true}
          visible={vaxModalVisible}
          onRequestClose={closeVaxModal}
        >
          <View style={styles.modalContainer}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Add Vaccination</Text>
                <TouchableOpacity onPress={closeVaxModal}>
                  <X size={24} color="#495057" />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalForm}>
                {/* Vaccine Name */}
                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Vaccine Name *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g., Rabies"
                    value={vaxForm.vaccine_name}
                    onChangeText={(text) =>
                      setVaxForm({ ...vaxForm, vaccine_name: text })
                    }
                  />
                </View>

                {/* Date Administered */}
                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Date Administered *</Text>
                  <TouchableOpacity
                    style={styles.input}
                    onPress={() => setShowDateAdminPicker(true)}
                  >
                    <Text>
                      {vaxForm.date_administered || 'Select date'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Next Due Date */}
                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Next Due Date</Text>
                  <TouchableOpacity
                    style={styles.input}
                    onPress={() => setShowNextDuePicker(true)}
                  >
                    <Text>{vaxForm.next_due_date || 'Select date'}</Text>
                  </TouchableOpacity>
                </View>

                {/* Veterinarian */}
                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Veterinarian</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Vet name"
                    value={vaxForm.veterinarian}
                    onChangeText={(text) =>
                      setVaxForm({ ...vaxForm, veterinarian: text })
                    }
                  />
                </View>

                {/* Submit Button */}
                <TouchableOpacity
                  style={styles.submitButton}
                  onPress={handleAddVaccination}
                >
                  <Text style={styles.submitButtonText}>Add Vaccination</Text>
                </TouchableOpacity>
              </ScrollView>

              {/* Date Pickers */}
              {showDateAdminPicker && (
                <DateTimePicker
                  value={
                    vaxForm.date_administered
                      ? new Date(vaxForm.date_administered)
                      : new Date()
                  }
                  mode="date"
                  display="calendar"
                  onChange={(event, selectedDate) => {
                    setShowDateAdminPicker(false);
                    if (selectedDate) {
                      setVaxForm({
                        ...vaxForm,
                        date_administered: selectedDate
                          .toISOString()
                          .split('T')[0],
                      });
                    }
                  }}
                />
              )}

              {showNextDuePicker && (
                <DateTimePicker
                  value={
                    vaxForm.next_due_date
                      ? new Date(vaxForm.next_due_date)
                      : new Date()
                  }
                  mode="date"
                  display="calendar"
                  onChange={(event, selectedDate) => {
                    setShowNextDuePicker(false);
                    if (selectedDate) {
                      setVaxForm({
                        ...vaxForm,
                        next_due_date: selectedDate
                          .toISOString()
                          .split('T')[0],
                      });
                    }
                  }}
                />
              )}
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  // --- Render Pet List Screen ---
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>My Pets</Text>
          <Text style={styles.headerSubtitle}>Manage your pet profiles</Text>
        </View>
      </View>

      <ScrollView style={styles.content}>
        {loading ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading pets...</Text>
          </View>
        ) : pets.length === 0 ? (
          <View style={styles.emptyContainer}>
            <PawPrint size={64} color="#6c757d" />
            <Text style={styles.emptyText}>No pets added yet</Text>
            <Text style={styles.emptySubtext}>
              Add your first pet to get started
            </Text>
          </View>
        ) : (
         pets.map((pet) => (
  <View key={pet.id} style={styles.petCard}>
    <TouchableOpacity
      style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}
      onPress={() => handlePetPress(pet)}
    >
      <View style={styles.petIcon}>
        <PawPrint size={32} color="#2c5f2d" />
      </View>
      <View style={styles.petInfo}>
        <Text style={styles.petName}>{pet.name}</Text>
        <Text style={styles.petDetails}>
          {pet.species} {pet.breed && `• ${pet.breed}`}
        </Text>
        {pet.age && <Text style={styles.petAge}>{pet.age} years old</Text>}
      </View>
    </TouchableOpacity>

    {/* Delete Button */}
    <TouchableOpacity
      onPress={() => handleDeletePet(pet)}
      style={{ padding: 8 }}
    >
      <Trash2 size={24} color="#dc3545" />
    </TouchableOpacity>
  </View>
)))} 

            
          
  
      </ScrollView>

      <TouchableOpacity
        style={styles.fab}
        onPress={modalVisible ? closePetModal : () => setModalVisible(true)}
      >
        <Plus size={28} color="#ffffff" />
      </TouchableOpacity>

      {/* Add Pet Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={closePetModal}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add New Pet</Text>
              <TouchableOpacity onPress={closePetModal}>
                <X size={24} color="#495057" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalForm}>
              {/* Pet Form Fields */}
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Pet Name *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter pet name"
                  value={formData.name}
                  onChangeText={(text) =>
                    setFormData({ ...formData, name: text })
                  }
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Species *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter species"
                  value={formData.species}
                  onChangeText={(text) =>
                    setFormData({ ...formData, species: text })
                  }
                />
              </View>
              {/* Breed */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>Breed</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter breed"
            value={formData.breed}
            onChangeText={(text) => setFormData({ ...formData, breed: text })}
          />
        </View>

        {/* Age */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>Age (years)</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter age"
            keyboardType="numeric"
            value={formData.age}
            onChangeText={(text) => setFormData({ ...formData, age: text })}
          />
        </View>

        {/* Gender */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>Gender</Text>
          <View style={styles.genderContainer}>
            {['Male', 'Female'].map((g) => (
              <TouchableOpacity
                key={g}
                style={[
                  styles.genderButton,
                  formData.gender === g && styles.genderButtonActive,
                ]}
                onPress={() => setFormData({ ...formData, gender: g as 'Male' | 'Female' })}
              >
                <Text
                  style={[
                    styles.genderText,
                    formData.gender === g && styles.genderTextActive,
                  ]}
                >
                  {g}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Weight */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>Weight (kg)</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter weight"
            keyboardType="numeric"
            value={formData.weight}
            onChangeText={(text) => setFormData({ ...formData, weight: text })}
          />
        </View>

        {/* Microchip Number */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>Microchip Number</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter microchip number"
            value={formData.microchip_number}
            onChangeText={(text) => setFormData({ ...formData, microchip_number: text })}
          />
        </View>

        {/* Notes */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>Notes</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Additional notes"
            value={formData.notes}
            onChangeText={(text) => setFormData({ ...formData, notes: text })}
            multiline
          />
        </View>
              <TouchableOpacity
                style={styles.submitButton}
                onPress={handleAddPet}
              >
                <Text style={styles.submitButtonText}>Add Pet</Text>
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
  content: {
    flex: 1,
    padding: 20,
  },
  loadingContainer: {
    padding: 40,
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
    marginTop: 4,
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
  petIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#e8f5e8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  petInfo: {
    flex: 1,
  },
  petName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#212529',
    marginBottom: 4,
  },
  petDetails: {
    fontSize: 14,
    color: '#495057',
    marginBottom: 2,
  },
  petAge: {
    fontSize: 13,
    color: '#6c757d',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 80,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#2c5f2d',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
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
  genderContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  genderButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#dee2e6',
    backgroundColor: '#ffffff',
    alignItems: 'center',
  },
  genderButtonActive: {
    borderColor: '#2c5f2d',
    backgroundColor: '#e8f5e8',
  },
  genderText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6c757d',
  },
  genderTextActive: {
    color: '#2c5f2d',
    fontWeight: '600',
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
  detailCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  detailRow: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f3f5',
  },
  detailLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#495057',
    width: 100,
  },
  detailValue: {
    fontSize: 14,
    color: '#212529',
    flex: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#212529',
  },
  vaccineCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  vaccineName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#212529',
    marginBottom: 4,
  },
  vaccineDate: {
    fontSize: 14,
    color: '#495057',
    marginBottom: 2,
  },
  vaccineDue: {
    fontSize: 14,
    color: '#2c5f2d',
    fontWeight: '500',
    marginBottom: 2,
  },
  vaccineVet: {
    fontSize: 13,
    color: '#6c757d',
  },
});
