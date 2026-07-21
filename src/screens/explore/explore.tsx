import React, { useRef, useState, useEffect } from 'react';
import {
  View,
  Alert,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Modal,
  ImageSourcePropType
} from 'react-native';
import { WebView } from 'react-native-webview';
import Geolocation from '@react-native-community/geolocation';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';

import SmartDestinationInput from '../../components/SmartDestinationInput';
import CustomModal from '../../components/CustomModal';
import CustomButton from '../../components/CustomButton';
import { SearchResult } from '../../types/types';
import { getCountryFromCoordinates } from '../../utils/getCountryFromCoordinates';
import Colours from '../../constants/colours';
import { 
  getBestTimeToVisit, 
  getEnhancedDestinationData, 
  getFallbackTravelData 
} from '../../services/globeDataService';
import { db, auth } from '../../services/firebase';
import { fetchDestinationImage } from '../../services/imageService';
import { fetchSafetyInfo, SafetyInfo  } from '../../services/fetchSafetyInfo';


interface EnhancedDestination {
  id: string;
  lat: number;
  lng: number;
  name: string;
  country?: string;
  countryCode?: string;
  kind: 'city' | 'country'; 
  imageUrl?: ImageSourcePropType;
  safetyInfo?: SafetyInfo;
  description?: string;
  bestTimeToVisit?: string;
  averageCost?: string;
  topAttractions?: string[];
  communities?: string[];
  isSaved?: boolean;
  savedAt?: string;
}

const findDestinationByCoordinates = (destinations: EnhancedDestination[], lat: number, lng: number, tolerance = 0.001) => {
  return destinations.find(dest => 
    Math.abs(dest.lat - lat) < tolerance && 
    Math.abs(dest.lng - lng) < tolerance
  );
};

const Explore: React.FC = () => {
  const webviewRef = useRef<any>(null);
  const [searchText, setSearchText] = useState('');
  const [selectedDestination, setSelectedDestination] = useState<EnhancedDestination | null>(null);
  const [destModalVisible, setDestModalVisible] = useState(false);
  const [miscModalData, setMiscModalData] = useState<{
                                                      visible: boolean;
                                                      title?: string;
                                                      message?: string;
                                                    }>({ visible: false });
    
  const [isWebViewReady, setWebViewReady] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [savedDestinations, setSavedDestinations] = useState<EnhancedDestination[]>([]);
  const [showSavedList, setShowSavedList] = useState(false);
  const [processingMarkers, setProcessingMarkers] = useState<Set<string>>(new Set());
  const [safety, setSafety] = useState<SafetyInfo | undefined>(undefined);

  // Load saved destinations on focus
  useFocusEffect(
    React.useCallback(() => {
      loadSavedDestinations();
    }, [])
  );

const loadSavedDestinations = async () => {
  try {
    const currentUser = auth().currentUser;
    if (!currentUser) {
      console.log('No authenticated user');
      setSavedDestinations([]);
      return;
    }

    const userDestinationsRef = db.collection('savedPins').doc(currentUser.uid);
    const doc = await userDestinationsRef.get();
    
    if (doc.exists()) {
      const data = doc.data();
      const destinations = (data?.destinations || []).map((d: any) => ({
        ...d,
        isSaved: true,
      }));

      setSavedDestinations(destinations);
      console.log(`Loaded ${destinations.length} saved destinations:`, destinations.map((d: EnhancedDestination) => d.name));
      
      // Debug: Log coordinate info 
      destinations.forEach((dest: any, index: number) => {
        console.log(`Destination ${index}: ${dest.name} at (${dest.lat}, ${dest.lng})`);
      });
    } else {
      setSavedDestinations([]);
      console.log('No saved destinations found');
    }
  } catch (error) {
    console.error('Error loading saved destinations:', error);
    setSavedDestinations([]);
  }
};

useEffect(() => {
  console.log('State updated:');
  console.log('  - savedDestinations:', savedDestinations.length, 'items');
  console.log('  - selectedDestination:', selectedDestination?.name || 'none');
  console.log('  - modalVisible:', destModalVisible);
}, [savedDestinations, selectedDestination, destModalVisible]);

  const savedDestinationsList = (destination: EnhancedDestination) => {
    setSelectedDestination(destination);
    setDestModalVisible(true);
    setShowSavedList(false);
  };

  const renderSavedDestinationsList = () => {
  if (!showSavedList) return null;

  return (
    <View style={styles.savedListContainer}>
      <View style={styles.savedListHeader}>
        <Text style={styles.savedListTitle}>My Saved Destinations</Text>
        <TouchableOpacity 
          onPress={() => setShowSavedList(false)}
          style={styles.savedListCloseButton}
        >
          <Ionicons name="close" size={20} color="#fff" />
        </TouchableOpacity>
      </View>
      
      <ScrollView style={styles.savedListScroll} showsVerticalScrollIndicator={true}>
        {savedDestinations.length === 0 ? (
          <View style={styles.savedListEmpty}>
            <Ionicons name="bookmark-outline" size={32} color="#666" />
            <Text style={styles.savedListEmptyText}>No saved destinations yet</Text>
            <Text style={styles.savedListEmptySubtext}>
              Tap locations on the globe to save them
            </Text>
          </View>
        ) : (
          savedDestinations.map((destination, index) => (
            <TouchableOpacity
              key={destination.id || index}
              style={styles.savedListItem}
              onPress={() => savedDestinationsList(destination)}
            >
              <TouchableOpacity
                onPress={async () => {
                  try {
                    await removeDestinationFromFirebase(destination.id);
                    loadSavedDestinations(); 
                  } catch (err) {
                    console.error('Failed to delete destination:', err);
                  }
                }}
                style={styles.trashIcon}
              >
                <Ionicons name="trash" size={25} color="#c71b1bff" />
              </TouchableOpacity>

              <View style={styles.savedListItemContent}>
                <View style={styles.savedListItemHeader}>
                  <Text style={styles.savedListItemName}>
                    {destination.name}
                  </Text>
                </View>
                
                {destination.savedAt && (
                  <Text style={styles.savedListItemDate}>
                    Saved {new Date(destination.savedAt).toLocaleDateString('en-GB')}
                  </Text>
                )}
              </View>
              
              <Ionicons name="chevron-forward" size={16} color="#666" />
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </View>
  );
};

  // Send saved destinations to WebView when ready
  useEffect(() => {
    if (isWebViewReady && savedDestinations.length > 0) {
      webviewRef.current?.injectJavaScript(`
        window.loadSavedMarkers(${JSON.stringify(savedDestinations)});
        true;
      `);
    }
  }, [isWebViewReady, savedDestinations]);

  const handleMessage = async (event: any) => {
  try {
    const data = JSON.parse(event.nativeEvent.data);
    console.log("WebView message:", data.type, data);

    switch (data.type) {
      case 'ready':
        console.log('WebView ready');
        setWebViewReady(true);
        break;

      case 'globe_click':
        console.log('Globe clicked at:', data.lat, data.lng);
        await handleGlobeClick(data.lat, data.lng);
        break;

      case 'marker_click':
        console.log('Marker clicked:', data);
        await handleMarkerClick(data);
        break;

      case 'preview_marker_added':
        console.log('Preview marker added');
        break;

      default:
        console.log('Unknown message type:', data.type);
    }
  } catch (err) {
    console.warn('WebView message parse error:', err);
  }
};

const handleGlobeClick = async (lat: number, lng: number) => {
  if (!isWebViewReady) return;

  const clickKey = `${lat}-${lng}`;
  if (processingMarkers.has(clickKey)) {
    console.log('Location already being processed');
    return;
  }

  console.log('Globe clicked at:', lat, lng);

  // Check if there's already a saved destination very close to this location
  const existingDestination = findDestinationByCoordinates(savedDestinations, lat, lng, 0.01);

  if (existingDestination) {
    console.log('Found nearby saved destination:', existingDestination.name);
    setSelectedDestination(existingDestination);
    setDestModalVisible(true);
    
    // Add a temporary preview marker to show the click location
    webviewRef.current?.injectJavaScript(`
      window.addPreviewMarker(${lat}, ${lng}, "${existingDestination.name}", "${existingDestination.kind}");
      true;
    `);
    return;
  }

  // Only fetch new data if this is genuinely a new location
  setProcessingMarkers(prev => new Set([...prev, clickKey]));
  setIsLoading(true);
  
  try {
    console.log('Fetching data for new location...');
    
    const country = await getCountryFromCoordinates(lat, lng);
    const locationName = country?.name || `${lat.toFixed(2)}, ${lng.toFixed(2)}`;
    
    console.log (locationName, '= locationName', country, '= country' )
    
    // Add preview marker immediately
    webviewRef.current?.injectJavaScript(`
      window.addPreviewMarker(${lat}, ${lng}, "${locationName}", "${country?.name ? 'country' : 'city'}");
      true;
    `);

    const imageUrl = await fetchDestinationImage(country?.name);
    const safety = await fetchSafetyInfo(locationName);

    const destination: EnhancedDestination = {
      id: `${lat}-${lng}-${Date.now()}`,
      lat,
      lng,
      name: locationName,
      country: country?.name || '',
      countryCode: country?.code || '',
      kind: country?.name ? 'country' : 'city',
      imageUrl: imageUrl,
      safetyInfo: safety,
      isSaved: false
    };

    // Try AI enrichment
    try {
      if (country?.name) {
        console.log(country.name)
        const enriched = await getEnhancedDestinationData(locationName, country.name);
        Object.assign(destination, enriched);
        console.log(locationName, country.name)
        console.log('AI enrichment successful');
      }
    } catch (error) {
      console.log('AI enrichment failed, using fallback');
      const fallback = getFallbackTravelData(locationName, country?.code || '');
      Object.assign(destination, fallback);
    }

    setSelectedDestination(destination);
    setDestModalVisible(true);
  } catch (error) {
    console.error('Error handling globe click:', error);
    webviewRef.current?.injectJavaScript(`window.clearPreviewMarker(); true;`);
  } finally {
    setIsLoading(false);
    setTimeout(() => {
      setProcessingMarkers(prev => {
        const newSet = new Set(prev);
        newSet.delete(clickKey);
        return newSet;
      });
    }, 500);
  }
};

const handleMarkerClick = async (markerData: any) => {
  try {
    const markerKey = `${markerData.lat}-${markerData.lng}`;
    
    // Prevent multiple simultaneous clicks on the same marker
    if (processingMarkers.has(markerKey)) {
      console.log('Marker already being processed');
      return;
    }

    setProcessingMarkers(prev => new Set([...prev, markerKey]));

    console.log('Processing marker click:', markerData);
    console.log('Current saved destinations:', savedDestinations.length);

    // Check by exact coordinate match
    let savedDestination = findDestinationByCoordinates(savedDestinations, markerData.lat, markerData.lng, 0.001);
    
    if (!savedDestination) {
      // Check by name match (case insensitive)
      savedDestination = savedDestinations.find(dest => 
        dest.name.toLowerCase().trim() === markerData.name.toLowerCase().trim()
      );
    }

    if (!savedDestination && markerData.isPreview) {
      // For preview markers, check if it matches current selected destination
      if (selectedDestination && 
          Math.abs(selectedDestination.lat - markerData.lat) < 0.001 && 
          Math.abs(selectedDestination.lng - markerData.lng) < 0.001) {
        console.log('Preview marker matches current selection');
        setDestModalVisible(true);
        return;
      }
    }

    if (savedDestination) {
      console.log('Found saved destination, no API call needed:', savedDestination.name);
      setSelectedDestination({
        ...savedDestination,
        isSaved: true 
      });
      setDestModalVisible(true);
    } else {
      console.log('No saved destination found, creating new one');
      console.log('Available saved destinations:', savedDestinations.map(d => ({name: d.name, lat: d.lat, lng: d.lng})));
      
      // for genuinely new markers or data corruption
      // Create a minimal destination without API calls
      const destination: EnhancedDestination = {
        id: markerData.id || markerKey,
        lat: markerData.lat,
        lng: markerData.lng,
        name: markerData.name || `Location (${markerData.lat.toFixed(2)}, ${markerData.lng.toFixed(2)})`,
        country: markerData.country || '',
        countryCode: markerData.countryCode || '',
        kind: markerData.kind || 'city',
        imageUrl: markerData.imageUrl ,
        safetyInfo: safety,
        isSaved: false,
        description: "Location details not available offline"
      };

      setSelectedDestination(destination);
      setDestModalVisible(true);
    }
  } catch (err) {
    console.error('Error handling marker click:', err);
  } finally {
    // Clean up processing flag after a short delay
    setTimeout(() => {
      setProcessingMarkers(prev => {
        const newSet = new Set(prev);
        newSet.delete(`${markerData.lat}-${markerData.lng}`);
        return newSet;
      });
    }, 500);
  }
};

const handleDestinationSelect = async (result: SearchResult) => {
  if (!isWebViewReady) {
    console.warn('WebView not ready yet');
    return;
  }

  console.log('Destination selected from search:', result);

  //Check if this destination is already saved
  const existing = savedDestinations.find(
    d => d.name.toLowerCase() === result.label.toLowerCase() ||
         (Math.abs(d.lat - result.lat) < 0.001 && Math.abs(d.lng - result.lng) < 0.001)
  );

  if (existing) {
    console.log('Destination already saved, showing existing');
    setSelectedDestination(existing);
    setDestModalVisible(true);
    
    // Still add preview marker to show location on globe
    webviewRef.current?.injectJavaScript(`
      window.addPreviewMarker(${result.lat}, ${result.lng}, "${result.label}", "${result.kind}");
      true;
    `);
    return;
  }

  setIsLoading(true);

  try {
    // Add preview marker
    webviewRef.current?.injectJavaScript(`
      window.addPreviewMarker(${result.lat}, ${result.lng}, "${result.label}", "${result.kind}");
      true;
    `);

    const imageUrl = await fetchDestinationImage(result.label);
    const safety = await fetchSafetyInfo(result.label);

    // Create enhanced destination
    const destination: EnhancedDestination = {
      id: result.id || `${result.lat}-${result.lng}-search`,
      lat: result.lat,
      lng: result.lng,
      name: result.label,
      country: result.countryCode || '',
      countryCode: result.countryCode || '',
      kind: result.kind,
      imageUrl: imageUrl,
      safetyInfo: safety,
      savedAt: result.savedAt
    };

    console.log('Enriching search result with AI data...');

    // Enrich with AI data
    try {
      const enriched = await getEnhancedDestinationData(result.label, result.countryCode || '');
      Object.assign(destination, enriched);
      console.log('AI enrichment successful for search result');
    } catch (error) {
      console.log('AI enrichment failed for search result, using fallback');
      const fallback = getFallbackTravelData(result.label, result.countryCode || '');
      Object.assign(destination, fallback);
    }

    setSelectedDestination(destination);
    setDestModalVisible(true);
  } catch (error) {
    console.error('Error handling destination select:', error);
  } finally {
    setIsLoading(false);
  }
};

const handleSaveDestination = async (destination: EnhancedDestination) => {
  try {
    const currentUser = auth().currentUser;
    if (!currentUser) throw new Error('No authenticated user');

    if (typeof destination.lat !== 'number' || typeof destination.lng !== 'number') {
      throw new Error('Destination has no coordinates');
    }

    const savedPinsRef = db.collection('savedPins').doc(currentUser.uid);
    const doc = await savedPinsRef.get();
    const currentDestinations = doc.exists() ? (doc.data()?.destinations || []) : [];

    // Stable ID
    const newId = `${destination.name}-${destination.country || ''}`.toLowerCase().replace(/\s+/g, '-');

    // Duplicate check
    const exists = currentDestinations.some(
      (dest: any) =>
        dest.id === newId || 
        (dest.name?.toLowerCase() === destination.name.toLowerCase() &&
        dest.country === destination.country)
    );
      if (exists) {
        Alert.alert('Destination already saved!');
      return;
    }

    const sanitizeForFirestore = (obj: Record<string, any>) =>
      Object.fromEntries(Object.entries(obj).filter(([_, v]) => v !== undefined));

    const destinationToSave = sanitizeForFirestore({
      id: newId,
      lat: destination.lat,
      lng: destination.lng,
      name: destination.name,
      country: destination.country || null,
      imageUrl: destination.imageUrl || null,
     safetyInfo: destination.safetyInfo ?? undefined,
      description: destination.description || null,
      bestTimeToVisit: destination.bestTimeToVisit || null,
      averageCost: destination.averageCost || null,
      topAttractions: destination.topAttractions || [],
      communities: destination.communities || [],
      savedAt: new Date().toISOString(),
      isSaved: true,
      kind: destination.kind || 'city', 
    });


    const updatedDestinations = [...currentDestinations, destinationToSave];

    await savedPinsRef.set(
      {
        destinations: updatedDestinations,
        lastUpdated: new Date().toISOString(),
      },
      { merge: true }
    );

    return destinationToSave;
  } catch (error) {
    console.error('Error saving destination:', error);
    throw error;
  }
};

  const removeDestinationFromFirebase = async (destinationId: string) => {
    try {
      const currentUser = auth().currentUser;
      if (!currentUser) throw new Error('No authenticated user');

      const userDestinationsRef = db
        .collection('savedPins')
        .doc(currentUser.uid);

      const doc = await userDestinationsRef.get();
      if (!doc.exists) return;

      const currentDestinations = doc.data()?.destinations || [];
      const filteredDestinations = currentDestinations.filter(
        (dest: any) => dest.id !== destinationId
      );

      await userDestinationsRef.set({
        destinations: filteredDestinations,
        lastUpdated: new Date().toISOString()
      }, { merge: true });

      return filteredDestinations;
    } catch (error) {
      console.error('Error removing destination:', error);
      throw error;
    }
  };

  const handleCloseModal = () => {
    // Clear preview marker if not saving
    if (selectedDestination && !selectedDestination.isSaved) {
      webviewRef.current?.injectJavaScript(`
        window.clearPreviewMarker();
        true;
      `);
    }
    
    setDestModalVisible(false);
    setSelectedDestination(null);
  };

  const handleFlyToMyLocation = () => {
    if (!isWebViewReady) return;

    Geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        await handleGlobeClick(latitude, longitude);
      },
      (err) => console.error('Error getting location:', err),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 30000 }
    );
  };

  const renderDestinationModal = () => {
    if (!selectedDestination) return null;

    return (
      <Modal visible={destModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Header */}
              <View style={styles.modalHeader}>
                <TouchableOpacity onPress={handleCloseModal} style={styles.closeButton}>
                  <Ionicons name="close" size={24} color={Colours.accent} />
                </TouchableOpacity>
              </View>

              {/* Image */}
              <View style={styles.imageContainer}>
                <Image
                  source={selectedDestination.imageUrl}
                  style={styles.destinationImage}
                  resizeMode="cover"
                />
                <View style={styles.imageOverlay}>
                  <Text style={styles.destinationTitle}>{selectedDestination.name}</Text>
                </View>
              </View>

              {/* {Safety Info} */}
                <View style={[
                    styles.riskBadge,
                    { backgroundColor:selectedDestination.safetyInfo?.colour ?? "gray",
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between"
                    }
                  ]}>
                    <Text style={styles.riskText}>
                       {selectedDestination.safetyInfo?.advisoryLevel ?? 'Unknown'}
                    </Text>
                    <TouchableOpacity 
                      onPress={() => setMiscModalData({
                        visible: true,
                        title: "Information",
                        message: "Information from the FDCO (gov.uk). For more detail, visit the Safety Insights screen"
                        })
                      }
                    >
                      
                     <Ionicons name="information-circle" size={23} color="#fff" />
                    </TouchableOpacity>
                </View>

              {/* Description */}
              <View style={styles.section}>
                <Text style={styles.description}>
                  {selectedDestination.description || "Discover this amazing destination!"}
                </Text>
              </View>

              {/* Info Grid */}
              <View style={styles.infoGrid}>
                <View style={styles.infoCard}>
                  <Ionicons name="calendar-outline" size={20} color={Colours.accent} />
                  <Text style={styles.infoLabel}>Best Time</Text>
                  <Text style={styles.infoValue}>
                    {selectedDestination.bestTimeToVisit || "Year-round"}
                  </Text>
                </View>

                <View style={styles.infoCard}>
                  <Ionicons name="wallet-outline" size={20} color={Colours.accent} />
                  <Text style={styles.infoLabel}>Average Cost</Text>
                  <Text style={styles.infoValue}>
                    {selectedDestination.averageCost || "£50-100/day"}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setMiscModalData({
                      visible: true,
                      title: "Average Cost",
                      message:
                        "Average Cost represents the daily expenditure of a solo traveler while in the destination. Displayed as GBP."
                    })
                    }
                    style={styles.infoButton}
                  >
                    <Ionicons name="information-circle-outline" size={20} color={Colours.accent} />
                  </TouchableOpacity>
                </View>
              </View>

              <CustomModal
                visible={miscModalData.visible}
                onConfirm={() => setMiscModalData({visible: false})}
                title={miscModalData.title ?? "Information"}
                message= {miscModalData.message?? "No text"}
                confirmText="Ok"
                showCancelButton={false}
              />

              {/* Top Attractions */}
              {(selectedDestination.topAttractions?.length ?? 0) > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Top Attractions</Text>
                  <View style={styles.attractionsList}>
                    {selectedDestination.topAttractions?.map((attraction, index) => (
                      <View key={index} style={styles.attractionItem}>
                        <Ionicons name="location-outline" size={16} color={Colours.accent} />
                        <Text style={styles.attractionText}>{attraction}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* Communities */}
              {(selectedDestination.communities?.length ?? 0) > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Active Communities</Text>
                  <View style={styles.communitiesList}>
                    {selectedDestination.communities?.map((community, index) => (
                      <View key={index} style={styles.communityTag}>
                        <Text style={styles.communityText}>{community}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* Action Buttons */}
              <View style={styles.actionButtons}>
                {!selectedDestination.isSaved && (
                  <CustomButton
                    label="Save Destination"
                    onPress={async () => {
                      if (selectedDestination) {
                        try {
                          await handleSaveDestination(selectedDestination);
                          setSelectedDestination({ ...selectedDestination, isSaved: true });
                          loadSavedDestinations();
                        } catch (error) {}
                      }
                    }}
                    style={styles.primaryButton}
                  />
                )}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Explore the World</Text>
        <Text style={styles.headerSubtitle}>Search • Click • Discover</Text>
        
        <SmartDestinationInput
          value={searchText}
          onChange={setSearchText}
          onSelect={handleDestinationSelect}
           
          placeholder="Search destinations..."
        />
        
        <TouchableOpacity 
          style={styles.locationButton} 
          onPress={handleFlyToMyLocation}
        >
          <Ionicons name="location" size={20} color="#fff" />
          <Text style={styles.locationButtonText}>My Location</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.savedButton} 
          onPress={() => {
            setShowSavedList(true);
            loadSavedDestinations();
          }}
        >
          <Ionicons name="save" size={20} color="#fff" />
          <Text style={styles.locationButtonText}>My Saved Destinations</Text>
        </TouchableOpacity>
      </View>

      {/* Globe */}
      <WebView
        ref={webviewRef}
        source={{ uri: 'http://10.0.2.2:8080/globe.html' }}
        javaScriptEnabled
        onMessage={handleMessage}
        style={styles.webview}
      />

      {renderSavedDestinationsList()}


      {/* Loading indicator */}
      {isLoading && (
        <View style={styles.loadingOverlay}>
          <Text style={styles.loadingText}>Loading destination info...</Text>
        </View>
      )}

      {renderDestinationModal()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  header: {
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 15,
    backgroundColor: '#0a0a0a',
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: 'Montserrat-Bold',
    color: '#fff',
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#888',
    textAlign: 'center',
    marginBottom: 15,
  },
  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colours.accent,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 10,
  },
  locationButtonText: {
    color: '#fff',
    fontFamily: 'Montserrat-SemiBold',
    marginLeft: 5,
  },
  savedButton: {
    //flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colours.accent,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 10,
  },
  savedButtonText: {
    color: '#fff',
    fontFamily: 'Montserrat-SemiBold',
    marginLeft: 5,
  },
  savedListContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(10, 10, 10, 0.95)',
    zIndex: 1000,
  },
  savedListHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  savedListTitle: {
    fontSize: 20,
    fontFamily: 'Montserrat-Bold',
    color: '#fff',
  },
  savedListCloseButton: {
    padding: 8,
    backgroundColor: '#333',
    borderRadius: 20,
  },
  savedListScroll: {
    flex: 1,
    paddingHorizontal: 20,
    marginBottom: 100
  },
  savedListEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  savedListEmptyText: {
    fontSize: 18,
    fontFamily: 'Montserrat-SemiBold',
    color: '#fff',
    marginTop: 12,
    marginBottom: 4,
  },
  savedListEmptySubtext: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#888',
    textAlign: 'center',
  },
  savedListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: '#333',
  },
  savedListItemContent: {
    flex: 1,
  },
  savedListItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  trashIcon: {
  marginRight: 12, 
},
  savedListItemName: {
    fontSize: 16,
    fontFamily: 'Montserrat-Bold',
    color: '#fff',
    flex: 1,
    marginRight: 8,
  },
  savedListSafetyBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    minWidth: 28,
    alignItems: 'center',
  },
  savedListSafetyText: {
    fontSize: 11,
    fontFamily: 'Montserrat-Bold',
    color: '#fff',
  },
  savedListItemCountry: {
    fontSize: 14,
    fontFamily: 'Montserrat-SemiBold',
    color: Colours.accent,
    marginBottom: 2,
  },
  savedListItemDate: {
    fontSize: 12,
    fontFamily: 'Montserrat-Regular',
    color: '#888',
  },
  webview: {
    flex: 1,
  },
  loadingOverlay: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    padding: 20,
  },
  loadingText: {
    color: '#fff',
    fontFamily: 'Montserrat-Medium',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    minHeight: '60%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    padding: 15,
  },
  closeButton: {
    padding: 5,
  },
  imageContainer: {
    position: 'relative',
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 15,
    overflow: 'hidden',
  },
  destinationImage: {
    width: '100%',
    height: 200,
  },
  imageOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    padding: 15,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  destinationTitle: {
    fontSize: 24,
    fontFamily: 'Montserrat-Bold',
    color: '#fff',
  },
  riskBadge: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 12,
    marginBottom: 10,
    width: "90%",
    left: 20
  },
  riskText: {
    fontSize: 12,
    fontFamily: 'Montserrat-SemiBold',
    color: '#fff',
  },
  section: {
    marginHorizontal: 20,
    marginBottom: 20,
  },
  description: {
    fontSize: 16,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    lineHeight: 24,
  },
  infoGrid: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 20,
    gap: 15,
  },
  infoCard: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: 12,
    fontFamily: 'Montserrat-Medium',
    color: '#666',
    marginTop: 5,
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 14,
    fontFamily: 'Montserrat-SemiBold',
    color: '#333',
    textAlign: 'center',
  },
  infoButton: {
    position: 'absolute',
    right: 10,
    bottom: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    color: '#333',
    marginBottom: 10,
  },
  attractionsList: {
    gap: 8,
  },
  attractionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  attractionText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
  },
  communitiesList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  communityTag: {
    backgroundColor: '#e3f2fd',
    borderColor: Colours.accent,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  communityText: {
    fontSize: 12,
    fontFamily: 'Montserrat-Medium',
    color: Colours.accent,
  },
  actionButtons: {
    marginHorizontal: 20,
    marginBottom: 30,
    gap: 12,
  },
  primaryButton: {
    marginBottom: 0,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: Colours.accent,
    backgroundColor: 'transparent',
    gap: 8,
  },
  secondaryButtonText: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: Colours.accent,
  },
});

export default Explore;