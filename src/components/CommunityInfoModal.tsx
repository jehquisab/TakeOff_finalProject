import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Image,
  ActivityIndicator,
  Alert
} from 'react-native';
import {auth, db, FieldValue} from '../services/firebase';
import { getCommunityMembersWithProfiles, UserProfile } from '../services/storageService';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Colours from '../constants/colours';

export interface Community {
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

interface CommunityInfoModalProps {
  visible: boolean;
  community: Community | null;
  onClose: () => void;
  onJoin: () => void;
  isUserMember?: boolean; 
  onLeave?: () => void; 
  navigation?: any;
}

interface MemberInfo {
  id: string;
  name: string;
  avatar?: string;
  isOnline?: boolean;
}

type CommunityMember = UserProfile & {
  isOnline?: boolean;
};

const CommunityInfoModal: React.FC<CommunityInfoModalProps> = ({
  visible,
  community,
  onClose,
  onJoin,
  isUserMember = false,
  onLeave,
  navigation,
}) => {
  const [members, setMembers] = useState<CommunityMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [creatorInfo, setCreatorInfo] = useState<MemberInfo | null>(null);

  useEffect(() => {
    if (community && visible) {
      loadCommunityMembers();
      loadCreatorInfo();
    }
  }, [community, visible]);

  const loadCommunityMembers = async () => {
    if (!community) {
      // fake members fallback
      setMembers([
        { uid: '1', displayName: 'Sarah Chen', username: 'sarah_chen', isOnline: true },
      ]);
      return;
    }

    setLoadingMembers(true);
    try {
      const memberProfiles = await getCommunityMembersWithProfiles(community.id, 10);
      const membersWithStatus = memberProfiles.map(profile => ({
        ...profile,
        isOnline: Math.random() > 0.5 
      }));
      
      setMembers(membersWithStatus);
    } catch (error) {
      console.error('Error loading members:', error);
    } finally {
      setLoadingMembers(false);
    }
  };

  const loadCreatorInfo = async () => {
    if (!community || community.createdBy === 'system') {
      setCreatorInfo({ id: 'system', name: 'TakeOff Team' });
      return;
    }

    try {
      const userDoc = await db
                            .collection('users')
                            .doc(community.createdBy)
                            .get();
      const userData = userDoc.data();
      setCreatorInfo({
        id: community.createdBy,
        name: userData?.displayName || userData?.name || 'Anonymous',
        avatar: userData?.photoURL || userData?.avatar
      });
    } catch (error) {
      console.error('Error loading creator info:', error);
      setCreatorInfo({ id: community.createdBy, name: 'Unknown' });
    }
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

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'Recently';
    
    try {
      const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
      return date.toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
      });
    } catch {
      return 'Recently';
    }
  };

  const handleJoin = () => {
    Alert.alert(
      'Join Community',
      `Are you sure you want to join ${community?.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Join', onPress: onJoin, style: 'default' }
      ]
    );
  };

  const handleLeave = () => {
    Alert.alert(
      'Leave Community',
      `Are you sure you want to leave ${community?.name}? You can rejoin anytime.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Leave', 
          style: 'destructive',
          onPress: () => {
            onLeave && onLeave();
            onClose();
          }
        }
      ]
    );
  };

  if (!community) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Community Info</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Community Image and Basic Info */}
          <View style={styles.imageContainer}>
            <Image source={{ uri: community.imageUrl?.toString() }} style={styles.communityImage} />
            <View style={styles.imageOverlay}>
              <View style={[
                styles.categoryBadge,
                { backgroundColor: getCategoryColor(community.category) }
              ]}>
                <Text style={styles.categoryBadgeText}>{community.category}</Text>
              </View>
              {community.isActive && (
                <View style={styles.activeBadge}>
                  <View style={styles.activeIndicator} />
                  <Text style={styles.activeText}>Active</Text>
                </View>
              )}
            </View>
          </View>

          {/* Community Details */}
          <View style={styles.detailsContainer}>
            <View style={styles.titleContainer}>
              <Text style={styles.communityName}>{community.name}</Text>
              <View style={styles.memberCountContainer}>
                <Ionicons name="people" size={16} color="#888" />
                <Text style={styles.memberCountText}>
                  {formatMemberCount(community.memberCount)} members
                </Text>
              </View>
            </View>

            <Text style={styles.description}>{community.description}</Text>

            {/* Tags */}
            {community.tags && community.tags.length > 0 && (
              <View style={styles.tagsSection}>
                <Text style={styles.sectionTitle}>Tags</Text>
                <View style={styles.tagsContainer}>
                  {community.tags.map((tag, index) => (
                    <View key={index} style={styles.tag}>
                      <Text style={styles.tagText}>{tag}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Community Stats */}
            <View style={styles.statsSection}>
              <Text style={styles.sectionTitle}>Community Stats</Text>
              <View style={styles.statsContainer}>
                <View style={styles.statItem}>
                  <Ionicons name="calendar-outline" size={20} color={Colours.accent} />
                  <View>
                    <Text style={styles.statValue}>Created</Text>
                    <Text style={styles.statLabel}>{formatDate(community.createdAt)}</Text>
                  </View>
                </View>
                <View style={styles.statItem}>
                  <Ionicons name="time-outline" size={20} color={Colours.accent} />
                  <View>
                    <Text style={styles.statValue}>Last Activity</Text>
                    <Text style={styles.statLabel}>{community.recentActivity}</Text>
                  </View>
                </View>
                <View style={styles.statItem}>
                  <Ionicons name={community.isPublic ? "globe-outline" : "lock-closed-outline"} size={20} color={Colours.accent} />
                  <View>
                    <Text style={styles.statValue}>Privacy</Text>
                    <Text style={styles.statLabel}>{community.isPublic ? 'Public' : 'Private'}</Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Creator Info */}
            {creatorInfo && (
              <View style={styles.creatorSection}>
                <Text style={styles.sectionTitle}>Created by</Text>
                <View style={styles.creatorInfo}>
                  {creatorInfo.avatar ? (
                    <Image source={{ uri: creatorInfo.avatar }} style={styles.creatorAvatar} />
                  ) : (
                    <View style={styles.defaultCreatorAvatar}>
                      <Text style={styles.creatorAvatarText}>
                        {creatorInfo.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <View style={styles.creatorDetails}>
                    <Text style={styles.creatorName}>{creatorInfo.name}</Text>
                    <View style={styles.creatorBadge}>
                      <Text style={styles.creatorBadgeText}>Community Creator</Text>
                    </View>
                  </View>
                </View>
              </View>
            )}

            {/* Members Preview */}
            <View style={styles.membersSection}>
              <View style={styles.membersSectionHeader}>
                <Text style={styles.sectionTitle}>Members</Text>
                <Text style={styles.membersSeeAll}>
                  {community.memberCount > 5 ? `+${community.memberCount - 5} more` : ''}
                </Text>
              </View>
              
              {loadingMembers ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="small" color={Colours.accent} />
                  <Text style={styles.loadingText}>Loading members...</Text>
                </View>
              ) : (
                <View style={styles.membersList}>
                  {members.slice(0, 5).map((member, index) => (
                    <View key={member.uid} style={styles.memberItem}>
                      {member.photoURL ? (
                        <Image source={{ uri: member.photoURL }} style={styles.memberAvatar} />
                      ) : (
                        <View style={styles.defaultMemberAvatar}>
                          <Text style={styles.memberAvatarText}>
                            {member.displayName.charAt(0).toUpperCase()}
                          </Text>
                        </View>
                      )}
                      <View style={styles.memberInfo}>
                        <Text style={styles.memberName}>{member.displayName}</Text>
                        <Text style={styles.memberUsername}>@{member.username}</Text>
                        <View>
                          <Text style={styles.onlineStatusText}>
                            {member.isOnline ? 'Online' : 'Offline'}
                          </Text>
                        </View>
                      </View>
                      {member.isOnline && <View style={styles.onlineIndicator} />}
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* Community Guidelines */}
            <View style={styles.guidelinesSection}>
              <Text style={styles.sectionTitle}>Community Guidelines</Text>
              <Text style={styles.guidelinesText}>
                • Keep discussions travel-related and respectful{'\n'}
                • No spam, self-promotion, or inappropriate content{'\n'}
                • Help create a welcoming environment for all travelers{'\n'}
                • Report any issues to community moderators
              </Text>
            </View>
          </View>
        </ScrollView>
  {/* Enhanced Join/Leave Button Container */}
        <View style={styles.joinContainer}>
          {isUserMember ? (
            // User is already a member - show options
            <View style={styles.memberButtonsContainer}>
              <TouchableOpacity 
                style={styles.enterChatButton} 
                onPress={() => {
                   onClose();
                  if (navigation && community) {
                    navigation.navigate('CommunityChat', {
                      communityId: community.id,
                      communityName: community.name
                    });
                  }
                }}
              >
                <Ionicons name="chatbubbles" size={20} color="#fff" />
                <Text style={styles.enterChatButtonText}>Enter Chat</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.leaveButton} 
                onPress={handleLeave}
              >
                <Ionicons name="exit-outline" size={20} color="#e74c3c" />
                <Text style={styles.leaveButtonText}>Leave</Text>
              </TouchableOpacity>
            </View>
          ) : (
            // User is not a member - show join button
            <TouchableOpacity style={styles.joinButton} onPress={handleJoin}>
              <Ionicons name="add-circle" size={20} color="#fff" />
              <Text style={styles.joinButtonText}>Join Community</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
};

export default CommunityInfoModal;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 15,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'Montserrat-Bold',
    color: '#333',
  },
  content: {
    flex: 1,
  },
  imageContainer: {
    position: 'relative',
  },
  communityImage: {
    width: '100%',
    height: 200,
    resizeMode: 'cover',
  },
  imageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    padding: 15,
    justifyContent: 'space-between',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
  },
  categoryBadgeText: {
    fontSize: 14,
    fontFamily: 'Montserrat-SemiBold',
    color: '#fff',
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    backgroundColor: 'rgba(46, 204, 113, 0.9)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
  },
  activeIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fff',
    marginRight: 6,
  },
  activeText: {
    fontSize: 14,
    fontFamily: 'Montserrat-SemiBold',
    color: '#fff',
  },
  detailsContainer: {
    padding: 20,
  },
  titleContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 15,
  },
  communityName: {
    flex: 1,
    fontSize: 24,
    fontFamily: 'Montserrat-Bold',
    color: '#333',
    marginRight: 15,
  },
  memberCountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  memberCountText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    color: '#888',
    marginLeft: 5,
  },
  description: {
    fontSize: 16,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    lineHeight: 24,
    marginBottom: 25,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    color: '#333',
    marginBottom: 15,
  },
  tagsSection: {
    marginBottom: 25,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tag: {
    backgroundColor: '#fff',
    borderColor: '#e9ecef',
    borderWidth: 1,
    borderRadius: 15,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
    marginBottom: 8,
  },
  tagText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    color: '#666',
  },
  statsSection: {
    marginBottom: 25,
  },
  statsContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  statValue: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: '#333',
    marginLeft: 12,
  },
  statLabel: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    marginLeft: 12,
  },
  creatorSection: {
    marginBottom: 25,
  },
  creatorInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  creatorAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 15,
  },
  defaultCreatorAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: Colours.accent,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  creatorAvatarText: {
    fontSize: 20,
    fontFamily: 'Montserrat-Bold',
    color: '#fff',
  },
  creatorDetails: {
    flex: 1,
  },
  creatorName: {
    fontSize: 18,
    fontFamily: 'Montserrat-SemiBold',
    color: '#333',
    marginBottom: 5,
  },
  creatorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  creatorBadgeText: {
    fontSize: 12,
    fontFamily: 'Montserrat-Medium',
    color: '#f1c40f',
    marginLeft: 5,
  },
  membersSection: {
    marginBottom: 25,
  },
  membersSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  membersSeeAll: {
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    color: Colours.accent,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    marginLeft: 10,
  },
  membersList: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  memberItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
    position: 'relative',
  },
  memberAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  defaultMemberAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#bdc3c7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  memberAvatarText: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: '#fff',
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: '#333',
    marginBottom: 3,
  },
  memberUsername: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    marginBottom: 3,
  },
  onlineStatusText: {
    fontSize: 12,
    fontFamily: 'Montserrat-Medium',
    color: '#262626ff',
  },
  onlineIndicator: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#27ae60',
    position: 'absolute',
    right: 0,
    top: 0,
  },
  guidelinesSection: {
    marginBottom: 20,
  },
  guidelinesText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    lineHeight: 20,
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  joinContainer: {
    padding: 20,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
  },
  joinButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colours.accent,
    paddingVertical: 15,
    borderRadius: 12,
  },
  joinButtonText: {
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    color: '#fff',
    marginLeft: 8,
  },
   memberButtonsContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  enterChatButton: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#27ae60', 
    paddingVertical: 15,
    borderRadius: 12,
    gap: 8,
  },
  enterChatButtonText: {
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    color: '#fff',
  },
  leaveButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    paddingVertical: 15,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#e74c3c',
    gap: 5,
  },
  leaveButtonText: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: '#e74c3c',
  },
});