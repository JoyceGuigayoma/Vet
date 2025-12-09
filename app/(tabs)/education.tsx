import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  ActivityIndicator,
  TouchableOpacity,
  Linking,
  StyleSheet,
  Alert,
  Dimensions,
  Animated,
  TextInput,
  AppState,
  ScrollView, 
} from "react-native";
import { WebView } from "react-native-webview";
import * as Location from "expo-location";
import { Map, Phone, Search, X, MapPinOff, Lock } from "lucide-react-native";

// =====================
// CONSTANTS
// =====================
const BINAN_COORDS = {
  latitude: 14.3396,
  longitude: 121.0827
};

const MAX_DISTANCE_KM = 10; 
const windowHeight = Dimensions.get("window").height;
const HEADER_HEIGHT = windowHeight * 0.45; // Default: 45% of screen height
// ADDED: Height kapag pinalaki ang map (75% of screen)
const EXPANDED_HEADER_HEIGHT = windowHeight * 0.75; 

// =====================
// HELPER: Haversine
// =====================
const getDistanceFromLatLonInKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371; 
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const d = R * c; 
  return d;
};

const deg2rad = (deg: number) => {
  return deg * (Math.PI / 180);
};

// =====================
// INTERFACES
// =====================
interface VetClinic {
  id: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
  phone?: string;
}

interface LocationCoords {
  latitude: number;
  longitude: number;
}

// =====================
// HTML MAP GENERATOR
// =====================
const getLeafletHtml = (
  userLat: number | null, 
  userLon: number | null, 
  clinics: VetClinic[]
) => {
  const startLat = userLat || BINAN_COORDS.latitude;
  const startLon = userLon || BINAN_COORDS.longitude;

  return `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=10.0, user-scalable=yes" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    body { margin: 0; padding: 0; }
    #map { width: 100%; height: 100vh; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map', { zoomControl: false }).setView([${startLat}, ${startLon}], 14);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors'
    }).addTo(map);

    var redIcon = new L.Icon({
      iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
      shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      popupAnchor: [1, -34],
      shadowSize: [41, 41]
    });

    var hasUserLoc = ${userLat !== null && userLon !== null};
    if (hasUserLoc) {
      var userIcon = L.divIcon({
        className: 'user-marker',
        html: '<div style="background-color: #2196F3; width: 15px; height: 15px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 5px rgba(0,0,0,0.5);"></div>',
        iconSize: [20, 20]
      });
      L.marker([${userLat}, ${userLon}], {icon: userIcon}).addTo(map).bindPopup("You are here");
    }

    var clinics = ${JSON.stringify(clinics)};
    var markers = {};
    
    clinics.forEach(function(clinic) {
      var marker = L.marker([clinic.lat, clinic.lon], {icon: redIcon}).addTo(map);
      marker.bindPopup("<b>" + clinic.name + "</b>");
      markers[clinic.id] = marker;

      marker.on('click', function() {
        map.setView([clinic.lat, clinic.lon], 16, { animate: true });
        if(window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'markerPress', id: clinic.id }));
        }
      });
    });

    // LISTENER FOR REACT NATIVE MESSAGES
    document.addEventListener("message", handleMessage);
    window.addEventListener("message", handleMessage);

    function handleMessage(event) {
      try {
        var data = JSON.parse(event.data);
        if (data.type === 'focus') {
           var lat = data.lat;
           var lon = data.lon;
           var id = data.id;
           
           map.setView([lat, lon], 17, { animate: true });
           if(markers[id]) {
             markers[id].openPopup();
           }
        }
      } catch (e) {}
    }
  </script>
</body>
</html>
`;
};

// =====================
// MAIN COMPONENT
// =====================
const NearbyVetScreen: React.FC = () => {
  const [userLocation, setUserLocation] = useState<LocationCoords | null>(null);
  const [vetClinics, setVetClinics] = useState<VetClinic[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedClinicId, setSelectedClinicId] = useState<string | null>(null);

  // Status States
  const [permissionGranted, setPermissionGranted] = useState<boolean>(false);
  const [isOutOfScope, setIsOutOfScope] = useState<boolean>(false);

  // Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchVisible, setIsSearchVisible] = useState(false);

  const appState = useRef(AppState.currentState);

  // REFS
  const webViewRef = useRef<WebView>(null);
  const scrollRef = useRef<ScrollView>(null); 
  const searchInputRef = useRef<TextInput>(null);

  // === NEW REF: To store Y positions of each card ===
  const itemsRef = useRef<{ [key: string]: number }>({});
  
  // ANIMATION VALUE (Scroll)
  const scrollY = useRef(new Animated.Value(0)).current;

  // === ADDED: Animation Value para sa Map Height ===
  const mapHeightAnim = useRef(new Animated.Value(HEADER_HEIGHT)).current;

  // Initialize
  useEffect(() => {
    startLocationProcess();

    const subscription = AppState.addEventListener("change", nextAppState => {
      if (appState.current.match(/inactive|background/) && nextAppState === "active") {
        checkPermissionSilent(); 
      }
      appState.current = nextAppState;
    });

    return () => {
      subscription.remove();
    };
  }, []);

  const checkPermissionSilent = async () => {
    const { status } = await Location.getForegroundPermissionsAsync();
    if (status === 'granted') {
      startLocationProcess(); 
    }
  };

  const startLocationProcess = () => {
    setLoading(true);
    setTimeout(() => {
      checkLocationAndFetch();
    }, 1500);
  };

  const checkLocationAndFetch = async () => {
    try {
      let { status } = await Location.getForegroundPermissionsAsync();

      if (status !== "granted") {
        const result = await Location.requestForegroundPermissionsAsync();
        status = result.status;
      }
      
      if (status !== "granted") {
        setPermissionGranted(false);
        setLoading(false);
        return; 
      }

      setPermissionGranted(true);
      const loc = await Location.getCurrentPositionAsync({});
      const userLat = loc.coords.latitude;
      const userLon = loc.coords.longitude;

      // STRICT DISTANCE CHECK
      const distance = getDistanceFromLatLonInKm(
        userLat, 
        userLon, 
        BINAN_COORDS.latitude, 
        BINAN_COORDS.longitude
      );

      if (distance > MAX_DISTANCE_KM) {
        setIsOutOfScope(true);
        setUserLocation({ latitude: userLat, longitude: userLon });
        setLoading(false);
        setVetClinics([]); 
        return; 
      }

      setIsOutOfScope(false);
      setUserLocation({ latitude: userLat, longitude: userLon });
      await fetchNearbyVetClinics();

    } catch (error) {
      console.log("Error getting location:", error);
      Alert.alert("Error", "Unable to detect location. Please enable GPS.");
      setLoading(false);
    }
  };

  const fetchNearbyVetClinics = async () => {
    try {
      const latitude = BINAN_COORDS.latitude;
      const longitude = BINAN_COORDS.longitude;

      const query = `
        [out:json][timeout:25];
        (
          node["amenity"="veterinary"](around:5000,${latitude},${longitude});
          node["office"="veterinarian"](around:5000,${latitude},${longitude});
          node["healthcare"="veterinary"](around:5000,${latitude},${longitude});
        );
        out body;
      `;

      const endpoints = [
        "https://overpass-api.de/api/interpreter",
        "https://lz4.overpass-api.de/api/interpreter",
        "https://maps.mail.ru/osm/tools/overpass/api/interpreter"
      ];

      let rawData = null;

      for (const endpoint of endpoints) {
        try {
          const response = await fetch(endpoint, {
            method: "POST",
            body: query,
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
          });
          const text = await response.text();
          if (response.ok && text.trim().startsWith('{')) {
            rawData = JSON.parse(text);
            break; 
          } 
        } catch (err) {}
      }

      if (!rawData) {
        setLoading(false);
        return;
      }

      const clinics = rawData.elements.map((el: any) => ({
        id: String(el.id),
        name: el.tags.name || "Unnamed Clinic",
        address: el.tags["addr:full"] || "", 
        lat: el.lat,
        lon: el.lon,
        phone: el.tags.phone || el.tags['contact:phone'] || el.tags.mobile,
      }));

      setVetClinics(clinics);
    } catch (error) {
      Alert.alert("Error", "Could not fetch nearby clinics.");
    } finally {
      setLoading(false);
    }
  };

  const openMapExternal = (lat: number, lon: number) => {
    const url = `geo:${lat},${lon}?q=${lat},${lon}`;
    Linking.openURL(url);
  };

  const callClinic = (phoneNumber: string) => {
    Linking.openURL(`tel:${phoneNumber}`);
  };

  const handleWebViewMessage = (event: any) => {
    try {
      if (!event.nativeEvent.data) return;
      const dataString = event.nativeEvent.data;
      if (dataString.startsWith('{')) {
        const data = JSON.parse(dataString);
        
        if (data.type === 'markerPress') {
          // 1. Highlight the card
          setSelectedClinicId(data.id);
          
          // 2. Scroll to the specific card
          const yOffset = itemsRef.current[data.id];
          if (yOffset !== undefined && scrollRef.current) {
            scrollRef.current.scrollTo({ y: yOffset, animated: true });
          }
        }
      }
    } catch (e) {}
  };

  // === HELPER: ANIMATE MAP HEIGHT ===
  const animateMapHeight = (toValue: number) => {
    Animated.timing(mapHeightAnim, {
      toValue,
      duration: 400, // Smooth transition duration
      useNativeDriver: false, // Required false for layout property animation
    }).start();
  };

  // === ON CARD CLICK (Focus & Expand Logic) ===
  const onCardPress = (clinic: VetClinic) => {
    setSelectedClinicId(clinic.id);
    
    // 1. Scroll List to Top
    if (scrollRef.current) {
        scrollRef.current.scrollTo({ y: 0, animated: true });
    }

    // 2. Focus Map on Clinic
    if (webViewRef.current) {
      const message = JSON.stringify({
        type: 'focus',
        lat: clinic.lat,
        lon: clinic.lon,
        id: clinic.id
      });
      webViewRef.current.postMessage(message);
    }

    // 3. ADDED: Expand the Map to show more area
    animateMapHeight(EXPANDED_HEADER_HEIGHT);
  };

  const toggleSearch = () => {
    // If opening search, reset map to normal size so keyboard fits
    if (!isSearchVisible) {
        animateMapHeight(HEADER_HEIGHT);
    }

    if (isSearchVisible) {
      setSearchQuery('');
      setIsSearchVisible(false);
      searchInputRef.current?.blur();
    } else {
      setIsSearchVisible(true);
      setTimeout(() => searchInputRef.current?.focus(), 100); 
    }
  };

  const getFilteredClinics = () => {
    if (!searchQuery) return vetClinics;
    const lowerCaseQuery = searchQuery.toLowerCase();
    return vetClinics.filter(c => 
      c.name.toLowerCase().includes(lowerCaseQuery) || 
      (c.address && c.address.toLowerCase().includes(lowerCaseQuery))
    );
  };

  const filteredClinics = getFilteredClinics();

  // =====================
  // RENDER UI
  // =====================

  if (!loading && !permissionGranted) {
    return (
      <View style={styles.errorContainer}>
        <Lock size={60} color="#0745a7" />
        <Text style={styles.errorTitle}>Location Access Required</Text>
        <Text style={styles.errorText}>
            We need your location to show nearby clinics.
        </Text>
        <TouchableOpacity style={styles.retryButton} onPress={startLocationProcess}>
          <Text style={styles.retryButtonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!loading && isOutOfScope) {
    return (
      <View style={styles.errorContainer}>
        <MapPinOff size={60} color="#d9534f" />
        <Text style={styles.errorTitle}>Location Out of Scope</Text>
        <Text style={styles.errorText}>
          You are outside the service area (Biñan City).
        </Text>
        <TouchableOpacity style={styles.retryButton} onPress={startLocationProcess}>
          <Text style={styles.retryButtonText}>Check Location Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0745a7" />
        <Text style={styles.loadingText}>Locating Biñan vets...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* HEADER BAR */}
      <View style={styles.headerContainer}>
        <View style={styles.headerContent}>
          {isSearchVisible ? (
            <View style={styles.searchBarWrapper}>
              <TextInput
                ref={searchInputRef}
                style={styles.searchInput}
                placeholder="Search..."
                placeholderTextColor="#c3cbf5ff"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              <TouchableOpacity onPress={toggleSearch} style={styles.searchIconRight}>
                <X color="#ffffff" size={24} />
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.headerTitles}>
                <Text style={styles.header}>Nearby Veterinary Clinics</Text>
                <Text style={styles.headerSubtitle}>Find trusted vets in Biñan</Text>
              </View>
              <TouchableOpacity onPress={toggleSearch} style={styles.searchIcon}>
                <Search color="#ffffff" size={24} />
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>

      {/* MAP AREA (UPDATED: Animated View) */}
      <Animated.View style={[styles.mapContainer, { height: mapHeightAnim }]}>
        <WebView
          ref={webViewRef}
          originWhitelist={['*']}
          source={{ html: getLeafletHtml(
            userLocation ? userLocation.latitude : null, 
            userLocation ? userLocation.longitude : null, 
            filteredClinics
          )}}
          onMessage={handleWebViewMessage}
          style={{ flex: 1 }}
          javaScriptEnabled={true}
          domStorageEnabled={true}
        />
      </Animated.View>

      {/* LIST AREA (UPDATED: Animated Margin) */}
      <Animated.ScrollView 
        ref={scrollRef} 
        // UPDATED: Use dynamic marginTop based on map height
        style={[styles.listContainer, { marginTop: mapHeightAnim }]} 
        contentContainerStyle={{ paddingBottom: 80, paddingTop: 10 }}
        scrollEventThrottle={16}
        // ADDED: Shrink map back to normal when user starts dragging/scrolling the list
        onScrollBeginDrag={() => animateMapHeight(HEADER_HEIGHT)}
        onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: false } // Changed to false for non-layout animation safety (though scrollY is usually true, we mixed usage)
        )}
      >
        {filteredClinics.length === 0 ? (
           <Text style={styles.noData}>
             {searchQuery ? "No clinics match your search." : "No clinics found in Biñan area."}
           </Text>
        ) : (
          filteredClinics.map((clinic) => (
            <View 
              key={clinic.id} 
              onLayout={(event) => {
                const layout = event.nativeEvent.layout;
                itemsRef.current[clinic.id] = layout.y; 
              }}
              style={[
                styles.card,
                selectedClinicId === clinic.id && styles.selectedCard
              ]}
            >
              {/* Click Card to Focus on Map */}
              <TouchableOpacity 
                activeOpacity={0.7}
                onPress={() => onCardPress(clinic)}
              >
                <Text style={styles.clinicName}>{clinic.name}</Text>
                {clinic.address ? (
                    <Text style={styles.clinicAddress}>{clinic.address}</Text>
                ) : null}
              </TouchableOpacity>
              
              <View style={styles.buttonContainer}>
                <TouchableOpacity style={styles.mapButton} onPress={() => openMapExternal(clinic.lat, clinic.lon)}>
                  <Map color="#fff" size={16} />
                  <Text style={styles.mapButtonText}>Directions</Text>
                </TouchableOpacity>
                {clinic.phone && (
                  <TouchableOpacity style={[styles.mapButton, styles.callButton]} onPress={() => callClinic(clinic.phone!)}>
                    <Phone color="#fff" size={16} />
                    <Text style={styles.mapButtonText}>Call</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))
        )}
      </Animated.ScrollView>
    </View>
  );
};

export default NearbyVetScreen;

// =====================
// STYLES
// =====================
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f2f2f2" },
  
  // Header
  headerContainer: { 
    position: 'absolute', 
    top: 0, 
    left: 0, 
    right: 0, 
    backgroundColor: "#0745a7", 
    paddingTop: 50, 
    paddingBottom: 15, 
    paddingHorizontal: 20, 
    zIndex: 100, 
    elevation: 5
  },
  headerContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitles: { flexShrink: 1, marginRight: 10 },
  header: { fontSize: 22, fontWeight: "bold", color: "#ffffff" },
  headerSubtitle: { color: "#c3cbf5ff", fontSize: 13, marginTop: 2 },
  searchIcon: { padding: 5 },
  searchIconRight: { padding: 5, marginLeft: 10 },
  searchBarWrapper: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 8, height: 40, paddingHorizontal: 10 },
  searchInput: { flex: 1, color: '#ffffff', fontSize: 16 },

  // Map
  mapContainer: {
    position: 'absolute',
    top: 0, 
    left: 0,
    right: 0,
    // Note: Height is now handled by inline Animation style
    backgroundColor: '#ddd',
    zIndex: 0, 
  },

  // List
  listContainer: { 
    flex: 1, 
    // Note: marginTop is now handled by inline Animation style
    zIndex: 10, 
  },
  
  // Cards
  card: { 
    backgroundColor: "#fff", 
    padding: 15, 
    borderRadius: 12, 
    marginBottom: 12, 
    marginHorizontal: 15,
    elevation: 3, 
    shadowColor: "#000", 
    shadowOffset: { width: 0, height: 2 }, 
    shadowOpacity: 0.1, 
    shadowRadius: 3 
  },
  selectedCard: { 
    backgroundColor: "#f0f4ff", 
    borderColor: "#0745a7", 
    borderWidth: 1.5 
  },
  clinicName: { fontSize: 17, fontWeight: "700", color: "#0745a7", marginBottom: 4 }, 
  clinicAddress: { fontSize: 13, color: "#555", marginBottom: 12 },
  buttonContainer: { flexDirection: "row", gap: 10 },
  mapButton: { flexDirection: "row", alignItems: "center", backgroundColor: "#0745a7", paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
  callButton: { backgroundColor: "#00a300" },
  mapButtonText: { color: "#fff", marginLeft: 5, fontSize: 13, fontWeight: "600" },
  
  // Status Views
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 10, color: "#555" },
  noData: { textAlign: "center", marginTop: 40, color: '#777' },
  errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 30 },
  errorTitle: { fontSize: 20, fontWeight: 'bold', color: '#333', marginTop: 20, marginBottom: 10 },
  errorText: { fontSize: 16, color: '#666', textAlign: 'center', marginBottom: 30 },
  retryButton: { backgroundColor: '#0745a7', paddingVertical: 12, paddingHorizontal: 30, borderRadius: 25 },
  retryButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});