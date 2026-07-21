import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  Alert,
  StyleSheet,
  Image,
  ScrollView
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import Colours from '../constants/colours';
import Ionicons from 'react-native-vector-icons/Ionicons';

interface QuestProofModalProps {
  visible: boolean;
  quest: any;
  onClose: () => void;
  onComplete: (proof: { type: 'text' | 'photo'; content: string; points: number }) => void;
}

const QuestProofModal = ({ visible, quest, onClose, onComplete }: QuestProofModalProps) => {
  const [selectedProofType, setSelectedProofType] = useState<'text' | 'photo' | null>(null);
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);

  const handleAddPhoto = () => {
    launchImageLibrary(
      { mediaType: 'photo', quality: 0.7, maxWidth: 1024, maxHeight: 1024 },
      (response) => {
        if (response.assets?.[0]?.uri) {
          setPhoto(response.assets[0].uri);
        }
      }
    );
  };

  const handleSubmit = () => {
    if (selectedProofType === 'text') {
      if (description.length < 15) {
        Alert.alert('Description Too Short', 'Please write at least 15 characters describing your experience');
        return;
      }
      
      // Text proof gives base points
      onComplete({ 
        type: 'text', 
        content: description, 
        points: quest.points 
      });
      
    } else if (selectedProofType === 'photo') {
      if (!photo) {
        Alert.alert('Photo Required', 'Please add a photo to get bonus points');
        return;
      }
      
      if (description.length < 10) {
        Alert.alert('Description Required', 'Please add a brief description with your photo');
        return;
      }
      
      // Photo proof gives 50% bonus points
      const bonusPoints = Math.round(quest.points * 1.5);
      onComplete({ 
        type: 'photo', 
        content: JSON.stringify({ photo, description }), 
        points: bonusPoints 
      });
    }
    
    // Reset form
    setDescription('');
    setPhoto(null);
    setSelectedProofType(null);
  };

  const resetForm = () => {
    setDescription('');
    setPhoto(null);
    setSelectedProofType(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  if (!quest) return null;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleClose}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Complete Quest</Text>
          <TouchableOpacity 
            onPress={handleSubmit}
            disabled={!selectedProofType}
            style={[styles.submitButton, !selectedProofType && styles.submitDisabled]}
          >
            <Text style={[styles.submitText, !selectedProofType && styles.submitTextDisabled]}>
              Submit
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content}>
          {/* Quest Info */}
          <View style={styles.questInfo}>
            <Text style={styles.questTitle}>{quest.title}</Text>
            <Text style={styles.questDescription}>{quest.description}</Text>
            <Text style={styles.basePoints}>Base Reward: {quest.points} points</Text>
          </View>

          {/* Proof Type Selection */}
          <View style={styles.proofTypeSection}>
            <Text style={styles.sectionTitle}>Choose Your Proof Type:</Text>
            
            {/* Text Proof Option */}
            <TouchableOpacity
              style={[
                styles.proofTypeButton,
                selectedProofType === 'text' && styles.proofTypeButtonSelected
              ]}
              onPress={() => setSelectedProofType('text')}
            >
              <View style={styles.proofTypeHeader}>
                <View style={styles.proofTypeLeft}>
                  <Text style={styles.proofTypeIcon}>📝</Text>
                  <View>
                    <Text style={styles.proofTypeTitle}>Text Description</Text>
                    <Text style={styles.proofTypeSubtitle}>Quick and easy</Text>
                  </View>
                </View>
                <View style={styles.proofTypeRight}>
                  <Text style={styles.proofTypePoints}>{quest.points} pts</Text>
                  <Text style={styles.proofTypeMultiplier}>Base reward</Text>
                </View>
              </View>
            </TouchableOpacity>

            {/* Photo Proof Option */}
            <TouchableOpacity
              style={[
                styles.proofTypeButton,
                selectedProofType === 'photo' && styles.proofTypeButtonSelected
              ]}
              onPress={() => setSelectedProofType('photo')}
            >
              <View style={styles.proofTypeHeader}>
                <View style={styles.proofTypeLeft}>
                  
                  <Text style={styles.proofTypeIcon}>📸</Text>
                  <View>
                    <Text style={styles.proofTypeTitle}>Photo + Description</Text>
                    <Text style={styles.proofTypeSubtitle}>Higher quality proof</Text>
                  </View>
                </View>
                <View style={styles.proofTypeRight}>
                  <Text style={[styles.proofTypePoints, styles.bonusPoints]}>
                    {Math.round(quest.points * 1.5)} pts
                  </Text>
                  <Text style={styles.bonusMultiplier}>+50% bonus!</Text>
                </View>
              </View>
            </TouchableOpacity>
          </View>

          {/* Text Input Section */}
          {selectedProofType && (
            <View style={styles.inputSection}>
              <Text style={styles.inputLabel}>
                {selectedProofType === 'text' 
                  ? 'Describe your experience (15+ characters):' 
                  : 'Add a caption for your photo (10+ characters):'}
              </Text>
              <TextInput
                style={styles.textInput}
                placeholder={selectedProofType === 'text' 
                  ? "Tell us how you completed this quest..." 
                  : "Describe what's happening in your photo..."}
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={selectedProofType === 'text' ? 4 : 2}
              />
              <Text style={styles.charCount}>
                {description.length}/{selectedProofType === 'text' ? '500' : '200'} characters
              </Text>
            </View>
          )}

          {/* Photo Section */}
          {selectedProofType === 'photo' && (
            <View style={styles.photoSection}>
              <Text style={styles.inputLabel}>Quest Photo:</Text>
              
              {photo ? (
                <View style={styles.photoContainer}>
                  <Image source={{ uri: photo }} style={styles.photo} />
                  <TouchableOpacity style={styles.changePhotoButton} onPress={handleAddPhoto}>
                    <Text style={styles.changePhotoText}>Change Photo</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity style={styles.addPhotoButton} onPress={handleAddPhoto}>
                  <Ionicons name = "camera" style={styles.addPhotoIcon}/>
                  <Text style={styles.addPhotoText}>Add Photo</Text>
                  <Text style={styles.addPhotoSubtext}>Tap to select from gallery</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Benefits Explanation */}
          <View style={styles.benefitsSection}>
            <Text style={styles.benefitsTitle}>Why choose photo proof?</Text>
            <Text style={styles.benefitsText}>
              • Earn 50% more points{'\n'}
              • Build a visual journey of your travels{'\n'}
            </Text>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: 'white' 
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 50,
    borderBottomWidth: 1,
    borderBottomColor: '#eee'
  },
  cancelText: { 
    color: '#666', 
    fontSize: 16,
    fontFamily: 'Montserrat-Medium' 
  },
  title: { 
    fontSize: 18, 
    fontFamily: 'Montserrat-Bold',
    color: '#333'
  },
  submitButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: Colours.accent,
    borderRadius: 20
  },
  submitDisabled: {
    backgroundColor: '#ccc'
  },
  submitText: { 
    color: 'white', 
    fontSize: 16, 
    fontFamily: 'Montserrat-SemiBold' 
  },
  submitTextDisabled: {
    color: '#999'
  },
  content: { 
    flex: 1, 
    padding: 20 
  },
  questInfo: {
    backgroundColor: '#f9f9f9',
    borderRadius: 12,
    padding: 16,
    marginBottom: 25
  },
  questTitle: { 
    fontSize: 20, 
    fontFamily: 'Montserrat-Bold',
    color: '#333',
    marginBottom: 8 
  },
  questDescription: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    lineHeight: 20,
    marginBottom: 8
  },
  basePoints: {
    fontSize: 14,
    fontFamily: 'Montserrat-Bold',
    color: Colours.accent
  },
  proofTypeSection: {
    marginBottom: 25
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    color: '#333',
    marginBottom: 15
  },
  proofTypeButton: {
    borderWidth: 2,
    borderColor: '#ddd',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    backgroundColor: 'white'
  },
  proofTypeButtonSelected: {
    borderColor: Colours.accent,
    backgroundColor: '#f0f8ff'
  },
  proofTypeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  proofTypeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1
  },
  proofTypeIcon: {
    fontSize: 24,
    marginRight: 12
  },
  proofTypeTitle: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: '#333',
    marginBottom: 2
  },
  proofTypeSubtitle: {
    fontSize: 12,
    fontFamily: 'Montserrat-Regular',
    color: '#666'
  },
  proofTypeRight: {
    alignItems: 'flex-end'
  },
  proofTypePoints: {
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    color: '#333'
  },
  bonusPoints: {
    color: '#FF9800'
  },
  proofTypeMultiplier: {
    fontSize: 11,
    fontFamily: 'Montserrat-Medium',
    color: '#666'
  },
  bonusMultiplier: {
    fontSize: 11,
    fontFamily: 'Montserrat-Bold',
    color: '#FF9800'
  },
  inputSection: {
    marginBottom: 25
  },
  inputLabel: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: '#333',
    marginBottom: 10
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    fontFamily: 'Montserrat-Regular',
    minHeight: 80,
    textAlignVertical: 'top',
    backgroundColor: 'white'
  },
  charCount: {
    fontSize: 12,
    fontFamily: 'Montserrat-Regular',
    color: '#999',
    textAlign: 'right',
    marginTop: 5
  },
  photoSection: {
    marginBottom: 25
  },
  photoContainer: {
    alignItems: 'center'
  },
  photo: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    marginBottom: 12,
    resizeMode: 'cover'
  },
  changePhotoButton: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20
  },
  changePhotoText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    color: '#666'
  },
  addPhotoButton: {
    backgroundColor: '#f9f9f9',
    borderWidth: 2,
    borderColor: '#ddd',
    borderStyle: 'dashed',
    borderRadius: 8,
    padding: 30,
    alignItems: 'center',
    minHeight: 120,
    justifyContent: 'center'
  },
  addPhotoIcon: {
    fontSize: 38,
    marginBottom: 8
  },
  addPhotoText: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: '#333',
    marginBottom: 4
  },
  addPhotoSubtext: {
    fontSize: 12,
    fontFamily: 'Montserrat-Regular',
    color: '#999'
  },
  benefitsSection: {
    backgroundColor: '#E8F5E8',
    borderRadius: 8,
    padding: 16,
    marginBottom: 50
  },
  benefitsTitle: {
    fontSize: 14,
    fontFamily: 'Montserrat-Bold',
    color: '#2E7D32',
    marginBottom: 8
  },
  benefitsText: {
    fontSize: 13,
    fontFamily: 'Montserrat-Regular',
    color: '#2E7D32',
    lineHeight: 18
  }
});

export default QuestProofModal;