import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { View, ActivityIndicator } from 'react-native'; // Added for Loading Spinner
import { User, sendEmailVerification } from 'firebase/auth';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore'; 
import { auth, db } from '@/lib/firebaseConfig';

// ⭐ IMPORT YOUR NEW STORAGE HELPERS HERE
// Make sure this path points to where you put authStorage.js
import { getToken, removeToken, saveToken, checkAndClearIfReinstalled } from './authStorage'; 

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
  isVerified?: boolean; 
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

  // ---------------- Auth State Listener + AUTO LOGIN LOGIC ----------------
  useEffect(() => {
    const initializeAuth = async () => {
      try {
        // ⭐ 1. Check if app was reinstalled (Wipe data if true)
        await checkAndClearIfReinstalled();

        // ⭐ 2. Check SecureStore for a saved token (Optional optimization)
        // Note: onAuthStateChanged usually handles persistence automatically, 
        // but checking this helps syncing with your "Fresh Install" logic.
        const storedToken = await getToken();
        if (!storedToken) {
           // If no token in secure store, we might want to ensure firebase is signed out
           // typically firebase handles this, but good for safety.
        }

        // ⭐ 3. Start Firebase Listener
        const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
          if (firebaseUser && firebaseUser.emailVerified) {
            
            // Re-save token just to be sure it's in SecureStore
            await saveToken(firebaseUser.uid); 
            
            setUser(firebaseUser);
            const profileData = await fetchProfile(firebaseUser.uid);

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
            // No user or not verified
            setUser(null);
            setProfile(null);
            // Ensure token is removed if firebase says we are logged out
            await removeToken(); 
          }
          
          setLoading(false);
        });

        return unsubscribe;

      } catch (e) {
        console.error("Auth Initialization Error:", e);
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);

  // ---------------- SIGN IN ----------------
  const signIn = async (email: string, password: string): Promise<UserProfile | null> => {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const firebaseUser = userCredential.user;

    await firebaseUser.reload();

    if (!firebaseUser.emailVerified) {
      await sendEmailVerification(firebaseUser);
      await firebaseSignOut(auth);
      throw new Error('EMAIL_NOT_VERIFIED');
    }

    // ⭐ SAVE TOKEN ON LOGIN
    await saveToken(firebaseUser.uid); 

    const profileData = await fetchProfile(firebaseUser.uid);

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

    await sendEmailVerification(firebaseUser);

    const profileData: UserProfile = {
      firstName: firstName,
      lastName: lastName,
      role,
      email,
      phone: phoneNumber,
      address,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      isVerified: false, 
    };

    await setDoc(doc(db, 'user_profiles', firebaseUser.uid), profileData);

    await firebaseSignOut(auth);
    // ⭐ Ensure no token is stored for unverified signup
    await removeToken();

    return profileData;
  };

  // ---------------- SIGN OUT ----------------
  const signOut = async () => {
    // ⭐ REMOVE TOKEN ON LOGOUT
    await removeToken(); 
    await firebaseSignOut(auth);
    setUser(null);
    setProfile(null);
  };

  // ---------------- Loading Spinner ----------------
  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#0000ff" />
      </View>
    );
  }

  // ---------------- Provider ----------------
  return (
    <AuthContext.Provider
      value={{ user, profile, loading, signIn, signUp, signOut, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}