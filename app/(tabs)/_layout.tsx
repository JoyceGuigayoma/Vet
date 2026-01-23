import { Tabs } from 'expo-router';
import { Home, PawPrint, MapPin, Stethoscope, UserCircle } from 'lucide-react-native';
// 1. IMPORTANTE: Import mo ito para makuha ang sukat ng screen
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// Added imports for Animation
import { Platform, Animated } from 'react-native';
import { useEffect, useRef } from 'react';

// 3. Helper Component para sa Animation
// Nilagyan ko ng ': any' para mawala ang error sa TypeScript
const AnimatedTabIcon = ({ focused, icon: Icon, size, color }: any) => {
  const scaleValue = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (focused) {
      // Animation: Lumaki nang konti (Bounce)
      Animated.spring(scaleValue, {
        toValue: 1.25, // Gaano kalaki ang pag-zoom
        friction: 4,   // Bounciness control
        useNativeDriver: true,
      }).start();
    } else {
      // Animation: Bumalik sa normal
      Animated.spring(scaleValue, {
        toValue: 1,
        useNativeDriver: true,
      }).start();
    }
  }, [focused]);

  return (
    <Animated.View style={{ transform: [{ scale: scaleValue }] }}>
      <Icon size={size} color={color} />
    </Animated.View>
  );
};

export default function TabLayout() {
  // 2. Tawagin ang insets hook
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#0745a7',
        tabBarInactiveTintColor: '#6c757d',
        tabBarStyle: {
          backgroundColor: '#ffffff',
          borderTopWidth: 1,
          borderTopColor: '#dee2e6',
          
          // 👇 DITO ANG MAGIC:
          // Ang height ay magiging (Base Height 60) + (Kung ano man ang sukat ng system bar sa baba)
          height: 60 + insets.bottom, 
          
          // Ang padding sa baba ay mag-aadjust din base sa system bar
          paddingBottom: insets.bottom + 5, 
          
          paddingTop: 10,
        },
        tabBarLabelStyle: {
          fontSize: 10, 
          fontWeight: '500',
          marginBottom: 5, 
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          // Updated to use AnimatedTabIcon
          tabBarIcon: ({ size, color, focused }) => (
            <AnimatedTabIcon focused={focused} icon={Home} size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="my-pets"
        options={{
          title: 'Pets',
          // Updated to use AnimatedTabIcon
          tabBarIcon: ({ size, color, focused }) => (
            <AnimatedTabIcon focused={focused} icon={PawPrint} size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="location"
        options={{
          title: 'Nearby Vet', 
          // Updated to use AnimatedTabIcon
          tabBarIcon: ({ size, color, focused }) => (
            <AnimatedTabIcon focused={focused} icon={MapPin} size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="ai-screening"
        options={{
          title: 'AI Screening', 
          // Updated to use AnimatedTabIcon
          tabBarIcon: ({ size, color, focused }) => (
            <AnimatedTabIcon focused={focused} icon={Stethoscope} size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          // Updated to use AnimatedTabIcon
          tabBarIcon: ({ size, color, focused }) => (
            <AnimatedTabIcon focused={focused} icon={UserCircle} size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}