import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Dimensions,
  Alert,
  Modal
} from 'react-native';

import {auth, db, FieldValue} from '../../services/firebase';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Colours from '../../constants/colours';
import CustomButton from '../../components/CustomButton';
import CreateCommunityModal from '../../components/CreateCommunityModal';
import CommunityInfoModal from '../../components/CommunityInfoModal';

interface Community {
  id: string;
  name: string;
  description: string;
  filters: string[];
  memberCount: number;
  category: string;
  imageUrl: string;
  isActive: boolean;
  recentActivity: string;
  tags: string[];
  createdBy: string;
  createdAt: any;
  members: string[];
  isPublic: boolean;
}

const CommunitiesHome = ({ navigation }: any) => {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [filter, setFilter] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchText, setSearchText] = useState('');
  const [joinedCommunities, setJoinedCommunities] = useState<string[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  // Add this to your CommunitiesHome component state
const [creatorInfos, setCreatorInfos] = useState<{ [communityId: string]: { name: string; avatar?: string } }>({});
  const [selectedCommunity, setSelectedCommunity] = useState<Community | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(''); 
  
  const categories = ['All', 'Solo Travel', 'Adventure', 'Culture', 'Food', 'Budget', 'Luxury'];

  useEffect(() => {
    loadCommunities();
    loadJoinedCommunities();
  }, []);


const loadCreatorInfos = async (communities: Community[]) => {
  try {
    const creatorIds = communities.map(c => c.createdBy).filter(id => id && id !== 'system');
    const uniqueCreatorIds = [...new Set(creatorIds)];
    
    const creatorPromises = uniqueCreatorIds.map(async (creatorId) => {
      try {
        const userDoc = await db.collection('users').doc(creatorId).get();
        const userData = userDoc.data();
        return {
          id: creatorId,
          info: {
            name: userData?.displayName || userData?.name || 'Anonymous',
            avatar: userData?.photoURL || userData?.avatar
          }
        };
      } catch (error) {
        console.error(`Error loading creator ${creatorId}:`, error);
        return {
          id: creatorId,
          info: { name: 'Unknown User' }
        };
      }
    });

    const creatorResults = await Promise.all(creatorPromises);
    
    const creatorMap: { [communityId: string]: { name: string; avatar?: string } } = {};
    communities.forEach(community => {
      const creatorResult = creatorResults.find(r => r.id === community.createdBy);
      if (creatorResult) {
        creatorMap[community.id] = creatorResult.info;
      } else if (community.createdBy === 'system') {
        creatorMap[community.id] = { name: 'TakeOff Team' };
      }
    });

    setCreatorInfos(creatorMap);
  } catch (error) {
    console.error('Error loading creator infos:', error);
  }
};

//load creator info when communities change:
const loadCommunities = () => {
  const unsubscribe = db
    .collection('communities')
    .where('isPublic', '==', true)
    .orderBy('createdAt', 'desc')
    .onSnapshot(
      snapshot => {
        try {
          if (!snapshot) {
            console.warn('Communities snapshot is null');
            setError('Unable to load communities');
            setLoading(false);
            return;
          }

          if (snapshot.empty) {
            console.log('No communities found');
            setCommunities([]);
            setLoading(false);
            return;
          }

          const communityList = snapshot.docs
            .map(doc => {
              const data = doc.data();
              return {
                ...data,
                id: doc.id,
                memberCount: data.members?.length || 0
              } as Community;
            })
            .filter(community => 
              !community.tags?.includes('travel-buddies') && 
              community.category !== 'Travel Buddies'
            );

          setCommunities(communityList);
          setError('');
          setLoading(false);

          // Load creator information for all communities
          loadCreatorInfos(communityList);

        } catch (err) {
          console.error('Error processing communities snapshot:', err);
          setError('Failed to load communities');
          setLoading(false);
        }
      },
      error => {
        console.error('Firebase communities listener error:', error);
        const firebaseError = error as { code?: string; message?: string };
        if (firebaseError.code === 'permission-denied') {
          setError('Permission denied - check authentication');
        } else if (firebaseError.code === 'unavailable') {
          setError('Service temporarily unavailable');
        } else {
          setError('Failed to load communities');
        }
        setLoading(false);
      }
    );

  return unsubscribe;
};
  const loadJoinedCommunities = async () => {
    try {
      const uid = auth().currentUser?.uid;
      if (!uid) return;
      
      const userDoc = await db.collection('users').doc(uid).get();
      const userData = userDoc.data();
      if (userData?.joinedCommunities) {
        setJoinedCommunities(userData.joinedCommunities);
      }
    } catch (error) {
      console.error('Error loading joined communities:', error);
    }
  };

  
  const joinCommunity = async (community: Community) => {
    const uid = auth().currentUser?.uid;
    if (!uid) {
      Alert.alert('Authentication Required', 'Please log in to join communities.');
      return;
    }
    
    try {
      // Check if already joined
      if (joinedCommunities.includes(community.id)) {
        Alert.alert('Already Joined', 'You are already a member of this community!');
        return;
      }
      
      // Add to community members
      await db.collection('communities').doc(community.id).update({
        members: FieldValue.arrayUnion(uid),
      });
      
      // Add to user's joined communities
      await db.collection('users').doc(uid).set({
        joinedCommunities: FieldValue.arrayUnion(community.id),
      }, { merge: true });
      
      // Update local state
      setJoinedCommunities(prev => [...prev, community.id]);
      
      Alert.alert(
        'Welcome!', 
        `You've successfully joined ${community.name}. Start connecting with fellow travelers!`,
        [
          {
            text: 'View Community',
            onPress: () => navigation.navigate('CommunityChat', { 
              communityId: community.id,
              communityName: community.name 
            })
          },
          { text: 'OK', style: 'default' }
        ]
      );
    } catch (error) {
      console.error('Error joining community:', error);
      Alert.alert('Error', 'Failed to join community. Please try again.');
    }
  };
  
  const leaveCommunity = async (communityId: string) => {
    const uid = auth().currentUser?.uid;
    if (!uid) return;
    
    try {
      // Remove from community members
      await db.collection('communities').doc(communityId).update({
        members: FieldValue.arrayRemove(uid),
      });
      
      // Remove from user's joined communities
      await db.collection('users').doc(uid).set({
        joinedCommunities: FieldValue.arrayRemove(communityId),
      }, { merge: true });
      
      setJoinedCommunities(prev => prev.filter(id => id !== communityId));
      Alert.alert('Left Community', 'You have left this community.');
    } catch (error) {
      console.error('Error leaving community:', error);
      Alert.alert('Error', 'Failed to leave community. Please try again.');
    }
  };

const handleCommunityPress = (community: Community) => {
  const uid = auth().currentUser?.uid;
  if (!uid) {
    Alert.alert('Authentication Required', 'Please log in to access communities.');
    return;
  }

  // Check membership from multiple sources for reliability
  const isJoinedFromState = joinedCommunities.includes(community.id);
  const isJoinedFromCommunity = community.members.includes(uid);
  const isCreator = community.createdBy === uid;
  
  const isActuallyJoined = isJoinedFromState || isJoinedFromCommunity;
  
  console.log('Community Access Check:');
  console.log('- Community:', community.name);
  console.log('- User ID:', uid);
  console.log('- From State:', isJoinedFromState);
  console.log('- From Community:', isJoinedFromCommunity);
  console.log('- Is Creator:', isCreator);
  console.log('- Final Decision:', isActuallyJoined || isCreator ? 'ALLOW ACCESS' : 'SHOW MODAL');
  
  if (isActuallyJoined || isCreator) {
    // User has access - navigate to chat
    navigation.navigate('CommunityChat', { 
      communityId: community.id,
      communityName: community.name 
    });
  } else {
    // User doesn't have access - show info modal to join
    setSelectedCommunity(community);
  }

  // Sync state if there's a mismatch (self-healing)
  if (isJoinedFromCommunity && !isJoinedFromState) {
    console.log('Syncing state - adding to joinedCommunities');
    setJoinedCommunities(prev => [...prev, community.id]);
  } else if (isJoinedFromState && !isJoinedFromCommunity) {
    console.log('Syncing state - removing from joinedCommunities');
    setJoinedCommunities(prev => prev.filter(id => id !== community.id));
  }
};

  const getFilteredCommunities = () => {
    let filtered = communities;
    
    // Filter by category
    if (selectedCategory !== 'All') {
      filtered = filtered.filter(c => c.category === selectedCategory);
    }
    
    // Filter by search text
    if (searchText.trim()) {
      const search = searchText.toLowerCase();
      filtered = filtered.filter(c => 
        c.name.toLowerCase().includes(search) ||
        c.description.toLowerCase().includes(search) ||
        c.tags.some(tag => tag.toLowerCase().includes(search))
      );
    }
    
    // Filter by legacy filter field
    if (filter.trim()) {
      filtered = filtered.filter(c => 
        c.filters.includes(filter.toLowerCase())
      );
    }
    
    return filtered;
  };
  
  const renderCategoryFilter = () => (
    <ScrollView 
      horizontal 
      showsHorizontalScrollIndicator={false} 
      style={styles.categoryContainer}
      contentContainerStyle={{
        alignItems: 'flex-start',   
        paddingHorizontal: 20,
      }}
    >
      {categories.map(category => (
        <TouchableOpacity
          key={category}
          style={[
            styles.categoryButton,
            selectedCategory === category && styles.selectedCategoryButton
          ]}
          onPress={() => setSelectedCategory(category)}
        >
          <Text style={[
            styles.categoryText,
            selectedCategory === category && styles.selectedCategoryText
          ]}>
            {category}
          </Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );

const renderCommunityCard = ({ item }: { item: Community }) => {
  const uid = auth().currentUser?.uid;
  const isJoined = joinedCommunities.includes(item.id);
  const isCreator = item.createdBy === uid;
  const creatorInfo = creatorInfos[item.id];
  
  return (
    <TouchableOpacity 
      style={styles.communityCard}
      onPress={() => handleCommunityPress(item)}
    >
      <View style={styles.cardImageContainer}>
        <Image source={{ uri: item.imageUrl }} style={styles.cardImage} />
        <View style={styles.cardImageOverlay}>
          <View style={[
            styles.categoryBadge,
            { backgroundColor: getCategoryColor(item.category) }
          ]}>
            <Text style={styles.categoryBadgeText}>{item.category}</Text>
          </View>
          
          <View style={styles.badgeContainer}>
            {item.isActive && (
              <View style={styles.activeBadge}>
                <View style={styles.activeIndicator} />
                <Text style={styles.activeText}>Active</Text>
              </View>
            )}
            {/* creator badge with username */}
            {creatorInfo && (
              <View style={styles.creatorBadge}>
                <Ionicons name="person" size={12} color="#fff" />
                <Text style={styles.creatorText}>
                  {isCreator ? 'You' : creatorInfo.name}
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>
      
      <View style={styles.cardContent}>
        <View style={styles.cardHeader}>
          <Text style={styles.communityName} numberOfLines={1}>{item.name}</Text>
          <Text style={styles.memberCount}>{formatMemberCount(item.memberCount)} members</Text>
        </View>
        
        <Text style={styles.communityDescription} numberOfLines={2}>
          {item.description}
        </Text>
        
        {/* creator info section */}
        {creatorInfo && (
          <View style={styles.creatorInfoSection}>
            <View style={styles.creatorInfoContainer}>
              {creatorInfo.avatar ? (
                <Image source={{ uri: creatorInfo.avatar }} style={styles.smallCreatorAvatar} />
              ) : (
                <View style={styles.smallDefaultCreatorAvatar}>
                  <Text style={styles.smallCreatorAvatarText}>
                    {creatorInfo.name.charAt(0).toUpperCase()}
                  </Text>
                </View>
              )}
              <Text style={styles.createdByText}>
                Created by {isCreator ? 'You' : creatorInfo.name}
              </Text>
            </View>
          </View>
        )}
        
        <View style={styles.tagsContainer}>
          {item.tags.slice(0, 3).map((tag, index) => (
            <View key={index} style={styles.tag}>
              <Text style={styles.tagText}>{tag}</Text>
            </View>
          ))}
        </View>
        
        <View style={styles.cardFooter}>
          <View style={styles.activityContainer}>
            <Ionicons name="time-outline" size={12} color="#888" />
            <Text style={styles.activityText}>{item.recentActivity}</Text>
          </View>
          
          {isJoined ? (
            <View style={styles.joinedContainer}>
              <TouchableOpacity 
                style={styles.leaveButton}
                onPress={(e) => {
                  e.stopPropagation();
                  leaveCommunity(item.id);
                }}
              >
                <Text style={styles.leaveButtonText}>Leave</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.joinedButton}>
                <Ionicons name="checkmark" size={16} color="#fff" />
                <Text style={styles.joinedButtonText}>Joined</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity 
              style={styles.joinButton}
              onPress={(e) => {
                e.stopPropagation();
                joinCommunity(item);
              }}
            >
              <Ionicons name="add" size={16} color="#fff" />
              <Text style={styles.joinButtonText}>Join</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
};
  
  const getCategoryColor = (category: string) => {
    const colors: { [key: string]: string } = {
      'Solo Travel': '#3498db',
      'Adventure': '#e74c3c',
      'Culture': '#9b59b6',
      'Food': '#f39c12',
      'Budget': '#27ae60',
      'Luxury': '#8e44ad'
    };
    return colors[category] || Colours.accent;
  };
  
  const formatMemberCount = (count: number) => {
    if (count >= 1000) {
      return `${(count / 1000).toFixed(1)}k`;
    }
    return count.toString();
  };
  
  const filteredCommunities = getFilteredCommunities();

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Communities</Text>
        <Text style={styles.headerSubtitle}>Connect with fellow travelers worldwide</Text>
        
        {/* Travel Buddy Button */}
        <TouchableOpacity
          style={styles.travelBuddyButton}
          onPress={() => navigation.navigate('Travel Buddies')}
        >
          <Ionicons name="people" size={16} color="#fff" />
          <Text style={styles.travelBuddyButtonText}>Find Travel Buddies</Text>
        </TouchableOpacity>
      </View>
      
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#888" style={styles.searchIcon} />
        <TextInput
          placeholder="Search communities, tags, or interests..."
          style={styles.searchInput}
          value={searchText}
          onChangeText={setSearchText}
          placeholderTextColor="#888"
        />
        {searchText.length > 0 && (
          <TouchableOpacity onPress={() => setSearchText('')} style={styles.clearButton}>
            <Ionicons name="close-circle" size={20} color="#888" />
          </TouchableOpacity>
        )}
      </View>
      
      {/* Category Filter */}
      {renderCategoryFilter()}
      
      {/* Content Area */}
      <View style={styles.contentArea}>
        {filteredCommunities.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="people-outline" size={64} color="#ccc" />
            <Text style={styles.emptyTitle}>No communities found</Text>
            <Text style={styles.emptySubtitle}>
              {communities.length === 0 
                ? "Be the first to create a community for travelers like you!" 
                : "Try adjusting your search or category filter"}
            </Text>
          </View>
        ) : (
          <FlatList
            data={filteredCommunities}
            keyExtractor={(item) => item.id}
            renderItem={renderCommunityCard}
            showsVerticalScrollIndicator={false}
            style={styles.communitiesList}
            contentContainerStyle={styles.listContentContainer}
          />
        )}
      </View>

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => setShowCreateModal(true)}
      >
        <Ionicons name="add" size={28} color="#fff" />
      </TouchableOpacity>

      {/* Create Community Modal */}
      <CreateCommunityModal
        visible={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCommunityCreated={(community) => {
          setShowCreateModal(false);
        }}
      />

      {/* Community Info Modal */}
      <CommunityInfoModal
          visible={selectedCommunity !== null}
          community={selectedCommunity}
          onClose={() => setSelectedCommunity(null)}
          isUserMember={selectedCommunity ? joinedCommunities.includes(selectedCommunity.id) : false}
          onJoin={() => {
            if (selectedCommunity) {
              joinCommunity(selectedCommunity);
              setSelectedCommunity(null);
            }
          }}
          onLeave={() => {
            if (selectedCommunity) {
              leaveCommunity(selectedCommunity.id);
              setSelectedCommunity(null);
            }
          }}
          navigation={navigation}
        />
    </View>
  );
};

export default CommunitiesHome;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: 'Montserrat-Bold',
    color: '#333',
    marginBottom: 5,
    textAlign: 'center'
  },
  headerSubtitle: {
    fontSize: 16,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    marginBottom: 15,
    textAlign: 'center'
  },
  travelBuddyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colours.accent,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 20,
    alignSelf: 'flex-start',
    gap: 8,
  },
  travelBuddyButtonText: {
    fontSize: 14,
    fontFamily: 'Montserrat-SemiBold',
    color: '#fff',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginVertical: 15,
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 15,
    fontSize: 16,
    fontFamily: 'Montserrat-Regular',
    color: '#333',
  },
  clearButton: {
    padding: 5,
  },
  categoryContainer: {
    marginTop: 0,     
    marginBottom: 15,     
    maxHeight: 40,  
  },
  categoryContent:{
    alignItems: 'center',   
    paddingRight: 20,
  },
  categoryButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    marginRight: 10,
    backgroundColor: '#fff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  selectedCategoryButton: {
    backgroundColor: Colours.accent,
    borderColor: Colours.accent,
  },
  categoryText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    color: '#666',
  },
  selectedCategoryText: {
    color: '#fff',
  },
  contentArea: {
    flex: 1,
  },
  communitiesList: {
    flex: 1,
    paddingHorizontal: 20,
  },
  listContentContainer: {
    paddingBottom: 100,
  },
  communityCard: {
    backgroundColor: '#fff',
    borderRadius: 15,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    overflow: 'hidden',
  },
  cardImageContainer: {
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: 150,
    resizeMode: 'cover',
  },
  cardImageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    padding: 12,
    justifyContent: 'space-between',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  categoryBadgeText: {
    fontSize: 12,
    fontFamily: 'Montserrat-SemiBold',
    color: '#fff',
  },
  badgeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(46, 204, 113, 0.9)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  activeIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#fff',
    marginRight: 5,
  },
  activeText: {
    fontSize: 12,
    fontFamily: 'Montserrat-SemiBold',
    color: '#fff',
  },
  creatorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(241, 196, 15, 0.9)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  creatorText: {
    fontSize: 12,
    fontFamily: 'Montserrat-SemiBold',
    color: '#fff',
    marginLeft: 4,
  },
  cardContent: {
    padding: 15,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  communityName: {
    flex: 1,
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    color: '#333',
    marginRight: 10,
  },
  memberCount: {
    fontSize: 12,
    fontFamily: 'Montserrat-Medium',
    color: '#888',
  },
  communityDescription: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    lineHeight: 20,
    marginBottom: 10,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 15,
  },
  tag: {
    backgroundColor: '#f8f9fa',
    borderColor: '#e9ecef',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginRight: 6,
    marginBottom: 4,
  },
  tagText: {
    fontSize: 12,
    fontFamily: 'Montserrat-Medium',
    color: '#666',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  activityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  activityText: {
    fontSize: 12,
    fontFamily: 'Montserrat-Regular',
    color: '#888',
    marginLeft: 4,
  },
  joinedContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  joinButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colours.accent,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 5,
  },
  joinButtonText: {
    fontSize: 14,
    fontFamily: 'Montserrat-SemiBold',
    color: '#fff',
  },
  joinedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#27ae60',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 5,
  },
  joinedButtonText: {
    fontSize: 14,
    fontFamily: 'Montserrat-SemiBold',
    color: '#fff',
  },
  leaveButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e74c3c',
  },
  leaveButtonText: {
    fontSize: 12,
    fontFamily: 'Montserrat-Medium',
    color: '#e74c3c',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    color: '#666',
    marginTop: 20,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#888',
    textAlign: 'center',
    lineHeight: 20,
  },
  fab: {
    position: 'absolute',
    bottom: 32,
    right: 28,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colours.accent,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 8,
  },
creatorInfoSection: {
  marginBottom: 10,
},
creatorInfoContainer: {
  flexDirection: 'row',
  alignItems: 'center',
  marginBottom: 8,
},
smallCreatorAvatar: {
  width: 20,
  height: 20,
  borderRadius: 10,
  marginRight: 6,
},
smallDefaultCreatorAvatar: {
  width: 20,
  height: 20,
  borderRadius: 10,
  backgroundColor: '#f1c40f',
  justifyContent: 'center',
  alignItems: 'center',
  marginRight: 6,
},
smallCreatorAvatarText: {
  fontSize: 10,
  fontFamily: 'Montserrat-Bold',
  color: '#fff',
},
createdByText: {
  fontSize: 12,
  fontFamily: 'Montserrat-Medium',
  color: '#888',
  fontStyle: 'italic',
},
});