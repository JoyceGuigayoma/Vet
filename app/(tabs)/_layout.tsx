import { Tabs } from 'expo-router';
import { Home, PawPrint, MapPin, Stethoscope, UserCircle } from 'lucide-react-native';
// 1. IMPORTANTE: Import mo ito para makuha ang sukat ng screen
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Platform } from 'react-native'; // Optional: kung gusto mo ng specific style per OS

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
          tabBarIcon: ({ size, color }) => <Home size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="my-pets"
        options={{
          title: 'Pets',
          tabBarIcon: ({ size, color }) => <PawPrint size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="education"
        options={{
          title: 'Nearby Clinics', 
          tabBarIcon: ({ size, color }) => <MapPin size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="ai-screening"
        options={{
          title: 'AI Screening', 
          tabBarIcon: ({ size, color }) => <Stethoscope size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ size, color }) => <UserCircle size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}