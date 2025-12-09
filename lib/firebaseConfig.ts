// firebaseConfig.ts
import { initializeApp } from 'firebase/app';

// 👇 Add this line to silence the false error
// @ts-ignore
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';

import { getFirestore, Timestamp } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';
const firebaseConfig = {
  apiKey: "AIzaSyBvnr8GQOCtimaSSITMq4nednuUDK4AK4Q",
  authDomain: "vetassistapp1.firebaseapp.com",
  projectId: "vetassistapp1",
  storageBucket: "vetassistapp1.appspot.com",
  messagingSenderId: "1078297471753",
  appId: "1:1078297471753:android:d8ee03f029e835097741d8",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// ---------------------------------------------------------
// ⭐ THE FIX IS HERE
// We tell Firebase: "Don't use web storage. Use the phone's AsyncStorage."
// ---------------------------------------------------------
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(ReactNativeAsyncStorage)
});

export const db = getFirestore(app);
export const storage = getStorage(app);

export { app };

// ... (Rest of your interfaces below remain exactly the same)
export type UserRole = 'admin' | 'pet_owner';

export interface UserProfile {
  firstName: string;        
  lastName: string;         
  role: 'admin' | 'pet_owner';
  email: string;
  phone: string;           
  address: string;         
  isVerified: boolean;      
  createdAt: Timestamp;        
  updatedAt?: Timestamp;       
}
// ... (The rest of your interfaces are fine, no changes needed)

export interface Pet {
  id: string;
  owner_id: string;
  name: string;
  species: string;
  breed?: string;
  age?: number;
  date_of_birth?: string;
  gender?: 'Male' | 'Female';
  weight?: number;
  microchip_number?: string;
  photo_url?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  image_url: string;
}

export interface VaccinationRecord {
  id: string;
  pet_id: string;
  user_id: string;
  vaccine_name: string;
  date_administered: string;
  next_due_date?: string;
  veterinarian?: string;
  notes?: string;
  created_at: string;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  event_time: string;
  event_date?: string;
  event_location: string;
  published: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface ModuleSection {
  title: string;       // e.g., "Anti-Rabies Vaccination"
  content: string;     // the details/bullets
}

export interface EducationalModule {
  id: string;
  category: 'animal_health';
  title: string;       // e.g., "Animal Health Control & Management"
  sections: ModuleSection[];   // NEW: array of sections
  image_url?: string;
  video_url?: string;
  order_index: number;
  published: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface ReportedCase {
  id: string;
  reporter_id: string;
  case_type: 'stray_animal' | 'lost_pet' | 'injured_animal' | 'other';
  description: string;
  location: string;
  image_url?: string;
  status: 'pending' | 'in_progress' | 'resolved';
  admin_notes?: string;
  created_at: string;
  updated_at: string;
}

export interface AIScreeningLog {
  id: string;
  user_id: string;
  pet_id?: string; 
  input_type: 'image' | 'text';
  input_data: string;
  ai_response: string;
  created_at: string;
}




