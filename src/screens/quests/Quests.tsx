import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import QuestWheel from '../../components/QuestWheel';
import QuestProofModal from '../../components/QuestProofModal'; 
import { useLocationDetection } from '../../services/locationService';
import questService, { Quest, UserQuest, LocationData, ProofData } from '../../services/questService';
import OpenAIQuestService, { fallbackQuests } from '../../services/openaiQuestService';
import Colours from '../../constants/colours';
import { OPENAI_API_KEY } from '@env';

// Initialize OpenAI service
const openAIService = new OpenAIQuestService('https://api.openai.com/v1', OPENAI_API_KEY);

// Fallback quest database 
const questsByCountry: { [key: string]: Quest[] } = {
  'GB': [
    {
      id: 'uk-1',
      title: 'Try Fish & Chips',
      description: 'Find a local chippy and try authentic fish and chips. Take a photo of your meal!',
      points: 100,
      difficulty: 'easy',
      category: 'Food',
      color: '#FF6B6B'
    },
 
  ],
  'DEFAULT': fallbackQuests
};

const Quests = () => {
  // State management
  const [currentQuest, setCurrentQuest] = useState<Quest | null>(null);
  const [availableQuests, setAvailableQuests] = useState<Quest[]>([]);
  const [completedQuests, setCompletedQuests] = useState<UserQuest[]>([]);
  const [activeQuests, setActiveQuests] = useState<UserQuest[]>([]);
  const [isSpinning, setIsSpinning] = useState(false);
  const [totalPoints, setTotalPoints] = useState<number>(0);
  const [showProofModal, setShowProofModal] = useState(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isGeneratingQuests, setIsGeneratingQuests] = useState<boolean>(false);
  
  // Location detection hook
  const {
    locationData,
    isDetecting,
    hasPermission,
    error,
    detectLocation,
    retryDetection
  } = useLocationDetection(true);

  // Load Firebase data on component mount
  useEffect(() => {
    loadQuestData();
  }, []);

  // Generate or load quests when location changes
  useEffect(() => {
    if (locationData && !isGeneratingQuests) {
      generateLocationQuests();
    }
  }, [locationData, completedQuests, activeQuests]);

  /**
   * Load quest data from Firebase
   */
  const loadQuestData = async (): Promise<void> => {
    try {
      setIsLoading(true);
      
      const [completedResponse, pointsResponse, activeResponse] = await Promise.all([
        questService.getCompletedQuests(),
        questService.getUserTotalPoints(),
        questService.getActiveQuests()
      ]);
      
      if (completedResponse.success && completedResponse.data) {
        setCompletedQuests(completedResponse.data);
      }
      
      if (pointsResponse.success && pointsResponse.data !== undefined) {
        setTotalPoints(pointsResponse.data);
      }
      
      if (activeResponse.success && activeResponse.data) {
        setActiveQuests(activeResponse.data);

        // Set current quest if one exists
        if (!currentQuest && activeResponse.data.length > 0) {
          const userQuest = activeResponse.data[0];
          const quest: Quest = {
            id: userQuest.questId,
            title: userQuest.questTitle,
            description: userQuest.questDescription,
            points: userQuest.questPoints,
            difficulty: userQuest.questDifficulty,
            category: userQuest.questCategory,
            color: userQuest.questColor,
          };
          setCurrentQuest(quest);
        }
      }
    } catch (error) {
      console.error('Error loading quest data:', error);
      Alert.alert('Error', 'Failed to load quest data');
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Generate location-specific quests using OpenAI
   */
  const generateLocationQuests = useCallback(async (): Promise<void> => {
  if (!locationData?.country) {
    // Fall back to default quests if no location
    setAvailableQuests(getFallbackQuests());
    return;
  }

  try {
    setIsGeneratingQuests(true);
    console.log(`Generating AI quests for ${locationData.country.name}...`);

    // Get completed and active quest titles for exclusion
    const completedQuestTitles = completedQuests.map(q => q.questTitle);
    const activeQuestTitles = activeQuests.map(q => q.questTitle);

    const openAILocationData = {
      country: locationData.country || undefined,
      coordinates: {
        lat: locationData.latitude,
        lng: locationData.longitude
      }
    };

    // Call OpenAI service
    const response = await openAIService.generateQuests({
      locationData: openAILocationData,
      completedQuestTitles,
      activeQuestTitles,
      maxQuests: 5
    });

    if (response.success && response.data) {
      console.log(`Generated ${response.data.length} AI quests for ${locationData.country.name}`);
      setAvailableQuests(response.data);
    } else {
      console.warn(`OpenAI quest generation failed: ${response.error}`);
      setAvailableQuests(getFallbackQuests());
    }

  } catch (error) {
    console.error('Error generating AI quests:', error);
    setAvailableQuests(getFallbackQuests());
  } finally {
    setIsGeneratingQuests(false);
  }
}, [locationData, completedQuests, activeQuests]);

  /**
   * Get fallback quests when OpenAI is unavailable
   */
  const getFallbackQuests = (): Quest[] => {
    const completedQuestIds = completedQuests.map(cq => cq.questId);
    const activeQuestIds = activeQuests.map(aq => aq.questId);
    const unavailableIds = [...completedQuestIds, ...activeQuestIds];

    const countryQuests = locationData?.country?.code 
      ? questsByCountry[locationData.country.code] || questsByCountry['DEFAULT']
      : questsByCountry['DEFAULT'];

    return countryQuests.filter(quest => !unavailableIds.includes(quest.id));
  };

  /**
   * Handle quest selection from wheel
   */
  const handleQuestSelected = async (quest: Quest): Promise<void> => {
  setIsSpinning(false);

  console.log(`Wheel selected quest: ${quest.title} (ID: ${quest.id})`);

  const difficultyEmoji = {
    easy: '🟢',
    medium: '🟡', 
    hard: '🔴'
  };

  try {
    // Check if quest is already completed
    const completedResponse = await questService.isQuestCompleted(quest.id);
    if (completedResponse.success && completedResponse.data) {
      Alert.alert('Quest Already Completed', 'You have already completed this quest!');
      return;
    }

    // Prevent starting if another quest is active
    if (currentQuest) {
      Alert.alert(
        'Active Quest Exists', 
        `You already have an active quest: "${currentQuest.title}". Complete it first before starting a new one.`
      );
      return;
    }

    Alert.alert(
      `${difficultyEmoji[quest.difficulty]} Quest Accepted!`,
      `${quest.title}\n\n${quest.description}\n\nReward: ${quest.points} points\nCategory: ${quest.category}`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
          onPress: () => setCurrentQuest(null),
        },
        {
          text: 'Start Quest!',
          style: 'default',
          onPress: async () => {
            setCurrentQuest(quest);

            const questServiceLocationData = locationData ? {
              country: locationData.country, 
              coordinates: {
                lat: locationData.latitude,
                lng: locationData.longitude
              }
            } : null;

            const response = await questService.acceptQuest(quest, questServiceLocationData);
            if (response.success) {
              console.log(`Quest saved to Firebase: ${quest.title}`);
              await loadQuestData();
            } else {
              console.error(`Failed to save quest: ${response.error}`);
              setCurrentQuest(null);
              Alert.alert('Error', response.error || 'Failed to accept quest');
            }
          },
        },
      ]
    );
  } catch (error) {
    console.error('Error accepting quest:', error);
    Alert.alert('Error', 'Failed to accept quest. Please try again.');
  }
};
  /**
   * Force regenerate quests 
   */
  const handleRegenerateQuests = async (): Promise<void> => {
    if (!locationData) {
      Alert.alert('No Location', 'Please detect your location first');
      return;
    }

    Alert.alert(
      'Regenerate Quests?',
      'This will generate new location-specific quests. Your active quest will remain unchanged.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Generate New Quests', 
          onPress: () => generateLocationQuests() 
        }
      ]
    );
  };

  // Show proof modal
  const handleCompleteQuest = () => {
    if (!currentQuest) return;
    setShowProofModal(true);
  };

  // Handle proof submission
  const handleProofSubmitted = async (proof: ProofData): Promise<void> => {
    if (!currentQuest) return;

    try {
      const response = await questService.completeQuest(currentQuest.id, proof);
      if (response.success) {
        await loadQuestData();
        setCurrentQuest(null);
        setShowProofModal(false);

        const proofTypeText = proof.type === 'photo' ? 'photo proof' : 'text proof';
        const bonusText = proof.type === 'photo' ? ' (with 50% bonus!)' : '';
        
        Alert.alert(
          'Quest Completed!',
          `You submitted ${proofTypeText} and earned ${proof.points} points${bonusText}!\n\nTotal Points: ${totalPoints + proof.points}`,
          [{ text: 'Amazing!', style: 'default' }]
        );

        // Regenerate quests after completion to get fresh ones
        if (locationData) {
          setTimeout(() => generateLocationQuests(), 1000);
        }
      } else {
        Alert.alert('Error', response.error || 'Failed to submit quest proof');
      }
    } catch (error) {
      console.error('Error completing quest:', error);
      Alert.alert('Error', 'Failed to submit quest proof. Please try again.');
    }
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'easy': return '#4CAF50';
      case 'medium': return '#FF9800';
      case 'hard': return '#F44336';
      default: return Colours.accent;
    }
  };

  const getDifficultyIcon = (difficulty: string) => {
    switch (difficulty) {
      case 'easy': return '🟢';
      case 'medium': return '🟡';
      case 'hard': return '🔴';
      default: return '⚪';
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={Colours.accent} />
        <Text style={styles.statusText}>Loading your quests...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Quest Wheel</Text>
      
      {/* Location Status */}
      {(isDetecting || isGeneratingQuests) && (
        <View style={styles.statusContainer}>
          <ActivityIndicator size="small" color={Colours.accent} />
          <Text style={styles.statusText}>
            {isDetecting ? 'Finding location...' : 'Generating local quests...'}
          </Text>
        </View>
      )}
      
      {/* Location Detection Result */}
      {locationData?.country && !isDetecting && !isGeneratingQuests && (
        <View style={styles.locationResult}>
          <Text style={styles.locationText}>
            📍 {locationData.country.name} • {availableQuests.length} quests available
          </Text>
          <Text style={styles.aiIndicator}>
            {availableQuests.length > 0 && availableQuests[0].id.includes('-ai-') 
              ? 'AI-Assisted Quests (OpenAI)' 
              : 'Curated Quests'}
          </Text>
        </View>
      )}

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Quest Wheel */}
        <QuestWheel
          quests={availableQuests}
          onQuestSelected={handleQuestSelected}
          isSpinning={isSpinning || isGeneratingQuests}
        />

        {/* Regenerate Button */}
        {locationData && (
          <TouchableOpacity
            style={styles.regenerateButton}
            onPress={handleRegenerateQuests}
            disabled={isGeneratingQuests}
          >
            <Text style={styles.regenerateButtonText}>
              {isGeneratingQuests ? 'Generating...' : 'Generate New Quests'}
            </Text>
          </TouchableOpacity>
        )}

        {/* Current Quest */}
        {currentQuest && (
          <View style={styles.currentQuestContainer}>
            <Text style={styles.sectionTitle}>Current Quest</Text>
            <View style={styles.questCard}>
              <View style={styles.questHeader}>
                <Text style={styles.questTitle}>{currentQuest.title}</Text>
                <View style={styles.questBadges}>
                  <Text style={styles.difficultyEmoji}>
                    {getDifficultyIcon(currentQuest.difficulty)}
                  </Text>
                  <View style={[
                    styles.difficultyBadge, 
                    { backgroundColor: getDifficultyColor(currentQuest.difficulty) }
                  ]}>
                    <Text style={styles.difficultyText}>
                      {currentQuest.difficulty.toUpperCase()}
                    </Text>
                  </View>
                </View>
              </View>
              
              <Text style={styles.questDescription}>{currentQuest.description}</Text>
              
              <View style={styles.questFooter}>
                <View style={styles.questInfo}>
                  <Text style={styles.categoryText}>{currentQuest.category}</Text>
                  <Text style={styles.pointsText}>{currentQuest.points} points</Text>
                  <Text style={styles.bonusText}>Up to 50% bonus with photo proof</Text>
                </View>
                
                <TouchableOpacity
                  style={styles.completeButton}
                  onPress={handleCompleteQuest}
                >
                  <Text style={styles.completeButtonText}>Submit Proof</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* Quest Statistics */}
        <View style={styles.statsContainer}>
          <View style={styles.statRow}>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{completedQuests.length}</Text>
              <Text style={styles.statLabel}>Completed</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{availableQuests.length}</Text>
              <Text style={styles.statLabel}>Available</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{totalPoints}</Text>
              <Text style={styles.statLabel}>Points</Text>
            </View>
          </View>
        </View>
        
        {/* Location Actions */}
        <View style={styles.locationActions}>
          <TouchableOpacity
            style={styles.locationButton}
            onPress={retryDetection}
            disabled={isDetecting}
          >
            <Text style={styles.locationButtonText}>
              {isDetecting ? 'Detecting...' : '📍 Update Location'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Help Section */}
        <View style={styles.helpContainer}>
          <Text style={styles.helpTitle}>How Quest Wheel Works:</Text>
          <Text style={styles.helpText}>
            1. Spin the wheel to get a weighted-random quest{'\n'}
            🟢 Easy quests appear more frequently (50% weight){'\n'}
            🟡 Medium quests have balanced probability (30% weight){'\n'}
            🔴 Hard quests are rare but worth more points (20% weight){'\n'}{'\n'}
            2. Choose text proof (base points) or photo proof (+50% bonus){'\n'}{'\n'}
            • Travel to new countries to discover unique local quests{'\n'}
            • AI generates fresh quests based on your location
          </Text>
        </View>
        
      </ScrollView>

      {/* Proof Modal */}
      <QuestProofModal
        visible={showProofModal}
        quest={currentQuest}
        onClose={() => setShowProofModal(false)}
        onComplete={handleProofSubmitted}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Montserrat-Bold',
    marginTop: 40,
    marginBottom: 20,
    textAlign: 'center',
    color: Colours.accent,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    padding: 12,
    backgroundColor: '#E3F2FD',
    borderRadius: 8,
  },
  statusText: {
    marginLeft: 8,
    color: '#1976D2',
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
  },
  locationResult: {
    backgroundColor: '#E8F5E8',
    padding: 12,
    borderRadius: 8,
    marginBottom: 20,
    alignItems: 'center',
  },
  locationText: {
    color: '#2E7D32',
    fontSize: 16,
    fontFamily: 'Montserrat-Medium',
  },
  aiIndicator: {
    color: '#1976D2',
    fontSize: 12,
    fontFamily: 'Montserrat-Medium',
    marginTop: 4,
  },
  regenerateButton: {
    backgroundColor: '#E3F2FD',
    borderWidth: 1,
    borderColor: '#1976D2',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    marginBottom: 20,
  },
  regenerateButtonText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    color: '#1976D2',
  },
  // ... rest of your existing styles
  currentQuestContainer: {
    marginBottom: 25,
  },
  sectionTitle: {
    fontSize: 20,
    fontFamily: 'Montserrat-Bold',
    color: '#333',
    marginBottom: 15,
  },
  questCard: {
    backgroundColor: '#f9f9f9',
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: Colours.accent,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.22,
    shadowRadius: 2.22,
  },
  questHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  questTitle: {
    flex: 1,
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    color: '#333',
    marginRight: 10,
  },
  questBadges: {
    alignItems: 'center',
  },
  difficultyEmoji: {
    fontSize: 20,
    marginBottom: 4,
  },
  difficultyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  difficultyText: {
    color: 'white',
    fontSize: 10,
    fontFamily: 'Montserrat-Bold',
  },
  questDescription: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    lineHeight: 20,
    marginBottom: 15,
  },
  questFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  questInfo: {
    flex: 1,
  },
  categoryText: {
    fontSize: 12,
    fontFamily: 'Montserrat-Medium',
    color: '#999',
    marginBottom: 4,
  },
  pointsText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Bold',
    color: Colours.accent,
    marginBottom: 2,
  },
  bonusText: {
    fontSize: 11,
    fontFamily: 'Montserrat-Medium',
    color: '#FF9800',
  },
  completeButton: {
    backgroundColor: Colours.accent,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
  },
  completeButtonText: {
    color: 'white',
    fontSize: 12,
    fontFamily: 'Montserrat-SemiBold',
  },
  statsContainer: {
    marginBottom: 25,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statCard: {
    flex: 1,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    padding: 15,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  statNumber: {
    fontSize: 24,
    fontFamily: 'Montserrat-Bold',
    color: Colours.accent,
  },
  statLabel: {
    fontSize: 12,
    fontFamily: 'Montserrat-Medium',
    color: '#666',
    marginTop: 4,
  },
  locationActions: {
    marginBottom: 25,
  },
  locationButton: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: Colours.accent,
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  locationButtonText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    color: Colours.accent,
  },
  helpContainer: {
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    padding: 16,
    marginBottom: 20,
  },
  helpTitle: {
    fontSize: 16,
    fontFamily: 'Montserrat-Bold',
    color: '#333',
    marginBottom: 8,
  },
  helpText: {
    fontSize: 13,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    lineHeight: 18,
  },
});

export default Quests;