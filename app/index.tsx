import React, { useRef } from 'react';
import { 
  View, Text, StyleSheet, TouchableOpacity, ImageBackground, Image, Dimensions, Animated, Easing
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

const { width, height } = Dimensions.get('window');

// 💡 LOCAL ASSET IMPORT
// Tiyaking ang path na ito ay tama base sa location ng iyong file: assets/images/VetAssistLogo.png
const VET_ASSIST_LOGO = require('../assets/images/VetAssistLogo.png'); 

export default function WelcomeScreen() {
  const router = useRouter();
  const scaleValue = useRef(new Animated.Value(1)).current;

  const handleGetStarted = () => {
    Animated.sequence([
      Animated.timing(scaleValue, { toValue: 0.95, duration: 100, useNativeDriver: true, easing: Easing.linear }),
      Animated.timing(scaleValue, { toValue: 1, duration: 100, useNativeDriver: true, easing: Easing.linear })
    ]).start(() => {
      router.push('/auth/sign-in');
    });
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      <ImageBackground
        source={{ uri: 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?q=80&w=2069&auto=format&fit=crop' }}
        style={styles.backgroundImage}
        resizeMode="cover"
      >
        <View style={styles.overlay}>

          {/* 🔥 TOP SECTION: Logo at Pangalan */}
          <View style={styles.logoContainer}>
            
            {/* WRAPPER VIEW: Ang Frame ng Bilog */}
            <View style={styles.logoWrapper}>
              <Image
                // ✅ LOCAL ASSET SOURCE
                source={VET_ASSIST_LOGO} 
                resizeMode="cover" 
                // ZOOM LEVEL: 1.6 (Ito ang magtatanggal ng puti sa gilid)
                style={styles.logoImage}
              />
            </View>

            <Text style={styles.appName}>VetAssist Biñan</Text>
            <Text style={styles.tagline}>Veterinary & Pet Care Education</Text>
          </View>

          {/* 🔥 BOTTOM SECTION: Button */}
          <View style={styles.bottomContainer}>
            <Text style={styles.welcomeText}>
              Caring for your pets made easier with just a few clicks.
            </Text>

            <TouchableOpacity 
              activeOpacity={1} 
              onPress={handleGetStarted}
              style={{ width: '100%' }}
            >
              <Animated.View style={[styles.button, { transform: [{ scale: scaleValue }] }]}>
                <Text style={styles.buttonText}>Get Started</Text>
              </Animated.View>
            </TouchableOpacity>
          </View>

        </View>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backgroundImage: { flex: 1, width: '100%', height: '100%' },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'space-between',
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  logoContainer: {
    alignItems: 'center',
    marginTop: 40,
  },
  // FRAME STYLE
  logoWrapper: {
    width: 160, 
    height: 160,
    borderRadius: 80, 
    borderWidth: 2, 
    borderColor: '#fff',
    overflow: 'hidden', 
    marginBottom: 16,
    backgroundColor: '#0745a7', 
    alignItems: 'center',
    justifyContent: 'center',
  },
  // IMAGE STYLE
  logoImage: {
    width: '100%',
    height: '100%',
    // DITO TAYO NAG-ADJUST: 1.6 para mawala ang white borders
    transform: [{ scale: 1.4 }], 
  },
  appName: {
    fontSize: 36,
    fontFamily: 'serif',
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 8,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 10,
  },
  tagline: {
    fontSize: 16,
    color: '#e0e0e0',
    textAlign: 'center',
    fontWeight: '500',
  },
  bottomContainer: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 20,
  },
  welcomeText: {
    fontSize: 18,
    color: '#f8f9fa',
    textAlign: 'center',
    marginBottom: 30,
    lineHeight: 26,
    fontStyle: 'italic',
    paddingHorizontal: 10,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 5,
  },
  button: {
    backgroundColor: '#0745a7',
    width: '100%',
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
});