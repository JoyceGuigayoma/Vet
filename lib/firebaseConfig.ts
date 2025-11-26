// firebaseConfig.ts
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, Timestamp } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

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

// Export Firebase services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export { app };

// Optional: types for your data
export type UserRole = 'admin' | 'pet_owner';

// firebaseConfig.ts (updated UserProfile)

export interface UserProfile {
  firstName: string;         // matches sign-up field
  lastName: string;          // matches sign-up field
  role: 'admin' | 'pet_owner';
  email: string;
  phone: string;            // optional phone number
  address: string;          // optional address
  isVerified: boolean;       // matches your Firestore field
  createdAt: Timestamp;         // ISO string or Timestamp
  updatedAt?: Timestamp;        // optional for updates
}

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
}

export interface VaccinationRecord {
  id: string;
  pet_id: string;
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
  category: 'vaccination' | 'microchipping' | 'clinic_day' | 'general';
  event_date?: string;
  image_url?: string;
  priority: 'high' | 'medium' | 'low';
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

