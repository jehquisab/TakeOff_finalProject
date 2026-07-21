import React, { useState, useEffect, useMemo } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Alert,
  Image,
  Linking,
  Dimensions 
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackScreenProps, NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { PlanStackParamList } from '../../types/types';
import { parseItinerary, StructuredItinerary } from '../../services/itineraryService';
import { db, auth } from '../../services/firebase';
import firestore from '@react-native-firebase/firestore';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Colours from '../../constants/colours';
import { useTheme } from '../../contexts/themeContext';

type Props = NativeStackScreenProps<PlanStackParamList, 'TripDetails'>;

const TripDetails: React.FC<Props> = ({ route }) => {
  const { theme, isDarkMode } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<PlanStackParamList>>();
  const [activeTab, setActiveTab] = useState<'overview' | 'flights' | 'hotels' | 'itinerary'>('overview');
  const [tripData, setTripData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  
  useEffect(() => {
    loadTripData();
  }, []);

  const loadTripData = async () => {
    if (route.params.mode === 'draft') {
      setTripData(route.params.draft);
      setSaved(false);
    } else if (route.params.mode === 'saved') {
      if (route.params.savedTrip) {
        // Use passed data to avoid refetching
        setTripData(route.params.savedTrip);
        setSaved(true);
      } else if (route.params.tripId) {
        // Fallback: fetch from Firebase
        try {
          setLoading(true);
          const doc = await db.collection('itineraries').doc(route.params.tripId).get();
          if (doc.exists()) {
            setTripData({ id: doc.id, ...doc.data() });
            setSaved(true);
          } else {
            Alert.alert('Error', 'Trip not found');
            navigation.goBack();
          }
        } catch (error) {
          console.error('Error loading trip:', error);
          Alert.alert('Error', 'Failed to load trip');
          navigation.goBack();
        } finally {
          setLoading(false);
        }
      }
    }
  };

 const handleSaveTrip = async () => {
  if (!tripData || saved) return;
  
  const uid = auth().currentUser?.uid;
  if (!uid) {
    Alert.alert('Error', 'You must be signed in to save trips.');
    return;
  }

  try {
    setLoading(true);
    
    // Determine trip type based on how dates were selected
    let tripType: 'weekend' | 'week' | 'specific' = 'specific';
    if (tripData.duration?.includes('weekend')) tripType = 'weekend';
    else if (tripData.duration?.includes('week')) tripType = 'week';
    
    console.log('Saving trip with data:', {
      tripDates: tripData.tripDates,
      tripType: tripType,
      destination: tripData.destination
    });
    
    const docRef = await db.collection('itineraries').add({
      owner: uid,
      destination: tripData.destination,
      duration: tripData.duration,
      interests: tripData.interests,
      budget: tripData.budget,
      content: tripData.content,
     
      createdAt: firestore.FieldValue.serverTimestamp(),
  
      tripDates: tripData.tripDates || null,
      tripType: tripType,
    });
    
    setTripData({ ...tripData, id: docRef.id });
    setSaved(true);
    
    Alert.alert(
      'Success!', 
      'Your trip has been saved successfully!',
      [{ text: 'OK', style: 'default' }]
    );
    
    console.log('Trip saved with ID:', docRef.id);
  } catch (error) {
    console.error('Error saving trip:', error);
    Alert.alert('Error', 'Failed to save trip. Please try again.');
  } finally {
    setLoading(false);
  }
};

    const styles = useMemo(() => createStyles(theme, isDarkMode), [theme, isDarkMode]);
    
  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  if (!tripData) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Trip data not found</Text>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backButton}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Parse the structured itinerary JSON
  const structuredItinerary = parseItinerary(tripData.content);

  if (!structuredItinerary) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Invalid itinerary format</Text>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backButton}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleDeleteTrip = async () => {
    if (!saved || !tripData.id) return;
    
    Alert.alert(
      'Delete Trip',
      'Are you sure you want to delete this trip? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await db.collection('itineraries').doc(tripData.id).delete();
              Alert.alert('Success', 'Trip deleted successfully', [
                {
                  text: 'OK',
                  onPress: () => navigation.navigate('TripsOverview')
                }
              ]);
            } catch (error) {
              console.error('Error deleting trip:', error);
              Alert.alert('Error', 'Failed to delete trip. Please try again.');
            }
          }
        }
      ]
    );
  };

  const openBookingUrl = (url?: string) => {
    if (url) {
      Linking.openURL(url).catch(err => 
        Alert.alert('Error', 'Unable to open booking link')
      );
    }
  };

  const renderTabButton = (tab: typeof activeTab, title: string, icon: string) => (
    <TouchableOpacity
      style={[styles.tabButton, activeTab === tab && styles.activeTab]}
      onPress={() => setActiveTab(tab)}
    >
      <Ionicons 
        name={icon as any} 
        size={20} 
        color={activeTab === tab ? '#fff' : Colours.accent} 
      />
      <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>
        {title}
      </Text>
    </TouchableOpacity>
  );

  const renderOverview = () => (
    <View style={styles.tabContent}>
      <View style={styles.overviewCard}>
        <Text style={styles.destinationTitle}>{structuredItinerary.destination}</Text>
        <Text style={styles.duration}>{structuredItinerary.duration}</Text>
        <Text style={styles.budget}>Budget: {structuredItinerary.budget}</Text>
        
        <View style={styles.interestsContainer}>
          <Text style={styles.sectionTitle}>Interests</Text>
          <View style={styles.interestTags}>
            {structuredItinerary.interests.map((interest, index) => (
              <View key={index} style={styles.interestTag}>
                <Text style={styles.interestText}>{interest}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.costContainer}>
          <Ionicons name="wallet-outline" size={24} color={Colours.accent} />
          <Text style={styles.totalCost}>
            Total Estimated Cost: {structuredItinerary.totalEstimatedCost}
          </Text>
        </View>

        {structuredItinerary.tips && structuredItinerary.tips.length > 0 && (
          <View style={styles.tipsContainer}>
            <Text style={styles.sectionTitle}>Travel Tips</Text>
            {structuredItinerary.tips.map((tip, index) => (
              <Text key={index} style={styles.tip}>• {tip}</Text>
            ))}
          </View>
        )}

        {/* Save Trip Button */}
        {!saved && (
          <TouchableOpacity 
            style={styles.saveButton} 
            onPress={handleSaveTrip}
            disabled={loading}
          >
            <Ionicons name="bookmark-outline" size={20} color="#fff" />
            <Text style={styles.saveButtonText}>
              {loading ? 'Saving...' : 'Save Trip'}
            </Text>
          </TouchableOpacity>
        )}

        {saved && (
          <View style={styles.savedIndicator}>
            <Ionicons name="bookmark" size={20} color={Colours.accent} />
            <Text style={styles.savedText}>Trip Saved</Text>
          </View>
        )}
      </View>
    </View>
  );

  const renderFlights = () => (
    <View style={styles.tabContent}>
      <Text style={styles.sectionTitle}>Flight Options</Text>
      {structuredItinerary.flights.map((flight, index) => (
        <View key={index} style={styles.flightCard}>
          <View style={styles.flightHeader}>
            <Text style={styles.airline}>{flight.airline}</Text>
          </View> 
          <Text style={styles.price}>{flight.price}</Text>
          <Text style={styles.flightRoute}>
            {tripData.departureLocation} → {structuredItinerary.destination}
          </Text>
          <Text style={styles.flightDuration}>Duration: {flight.duration}</Text>
          {flight.bookingUrl && (
            <TouchableOpacity 
              style={styles.bookButton}
              onPress={() => openBookingUrl(flight.bookingUrl)}
            >
              <Text style={styles.bookButtonText}>Book Now</Text>
            </TouchableOpacity>
          )}
        </View>
      ))}
    </View>
  );

  const renderAccommodations = () => (
    <View style={styles.tabContent}>
      <Text style={styles.sectionTitle}>Accommodation Options</Text>
      {structuredItinerary.accommodations.map((hotel, index) => (
        <View key={index} style={styles.hotelCard}>
          {hotel.imageUrl && (
            <Image source={{ uri: hotel.imageUrl }} style={styles.hotelImage} />
          )}
          <View style={styles.hotelInfo}>
            <Text style={styles.hotelName}>{hotel.name}</Text>
            <Text style={styles.hotelAddress}>{hotel.address}</Text>
            <View style={styles.hotelMeta}>
              <Text style={styles.hotelPrice}>{hotel.price}</Text>
              {hotel.rating && (
                <View style={styles.ratingContainer}>
                  <Ionicons name="star" size={16} color="#FFD700" />
                  <Text style={styles.rating}>{hotel.rating}</Text>
                </View>
              )}
            </View>
            <Text style={styles.hotelDescription}>{hotel.description}</Text>
          </View>
        </View>
      ))}
    </View>
  );

  const renderItinerary = () => (
    <View style={styles.tabContent}>
      <Text style={styles.sectionTitle}>Daily Itinerary</Text>
      {structuredItinerary.dailyPlan.map((day, index) => (
        <View key={index} style={styles.dayCard}>
          <Text style={styles.dayTitle}>Day {day.day}: {day.title}</Text>
          {day.date && <Text style={styles.dayDate}>{day.date}</Text>}
          
          {['morning', 'afternoon', 'evening'].map((timeOfDay) => {
            const activities = day.activities[timeOfDay as keyof typeof day.activities];
            if (!activities || activities.length === 0) return null;
            
            return (
              <View key={timeOfDay} style={styles.timeBlock}>
                <Text style={styles.timeOfDay}>
                  {timeOfDay.charAt(0).toUpperCase() + timeOfDay.slice(1)}
                </Text>
                {activities.map((activity, actIndex) => (
                  <View key={actIndex} style={styles.activityCard}>
                    <View style={styles.activityHeader}>
                      <Text style={styles.activityTime}>{activity.time}</Text>
                      <Text style={styles.activityTitle}>{activity.title}</Text>
                    </View>
                    <Text style={styles.activityDescription}>{activity.description}</Text>
                    {activity.location && (
                      <Text style={styles.activityLocation}>📍 {activity.location}</Text>
                    )}
                    <View style={styles.activityFooter}>
                      {activity.estimatedCost && (
                        <Text style={styles.activityCost}> {activity.estimatedCost}</Text>
                      )}
                      {activity.transportTip && (
                        <Text style={styles.transportTip}>{activity.transportTip}</Text>
                      )}
                    </View>
                  </View>
                ))}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back-outline" size={28} color={Colours.accent} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Trip Details</Text>
        {saved && (
          <TouchableOpacity onPress={handleDeleteTrip}>
            <Ionicons name="trash-outline" size={24} color="#ff4444" />
          </TouchableOpacity>
        )}
        {!saved && <View style={{ width: 24 }} />}
      </View>

      {/* Tab Navigation */}
      <View style={styles.tabContainer}>
        {renderTabButton('overview', 'Overview', 'information-circle-outline')}
        {renderTabButton('flights', 'Flights', 'airplane-outline')}
        {renderTabButton('hotels', 'Hotels', 'bed-outline')}
        {renderTabButton('itinerary', 'Plan', 'calendar-outline')}
      </View>

      {/* Tab Content */}
      <ScrollView style={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {activeTab === 'overview' && renderOverview()}
        {activeTab === 'flights' && renderFlights()}
        {activeTab === 'hotels' && renderAccommodations()}
        {activeTab === 'itinerary' && renderItinerary()}
      </ScrollView>
    </View>
  );
};

const createStyles = (theme: any, isDarkMode: boolean) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  loadingText: {
    fontSize: 16,
    fontFamily: 'Montserrat-Medium',
    color: theme.textSecondary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 20,
    backgroundColor: theme.card,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: 'Montserrat-Bold',
    color: theme.text,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: theme.card,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    width: 50,
  },
  activeTab: {
    backgroundColor: Colours.accent,
  },
  tabText: {
    marginLeft: 6,
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    color: theme.textSecondary,
  },
  activeTabText: {
    color: '#fff',
  },
  scrollContainer: {
    flex: 1,
  },
  tabContent: {
    padding: 20,
  },
  overviewCard: {
    backgroundColor: theme.card,
    borderRadius: 15,
    padding: 20,
    marginBottom: 20,
    shadowColor: theme.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  destinationTitle: {
    fontSize: 28,
    fontFamily: 'Montserrat-Bold',
    color: theme.text,
    marginBottom: 8,
  },
  duration: {
    fontSize: 18,
    fontFamily: 'Montserrat-Medium',
    color: theme.textSecondary,
    marginBottom: 4,
  },
  budget: {
    fontSize: 16,
    fontFamily: 'Montserrat-Medium',
    color: Colours.accent,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontFamily: 'Montserrat-Bold',
    color: theme.text,
    marginBottom: 15,
  },
  interestsContainer: {
    marginBottom: 20,
  },
  interestTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  interestTag: {
    backgroundColor: isDarkMode ? theme.card : '#f0f8ff',
    borderColor: Colours.accent,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  interestText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    color: Colours.accent,
  },
  costContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    padding: 15,
    backgroundColor: theme.card,
    borderRadius: 10,
  },
  totalCost: {
    marginLeft: 10,
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: theme.text,
  },
  tipsContainer: {
    backgroundColor: isDarkMode ? theme.card : '#fff9e6',
    borderRadius: 10,
    padding: 15,
    marginBottom: 20,
  },
  tip: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: theme.textSecondary,
    marginBottom: 5,
    lineHeight: 20,
  },
  saveButton: {
    backgroundColor: Colours.accent,
    borderRadius: 12,
    paddingVertical: 15,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: theme.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    marginBottom: 50,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    marginLeft: 8,
  },
  savedIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    paddingHorizontal: 20,
    backgroundColor: theme.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colours.accent,
  },
  savedText: {
    color: Colours.accent,
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    marginLeft: 8,
  },
  flightCard: {
    backgroundColor: theme.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: theme.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  flightHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  airline: {
    fontSize: 18,
    fontFamily: 'Montserrat-SemiBold',
    color: theme.text,
  },
  price: {
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    color: Colours.accent,
  },
  flightRoute: {
    fontSize: 16,
    fontFamily: 'Montserrat-Medium',
    color: theme.textSecondary,
    marginBottom: 4,
  },
  flightDuration: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: theme.textDisabled,
    marginBottom: 12,
  },
  bookButton: {
    backgroundColor: Colours.accent,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 20,
    alignSelf: 'flex-start',
  },
  bookButtonText: {
    color: '#fff',
    fontSize: 14,
    fontFamily: 'Montserrat-SemiBold',
  },
  hotelCard: {
    backgroundColor: theme.card,
    borderRadius: 12,
    marginBottom: 16,
    overflow: 'hidden',
    shadowColor: theme.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  hotelImage: {
    width: '100%',
    height: 200,
    resizeMode: 'cover',
  },
  hotelInfo: {
    padding: 16,
  },
  hotelName: {
    fontSize: 20,
    fontFamily: 'Montserrat-Bold',
    color: theme.text,
    marginBottom: 4,
  },
  hotelAddress: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: theme.textSecondary,
    marginBottom: 8,
  },
  hotelMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  hotelPrice: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: Colours.accent,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rating: {
    marginLeft: 4,
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    color: theme.text,
  },
  hotelDescription: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: theme.textSecondary,
    lineHeight: 20,
  },
  dayCard: {
    backgroundColor: theme.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: theme.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  dayTitle: {
    fontSize: 20,
    fontFamily: 'Montserrat-Bold',
    color: theme.text,
    marginBottom: 4,
  },
  dayDate: {
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    color: theme.textSecondary,
    marginBottom: 16,
  },
  timeBlock: {
    marginBottom: 16,
  },
  timeOfDay: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: Colours.accent,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  activityCard: {
    backgroundColor: theme.card,
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: Colours.accent,
  },
  activityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  activityTime: {
    fontSize: 14,
    fontFamily: 'Montserrat-SemiBold',
    color: Colours.accent,
    marginRight: 12,
    minWidth: 60,
  },
  activityTitle: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: theme.text,
    flex: 1,
  },
  activityDescription: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: theme.textSecondary,
    marginBottom: 6,
    lineHeight: 18,
  },
  activityLocation: {
    fontSize: 13,
    fontFamily: 'Montserrat-Medium',
    color: theme.textDisabled,
    marginBottom: 6,
  },
  activityFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  activityCost: {
    fontSize: 13,
    fontFamily: 'Montserrat-SemiBold',
    color: '#27ae60',
  },
  transportTip: {
    fontSize: 13,
    fontFamily: 'Montserrat-Regular',
    color: theme.textDisabled,
    fontStyle: 'italic',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: theme.background,
  },
  errorText: {
    fontSize: 18,
    fontFamily: 'Montserrat-Medium',
    color: theme.text,
    textAlign: 'center',
    marginBottom: 20,
  },
  backButton: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: Colours.accent,
  },
});


export default TripDetails;