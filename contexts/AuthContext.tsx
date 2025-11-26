import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User, sendEmailVerification } from 'firebase/auth';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore'; // ⭐ added updateDoc
import { auth, db } from '@/lib/firebaseConfig';

// ---------------- User Profile Structure ----------------
export interface UserProfile {
  firstName: string;
  lastName: string;  
  role: 'admin' | 'pet_owner';
  email: string;
  phone: string;
  address?: string;
  created_at: string;
  updated_at: string;
  isVerified?: boolean; // ⭐ optional verification field
}

// ---------------- Context Type ----------------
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
    address: string
  ) => Promise<UserProfile | null>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
}

// Create Context
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Hook
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}

// ---------------- Provider ----------------
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetch profile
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
    if (user && user.emailVerified) {
      const profileData = await fetchProfile(user.uid);
      setProfile(profileData);
      return profileData;
    }
    return null;
  };

  // ---------------- Auth State Listener ----------------
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser && firebaseUser.emailVerified) {
        setUser(firebaseUser);
        const profileData = await fetchProfile(firebaseUser.uid);

        // ⭐ Update Firestore isVerified field if not already true
        if (profileData && !profileData.isVerified) {
          const userRef = doc(db, 'user_profiles', firebaseUser.uid);
          await updateDoc(userRef, {
            isVerified: true,
            updated_at: new Date().toISOString(),
          });
          profileData.isVerified = true;
        }

        setProfile(profileData);
      } else {
        setUser(null);
        setProfile(null);
      }

      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // ---------------- SIGN IN ----------------
  const signIn = async (email: string, password: string): Promise<UserProfile | null> => {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const firebaseUser = userCredential.user;

    // Reload user to get updated emailVerified status
    await firebaseUser.reload();

    // ❌ NOT VERIFIED — Block sign in
    if (!firebaseUser.emailVerified) {
      await sendEmailVerification(firebaseUser);
      await firebaseSignOut(auth);
      throw new Error('EMAIL_NOT_VERIFIED');
    }

    const profileData = await fetchProfile(firebaseUser.uid);

    // ⭐ Update Firestore isVerified field if not already true
    if (profileData && !profileData.isVerified) {
      const userRef = doc(db, 'user_profiles', firebaseUser.uid);
      await updateDoc(userRef, {
        isVerified: true,
        updated_at: new Date().toISOString(),
      });
      profileData.isVerified = true;
    }

    setProfile(profileData);
    return profileData;
  };

  // ---------------- SIGN UP ----------------
  const signUp = async (
    email: string,
    password: string,
    firstName: string,
    lastName: string,
    role: 'admin' | 'pet_owner',
    phoneNumber: string,
    address: string
  ): Promise<UserProfile | null> => {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const firebaseUser = userCredential.user;

    // Send verification email
    await sendEmailVerification(firebaseUser);

    // Create profile but do NOT allow login
    const profileData: UserProfile = {
      firstName: firstName,
      lastName: lastName,
      role,
      email,
      phone: phoneNumber,
      address,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      isVerified: false, // ⭐ default false
    };

    await setDoc(doc(db, 'user_profiles', firebaseUser.uid), profileData);

    // Auto-signout after signup
    await firebaseSignOut(auth);

    return profileData;
  };

  // ---------------- SIGN OUT ----------------
  const signOut = async () => {
    await firebaseSignOut(auth);
    setUser(null);
    setProfile(null);
  };

  // ---------------- Provider ----------------
  return (
    <AuthContext.Provider
      value={{ user, profile, loading, signIn, signUp, signOut, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}
