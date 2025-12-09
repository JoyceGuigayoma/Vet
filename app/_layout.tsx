import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFrameworkReady } from '@/hooks/useFrameworkReady';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { WifiOff, AlertTriangle } from 'lucide-react-native';
import { useNetworkMonitor } from '@/hooks/useNetworkMonitor'; 

function RootLayoutNav() {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  
  // Get network status
  const { isConnected, isSlow } = useNetworkMonitor();

  useEffect(() => {
    if (loading) return;
    if (segments === undefined) return;

    const inAuthGroup = segments[0] === 'auth';
    
    // FIX: Cast segments to string[] to avoid TS "no overlap" error
    // TypeScript thinks segments can never be empty based on your routes,
    // but at runtime (especially on initial load) it's safer to check.
    const allSegments = segments as string[];
    const isWelcomeScreen = allSegments.length === 0 || allSegments[0] === 'index';

    if (!user && !inAuthGroup && !isWelcomeScreen) {
      router.replace('/auth/sign-in');
    } else if (user && (inAuthGroup || isWelcomeScreen)) {
      router.replace('/(tabs)');
    }
  }, [user, loading, segments]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0745a7" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {/* GLOBAL ALERT BANNER - Floating on top of everything */}
      {(!isConnected || isSlow) && (
        <View style={[
            styles.alertBanner, 
            !isConnected ? styles.errorBg : styles.warningBg
        ]}>
          {!isConnected ? (
             <WifiOff size={16} color="white" />
          ) : (
             <AlertTriangle size={16} color="black" />
          )}
          
          <Text style={[
              styles.alertText,
              !isConnected ? styles.textWhite : styles.textBlack
          ]}>
            {!isConnected 
              ? "No Internet Connection" 
              : "Slow connection detected. System errors may occur."}
          </Text>
        </View>
      )}

      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen 
          name="auth" 
          options={{ 
            animation: 'fade', 
            gestureEnabled: false 
          }} 
        />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="+not-found" />
      </Stack>
    </View>
  );
}

export default function RootLayout() {
  useFrameworkReady();

  return (
    <>
      <AuthProvider>
        <RootLayoutNav />
      </AuthProvider>
      <StatusBar style="auto" />
    </>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },
  // --- Alert Styles ---
  alertBanner: {
    position: 'absolute', // Ensures it floats over the Stack
    top: 60, // Adjust this based on your StatusBar height (usually 50-60 is safe)
    zIndex: 9999, // Ensures it sits on top of all screens
    width: '90%',
    alignSelf: 'center',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 8,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  errorBg: {
    backgroundColor: '#dc3545', // Red for offline
  },
  warningBg: {
    backgroundColor: '#ffc107', // Yellow for slow
  },
  alertText: {
    fontSize: 14,
    fontWeight: '600',
  },
  textWhite: {
    color: '#fff',
  },
  textBlack: {
    color: '#000',
  }
});