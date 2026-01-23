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
const EXPANDED_HEADER_HEIGHT = windowHeight * 0.75; // Expanded: 75% of screen height

// =====================
// GLOBAL CACHE (PERSISTENCE)
// =====================
let CACHED_DATA = {
  clinics: [] as VetClinic[],
  userLocation: null as LocationCoords | null,
  hasFetched: false, 
};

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
    .user-marker div {
      animation: pulse 2s infinite;
    }
    @keyframes pulse {
      0% { box-shadow: 0 0 0 0 rgba(33, 150, 243, 0.7); }
      70% { box-shadow: 0 0 0 10px rgba(33, 150, 243, 0); }
      100% { box-shadow: 0 0 0 0 rgba(33, 150, 243, 0); }
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([${startLat}, ${startLon}], 14);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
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
        iconSize: [20, 20],
        iconAnchor: [10, 10]
      });
      L.marker([${userLat}, ${userLon}], {icon: userIcon, zIndexOffset: 1000}).addTo(map).bindPopup("You are here");
    }

    var clinics = ${JSON.stringify(clinics)};
    var markers = {};
    
    clinics.forEach(function(clinic) {
      var marker = L.marker([clinic.lat, clinic.lon], {icon: redIcon}).addTo(map);
      var popupContent = '<div style="text-align:center;"><b>' + clinic.name + '</b><br/><span style="font-size:12px;color:#555;">' + clinic.address + '</span></div>';
      marker.bindPopup(popupContent);
      markers[clinic.id] = marker;

      marker.on('click', function() {
        map.setView([clinic.lat, clinic.lon], 16, { animate: true });
        if(window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'markerPress', id: clinic.id }));
        }
      });
    });

    document.addEventListener("message", handleMessage);
    window.addEventListener("message", handleMessage);

    function handleMessage(event) {
      try {
        var data = JSON.parse(event.data);
        if (data.type === 'focus') {
           var lat = data.lat;
           var lon = data.lon;
           var id = data.id;
           map.setView([lat, lon], 16); 
           if(markers[id]) { markers[id].openPopup(); }
           setTimeout(function() {
              map.invalidateSize();
              map.panTo([lat, lon], { animate: true, duration: 0.5 });
           }, 500);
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
  const [userLocation, setUserLocation] = useState<LocationCoords | null>(CACHED_DATA.userLocation);
  const [vetClinics, setVetClinics] = useState<VetClinic[]>(CACHED_DATA.clinics);
  const [loading, setLoading] = useState(!CACHED_DATA.hasFetched);
  const [selectedClinicId, setSelectedClinicId] = useState<string | null>(null);
  const [permissionGranted, setPermissionGranted] = useState<boolean>(true); 
  const [isOutOfScope, setIsOutOfScope] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchVisible, setIsSearchVisible] = useState(false);

  const appState = useRef(AppState.currentState);
  const webViewRef = useRef<WebView>(null);
  const scrollRef = useRef<ScrollView>(null); 
  const searchInputRef = useRef<TextInput>(null);
  const itemsRef = useRef<{ [key: string]: number }>({});
  const scrollY = useRef(new Animated.Value(0)).current;
  const mapHeightAnim = useRef(new Animated.Value(HEADER_HEIGHT)).current;

  useEffect(() => {
    if (!CACHED_DATA.hasFetched) {
      startLocationProcess();
    }

    const subscription = AppState.addEventListener("change", nextAppState => {
      if (appState.current.match(/inactive|background/) && nextAppState === "active") {
        if (!CACHED_DATA.hasFetched) {
           checkPermissionSilent(); 
        }
      }
      appState.current = nextAppState;
    });

    return () => subscription.remove();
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

      const distance = getDistanceFromLatLonInKm(userLat, userLon, BINAN_COORDS.latitude, BINAN_COORDS.longitude);

      if (distance > MAX_DISTANCE_KM) {
        setIsOutOfScope(true);
        setUserLocation({ latitude: userLat, longitude: userLon });
        setLoading(false);
        setVetClinics([]); 
        return; 
      }

      setIsOutOfScope(false);
      const location = { latitude: userLat, longitude: userLon };
      setUserLocation(location);
      CACHED_DATA.userLocation = location;

      await fetchNearbyVetClinics(userLat, userLon);

    } catch (error) {
      Alert.alert("Error", "Unable to detect location. Please enable GPS.");
      setLoading(false);
    }
  };

  const fetchNearbyVetClinics = async (uLat: number, uLon: number) => {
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
        "https://lz4.overpass-api.de/api/interpreter"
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

      let clinics = rawData.elements.map((el: any) => ({
        id: String(el.id),
        name: el.tags.name || "Unnamed Clinic",
        address: el.tags["addr:full"] || "", 
        lat: el.lat,
        lon: el.lon,
        phone: el.tags.phone || el.tags['contact:phone'] || el.tags.mobile,
      }));

      // SORT BY DISTANCE
      clinics.sort((a: VetClinic, b: VetClinic) => {
        const distA = getDistanceFromLatLonInKm(uLat, uLon, a.lat, a.lon);
        const distB = getDistanceFromLatLonInKm(uLat, uLon, b.lat, b.lon);
        return distA - distB;
      });

      setVetClinics(clinics);
      CACHED_DATA.clinics = clinics;
      CACHED_DATA.hasFetched = true;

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
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'markerPress') {
        setSelectedClinicId(data.id);
        const yOffset = itemsRef.current[data.id];
        if (yOffset !== undefined && scrollRef.current) {
          scrollRef.current.scrollTo({ y: yOffset, animated: true });
        }
      }
    } catch (e) {}
  };

  const animateMapHeight = (toValue: number) => {
    Animated.timing(mapHeightAnim, {
      toValue,
      duration: 400, 
      useNativeDriver: false,
    }).start();
  };

  const onCardPress = (clinic: VetClinic) => {
    setSelectedClinicId(clinic.id);
    if (scrollRef.current) scrollRef.current.scrollTo({ y: 0, animated: true });
    if (webViewRef.current) {
      webViewRef.current.postMessage(JSON.stringify({
        type: 'focus', lat: clinic.lat, lon: clinic.lon, id: clinic.id
      }));
    }
    animateMapHeight(EXPANDED_HEADER_HEIGHT);
  };

  const toggleSearch = () => {
    if (!isSearchVisible) animateMapHeight(HEADER_HEIGHT);
    if (isSearchVisible) {
      setSearchQuery('');
      setIsSearchVisible(false);
      searchInputRef.current?.blur();
    } else {
      setIsSearchVisible(true);
      setTimeout(() => searchInputRef.current?.focus(), 100); 
    }
  };

  const filteredClinics = searchQuery 
    ? vetClinics.filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase()) || (c.address && c.address.toLowerCase().includes(searchQuery.toLowerCase())))
    : vetClinics;

  if (!loading && !permissionGranted && !CACHED_DATA.hasFetched) {
    return (
      <View style={styles.errorContainer}>
        <Lock size={60} color="#0745a7" />
        <Text style={styles.errorTitle}>Location Access Required</Text>
        <Text style={styles.errorText}>We need your location to show nearby clinics.</Text>
        <TouchableOpacity style={styles.retryButton} onPress={startLocationProcess}>
          <Text style={styles.retryButtonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!loading && isOutOfScope && !CACHED_DATA.hasFetched) {
    return (
      <View style={styles.errorContainer}>
        <MapPinOff size={60} color="#d9534f" />
        <Text style={styles.errorTitle}>Location Out of Scope</Text>
        <Text style={styles.errorText}>You are outside the service area (Biñan City).</Text>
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
              <TouchableOpacity onPress={toggleSearch} style={styles.searchIconRight}><X color="#ffffff" size={24} /></TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.headerTitles}>
                <Text style={styles.header}>Nearby Veterinary Clinics</Text>
                <Text style={styles.headerSubtitle}>Find trusted vets in Biñan</Text>
              </View>
              <TouchableOpacity onPress={toggleSearch} style={styles.searchIcon}><Search color="#ffffff" size={24} /></TouchableOpacity>
            </>
          )}
        </View>
      </View>

      <Animated.View style={[styles.mapContainer, { height: mapHeightAnim }]}>
        <WebView
          ref={webViewRef}
          originWhitelist={['*']}
          source={{ html: getLeafletHtml(userLocation?.latitude || null, userLocation?.longitude || null, filteredClinics)}}
          onMessage={handleWebViewMessage}
          style={{ flex: 1 }}
        />
      </Animated.View>

      <Animated.ScrollView 
        ref={scrollRef} 
        style={[styles.listContainer, { marginTop: mapHeightAnim }]} 
        contentContainerStyle={{ paddingBottom: 80, paddingTop: 10 }}
        onScrollBeginDrag={() => animateMapHeight(HEADER_HEIGHT)}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}
      >
        {filteredClinics.length === 0 ? (
           <Text style={styles.noData}>{searchQuery ? "No clinics match your search." : "No clinics found in Biñan area."}</Text>
        ) : (
          filteredClinics.map((clinic) => {
            const distance = userLocation 
              ? getDistanceFromLatLonInKm(userLocation.latitude, userLocation.longitude, clinic.lat, clinic.lon).toFixed(1) 
              : null;

            return (
              <View 
                key={clinic.id} 
                onLayout={(e) => { itemsRef.current[clinic.id] = e.nativeEvent.layout.y; }}
                style={[styles.card, selectedClinicId === clinic.id && styles.selectedCard]}
              >
                <TouchableOpacity activeOpacity={0.7} onPress={() => onCardPress(clinic)}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <Text style={[styles.clinicName, { flex: 1 }]}>{clinic.name}</Text>
                    {distance && <Text style={styles.distanceText}>{distance} km away</Text>}
                  </View>
                  {clinic.address ? <Text style={styles.clinicAddress}>{clinic.address}</Text> : null}
                </TouchableOpacity>
                <View style={styles.buttonContainer}>
                  <TouchableOpacity style={styles.mapButton} onPress={() => openMapExternal(clinic.lat, clinic.lon)}>
                    <Map color="#fff" size={16} /><Text style={styles.mapButtonText}>Open Maps</Text>
                  </TouchableOpacity>
                  {clinic.phone && (
                    <TouchableOpacity style={[styles.mapButton, styles.callButton]} onPress={() => callClinic(clinic.phone!)}>
                      <Phone color="#fff" size={16} /><Text style={styles.mapButtonText}>Call</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        )}
      </Animated.ScrollView>
    </View>
  );
};

export default NearbyVetScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f2f2f2" },
  headerContainer: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: "#0745a7", paddingTop: 60, paddingBottom: 15, paddingHorizontal: 20, zIndex: 100, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, elevation: 8 },
  headerContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitles: { flexShrink: 1, marginRight: 10 },
  header: { fontSize: 22, fontWeight: "bold", color: "#ffffff" },
  headerSubtitle: { color: "#c3cbf5ff", fontSize: 13, marginTop: 2 },
  searchIcon: { padding: 5 },
  searchIconRight: { padding: 5, marginLeft: 10 },
  searchBarWrapper: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 8, height: 40, paddingHorizontal: 10 },
  searchInput: { flex: 1, color: '#ffffff', fontSize: 16 },
  mapContainer: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: '#ddd', zIndex: 0 },
  listContainer: { flex: 1, zIndex: 10 },
  card: { backgroundColor: "#fff", padding: 15, borderRadius: 12, marginBottom: 12, marginHorizontal: 15, elevation: 3 },
  selectedCard: { backgroundColor: "#f0f4ff", borderColor: "#0745a7", borderWidth: 1.5 },
  clinicName: { fontSize: 17, fontWeight: "700", color: "#0745a7", marginBottom: 4 }, 
  distanceText: { fontSize: 12, color: '#0745a7', fontWeight: 'bold', marginLeft: 10 },
  clinicAddress: { fontSize: 13, color: "#555", marginBottom: 12 },
  buttonContainer: { flexDirection: "row", gap: 10 },
  mapButton: { flexDirection: "row", alignItems: 'center', backgroundColor: "#0745a7", paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
  callButton: { backgroundColor: "#00a300" },
  mapButtonText: { color: "#fff", marginLeft: 5, fontSize: 13, fontWeight: "600" },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 10, color: "#555" },
  noData: { textAlign: "center", marginTop: 40, color: '#777' },
  errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 30 },
  errorTitle: { fontSize: 20, fontWeight: 'bold', color: '#333', marginTop: 20, marginBottom: 10 },
  errorText: { fontSize: 16, color: '#666', textAlign: 'center', marginBottom: 30 },
  retryButton: { backgroundColor: '#0745a7', paddingVertical: 12, paddingHorizontal: 30, borderRadius: 25 },
  retryButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});