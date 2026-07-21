import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Image,
  RefreshControl
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { TravelBuddyService, TravelBuddyMatch } from '../../services/travelBuddyService';
import { auth, db } from '../../services/firebase';
import Colours from '../../constants/colours';

interface UserItinerary {
  id: string;
  destination: string;
  duration: string;
  interests: string[];
  budget: string;
  owner: string;
  createdAt: any;
}

const TravelBuddyRecs = ({ navigation }: any) => {
  const [userItineraries, setUserItineraries] = useState<UserItinerary[]>([]);
  const [selectedItinerary, setSelectedItinerary] = useState<UserItinerary | null>(null);
  const [buddyMatches, setBuddyMatches] = useState<TravelBuddyMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [connectingUserId, setConnectingUserId] = useState<string | null>(null);

  useEffect(() => {
    loadUserItineraries();
  }, []);

  useEffect(() => {
    if (selectedItinerary) {
      loadMatchesForItinerary(selectedItinerary);
    }
  }, [selectedItinerary]);

  const loadUserItineraries = async () => {
    const currentUserId = auth().currentUser?.uid;
    if (!currentUserId) return;

    try {
      const snapshot = await db
        .collection('itineraries')
        .where('owner', '==', currentUserId)
        .get();
      
      const itineraries = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as UserItinerary[];

      setUserItineraries(itineraries);
      
      if (itineraries.length > 0) {
        setSelectedItinerary(itineraries[0]);
      }
      
    } catch (error) {
      console.error('Error loading user itineraries:', error);
      Alert.alert('Error', 'Failed to load your itineraries.');
    } finally {
      setLoading(false);
    }
  };

  const loadMatchesForItinerary = async (itinerary: UserItinerary) => {
    if (!itinerary) return;
    
    setRefreshing(true);
    const currentUserId = auth().currentUser?.uid;
    if (!currentUserId) return;
    
    try {
      const matches = await TravelBuddyService.findAllMatchesForItinerary(
      //const matches = await TravelBuddyService.findTravelBuddiesOptimised(
        itinerary,
        currentUserId
      );

      setBuddyMatches(matches);
      console.log(`Found ${matches.length} total matches for ${itinerary.destination}`);
      
    } catch (error) {
      console.error('Error loading matches:', error);
      Alert.alert('Error', 'Failed to load travel buddies for this itinerary.');
    } finally {
      setRefreshing(false);
    }
  };

  const onRefresh = useCallback(async () => {
    if (selectedItinerary && !refreshing) {
      await loadMatchesForItinerary(selectedItinerary);
    }
  }, [selectedItinerary, refreshing]);

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  const getMatchScoreColor = (score: number) => {
    if (score >= 0.8) return '#4CAF50';
    if (score >= 0.6) return '#FF9800'; 
    return '#FFC107';
  };

  const getMatchScoreText = (score: number) => {
    if (score >= 0.8) return 'Excellent Match';
    if (score >= 0.6) return 'Good Match';
    return 'Potential Match';
  };

  const handleConnect = async (buddy: TravelBuddyMatch) => {
    const currentUserId = auth().currentUser?.uid;
    
    if (!currentUserId) {
      Alert.alert('Authentication Error', 'Please log in to connect with travel buddies.');
      return;
    }

    setConnectingUserId(buddy.userId);
    
    try {
      const existingChatId = await TravelBuddyService.checkExistingConnection(
        currentUserId, 
        buddy.userId
      );
      
      if (existingChatId) {
        Alert.alert(
          'Already Connected!',
          `You're already connected with ${buddy.userName}.`,
          [
            {
              text: 'Open Chat',
              onPress: () => {
                navigation.navigate('Communities', {
                  screen:'CommunityChat',
                  params:{
                  communityId: existingChatId,
                  communityName: `Chat with ${buddy.userName}`
                  }
                });
              }
            },
            { text: 'OK', style: 'default' }
          ]
        );
        return;
      }

      Alert.alert(
        'Connect with Travel Buddy',
        `Would you like to connect with ${buddy.userName}? This will create a private chat between you two.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Connect',
            onPress: async () => {
              try {
                const chatId = await TravelBuddyService.createBuddyConnectionSafe(
                  currentUserId,
                  buddy.userId,
                  buddy.userName
                );
                
                Alert.alert(
                  'Connection Created!',
                  `You're now connected with ${buddy.userName}. Start chatting!`,
                  [
                    {
                      text: 'Open Chat',
                      onPress: () => {
                        navigation.navigate('Communities', {
                          screen: 'CommunityChat',
                          params:{
                          communityId: chatId,
                          communityName: `Chat with ${buddy.userName}`
                          }
                        });
                      }
                    },
                    { text: 'OK', style: 'default' }
                  ]
                );
              } catch (error) {
                Alert.alert('Connection Failed', 'Unable to connect. Please try again.');
              }
            }
          }
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to check connection status. Please try again.');
    } finally {
      setConnectingUserId(null);
    }
  };

  const renderBuddyCard = ({ item }: { item: TravelBuddyMatch }) => {
    const isConnecting = connectingUserId === item.userId;
    
    return (
      <View style={styles.buddyCard}>
        <View style={styles.cardHeader}>
          <View style={styles.avatarContainer}>
            {item.userAvatar ? (
              <Image source={{ uri: item.userAvatar }} style={styles.avatar} />
            ) : (
              <View style={styles.defaultAvatar}>
                <Text style={styles.avatarText}>
                  {item.userName.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
          </View>
          
          <View style={styles.nameContainer}>
            <Text style={styles.userName}>{item.userName}</Text>
            <View style={[styles.matchBadge, { backgroundColor: getMatchScoreColor(item.matchScore) }]}>
              <Text style={styles.matchBadgeText}>
                {getMatchScoreText(item.matchScore)} ({Math.round(item.matchScore * 100)}%)
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.travelDetails}>
          <View style={styles.detailRow}>
            <Ionicons name="location-outline" size={16} color={Colours.accent} />
            <Text style={styles.detailText}>{item.destination}</Text>
          </View>
          
          <View style={styles.detailRow}>
            <Ionicons name="calendar-outline" size={16} color={Colours.accent} />
            <Text style={styles.detailText}>
              {formatDate(item.startDate)} - {formatDate(item.endDate)}
            </Text>
          </View>
          
          <View style={styles.detailRow}>
            <Ionicons name="card-outline" size={16} color={Colours.accent} />
            <Text style={styles.detailText}>{item.budget}</Text>
          </View>
        </View>

        {item.commonInterests.length > 0 && (
          <View style={styles.interestsSection}>
            <Text style={styles.interestsLabel}>Shared Interests:</Text>
            <View style={styles.interestsTags}>
              {item.commonInterests.slice(0, 4).map((interest, index) => (
                <View key={index} style={styles.interestTag}>
                  <Text style={styles.interestTagText}>{interest}</Text>
                </View>
              ))}
              {item.commonInterests.length > 4 && (
                <Text style={styles.moreInterestsText}>
                  +{item.commonInterests.length - 4} more
                </Text>
              )}
            </View>
          </View>
        )}

        {item.isConnected ? (
          <TouchableOpacity
            style={styles.enterChatButton}
            onPress={() => {
              if (item.chatId) {
                navigation.navigate('Communities', {
                  screen:'CommunityChat',
                  params:{
                  communityId: item.chatId,
                  communityName: `Chat with ${item.userName}`
                  }
                });
              }
            }}
          >
            <Ionicons name="chatbubbles" size={16} color="#fff" />
            <Text style={styles.enterChatButtonText}>Enter Chat</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.connectButton, isConnecting && styles.connectButtonDisabled]}
            onPress={() => handleConnect(item)}
            disabled={isConnecting}
          >
            {isConnecting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="chatbubble-outline" size={16} color="#fff" />
                <Text style={styles.connectButtonText}>Connect</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderItinerarySelector = () => {
    if (userItineraries.length <= 1) return null;

    return (
      <View style={styles.selectorContainer}>
        <Text style={styles.selectorLabel}>Find buddies for:</Text>
        <View style={styles.pickerContainer}>
          <Picker
            selectedValue={selectedItinerary?.id || ''}
            onValueChange={(itemValue) => {
              const itinerary = userItineraries.find(i => i.id === itemValue);
              if (itinerary) setSelectedItinerary(itinerary);
            }}
            style={styles.picker}
          >
            {userItineraries.map((itinerary) => (
              <Picker.Item
                key={itinerary.id}
                label={`${itinerary.destination} (${itinerary.duration})`}
                value={itinerary.id}
              />
            ))}
          </Picker>
        </View>
      </View>
    );
  };

  const renderContextHeader = () => {
    if (!selectedItinerary) return null;

    return (
      <View style={styles.contextHeader}>
        <View style={styles.contextIcon}>
          <Ionicons name="location" size={20} color={Colours.accent} />
        </View>
        <View style={styles.contextInfo}>
          <Text style={styles.contextTitle}>
            Looking for travel buddies for your {selectedItinerary.destination} trip
          </Text>
          <Text style={styles.contextSubtitle}>
            {selectedItinerary.duration} • {selectedItinerary.budget} budget
            {selectedItinerary.interests.length > 0 && 
              ` • Interested in: ${selectedItinerary.interests.slice(0, 2).join(', ')}${selectedItinerary.interests.length > 2 ? '...' : ''}`
            }
          </Text>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colours.accent} />
        <Text style={styles.loadingText}>Loading your itineraries...</Text>
      </View>
    );
  }

  if (userItineraries.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Travel Buddies</Text>
        </View>
        
        <View style={styles.emptyContainer}>
          <Ionicons name="map-outline" size={80} color="#ccc" />
          <Text style={styles.emptyTitle}>No Itineraries Found</Text>
          <Text style={styles.emptySubtitle}>
            Create an itinerary first to find travel buddies who share your interests and destinations.
          </Text>
          <TouchableOpacity 
            style={styles.createItineraryButton}
            onPress={() => navigation.navigate('GenerateTrip')}
          >
            <Ionicons name="add-circle-outline" size={20} color={Colours.accent} />
            <Text style={styles.createItineraryButtonText}>Create Your First Itinerary</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Travel Buddies</Text>
          <Text style={styles.headerSubtitle}>
            {buddyMatches.length} matches found
          </Text>
        </View>
        <TouchableOpacity
          onPress={onRefresh}
          style={styles.refreshButton}
          disabled={refreshing}
        >
          <Ionicons 
            name={refreshing ? "hourglass-outline" : "refresh"} 
            size={24} 
            color={refreshing ? "#ccc" : "#fff"} 
          />
        </TouchableOpacity>
      </View>

      {renderItinerarySelector()}
      {renderContextHeader()}

      <FlatList
        data={buddyMatches}
        keyExtractor={(item) => `${item.userId}-${item.itineraryId}`}
        renderItem={renderBuddyCard}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={onRefresh}
            tintColor={Colours.accent}
            title="Finding matches..."
            titleColor={Colours.accent}
          />
        }
        ListEmptyComponent={() => (
          <View style={styles.emptyMatches}>
            <Ionicons name="people-outline" size={60} color="#ccc" />
            <Text style={styles.emptyMatchesTitle}>No matches for this trip</Text>
            <Text style={styles.emptyMatchesText}>
              Try selecting a different itinerary or create more travel plans to find compatible buddies.
            </Text>
          </View>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 15,
    fontSize: 16,
    fontFamily: 'Montserrat-Medium',
    color: '#666',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingTop: 50,
    paddingBottom: 15,
    backgroundColor: Colours.accent,
  },
  backButton: {
    padding: 5,
    marginRight: 15,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'Montserrat-Bold',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: 'rgba(255,255,255,0.8)',
    marginTop: 2,
  },
  refreshButton: {
    padding: 5,
  },
  selectorContainer: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  selectorLabel: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: '#333',
    marginBottom: 10,
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
  },
  picker: {
    height: 50,
  },
  contextHeader: {
    flexDirection: 'row',
    backgroundColor: '#f0f8ff',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  contextIcon: {
    marginRight: 12,
    marginTop: 2,
  },
  contextInfo: {
    flex: 1,
  },
  contextTitle: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: '#333',
    marginBottom: 4,
  },
  contextSubtitle: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    lineHeight: 18,
  },
  listContainer: {
    padding: 20,
    paddingBottom: 40,
  },
  buddyCard: {
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 20,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  avatarContainer: {
    marginRight: 15,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  defaultAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: Colours.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    color: '#fff',
  },
  nameContainer: {
    flex: 1,
  },
  userName: {
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    color: '#333',
    marginBottom: 5,
  },
  matchBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  matchBadgeText: {
    fontSize: 12,
    fontFamily: 'Montserrat-SemiBold',
    color: '#fff',
  },
  travelDetails: {
    marginBottom: 15,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  detailText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    marginLeft: 8,
    flex: 1,
  },
  interestsSection: {
    marginBottom: 20,
  },
  interestsLabel: {
    fontSize: 14,
    fontFamily: 'Montserrat-SemiBold',
    color: '#333',
    marginBottom: 8,
  },
  interestsTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  interestTag: {
    backgroundColor: '#e3f2fd',
    borderColor: Colours.accent,
    borderWidth: 1,
    borderRadius: 15,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginRight: 8,
    marginBottom: 6,
  },
  interestTagText: {
    fontSize: 12,
    fontFamily: 'Montserrat-Medium',
    color: Colours.accent,
  },
  moreInterestsText: {
    fontSize: 12,
    fontFamily: 'Montserrat-Medium',
    color: '#888',
    fontStyle: 'italic',
  },
  connectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colours.accent,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 25,
    gap: 8,
  },
  connectButtonDisabled: {
    backgroundColor: '#ccc',
  },
  connectButtonText: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: '#fff',
  },
  enterChatButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#27ae60', 
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 25,
    gap: 8,
  },
  enterChatButtonText: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: '#fff',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: 'Montserrat-Bold',
    color: '#666',
    marginTop: 20,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 16,
    fontFamily: 'Montserrat-Regular',
    color: '#888',
    textAlign: 'center',
    marginTop: 15,
    lineHeight: 24,
  },
  createItineraryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: Colours.accent,
    marginTop: 30,
  },
  createItineraryButtonText: {
    marginLeft: 8,
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: Colours.accent,
  },
  emptyMatches: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyMatchesTitle: {
    fontSize: 18,
    fontFamily: 'Montserrat-SemiBold',
    color: '#666',
    marginTop: 15,
  },
  emptyMatchesText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#888',
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 20,
  },
});

export default TravelBuddyRecs;