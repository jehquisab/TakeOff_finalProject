import React, { useEffect, useState, useMemo } from 'react';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Image, ScrollView, Dimensions, ImageSourcePropType } from 'react-native';
import Ionicons from "react-native-vector-icons/Ionicons";
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { db, auth } from '../../services/firebase';
import { PlanStackParamList, Itinerary, TripDates } from '../../types/types';
import Colours from '../../constants/colours';
import CustomButton from '../../components/CustomButton';
import { fetchDestinationImage } from '../../services/imageService';
import { parseItinerary } from '../../services/itineraryService';
import { useTheme } from '../../contexts/themeContext';
import { Images } from '../../../assets';

type TripsOverviewNavigationProp = NativeStackNavigationProp<PlanStackParamList>;

interface TripWithImage extends Itinerary {
  imageUrl?: ImageSourcePropType;
}

const { width } = Dimensions.get('window');

const TripsOverview: React.FC = () => {
  const { theme, isDarkMode } = useTheme();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [trips, setTrips] = useState<TripWithImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigation = useNavigation<TripsOverviewNavigationProp>();
  const { width: screenWidth } = Dimensions.get('window');

  const loadTrips = async () => {
    const uid = auth().currentUser?.uid;
    if (!uid) {
      setLoading(false);
      setError('User not authenticated');
      return;
    }

    try {
      const unsubscribe = db
        .collection('itineraries')
        .where('owner', '==', uid)
        .onSnapshot(
          async (snapshot) => {
            try {
              const tripsData = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
              })) as Itinerary[];

              // Fetch images for each trip
              const tripsWithImages = await Promise.all(
                tripsData.map(async (trip) => {
                  try {
                    const parsedItinerary = parseItinerary(trip.content);
                    const destination = parsedItinerary?.destination || trip.destination || 'default';
                    
                    // Fetch image for this destination
                    const imageUrl = await fetchDestinationImage(destination);
                    
                    return {
                      ...trip,
                      imageUrl: imageUrl ||  Images.DefaultTripPic // Fallback image
                    } as TripWithImage;
                  } catch (imageError) {
                    console.warn(`Failed to fetch image for trip ${trip.id}:`, imageError);
                    return {
                      ...trip,
                      imageUrl: Images.DefaultTripPic // Fallback image
                    } as TripWithImage;
                  }
                })
              );

              // Sort trips properly by actual trip dates
              const sortedTrips = sortTripsByDate(tripsWithImages);
              setTrips(sortedTrips);
              setError(null);
            } catch (processingError) {
              console.error('Error processing trips data:', processingError);
              setError('Failed to process trips data');
            } finally {
              setLoading(false);
            }
          },
          (snapshotError) => {
            console.error('Error in Firebase snapshot:', snapshotError);
            setError('Failed to load trips from database');
            setLoading(false);
          }
        );

      return unsubscribe;
    } catch (error) {
      console.error('Error setting up trips listener:', error);
      setError('Failed to connect to database');
      setLoading(false);
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      const unsubscribe = loadTrips();
      return () => {
        if (unsubscribe) {
          unsubscribe.then(unsub => unsub?.());
        }
      };
    }, [])
  );

  const handleTripPress = (trip: TripWithImage) => {
    navigation.navigate('TripDetails', {
      mode: 'saved',
      tripId: trip.id,
      savedTrip: {
        id: trip.id,
        owner: trip.owner,
        destination: trip.destination,
        duration: trip.duration,
        budget: trip.budget,
        interests: trip.interests,
        content: trip.content,
        createdAt: trip.createdAt,
        tripDates: trip.tripDates,
        tripType: trip.tripType,
      }
    });
  };

  // Helper function to determine trip status
  const getTripStatus = (trip: TripWithImage): 'upcoming' | 'ongoing' | 'past' => {
    if (!trip.tripDates?.startDate) return 'past'; // No dates = old trip
    
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Reset time for date comparison
    
    const startDate = new Date(trip.tripDates.startDate);
    const endDate = new Date(trip.tripDates.endDate);
    
    if (today < startDate) return 'upcoming';
    if (today >= startDate && today <= endDate) return 'ongoing';
    return 'past';
  };

  // Sort trips by actual trip dates, then creation date
  const sortTripsByDate = (trips: TripWithImage[]): TripWithImage[] => {
    return trips.sort((a, b) => {
      const statusA = getTripStatus(a);
      const statusB = getTripStatus(b);
      
      // Ongoing trips first
      if (statusA === 'ongoing' && statusB !== 'ongoing') return -1;
      if (statusB === 'ongoing' && statusA !== 'ongoing') return 1;
      
      // Then upcoming trips
      if (statusA === 'upcoming' && statusB === 'past') return -1;
      if (statusB === 'upcoming' && statusA === 'past') return 1;
      
      // Within same status, sort by trip date if available
      if (a.tripDates?.startDate && b.tripDates?.startDate) {
        const dateA = new Date(a.tripDates.startDate).getTime();
        const dateB = new Date(b.tripDates.startDate).getTime();
        
        if (statusA === 'past' && statusB === 'past') {
          return dateB - dateA; // Most recent past trips first
        }
        return dateA - dateB; // Earliest upcoming trips first
      }
      
      // Fall back to creation date
      const createdA = new Date(a.createdAt?.toDate?.() || a.createdAt || 0).getTime();
      const createdB = new Date(b.createdAt?.toDate?.() || b.createdAt || 0).getTime();
      return createdB - createdA;
    });
  };

  // Format trip dates for display
  const formatTripDate = (trip: TripWithImage): string => {
    // Use actual trip dates if available
    if (trip.tripDates?.startDate) {
      const startDate = new Date(trip.tripDates.startDate);
      const endDate = new Date(trip.tripDates.endDate);
      const status = getTripStatus(trip);
      
      const startFormatted = startDate.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
      });
      
      const endFormatted = endDate.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
      
      
      return `${startFormatted} - ${endFormatted}`;
    }
    
    // Fallback to creation date for old trips
    return `Created ${formatCreationDate(trip.createdAt)}`;
  };

  const formatCreationDate = (timestamp: any): string => {
    if (!timestamp) return 'No date';
    
    try {
      const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
      return date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return 'Invalid date';
    }
  };

  // Get trips by status
  const getUpcomingTrips = () => {
    if (!trips || trips.length === 0) return [];
    return trips.filter(trip => {
      const status = getTripStatus(trip);
      return status === 'upcoming' || status === 'ongoing';
    }).slice(0, 3); // Show up to 3 upcoming/ongoing trips
  };

  const getPastTrips = () => {
    if (!trips || trips.length === 0) return [];
    return trips.filter(trip => getTripStatus(trip) === 'past');
  };

  // Memoize styles for performance optimisation
  const styles = useMemo(() => createStyles(theme, isDarkMode), [theme, isDarkMode]);


  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={styles.title}>Loading your trips...</Text>
      </View>
    );
  }

  // Error state handling
  if (error) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={styles.title}>Error loading trips</Text>
        <Text style={styles.emptySubtext}>{error}</Text>
        <TouchableOpacity 
          onPress={() => {
            setError(null);
            setLoading(true);
            loadTrips();
          }}
          style={{ marginTop: 20 }}
        >
          <Text style={[styles.emptyText, { color: Colours.accent }]}>Tap to retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const upcomingTrips = getUpcomingTrips();
  const pastTrips = getPastTrips();

  return (
    <View style={styles.container}>
      <ScrollView 
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={true}
        style={{ overflow: 'visible' }}
      >
        {/* Header */}
        <View style={styles.headerContainer}>
          <Text style={styles.title}>My Trips</Text>
          <TouchableOpacity onPress={() => navigation.navigate('GenerateTrip')}>
            <Ionicons name="add-circle-outline" size={40} color={Colours.accent} />
          </TouchableOpacity>
        </View>

        {trips.length === 0 ? (
          /* Empty State */
          <View style={styles.emptyStateContainer}>
            <Ionicons name="airplane-outline" size={80} color={theme.textDisabled} />
            <Text style={styles.emptyText}>No trips yet!</Text>
            <Text style={styles.emptySubtext}>Tap the + button to create your first itinerary</Text>
            <TouchableOpacity 
              onPress={() => navigation.navigate('GenerateTrip')}
              style={styles.createTripButton}
            >
              <Text style={styles.createTripButtonText}>Create First Trip</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Upcoming Trips Section */}
            {upcomingTrips.length > 0 && (
              <>
                <View>
                  <View style={styles.headingContainer}>
                    <Text style={styles.heading}>
                      {upcomingTrips.some(trip => getTripStatus(trip) === 'ongoing') 
                        ? 'Current & Upcoming' 
                        : 'Upcoming Trips'}
                    </Text>
                  </View>
                </View>
                
                {/* Horizontal Trip Cards */}
                <ScrollView
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{}}
                  onScroll={(e) => {
                    const scrollX = e.nativeEvent.contentOffset.x;
                    const cardWidth = 375;
                    const index = Math.round(scrollX / cardWidth);
                    setCurrentIndex(index);
                  }}
                  scrollEventThrottle={16}
                  style={{ width: '100%' }}
                >
                  {upcomingTrips.map((trip, index) => {
                    const parsedItinerary = parseItinerary(trip.content);
                    const destination = parsedItinerary?.destination || trip.destination || 'Unknown Destination';
                    const status = getTripStatus(trip);
                    
                    return (
                      <TouchableOpacity 
                        key={trip.id} 
                        style={styles.imageContainer}
                        onPress={() => handleTripPress(trip)}
                      >
                        <Image
                          source={trip.imageUrl || Images.DefaultTripPic}
                          style={styles.bigImage}
                          resizeMode="cover"
                          onError={() => {
                            console.warn(`Failed to load image for trip ${trip.id}`);
                          }}
                        />
                        <View style={[
                          styles.upcomingBubble,
                          status === 'ongoing' && styles.ongoingBubble
                        ]}>
                          <Text style={styles.destinationName}>
                            {destination}
                          </Text>
                          <Text style={styles.tripDetailsText}>
                            {formatTripDate(trip)}
                          </Text>
                          {trip.tripDates && (
                            <Text style={styles.tripDurationText}>
                              {trip.tripDates.duration} night{trip.tripDates.duration !== 1 ? 's' : ''}
                            </Text>
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {/* Pagination Dots */}
                {upcomingTrips.length > 1 && (
                  <View style={styles.footerRow}>
                    <View style={styles.dotsContainer}>
                      {upcomingTrips.map((_, index) => (
                        <View
                          key={index}
                          style={[
                            styles.dot,
                            currentIndex === index && styles.activeDot,
                          ]}
                        />
                      ))}
                    </View>
                  </View>
                )}
              </>
            )}

            {/* Past Trips Section */}
            {pastTrips.length > 0 && (
              <>
                <View>
                  <View style={[styles.headingContainer, { marginTop: 20 }]}>
                    <Text style={styles.heading}>Past Trips</Text>
                  </View>
                </View>

                <View style={styles.listContainer}>
                  {pastTrips.map((trip) => {
                    const parsedItinerary = parseItinerary(trip.content);
                    const destination = parsedItinerary?.destination || trip.destination || 'Unknown Destination';
                    
                    return (
                      <TouchableOpacity 
                        key={trip.id} 
                        style={styles.tripItem}
                        onPress={() => handleTripPress(trip)}
                      >
                        <Image
                          source={trip.imageUrl || Images.DefaultTripPic}
                          style={styles.tripItemImage}
                          resizeMode="cover"
                          onError={() => {
                            console.warn(`Failed to load image for trip ${trip.id}`);
                          }}
                        />
                        <View style={styles.tripTextContainer}>
                          <Text style={styles.tripTitle}>{destination}</Text>
                          <Text style={styles.tripDetails}>{formatTripDate(trip)}</Text>
                          <Text style={styles.tripBudget}>Budget: {trip.budget || 'Not specified'}</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            {/* Show all trips if no upcoming trips */}
            {upcomingTrips.length === 0 && pastTrips.length === 0 && trips.length > 0 && (
              <>
                <View>
                  <View style={styles.headingContainer}>
                    <Text style={styles.heading}>All Trips</Text>
                  </View>
                </View>

                <View style={styles.listContainer}>
                  {trips.map((trip) => {
                    const parsedItinerary = parseItinerary(trip.content);
                    const destination = parsedItinerary?.destination || trip.destination || 'Unknown Destination';
                    
                    return (
                      <TouchableOpacity 
                        key={trip.id} 
                        style={styles.tripItem}
                        onPress={() => handleTripPress(trip)}
                      >
                        <Image
                          source={trip.imageUrl || Images.DefaultTripPic}
                          style={styles.tripItemImage}
                          resizeMode="cover"
                          onError={() => {
                            console.warn(`Failed to load image for trip ${trip.id}`);
                          }}
                        />
                        <View style={styles.tripTextContainer}>
                          <Text style={styles.tripTitle}>{destination}</Text>
                          <Text style={styles.tripDetails}>{formatTripDate(trip)}</Text>
                          <Text style={styles.tripBudget}>Budget: {trip.budget || 'Not specified'}</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
};

// Create styles function outside component for better performance
const createStyles = (theme: any, isDarkMode: boolean) => StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: theme.background,
    overflow: 'visible'
  },
  headerContainer: {
    justifyContent: 'space-between',
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    marginBottom: 16,
    fontFamily: 'Montserrat-Bold',
    color: theme.text,
  },
  emptyStateContainer: {
    alignItems: 'center',
    marginTop: 100,
    paddingHorizontal: 20,
  },
  emptyText: {
    fontSize: 18,
    fontFamily: 'Montserrat-Medium',
    color: theme.textSecondary,
    marginBottom: 8,
    marginTop: 20,
  },
  emptySubtext: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: theme.textDisabled,
    textAlign: 'center',
    marginBottom: 30,
  },
  createTripButton: {
    backgroundColor: Colours.accent,
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 25,
  },
  createTripButtonText: {
    color: '#ffffff',
    fontFamily: 'Montserrat-SemiBold',
    fontSize: 16,
  },
  bigImage: {
    width: 360,
    height: 300,
    borderRadius: 70,
  },
  scrollContainer: {
    paddingBottom: 100,
    overflow: 'visible'
  },
  imageContainer: {
    width: 375,
    marginVertical: 10,
    alignItems: 'center',
    paddingHorizontal: 0,
    marginBottom: 20
  },
  headingContainer: {
    borderWidth: 1,
    borderColor: Colours.accent,
    borderRadius: 99,
    paddingVertical: 6,
    paddingHorizontal: 24,
    backgroundColor: Colours.accent,
    transform: [{ translateX: -60 }],
    alignSelf: 'flex-start',
    overflow: 'visible',
    alignItems: 'flex-end',
  },
  heading: {
    fontFamily: 'Montserrat-MediumItalic',
    textAlign: 'right',
    color: '#fff',
    width: 145,
    textAlignVertical: 'center',
  },
  tripDetailsText: {
    fontFamily: 'Montserrat-Regular',
    fontSize: 13,
    marginTop: 0,
    marginLeft: 4,
    marginBottom: 2,
    textAlign: 'left',
    color: theme.textSecondary,
  },
  tripDurationText: {
    fontFamily: 'Montserrat-Regular',
    fontSize: 11,
    marginLeft: 4,
    marginBottom: -8,
    textAlign: 'left',
    color: theme.text,
    fontStyle: 'italic',
  },
  destinationName: {
    fontFamily: 'Montserrat-SemiBold',
    fontSize: 16,
    textAlign: 'left',
    marginBottom: 2,
    color: theme.text,
  },
  listContainer: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  tripItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    backgroundColor: theme.card,
    borderRadius: 15,
    padding: 8,
    shadowColor: theme.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  tripItemImage: {
    marginLeft: -15,
    width: 150,
    height: 100,
    borderRadius: 25
  },
  tripTextContainer: {
    marginLeft: 12,
    flexShrink: 1,
  },
  tripTitle: {
    fontSize: 18,
    fontFamily: 'Montserrat-SemiBold',
    color: theme.text,
  },
  tripDetails: {
    fontSize: 14,
    color: theme.textSecondary,
    fontFamily: 'Montserrat-Regular',
  },
  tripBudget: {
    fontSize: 12,
    color: theme.textDisabled,
    fontFamily: 'Montserrat-Regular',
  },
  upcomingBubble: {
    borderWidth: 1,
    borderRadius: 30,
    borderColor: isDarkMode ? 'rgba(255, 255, 255, 0.3)' : 'rgba(255, 255, 255, 0.8)',
    width: '80%',
    padding: 8,
    marginTop: -80,
    marginLeft: -10,
    backgroundColor: isDarkMode ? 'rgba(0, 0, 0, 0.6)' : 'rgba(255, 255, 255, 0.8)',
    shadowColor: Colours.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  ongoingBubble: {
    borderColor: '#ff6b6b',
    backgroundColor: isDarkMode ? 'rgba(255, 107, 107, 0.2)' : 'rgba(255, 107, 107, 0.1)',
    shadowColor: '#ff6b6b',
  },
  dotsContainer: {
    flexDirection: 'row',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.textDisabled,
    marginHorizontal: 6,
    color: Colours.accent
  },
  activeDot: {
    backgroundColor: Colours.accent,
    width: 12,
    height: 10,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 10,
    marginTop: 20,
  },
});

export default TripsOverview;