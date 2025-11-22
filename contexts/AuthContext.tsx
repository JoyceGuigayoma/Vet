import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User } from 'firebase/auth';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebaseConfig';

// ✅ Define user profile structure
export interface UserProfile {
  first_name: string;
  last_name: string;
  role: 'admin' | 'pet_owner';
  email: string;
  phone_number?: string;
  address?: string;
  created_at: string;
  updated_at: string;
}

// ✅ Context type
interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<UserProfile | null>;
  signUp: (
    email: string,
    password: string,
    firstName: string,
    lastName: string,
    role: 'admin' | 'pet_owner',
    phoneNumber: string,
    address: string // ✅ Add address parameter
  ) => Promise<UserProfile | null>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
}

// ✅ Create the context
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ✅ Hook for accessing AuthContext
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}

// ✅ Auth Provider component
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetch user profile from Firestore
  const fetchProfile = async (uid: string): Promise<UserProfile | null> => {
    try {
      const docRef = doc(db, 'user_profiles', uid);
      const docSnap = await getDoc(docRef);
      return docSnap.exists() ? (docSnap.data() as UserProfile) : null;
    } catch (error) {
      console.error('Error fetching profile:', error);
      return null;
    }
  };

  // Refresh profile
  const refreshProfile = async (): Promise<UserProfile | null> => {
    if (user) {
      const profileData = await fetchProfile(user.uid);
      setProfile(profileData);
      return profileData;
    }
    return null;
  };

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        const profileData = await fetchProfile(firebaseUser.uid);
        setProfile(profileData);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // ✅ Sign In
  const signIn = async (email: string, password: string): Promise<UserProfile | null> => {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const firebaseUser = userCredential.user;
    const profileData = await fetchProfile(firebaseUser.uid);
    setProfile(profileData);
    return profileData;
  };

  // ✅ Sign Up (with firstName, lastName, role, phone, address)
  const signUp = async (
    email: string,
    password: string,
    firstName: string,
    lastName: string,
    role: 'admin' | 'pet_owner',
    phoneNumber: string,
    address: string // ✅ Address parameter
  ): Promise<UserProfile | null> => {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const firebaseUser = userCredential.user;

    const profileData: UserProfile = {
      first_name: firstName,
      last_name: lastName,
      role,
      email,
      phone_number: phoneNumber,
      address, // ✅ Save address
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // Save to Firestore
    await setDoc(doc(db, 'user_profiles', firebaseUser.uid), profileData);
    setProfile(profileData);
    return profileData;
  };

  // ✅ Sign Out
  const signOut = async () => {
    await firebaseSignOut(auth);
    setUser(null);
    setProfile(null);
  };

  // ✅ Provide context values
  return (
    <AuthContext.Provider
      value={{ user, profile, loading, signIn, signUp, signOut, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}
