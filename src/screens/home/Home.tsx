import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  StatusBar,
  Alert
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Colours from '../../constants/colours';
import { auth, db } from '../../services/firebase';
import { useTheme } from '../../contexts/themeContext';
import { parseItinerary } from '../../services/itineraryService';
import questService from '../../services/questService';

interface TravelStats {
  countries: number;
  questPoints: number;
  loading: boolean;
}

interface UpcomingTrip {
  id: string;
  destination: string;
  createdDate: string;
  budget: string;
}



const { width: screenWidth } = Dimensions.get('window');


const Home: React.FC = () => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [userName, setUserName] = useState('Traveler');

  const [travelStats, setTravelStats] = useState<TravelStats>({
  countries: 0,
  questPoints: 0,
  loading: true
});

const [upcomingTrip, setUpcomingTrip] = useState<UpcomingTrip | null>(null);
const [tripsLoading, setTripsLoading] = useState(true);
const [currentTip, setCurrentTip] = useState('Loading travel tip...');
  
  const [justLoggedIn, setJustLoggedIn] = useState(false);



const fetchTravelStats = async () => {
  const user = auth().currentUser;
  if (!user) {
    setTravelStats({ countries: 0, questPoints: 0, loading: false });
    return;
  }

  try {
    // Get quest points from questService
    const questPointsResponse = await questService.getUserTotalPoints();
    const totalQuestPoints = questPointsResponse.success ? questPointsResponse.data || 0 : 0;

    // Get countries from completed trips
    const tripsSnapshot = await db
      .collection('itineraries')
      .where('owner', '==', user.uid)
      .get();

    const uniqueCountries = new Set<string>();
    
    tripsSnapshot.forEach(doc => {
      const trip = doc.data();
      try {
        // Parse the itinerary to get structured data
        const parsedItinerary = parseItinerary(trip.content);
        if (parsedItinerary?.destination) {
          // Extract country from destination
          const destinationParts = parsedItinerary.destination.split(',');
          if (destinationParts.length > 1) {
            const country = destinationParts[destinationParts.length - 1].trim();
            uniqueCountries.add(country);
          } else {
            // If no comma, treat whole destination as country
            uniqueCountries.add(parsedItinerary.destination.trim());
          }
        }
      } catch (error) {
        console.warn('Failed to parse trip destination:', error);
        // Fallback: try to extract from raw destination field
        if (trip.destination) {
          const parts = trip.destination.split(',');
          const country = parts.length > 1 ? parts[parts.length - 1].trim() : trip.destination.trim();
          uniqueCountries.add(country);
        }
      }
    });

    setTravelStats({
      countries: uniqueCountries.size,
      questPoints: totalQuestPoints,
      loading: false
    });

  } catch (error) {
    console.warn('Failed to fetch travel stats:', error);
    setTravelStats({
      countries: 0,
      questPoints: 0,
      loading: false
    });
  }
};

const fetchUpcomingTrip = async () => {
  const user = auth().currentUser;
  if (!user) {
    setTripsLoading(false);
    return;
  }

  try {
    const tripsSnapshot = await db
      .collection('itineraries')
      .where('owner', '==', user.uid)
      .orderBy('createdAt', 'desc')
      .limit(1)
      .get();

    if (!tripsSnapshot.empty) {
      const tripDoc = tripsSnapshot.docs[0];
      const tripData = tripDoc.data();
      
      try {
        const parsedItinerary = parseItinerary(tripData.content);
        const destination = parsedItinerary?.destination || tripData.destination || 'Unknown Destination';
        
        setUpcomingTrip({
          id: tripDoc.id,
          destination: destination,
          createdDate: tripData.createdAt?.toDate?.()?.toLocaleDateString() || 'Recently',
          budget: tripData.budget || 'Not specified'
        });
      } catch (error) {
        console.warn('Failed to parse trip data:', error);
        // Fallback with raw data
        setUpcomingTrip({
          id: tripDoc.id,
          destination: tripData.destination || 'Trip Plan',
          createdDate: 'Recently',
          budget: tripData.budget || 'Not specified'
        });
      }
    } else {
      setUpcomingTrip(null);
    }
  } catch (error) {
    console.warn('Failed to fetch upcoming trip:', error);
    setUpcomingTrip(null);
  } finally {
    setTripsLoading(false);
  }
};
 
const fetchRandomTip = async () => {
  try {
    const tipsSnapshot = await db.collection('travelTips').get();
    const tips = tipsSnapshot.docs.map(doc => doc.data().text);
    
    if (tips.length > 0) {
      const randomTip = tips[Math.floor(Math.random() * tips.length)];
      setCurrentTip(randomTip);
    }
  } catch (error) {
    console.warn('Failed to fetch tips:', error);
    setCurrentTip('Stay safe and aware while traveling.');
  }
};

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000); // Update every minute

    return () => clearInterval(timer);
  }, []);

  // Check for new login and get user data
  useFocusEffect(
  React.useCallback(() => {
    const loadUserData = async () => {
      const user = auth().currentUser;
      if (user) {
        // Set username
        try {
          const userDoc = await db.collection('users').doc(user.uid).get();
          let username = 'Traveler';
          if (userDoc.exists()) {
            const userData = userDoc.data();
            username = userData?.username || 
                      userData?.displayName || 
                      user.displayName ||
                      user.email?.split('@')[0] ||
                      'Traveler';
          } else {
            username = user.displayName ||
                      user.email?.split('@')[0] ||
                      'Traveler';
          }
          setUserName(username);
        } catch (error) {
          console.warn('Failed to get user data:', error);
          setUserName('Traveler');
        }

        // Load travel stats and upcoming trip
        await Promise.all([
          fetchTravelStats(),
          fetchUpcomingTrip(),
          fetchRandomTip(),
        ]);
      }
    };
    
    loadUserData();
  }, [])
);

  const getGreeting = () => {
    const hour = currentTime.getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };


  const handleViewAllTrips = () => {
    Alert.alert(
      'All Trips',
      'This would show all upcoming and past trips'
    );
  };

  const handleViewAllActivities = () => {
    Alert.alert(
      'All Activities',
      'This would show complete activity history'
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colours.accent} />
      
      <ScrollView 
        style={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Header Section */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <Text style={styles.greeting}>
              {getGreeting()}, {userName}! 
            </Text>
            <Text style={styles.subtitle}>
              Ready to explore the world?
            </Text>
            <Text style={styles.currentTime}>
              {currentTime.toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
              })}
            </Text>
          </View>
        </View>

        
        {upcomingTrip && (
  <View style={styles.section}>
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>
        Latest Trip Plan
      </Text>
    </View>
    
    <View style={styles.upcomingTripCard}>
      <View style={styles.tripContent}>
        <Text style={styles.tripDestination}>
          {upcomingTrip.destination}
        </Text>
        <Text style={styles.tripDates}>
          Created: {upcomingTrip.createdDate}
        </Text>
        <Text style={styles.tripBudget}>
          Budget: {upcomingTrip.budget}
        </Text>
      </View>
    </View>
  </View>
)}

        

        {/* Stats Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Your Travel Stats
          </Text>
          <View style={styles.statsContainer}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>
                {travelStats.loading ? '...' : travelStats.countries}
              </Text>
              <Text style={styles.statLabel}>Countries</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>
                {travelStats.loading ? '...' : travelStats.questPoints}
              </Text>
              <Text style={styles.statLabel}>Quest Points</Text>
            </View>
          </View>
        </View>

        {/* Travel Tips Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                Travel Tips
              </Text>
              <TouchableOpacity onPress={fetchRandomTip}>
                <Text style={styles.refreshTipText}>New Tip</Text>
              </TouchableOpacity>
            </View>
            
            <View style={styles.tipContainer}>
              <View style={styles.tipIconContainer}>
                <Ionicons name="bulb-outline" size={24} color={Colours.accent} />
              </View>
              <Text style={styles.tipText}>
                {currentTip}
              </Text>
            </View>
          </View>

        {/* Footer Spacing */}
        <View style={styles.footerSpacing} />
      </ScrollView>
      
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  scrollContainer: {
    flex: 1,
  },
  header: {
    backgroundColor: Colours.accent,
    paddingTop: 50,
    paddingBottom: 30,
    paddingHorizontal: 20,
  },
  headerContent: {
    alignItems: 'center',
  },
  greeting: {
    fontSize: 24,
    fontFamily: 'Montserrat-Bold',
    color: '#fff',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: 'Montserrat-Regular',
    color: '#fff',
    textAlign: 'center',
    opacity: 0.9,
    marginBottom: 12,
  },
  currentTime: {
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    color: '#fff',
    opacity: 0.8,
  },
  section: {
    marginTop: 20,
    paddingHorizontal: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    color: '#333',
  },
  toggleText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    color: Colours.accent,
  },
  seeAllText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    color: Colours.accent,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  quickActionCard: {
    backgroundColor: '#fff',
    width: (screenWidth - 50) / 2,
    padding: 20,
    borderRadius: 12,
    marginBottom: 15,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  actionIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  actionTitle: {
    fontSize: 16,
    fontFamily: 'Montserrat-Bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 5,
  },
  actionSubtitle: {
    fontSize: 12,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    textAlign: 'center',
    lineHeight: 16,
  },
  calendarContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  tripsScrollView: {
    marginLeft: -20,
  },
  tripCard: {
    backgroundColor: '#fff',
    width: 280,
    marginLeft: 20,
    padding: 20,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  tripContent: {
    flex: 1,
  },
  tripHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  tripDestination: {
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    color: '#333',
    flex: 1,
  },
  daysLeft: {
    fontSize: 14,
    fontFamily: 'Montserrat-Bold',
    color: Colours.accent,
    backgroundColor: '#f0f8ff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  tripDates: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    marginBottom: 15,
  },
  tripProgress: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressBar: {
    flex: 1,
    height: 6,
    backgroundColor: '#e9ecef',
    borderRadius: 3,
    marginRight: 10,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colours.accent,
    borderRadius: 3,
  },
  activityItem: {
    backgroundColor: '#fff',
    flexDirection: 'row',
    padding: 15,
    borderRadius: 12,
    marginBottom: 10,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 1,
  },
  activityIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 15,
  },
  activityContent: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 16,
    fontFamily: 'Montserrat-Bold',
    color: '#333',
    marginBottom: 4,
  },
  activityDescription: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    marginBottom: 4,
  },
  activityTime: {
    fontSize: 12,
    fontFamily: 'Montserrat-Regular',
    color: '#888',
  },
  statsContainer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontFamily: 'Montserrat-Bold',
    color: Colours.accent,
    marginBottom: 5,
  },
  statLabel: {
    fontSize: 12,
    fontFamily: 'Montserrat-Medium',
    color: '#666',  
    
  },
   upcomingTripCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  tripBudget: {
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    color: Colours.accent,
    marginBottom: 10,
  },
  tripAction: {
    fontSize: 12,
    fontFamily: 'Montserrat-Medium',
    color: '#666',
    marginLeft: 8,
  },
  tipContainer: {
  backgroundColor: '#fff',
  borderRadius: 12,
  padding: 20,
  flexDirection: 'row',
  alignItems: 'flex-start',
  elevation: 2,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.1,
  shadowRadius: 2,
},
tipIconContainer: {
  marginRight: 15,
  marginTop: 2,
},
tipText: {
  flex: 1,
  fontSize: 14,
  fontFamily: 'Montserrat-Regular',
  color: '#333',
  lineHeight: 20,
},
refreshTipText: {
  fontSize: 14,
  fontFamily: 'Montserrat-Medium',
  color: Colours.accent,
},
  footerSpacing: {
    height: 60,
    marginBottom:60
  },
});

export default Home;
