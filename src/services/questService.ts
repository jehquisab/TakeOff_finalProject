import { FirebaseFirestoreTypes } from '@react-native-firebase/firestore';
import {auth, db} from './firebase';

export interface Quest {
  id: string;
  title: string;
  description: string;
  points: number;
  difficulty: 'easy' | 'medium' | 'hard';
  category: string;
  location?: string;
  color?: string;
}

export interface LocationData {
  latitude?: number;
  longitude?: number;
  country: {
    code: string;
    name: string;
  } | null;  
  coordinates?: {
    lat: number;
    lng: number;
  };
}

export interface ProofData {
  type: 'text' | 'photo';
  content: string;
  points: number;
}

export interface UserQuest {
  id?: string; 
  userId: string;
  questId: string;
  questTitle: string;
  questDescription: string;
  questPoints: number;
  questDifficulty: 'easy' | 'medium' | 'hard';
  questCategory: string;
  questColor?: string; 
  status: 'active' | 'completed';
  acceptedAt: number;
  completedAt: number | null;
  proofType: 'text' | 'photo' | null;
  proofContent: string | null;
  pointsEarned: number;
  location: {
    country: string | null;
    countryName: string | null;
  } | null;
}

export interface QuestStats {
  completed: number;
  active: number;
  totalPoints: number;
  categoriesExplored: number;
}

export interface QuestServiceResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

class QuestService {
  private collection: FirebaseFirestoreTypes.CollectionReference;

  constructor() {
    this.collection = db.collection('userQuests');
  }

  // Get current user ID
  private getCurrentUserId(): string {
    const user = auth().currentUser;
    if (!user) throw new Error('User not authenticated');
    return user.uid;
  }

  // Accept a quest
  async acceptQuest(
    quest: Quest, 
    location: LocationData | null = null
  ): Promise<QuestServiceResponse<{ documentId: string; questData: UserQuest }>> {
    try {
      const userId = this.getCurrentUserId();
      const timestamp = Date.now();
      const documentId = `${userId}_${quest.id}_${timestamp}`;
      
      const questData: UserQuest = {
        userId,
        questId: quest.id,
        questTitle: quest.title,
        questDescription: quest.description,
        questPoints: quest.points,
        questDifficulty: quest.difficulty,
        questCategory: quest.category,
        questColor: quest.color,
        status: 'active',
        acceptedAt: timestamp,
        completedAt: null,
        proofType: null,
        proofContent: null,
        pointsEarned: 0,
        location: location && location.country ? {
          country: location.country.code,
          countryName: location.country.name,
        } : null
      };

      await this.collection.doc(documentId).set(questData);
      
      return { 
        success: true, 
        data: { documentId, questData } 
      };
    } catch (error) {
      console.error('Error accepting quest:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  // Complete a quest with proof
  async completeQuest(
    questId: string, 
    proofData: ProofData
  ): Promise<QuestServiceResponse<{ documentId: string }>> {
    try {
      const userId = this.getCurrentUserId();
      
      // Find the active quest
      const activeQuestQuery = await this.collection
        .where('userId', '==', userId)
        .where('questId', '==', questId)
        .where('status', '==', 'active')
        .limit(1)
        .get();

      if (activeQuestQuery.empty) {
        return { 
          success: false, 
          error: 'No active quest found with this ID' 
        };
      }

      const questDoc = activeQuestQuery.docs[0];
      
      // Update the quest with completion data
      await questDoc.ref.update({
        status: 'completed',
        completedAt: Date.now(),
        proofType: proofData.type,
        proofContent: proofData.content,
        pointsEarned: proofData.points
      });

      return { 
        success: true, 
        data: { documentId: questDoc.id } 
      };
    } catch (error) {
      console.error('Error completing quest:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  // Get user's completed quests
  async getCompletedQuests(limit: number = 10): Promise<QuestServiceResponse<UserQuest[]>> {
    try {
      const userId = this.getCurrentUserId();
      
      // get all user quests, then filter and sort in memory
      const snapshot = await this.collection
        .where('userId', '==', userId)
        .get();

      const allQuests = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data() as Omit<UserQuest, 'id'>
      }));

      // Filter completed quests and sort by completedAt
      const completedQuests = allQuests
        .filter(quest => quest.status === 'completed')
        .sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0))
        .slice(0, limit);

      return { success: true, data: completedQuests };
    } catch (error) {
      console.error('Error fetching completed quests:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  // Get user's active quests
  async getActiveQuests(): Promise<QuestServiceResponse<UserQuest[]>> {
    try {
      const userId = this.getCurrentUserId();
      
      //  get all user quests, then filter in memory
      const snapshot = await this.collection
        .where('userId', '==', userId)
        .get();

      const allQuests = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data() as Omit<UserQuest, 'id'>
      }));

      // Filter active quests and sort by acceptedAt
      const activeQuests = allQuests
        .filter(quest => quest.status === 'active')
        .sort((a, b) => b.acceptedAt - a.acceptedAt);

      return { success: true, data: activeQuests };
    } catch (error) {
      console.error('Error fetching active quests:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  // Get user's total points
  async getUserTotalPoints(): Promise<QuestServiceResponse<number>> {
    try {
      const userId = this.getCurrentUserId();
      
      const snapshot = await this.collection
        .where('userId', '==', userId)
        .where('status', '==', 'completed')
        .get();

      let totalPoints = 0;
      snapshot.docs.forEach(doc => {
        const data = doc.data() as UserQuest;
        totalPoints += data.pointsEarned || 0;
      });

      return { success: true, data: totalPoints };
    } catch (error) {
      console.error('Error calculating total points:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  // Check if quest is already completed
  async isQuestCompleted(questId: string): Promise<QuestServiceResponse<boolean>> {
    try {
      const userId = this.getCurrentUserId();
      
      const snapshot = await this.collection
        .where('userId', '==', userId)
        .where('questId', '==', questId)
        .where('status', '==', 'completed')
        .limit(1)
        .get();

      return { success: true, data: !snapshot.empty };
    } catch (error) {
      console.error('Error checking quest completion:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  // Get user statistics
  async getUserQuestStats(): Promise<QuestServiceResponse<QuestStats>> {
    try {
      const userId = this.getCurrentUserId();
      
      // Single query to get all user quests
      const snapshot = await this.collection
        .where('userId', '==', userId)
        .get();

      let completed = 0;
      let active = 0;
      let totalPoints = 0;
      const categoriesCompleted = new Set<string>();

      snapshot.docs.forEach(doc => {
        const data = doc.data() as UserQuest;
        if (data.status === 'completed') {
          completed++;
          totalPoints += data.pointsEarned || 0;
          categoriesCompleted.add(data.questCategory);
        } else if (data.status === 'active') {
          active++;
        }
      });

      const stats: QuestStats = {
        completed,
        active,
        totalPoints,
        categoriesExplored: categoriesCompleted.size
      };

      return { success: true, data: stats };
    } catch (error) {
      console.error('Error fetching user quest stats:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  // Real-time listener for user's quests
  subscribeToUserQuests(
    userId: string, 
    callback: (quests: UserQuest[]) => void
  ): () => void {
    return this.collection
      .where('userId', '==', userId)
      .onSnapshot(
        (snapshot) => {
          const quests: UserQuest[] = snapshot.docs
            .map(doc => ({
              id: doc.id,
              ...doc.data() as Omit<UserQuest, 'id'>
            }))
            .sort((a, b) => b.acceptedAt - a.acceptedAt); // Sort by most recent first
          
          callback(quests);
        },
        (error) => {
          console.error('Error in quest subscription:', error);
        }
      );
  }
}

export default new QuestService();