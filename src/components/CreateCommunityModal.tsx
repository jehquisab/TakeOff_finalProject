import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { auth, db, FieldValue } from '../services/firebase';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Colours from '../constants/colours';

interface CreateCommunityModalProps {
  visible: boolean;
  onClose: () => void;
  onCommunityCreated: (community: any) => void;
}

const CreateCommunityModal: React.FC<CreateCommunityModalProps> = ({
  visible,
  onClose,
  onCommunityCreated
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [tags, setTags] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [loading, setLoading] = useState(false);

  const categories = ['Solo Travel', 'Adventure', 'Culture', 'Food', 'Budget', 'Luxury'];
  
  // Default images for categories
  const defaultImages: { [key: string]: string } = {
    'Solo Travel': 'https://images.unsplash.com/photo-1490730141103-6cac27aaab94?w=300&h=200&fit=crop',
    'Adventure': 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=300&h=200&fit=crop',
    'Culture': 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=300&h=200&fit=crop',
    'Food': 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=300&h=200&fit=crop',
    'Budget': 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=300&h=200&fit=crop',
    'Luxury': 'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=300&h=200&fit=crop'
  };

  const resetForm = () => {
    setName('');
    setDescription('');
    setSelectedCategory('');
    setTags('');
    setImageUrl('');
    setIsPublic(true);
  };

  const validateForm = () => {
    if (!name.trim()) {
      Alert.alert('Validation Error', 'Community name is required');
      return false;
    }
    if (!description.trim()) {
      Alert.alert('Validation Error', 'Description is required');
      return false;
    }
    if (!selectedCategory) {
      Alert.alert('Validation Error', 'Please select a category');
      return false;
    }
    if (name.length > 50) {
      Alert.alert('Validation Error', 'Community name must be 50 characters or less');
      return false;
    }
    if (description.length > 200) {
      Alert.alert('Validation Error', 'Description must be 200 characters or less');
      return false;
    }
    return true;
  };

  const handleCreateCommunity = async () => {
    if (!validateForm()) return;

    const uid = auth().currentUser?.uid;
    let userDisplayName = null;
    
    if (!uid) {
      Alert.alert('Authentication Error', 'Please log in to create a community');
      return;
    }
  
    if (uid){
      const userDoc = await db
                            .collection('users')
                            .doc(uid)
                            .get();
      userDisplayName = userDoc
                        .data()?.displayName ||'Unknown';
    }

    setLoading(true);
    try {
      // Process tags
      const tagArray = tags
        .split(',')
        .map(tag => tag.trim())
        .filter(tag => tag.length > 0)
        .slice(0, 5); // Limit to 5 tags

      // Create filters array from name, category and tags
      const filters = [
        ...name.toLowerCase().split(' '),
        selectedCategory.toLowerCase(),
        ...tagArray.map(tag => tag.toLowerCase())
      ].filter(Boolean);

      const communityData = {
        name: name.trim(),
        description: description.trim(),
        category: selectedCategory,
        tags: tagArray,
        filters: filters,
        imageUrl: imageUrl.trim() || defaultImages[selectedCategory] || defaultImages['Solo Travel'],
        isPublic,
        createdBy: uid,
        createdByName: userDisplayName,
        createdAt: FieldValue.serverTimestamp(),
        members: [uid], // Creator is automatically a member
        memberCount: 1,
        isActive: true,
        recentActivity: 'Just created'
      };

        console.log(userDisplayName)

      const docRef = await db
                          .collection('communities')
                          .add(communityData);
      
      // Add community to user's joined communities
      await db
            .collection('users')
            .doc(uid)
            .set({
        joinedCommunities: FieldValue.arrayUnion(docRef.id),
      }, { merge: true });

      // Add a welcome message to the community
      await db
        .collection('communities')
        .doc(docRef.id)
        .collection('messages')
        .add({
          content: `Welcome to ${name}! 🎉 This community was created by ${userDisplayName || 'Anonymous'}. Start chatting and connecting with fellow travelers!`,
          senderId: 'system',
          senderName: 'TakeOff Bot',
          timestamp: FieldValue.serverTimestamp(),
          type: 'system',
          reactions: {}
        });

      Alert.alert(
        'Success!', 
        `${name} has been created successfully! You can now start inviting travelers to join.`,
        [
          {
            text: 'OK',
            onPress: () => {
              onCommunityCreated({ ...communityData, id: docRef.id });
              resetForm();
              onClose();
            }
          }
        ]
      );
      
    } catch (error) {
      console.error('Error creating community:', error);
      Alert.alert('Error', 'Failed to create community. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (!loading) {
      resetForm();
      onClose();
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView 
        style={styles.container} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={handleClose} disabled={loading}>
            <Ionicons name="close" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Create Community</Text>
          <TouchableOpacity 
            onPress={handleCreateCommunity}
            disabled={loading || !name.trim() || !description.trim() || !selectedCategory}
            style={[
              styles.createButton,
              (!name.trim() || !description.trim() || !selectedCategory || loading) && styles.createButtonDisabled
            ]}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.createButtonText}>Create</Text>
            )}
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Community Name */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Community Name *</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Enter community name"
              placeholderTextColor="#888"
              maxLength={50}
              editable={!loading}
            />
            <Text style={styles.charCount}>{name.length}/50</Text>
          </View>

          {/* Description */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Description *</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={description}
              onChangeText={setDescription}
              placeholder="Describe what this community is about..."
              placeholderTextColor="#888"
              multiline
              numberOfLines={4}
              maxLength={200}
              textAlignVertical="top"
              editable={!loading}
            />
            <Text style={styles.charCount}>{description.length}/200</Text>
          </View>

          {/* Category */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Category *</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.categoryContainer}>
                {categories.map((category) => (
                  <TouchableOpacity
                    key={category}
                    style={[
                      styles.categoryChip,
                      selectedCategory === category && styles.categoryChipSelected
                    ]}
                    onPress={() => setSelectedCategory(category)}
                    disabled={loading}
                  >
                    <Text style={[
                      styles.categoryChipText,
                      selectedCategory === category && styles.categoryChipTextSelected
                    ]}>
                      {category}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>

          {/* Tags */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Tags (Optional)</Text>
            <TextInput
              style={styles.input}
              value={tags}
              onChangeText={setTags}
              placeholder="travel, backpacking, photography (comma separated)"
              placeholderTextColor="#888"
              editable={!loading}
            />
            <Text style={styles.helpText}>Add up to 5 tags separated by commas</Text>
          </View>

          {/* Custom Image URL */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Custom Image URL (Optional)</Text>
            <TextInput
              style={styles.input}
              value={imageUrl}
              onChangeText={setImageUrl}
              placeholder="https://example.com/image.jpg"
              placeholderTextColor="#888"
              keyboardType="url"
              autoCapitalize="none"
              editable={!loading}
            />
            <Text style={styles.helpText}>Leave blank to use default category image</Text>
          </View>

          {/* Privacy Settings */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Privacy Settings</Text>
            <TouchableOpacity
              style={styles.privacyOption}
              onPress={() => setIsPublic(true)}
              disabled={loading}
            >
              <View style={styles.radioButton}>
                {isPublic && <View style={styles.radioButtonInner} />}
              </View>
              <View style={styles.privacyText}>
                <Text style={styles.privacyTitle}>Public</Text>
                <Text style={styles.privacyDescription}>Anyone can find and join this community</Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Guidelines */}
          <View style={styles.guidelinesContainer}>
            <Text style={styles.guidelinesTitle}>Community Guidelines</Text>
            <Text style={styles.guidelinesText}>
              • Keep discussions travel-related and respectful{'\n'}
              • No spam, self-promotion, or inappropriate content{'\n'}
              • Help create a welcoming environment for all travelers{'\n'}
              • Report any issues to community moderators
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
};

export default CreateCommunityModal;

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
    paddingBottom: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'Montserrat-Bold',
    color: '#333',
  },
  createButton: {
    backgroundColor: Colours.accent,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 8,
    minWidth: 70,
    alignItems: 'center',
  },
  createButtonDisabled: {
    backgroundColor: '#ccc',
  },
  createButtonText: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: '#fff',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  formGroup: {
    marginBottom: 25,
  },
  label: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e9ecef',
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: 'Montserrat-Regular',
    color: '#333',
  },
  textArea: {
    height: 100,
    paddingTop: 12,
  },
  charCount: {
    fontSize: 12,
    fontFamily: 'Montserrat-Regular',
    color: '#888',
    textAlign: 'right',
    marginTop: 5,
  },
  categoryContainer: {
    flexDirection: 'row',
    paddingVertical: 5,
  },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginRight: 10,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e9ecef',
    borderRadius: 20,
  },
  categoryChipSelected: {
    backgroundColor: Colours.accent,
    borderColor: Colours.accent,
  },
  categoryChipText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    color: '#666',
  },
  categoryChipTextSelected: {
    color: '#fff',
  },
  helpText: {
    fontSize: 12,
    fontFamily: 'Montserrat-Regular',
    color: '#888',
    marginTop: 5,
  },
  privacyOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 15,
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  radioButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colours.accent,
    marginRight: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioButtonInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colours.accent,
  },
  privacyText: {
    flex: 1,
  },
  privacyTitle: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: '#333',
    marginBottom: 2,
  },
  privacyDescription: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
  },
  guidelinesContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 30,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  guidelinesTitle: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: '#333',
    marginBottom: 10,
  },
  guidelinesText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    lineHeight: 20,
  },
});