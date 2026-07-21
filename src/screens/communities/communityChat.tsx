import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  FlatList,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
  ActivityIndicator,
  ActionSheetIOS
} from 'react-native';
import {auth, db, FieldValue} from '../../services/firebase'
import Ionicons from 'react-native-vector-icons/Ionicons';
import { launchImageLibrary, launchCamera, MediaType, ImagePickerResponse } from 'react-native-image-picker';
import Colours from '../../constants/colours';
import CommunityInfoModal, {Community} from '../../components/CommunityInfoModal';

interface Message {
  id: string;
  content: string;
  senderId: string;
  senderName?: string;
  senderAvatar?: string;
  timestamp: any;
  type: 'text' | 'system' | 'image';
  imageUrl?: string;
  imageWidth?: number;
  imageHeight?: number;
  edited?: boolean;
  reactions?: { [emoji: string]: string[] }; // emoji -> array of user IDs
}

interface User {
  id: string;
  name: string;
  avatar?: string;
  isOnline?: boolean;
  lastSeen?: any;
}

const CommunityChat = ({ route, navigation }: any) => {
  const { communityId, communityName } = route.params;

  const [isCurrentUserMember, setIsCurrentUserMember] = useState(false);

  const [infoVisible, setInfoVisible] = useState(false);
  const [community, setCommunity] = useState<Community | null>(null);

  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [users, setUsers] = useState<{ [key: string]: User }>({});
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  
  const flatListRef = useRef<FlatList>(null);
  
useEffect(() => {
  const currentUser = auth().currentUser;
  if (community && currentUser && currentUser.uid) {
    const currentUserId = currentUser.uid;
    setIsCurrentUserMember(community.members.includes(currentUserId));
  }
}, [community]);

  useEffect(() => {
    // Set up current user
    const user = auth().currentUser;
    if (user) {
      setCurrentUser({
        id: user.uid,
        name: user.displayName || 'Anonymous',
        avatar: user.photoURL || undefined
      });
    }
    
    // Listen to messages
    const unsubMessages = db
      .collection('communities')
      .doc(communityId)
      .collection('messages')
      .orderBy('timestamp', 'asc')
      .onSnapshot(snapshot => {
        const messageList = snapshot.docs.map(doc => ({
          id: doc.id,
          ...(doc.data() as any),
        })) as Message[];
        setMessages(messageList);
        setLoading(false);
        
        // Scroll to bottom when new message arrives
        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
      });
    
    loadCommunityMembers();
    
    return () => {
      unsubMessages();
    };
  }, [communityId]);
  
  
  useEffect(() => {
  if (!communityId) return;

  const unsub = db
    .collection('communities')
    .doc(communityId)
    .onSnapshot((snap) => {
      if (!snap.exists) {
        setCommunity(null);
        return;
      }
      const data = snap.data() || {};
      setCommunity({
        id: snap.id,
        name: data.name ?? '',
        description: data.description ?? '',
        filters: data.filters ?? [],
        memberCount: Array.isArray(data.members) ? data.members.length : (data.memberCount ?? 0),
        category: data.category ?? 'General',
        imageUrl: data.imageUrl ?? '',
        isActive: !!data.isActive,
        recentActivity: data.recentActivity ?? 'Recently',
        tags: data.tags ?? [],
        createdBy: data.createdBy ?? 'system',
        createdAt: data.createdAt ?? null,
        members: data.members ?? [],
        isPublic: data.isPublic ?? true,
      } as Community);
    });

  return () => unsub();
}, [communityId]);



  const loadCommunityMembers = async () => {
    try {
    } catch (error) {
      console.error('Error loading community members:', error);
    }
  };
  
  const sendMessage = async (messageData: Partial<Message> = {}) => {
    const uid = auth().currentUser?.uid;
    const userName = auth().currentUser?.displayName || 'Anonymous';
    
    if (!uid || (!text.trim() && !messageData.imageUrl)) return;
    
    setSending(true);
    try {
      await db
        .collection('communities')
        .doc(communityId)
        .collection('messages')
        .add({
          content: text.trim() || '',
          senderId: uid,
          senderName: userName,
          senderAvatar: auth().currentUser?.photoURL || null,
          timestamp: FieldValue.serverTimestamp(),
          type: messageData.type || 'text',
          imageUrl: messageData.imageUrl || null,
          imageWidth: messageData.imageWidth || null,
          imageHeight: messageData.imageHeight || null,
          reactions: {},
          edited: false,
          ...messageData
        });
      
      setText('');
      setReplyingTo(null);
    } catch (error) {
      console.error('Error sending message:', error);
      Alert.alert('Error', 'Failed to send message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const showImagePicker = () => {
    const options = [
      'Take Photo',
      'Choose from Library',
      'Cancel'
    ];

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options,
          cancelButtonIndex: 2,
        },
        (buttonIndex) => {
          if (buttonIndex === 0) {
            openCamera();
          } else if (buttonIndex === 1) {
            openImageLibrary();
          }
        }
      );
    } else {
      Alert.alert(
        'Select Image',
        'Choose an option',
        [
          { text: 'Take Photo', onPress: openCamera },
          { text: 'Choose from Library', onPress: openImageLibrary },
          { text: 'Cancel', style: 'cancel' }
        ]
      );
    }
  };

  const openCamera = () => {
    const options = {
      mediaType: 'photo' as MediaType,
      //quality: 2,
      maxWidth: 1024,
      maxHeight: 1024,
    };

    launchCamera(options, handleImageResponse);
  };

  const openImageLibrary = () => {
    const options = {
      mediaType: 'photo' as MediaType,
      //quality: 0.8,
      maxWidth: 1024,
      maxHeight: 1024,
    };

    launchImageLibrary(options, handleImageResponse);
  };

  const handleImageResponse = (response: ImagePickerResponse) => {
    if (response.didCancel || response.errorMessage) {
      return;
    }

    const asset = response.assets?.[0];
    if (!asset || !asset.uri) {
      return;
    }

    setUploadingImage(true);
    
    // Simulate upload delay
    setTimeout(() => {
      sendMessage({
        type: 'image',
        imageUrl: asset.uri,
        imageWidth: asset.width || 300,
        imageHeight: asset.height || 200,
        content: '' // No text content for image messages
      });
      setUploadingImage(false);
    }, 1000);
  };
  
  const addReaction = async (messageId: string, emoji: string) => {
    const uid = auth().currentUser?.uid;
    if (!uid) return;
    
    try {
      const messageRef = db
        .collection('communities')
        .doc(communityId)
        .collection('messages')
        .doc(messageId);
      
      const messageDoc = await messageRef.get();
      const messageData = messageDoc.data();
      
      if (messageData) {
        const reactions = messageData.reactions || {};
        const emojiReactions = reactions[emoji] || [];
        
        if (emojiReactions.includes(uid)) {
          // Remove reaction
          reactions[emoji] = emojiReactions.filter((id: string) => id !== uid);
          if (reactions[emoji].length === 0) {
            delete reactions[emoji];
          }
        } else {
          // Add reaction
          reactions[emoji] = [...emojiReactions, uid];
        }
        
        await messageRef.update({ reactions });
      }
    } catch (error) {
      console.error('Error adding reaction:', error);
    }
  };
  
  const formatTime = (timestamp: any) => {
    if (!timestamp) return '';
    
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    
    return date.toLocaleDateString();
  };
  
  const isMyMessage = (senderId: string) => {
    return senderId === auth().currentUser?.uid;
  };

  const renderImageMessage = (item: Message, isMe: boolean) => {
    const maxWidth = Dimensions.get('window').width * 0.7;
    const aspectRatio = (item.imageWidth && item.imageHeight) ? item.imageWidth / item.imageHeight : 1;
    const imageWidth = Math.min(maxWidth, item.imageWidth || maxWidth);
    const imageHeight = imageWidth / aspectRatio;

    return (
      <TouchableOpacity
        style={[
          styles.imageMessageContainer,
          { width: imageWidth },
          isMe && styles.myImageMessage
        ]}
      >
        <Image
          source={{ uri: item.imageUrl }}
          style={[
            styles.messageImage,
            { width: imageWidth, height: Math.min(imageHeight, 300) }
          ]}
          resizeMode="cover"
        />
        {item.content && (
          <View style={[styles.imageCaption, isMe && styles.myImageCaption]}>
            <Text style={[styles.messageCaptionText, isMe && styles.myMessageText]}>
              {item.content}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };
  
  const renderMessage = ({ item, index }: { item: Message; index: number }) => {
    const isMe = isMyMessage(item.senderId);
    const showAvatar = index === 0 || messages[index - 1].senderId !== item.senderId;
    
    if (item.type === 'system') {
      return (
        <View style={styles.systemMessageContainer}>
          <Text style={styles.systemMessageText}>{item.content}</Text>
        </View>
      );
    }
    
    return (
      <View style={[styles.messageContainer, isMe && styles.myMessageContainer]}>
        {!isMe && showAvatar && (
          <View style={styles.avatarContainer}>
            {item.senderAvatar ? (
              <Image source={{ uri: item.senderAvatar }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.defaultAvatar]}>
                <Text style={styles.avatarText}>
                  {(item.senderName || 'A').charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
          </View>
        )}
        
        {!isMe && !showAvatar && <View style={styles.avatarSpacer} />}
        
        <View style={[styles.messageContent, isMe && styles.myMessageContent]}>
          {!isMe && showAvatar && (
            <Text style={styles.senderName}>{item.senderName || 'Anonymous'}</Text>
          )}
          
          {item.type === 'image' ? (
            renderImageMessage(item, isMe)
          ) : (
            <View style={[styles.messageBubble, isMe && styles.myMessageBubble]}>
              <Text style={[styles.messageText, isMe && styles.myMessageText]}>
                {item.content}
              </Text>
            </View>
          )}
          
          {item.reactions && Object.keys(item.reactions).length > 0 && (
            <View style={styles.reactionsContainer}>
              {Object.entries(item.reactions).map(([emoji, userIds]) => (
                <TouchableOpacity
                  key={emoji}
                  style={[
                    styles.reactionBubble,
                    userIds.includes(auth().currentUser?.uid || '') && styles.myReaction
                  ]}
                  onPress={() => addReaction(item.id, emoji)}
                >
                  <Text style={styles.reactionEmoji}>{emoji}</Text>
                  <Text style={styles.reactionCount}>{userIds.length}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          
          <View style={[styles.messageFooter, isMe && styles.myMessageFooter]}>
            <Text style={styles.timestamp}>{formatTime(item.timestamp)}</Text>
            
            <View style={styles.messageActions}>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => addReaction(item.id, '👍')}
              >
                <Ionicons name="thumbs-up-outline" size={14} color="#888" />
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => addReaction(item.id, '❤️')}
              >
                <Ionicons name="heart-outline" size={14} color="#888" />
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => addReaction(item.id, '😂')}
              >
                <Text style={styles.emojiButton}>😂</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    );
  };
  
  const renderHeader = () => (
    <View style={styles.header}>
      <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
        <Ionicons name="arrow-back" size={24} color="#fff" />
      </TouchableOpacity>
      
      <View style={styles.headerContent}>
        <Text style={styles.headerTitle}>{communityName || 'Community Chat'}</Text>
        <Text style={styles.headerSubtitle}>{messages.length} messages</Text>
      </View>
      
      <TouchableOpacity style={styles.headerAction} onPress={() => setInfoVisible(true)}>
        <Ionicons name="information-circle-outline" size={24} color="#fff" />
      </TouchableOpacity>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colours.accent} />
        <Text style={styles.loadingText}>Loading messages...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {renderHeader()}
      
      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={item => item.id}
        style={styles.messagesList}
        contentContainerStyle={styles.messagesContent}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="chatbubbles-outline" size={64} color="#ccc" />
            <Text style={styles.emptyTitle}>Start the conversation!</Text>
            <Text style={styles.emptySubtitle}>Be the first to share something with the community</Text>
          </View>
        }
      />
      
      {replyingTo && (
        <View style={styles.replyContainer}>
          <Text style={styles.replyLabel}>Replying to {replyingTo.senderName}</Text>
          <Text style={styles.replyText} numberOfLines={1}>{replyingTo.content}</Text>
          <TouchableOpacity onPress={() => setReplyingTo(null)}>
            <Ionicons name="close" size={20} color="#888" />
          </TouchableOpacity>
        </View>
      )}

      {/* Image uploading indicator */}
      {uploadingImage && (
        <View style={styles.uploadingContainer}>
          <ActivityIndicator size="small" color={Colours.accent} />
          <Text style={styles.uploadingText}>Sending image...</Text>
        </View>
      )}
      
      <View style={styles.inputContainer}>
        <View style={styles.inputWrapper}>
          <TextInput
            placeholder="Type a message..."
            value={text}
            onChangeText={setText}
            style={styles.textInput}
            multiline
            maxLength={500}
            placeholderTextColor="#888"
            editable={!uploadingImage}
          />
          
          <TouchableOpacity 
            style={styles.attachButton}
            onPress={showImagePicker}
            disabled={uploadingImage || sending}
          >
            <Ionicons 
              name="camera" 
              size={20} 
              color={uploadingImage || sending ? "#ccc" : "#888"} 
            />
          </TouchableOpacity>
        </View>
        
        <TouchableOpacity 
          style={[
            styles.sendButton,
            (!text.trim() || sending || uploadingImage) && styles.sendButtonDisabled
          ]}
          onPress={() => sendMessage()}
          disabled={!text.trim() || sending || uploadingImage}
        >
          {sending ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Ionicons name="send" size={20} color="#fff" />
          )}
        </TouchableOpacity>
      </View>
      <CommunityInfoModal
        visible={infoVisible}
        community={community}
        onClose={() => setInfoVisible(false)}
        isUserMember={isCurrentUserMember}
        onJoin={async () => {
          const uid = auth().currentUser?.uid;
          if (!uid || !community) return;

          try {
            // Add user to community
            await db.collection('communities').doc(community.id).update({
              members: FieldValue.arrayUnion(uid),
            });

            // Track joined community on user doc
            await db.collection('users').doc(uid).set(
              { joinedCommunities: FieldValue.arrayUnion(community.id) },
              { merge: true }
            );

            setIsCurrentUserMember(true); // Update local state
            setInfoVisible(false);
          } catch (err) {
            console.error('Error joining community:', err);
            Alert.alert('Error', 'Failed to join community. Please try again.');
          }
        }}
        onLeave={async () => {
          const uid = auth().currentUser?.uid;
          if (!uid || !community) return;

          try {
            // Remove user from community
            await db.collection('communities').doc(community.id).update({
              members: FieldValue.arrayRemove(uid),
            });

            // Remove from user's joined communities
            await db.collection('users').doc(uid).set(
              { joinedCommunities: FieldValue.arrayRemove(community.id) },
              { merge: true }
            );

            setIsCurrentUserMember(false); // Update local state
            setInfoVisible(false);
            
            // Navigate back since user left the community
            navigation.goBack();
            
          } catch (err) {
            console.error('Error leaving community:', err);
            Alert.alert('Error', 'Failed to leave community. Please try again.');
          }
        }}
        navigation={navigation} // Pass navigation for "Enter Chat" functionality
      />

    </KeyboardAvoidingView>
  );
};

export default CommunityChat;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },
  loadingText: {
    marginTop: 10,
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
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  backButton: {
    padding: 5,
    marginRight: 10,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 12,
    fontFamily: 'Montserrat-Regular',
    color: 'rgba(255,255,255,0.8)',
    marginTop: 2,
  },
  headerAction: {
    padding: 5,
  },
  messagesList: {
    flex: 1,
  },
  messagesContent: {
    padding: 15,
    flexGrow: 1,
  },
  messageContainer: {
    flexDirection: 'row',
    marginBottom: 15,
    alignItems: 'flex-end',
  },
  myMessageContainer: {
    flexDirection: 'row-reverse',
  },
  systemMessageContainer: {
    alignItems: 'center',
    marginVertical: 10,
  },
  systemMessageText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    color: '#888',
    backgroundColor: 'rgba(0,0,0,0.05)',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 15,
    textAlign: 'center',
  },
  avatarContainer: {
    marginRight: 8,
  },
  avatarSpacer: {
    width: 40,
    marginRight: 8,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  defaultAvatar: {
    backgroundColor: Colours.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontFamily: 'Montserrat-SemiBold',
    color: '#fff',
  },
  messageContent: {
    flex: 1,
    maxWidth: '75%',
  },
  myMessageContent: {
    alignItems: 'flex-end',
    marginRight: 8,
  },
  senderName: {
    fontSize: 12,
    fontFamily: 'Montserrat-SemiBold',
    color: '#666',
    marginBottom: 4,
    marginLeft: 12,
  },
  messageBubble: {
    backgroundColor: '#fff',
    borderRadius: 18,
    paddingHorizontal: 15,
    paddingVertical: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  myMessageBubble: {
    backgroundColor: Colours.accent,
  },
  messageText: {
    fontSize: 15,
    fontFamily: 'Montserrat-Regular',
    color: '#333',
    lineHeight: 20,
  },
  myMessageText: {
    color: '#fff',
  },
  imageMessageContainer: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  myImageMessage: {
    alignSelf: 'flex-end',
  },
  messageImage: {
    borderRadius: 12,
  },
  imageCaption: {
    padding: 10,
    backgroundColor: '#fff',
  },
  myImageCaption: {
    backgroundColor: Colours.accent,
  },
  messageCaptionText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#333',
  },
  reactionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 5,
    gap: 4,
  },
  reactionBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  myReaction: {
    backgroundColor: '#e3f2fd',
    borderWidth: 1,
    borderColor: Colours.accent,
  },
  reactionEmoji: {
    fontSize: 12,
    marginRight: 2,
  },
  reactionCount: {
    fontSize: 10,
    fontFamily: 'Montserrat-Medium',
    color: '#666',
  },
  messageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginLeft: 12,
  },
  myMessageFooter: {
    justifyContent: 'flex-end',
    marginLeft: 0,
    marginRight: 12,
  },
  timestamp: {
    fontSize: 11,
    fontFamily: 'Montserrat-Regular',
    color: '#888',
    marginRight: 8,
  },
  messageActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    padding: 4,
  },
  emojiButton: {
    fontSize: 12,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    color: '#666',
    marginTop: 15,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#888',
    textAlign: 'center',
    lineHeight: 20,
  },
  replyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e3f2fd',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
  },
  replyLabel: {
    fontSize: 12,
    fontFamily: 'Montserrat-SemiBold',
    color: Colours.accent,
    marginRight: 8,
  },
  replyText: {
    flex: 1,
    fontSize: 12,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    marginRight: 8,
  },
  uploadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e3f2fd',
    paddingVertical: 10,
    paddingHorizontal: 15,
  },
  uploadingText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    color: Colours.accent,
    marginLeft: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 15,
    paddingVertical: 10,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
  },
  inputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#f8f9fa',
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 10,
    marginRight: 10,
    minHeight: 40,
    maxHeight: 100,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'Montserrat-Regular',
    color: '#333',
    textAlignVertical: 'center',
    paddingVertical: 0,
  },
  attachButton: {
    padding: 5,
    marginLeft: 5,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colours.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#ccc',
  },
});