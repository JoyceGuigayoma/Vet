import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  ActivityIndicator,
  ScrollView,
  TouchableOpacity,
  Linking,
  StyleSheet,
  Alert,
  Dimensions,
  UIManager,
  findNodeHandle,
  Animated,
} from "react-native";
import * as Location from "expo-location";
import MapView, { Marker } from "react-native-maps";
import { Map } from "lucide-react-native";

interface VetClinic {
  id: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
}

interface LocationCoords {
  latitude: number;
  longitude: number;
}

const windowHeight = Dimensions.get("window").height;

const NearbyVetScreen: React.FC = () => {
  const [location, setLocation] = useState<LocationCoords | null>(null);
  const [vetClinics, setVetClinics] = useState<VetClinic[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedClinicId, setSelectedClinicId] = useState<string | null>(null);

  const scrollRef = useRef<ScrollView>(null);
  const cardRefs = useRef<{ [key: string]: View | null }>({});
  const scaleAnim = useRef<{ [key: string]: Animated.Value }>({}).current;

  // Initialize scale animation for each clinic
  useEffect(() => {
    vetClinics.forEach((clinic) => {
      if (!scaleAnim[clinic.id]) scaleAnim[clinic.id] = new Animated.Value(1);
    });
  }, [vetClinics]);

  // Reorder clinics when selectedClinicId changes: move selected to top
  useEffect(() => {
    if (selectedClinicId) {
      setVetClinics((prevClinics) => {
        const selected = prevClinics.find((c) => c.id === selectedClinicId);
        const others = prevClinics.filter((c) => c.id !== selectedClinicId);
        return selected ? [selected, ...others] : prevClinics;
      });
      // Scroll to top to show the selected clinic at the top
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  }, [selectedClinicId]);

  // Request location & fetch clinics
  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          Alert.alert("Permission denied", "Location access is required.");
          setLoading(false);
          return;
        }

        const loc = await Location.getCurrentPositionAsync({});
        const { latitude, longitude } = loc.coords;
        setLocation({ latitude, longitude });

        await fetchNearbyVetClinics(latitude, longitude);
      } catch (error) {
        console.error("Error getting location:", error);
        Alert.alert("Error", "Unable to get current location.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const fetchNearbyVetClinics = async (latitude: number, longitude: number) => {
    try {
      const query = `
        [out:json][timeout:25];
        (
          node["amenity"="veterinary"](around:4000,${latitude},${longitude});
          node["office"="veterinarian"](around:4000,${latitude},${longitude});
          node["healthcare"="veterinary"](around:4000,${latitude},${longitude});
          node["office"="government"]["name"~"Veterinary",i](around:4000,${latitude},${longitude});
        );
        out body;
      `;

      const endpoints = [
        "https://overpass-api.de/api/interpreter",
        "https://overpass.kumi.systems/api/interpreter",
        "https://lz4.overpass-api.de/api/interpreter",
        "https://z.overpass-api.de/api/interpreter",
      ];

      let response;
      for (const endpoint of endpoints) {
        try {
          response = await fetch(endpoint, {
            method: "POST",
            body: query,
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
          });
          if (response.ok) break;
        } catch (e) {
          console.warn(`Overpass server failed: ${endpoint}`);
        }
      }

      if (!response || !response.ok) {
        Alert.alert("Error", "All Overpass servers are currently busy. Please try again.");
        return;
      }

      const contentType = response.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        const text = await response.text();
        console.error("Unexpected response:", text);
        Alert.alert("Error", "The Overpass API returned invalid data.");
        return;
      }

      const data = await response.json();

      const clinics = data.elements.map((el: any) => ({
        id: String(el.id),
        name: el.tags.name || "Unnamed Veterinary Office",
        address:
          el.tags["addr:full"] ||
          `${el.tags["addr:street"] || ""}, ${el.tags["addr:city"] || ""}`.trim() ||
          "Address not available",
        lat: el.lat,
        lon: el.lon,
        type:
          el.tags["office"] === "government"
            ? "Public Veterinary Office"
            : "Private Veterinary Clinic",
      }));

      setVetClinics(clinics);
    } catch (error) {
      console.error("Error fetching nearby vet clinics:", error);
      Alert.alert("Error", "Failed to fetch nearby veterinary clinics.");
    }
  };

  const openMap = (lat: number, lon: number) => {
    const url = `https://www.google.com/maps?q=${lat},${lon}`;
    Linking.openURL(url);
  };

  const onMarkerPress = (clinicId: string) => {
    setSelectedClinicId(clinicId);

    // Animate the card
    Animated.sequence([
      Animated.timing(scaleAnim[clinicId], {
        toValue: 1.05,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim[clinicId], {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const onCardPress = (clinicId: string) => {
    setSelectedClinicId(clinicId);
  };

  const onMapPress = () => {
    // Deselect when tapping the map (not on a marker)
    setSelectedClinicId(null);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2c5f2d" />
        <Text style={styles.loadingText}>Fetching nearby vet clinics...</Text>
      </View>
    );
  }

  if (!location) {
    return (
      <View style={styles.centerContainer}>
        <Text>Unable to get location.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerContainer}>
        <Text style={styles.header}>Nearby Veterinary Clinics</Text>
        <Text style={styles.headerSubtitle}>
          Find trusted private & public vet care near you
        </Text>
      </View>

      {/* Map */}
      <MapView
        style={{ width: "100%", height: windowHeight / 2 }}
        initialRegion={{
          latitude: location.latitude,
          longitude: location.longitude,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        }}
        onPress={onMapPress}  // Deselect on map tap
      >
        <Marker
          coordinate={{
            latitude: location.latitude,
            longitude: location.longitude,
          }}
          title="You are here"
          pinColor="blue"
        />
        {vetClinics.map((clinic) => (
          <Marker
            key={clinic.id}
            coordinate={{ latitude: clinic.lat, longitude: clinic.lon }}
            title={clinic.name}
            description={clinic.address}
            pinColor={clinic.id === selectedClinicId ? "#ffcccc" : "red"}  // Light red when selected, red when not
            onPress={() => onMarkerPress(clinic.id)}
          />
        ))}
      </MapView>

      {/* Clinic List */}
      <ScrollView ref={scrollRef} style={styles.listContainer}>
        {vetClinics.length > 0 ? (
          vetClinics.map((clinic) => (
            <TouchableOpacity
              key={clinic.id}
              onPress={() => onCardPress(clinic.id)}  // Allow selection from list
              activeOpacity={0.8}
            >
              <Animated.View
                ref={(ref) => {
                  cardRefs.current[clinic.id] = ref as View | null;
                }}
                style={[
                  styles.card,
                  selectedClinicId === clinic.id && styles.selectedCard,  // Enhanced highlighting
                  { transform: [{ scale: scaleAnim[clinic.id] || 1 }] },
                ]}
              >
                <Text style={styles.clinicName}>{clinic.name}</Text>
                <Text style={styles.address}>{clinic.address}</Text>
                <TouchableOpacity
                  style={styles.mapButton}
                  onPress={() => openMap(clinic.lat, clinic.lon)}
                >
                  <Map color="#fff" size={16} />
                  <Text style={styles.mapButtonText}>Open in Maps</Text>
                </TouchableOpacity>
              </Animated.View>
            </TouchableOpacity>
          ))
        ) : (
          <Text style={styles.noData}>No veterinary clinics found nearby.</Text>
        )}
      </ScrollView>
    </View>
  );
};

export default NearbyVetScreen;

// =====================
// Styles
// =====================
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  headerContainer: { backgroundColor: "#2c5f2d", paddingHorizontal: 20, paddingTop: 60, paddingBottom: 20 },
  header: { fontSize: 24, fontWeight: "bold", color: "#ffffff" },
  headerSubtitle: { color: "#d0e8d0", fontSize: 14, marginTop: 4 },
  listContainer: { padding: 10, backgroundColor: "#f9f9f9" },
  card: { backgroundColor: "#fff", padding: 12, borderRadius: 12, marginBottom: 10, elevation: 2 },
  selectedCard: { backgroundColor: "#e8f5e8", borderColor: "#2c5f2d", borderWidth: 2 },  // More visible highlight
  clinicName: { fontSize: 16, fontWeight: "600", color: "#2c5f2d" },
  address: { fontSize: 14, color: "#555", marginBottom: 8 },
  mapButton: { flexDirection: "row", alignItems: "center", backgroundColor: "#2c5f2d", paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, alignSelf: "flex-start" },
  mapButtonText: { color: "#fff", marginLeft: 5 },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 10, fontSize: 16, color: "#555" },
  centerContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  noData: { textAlign: "center", color: "#666", marginTop: 10 },
});
