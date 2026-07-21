import {auth, db, FieldValue} from './firebase';

export interface TravelBuddyMatch {
  userId: string;
  userName: string;
  userAvatar?: string;
  itineraryId: string;
  destination: string;
  startDate: Date;
  endDate: Date;
  interests: string[];
  budget: string;
  matchScore: number;
  commonInterests: string[];
  isConnected?: boolean;
  chatId?: string;   
}

interface UserItinerary {
  id: string;
  destination: string;
  duration: string;
  interests: string[];
  budget: string;
  owner: string;
  createdAt: any;
  content?: string;
}

interface ProcessedItinerary extends UserItinerary {
  parsedDates: {start: Date, end: Date};
  normalisedDestination: string;
  destinationTokens: Set<string>;
}

interface UserCache {
  [userId: string]: {
    name: string;
    avatar?: string;
    lastFetched: number;
  };
}

export class TravelBuddyService {
  private static userCache: UserCache = {};
  private static readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes
  private static processedItineraries: Map<string, ProcessedItinerary> = new Map();
  private static connectionCache: Map<string, string | null> = new Map();

 
  static async findTravelBuddiesOptimised(): Promise<TravelBuddyMatch[]> {
    const currentUserId = auth().currentUser?.uid;
    if (!currentUserId) throw new Error('User not authenticated');

    console.log('Starting optimised travel buddy matching...');
    const startTime = performance.now();

    try {
      // Step 1: Batch fetch and preprocess all itineraries
      const [userItineraries, candidateItineraries] = await Promise.all([
        this.getUserItineraries(currentUserId),
        this.getAllOtherItineraries(currentUserId)
      ]);

      if (userItineraries.length === 0) {
        console.log('No user itineraries found');
        return [];
      }

      // Step 2: Batch preprocess all itineraries (parsing dates, normalising destinations)
      const processedUserItineraries = await this.batchPreprocessItineraries(userItineraries);
      const processedCandidates = await this.batchPreprocessItineraries(candidateItineraries);

      console.log(`Preprocessed ${processedUserItineraries.length} user itineraries and ${processedCandidates.length} candidates`);

      // Step 3: Use advanced matching algorithm
      const matches = await this.advancedMatching(
        processedUserItineraries, 
        processedCandidates, 
        currentUserId
      );

      const endTime = performance.now();
      console.log(` Optimised matching completed in ${(endTime - startTime).toFixed(2)}ms`);
      console.log(`Found ${matches.length} total matches`);

      return matches;

    } catch (error) {
      console.error('Optimised matching failed:', error);
      throw error;
    }
  }

  /**
   * Real-time optimised listener with intelligent caching
   */
  static subscribeToTravelBuddiesOptimised(
    onUpdate: (matches: TravelBuddyMatch[]) => void,
    onError: (error: any) => void
  ): () => void {
    const currentUserId = auth().currentUser?.uid;
    if (!currentUserId) {
      onError(new Error('User not authenticated'));
      return () => {};
    }

    let debounceTimer: NodeJS.Timeout;
    let userItineraries: UserItinerary[] = [];
    let candidateItineraries: UserItinerary[] = [];

    // Debounced recalculation to avoid excessive processing
    const debouncedRecalculate = () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(async () => {
        try {
          if (userItineraries.length === 0) {
            onUpdate([]);
            return;
          }

          const processedUser = await this.batchPreprocessItineraries(userItineraries);
          const processedCandidates = await this.batchPreprocessItineraries(candidateItineraries);
          
          const matches = await this.advancedMatching(processedUser, processedCandidates, currentUserId);
          onUpdate(matches);
        } catch (error) {
          onError(error);
        }
      }, 500); 
    };

    // Listen to user's itineraries
    const unsubUserItineraries = db
      .collection('itineraries')
      .where('owner', '==', currentUserId)
      .onSnapshot(
        (snapshot) => {
          userItineraries = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })) as UserItinerary[];
          
          console.log('User itineraries updated:', userItineraries.length);
          debouncedRecalculate();
        },
        onError
      );

    // Listen to candidate itineraries
    const unsubCandidateItineraries = db
      .collection('itineraries')
      .where('owner', '!=', currentUserId)
      .onSnapshot(
        (snapshot) => {
          candidateItineraries = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })) as UserItinerary[];
          
          console.log('Candidate itineraries updated:', candidateItineraries.length);
          debouncedRecalculate();
        },
        onError
      );

    return () => {
      clearTimeout(debounceTimer);
      unsubUserItineraries();
      unsubCandidateItineraries();
    };
  }


static async findAllMatchesForItinerary(
  userItinerary: UserItinerary,
  currentUserId: string
): Promise<TravelBuddyMatch[]> {
  console.log(`Finding ALL matches for: ${userItinerary.destination}`);
  
  try {
    // Get ALL other users' itineraries
    const candidatesSnapshot = await db
      .collection('itineraries')
      .where('owner', '!=', currentUserId)
      .get();

    const allCandidates = candidatesSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as UserItinerary[];

    console.log(`Checking against ${allCandidates.length} candidate itineraries`);

    // Preprocess itineraries for efficient matching
    const processedUser = (await this.batchPreprocessItineraries([userItinerary]))[0];
    const processedCandidates = await this.batchPreprocessItineraries(allCandidates);
    
    // Create indexes for fast lookup
    const destinationIndex = this.createDestinationIndex(processedCandidates);
    const temporalIndex = this.createTemporalIndex(processedCandidates);
    
    // Get all location matches (destination-based)
    const locationCandidates = this.getLocationCandidates(processedUser, destinationIndex);
    console.log(`Found ${locationCandidates.length} location matches`);
    
    // Get all temporal matches (date-based) 
    const temporalCandidates = this.getTemporalCandidates(processedUser, temporalIndex);
    console.log(`Found ${temporalCandidates.length} temporal matches`);
    
    // Intersection of location AND temporal matches
    const qualifiedCandidates = locationCandidates.filter(candidate =>
      temporalCandidates.some(temporal => temporal.id === candidate.id)
    );
    
    console.log(`${qualifiedCandidates.length} candidates passed both filters`);
    
    // Calculate match scores for ALL qualified candidates
    const matches = await this.batchCalculateMatches(
      processedUser,
      qualifiedCandidates,
      currentUserId
    );
    
    const finalMatches = this.efficientDeduplicationAndSort(matches);
    console.log(`Final result: ${finalMatches.length} matches for ${userItinerary.destination}`);
    
    return finalMatches;
    
  } catch (error) {
    console.error('Error finding all matches for itinerary:', error);
    throw error;
  }
}
  private static async batchPreprocessItineraries(
    itineraries: UserItinerary[]
  ): Promise<ProcessedItinerary[]> {
    return itineraries.map(itinerary => {
      // Check cache first
      const cached = this.processedItineraries.get(itinerary.id);
      if (cached && cached.createdAt === itinerary.createdAt) {
        return cached;
      }

      // Process and cache
      const processed: ProcessedItinerary = {
        ...itinerary,
        parsedDates: this.parseTravelDates(itinerary),
        normalisedDestination: this.normaliseDestination(itinerary.destination),
        destinationTokens: this.tokeniseDestination(itinerary.destination)
      };

      this.processedItineraries.set(itinerary.id, processed);
      return processed;
    });
  }

  /**
    matching algorithm
   */
  private static async advancedMatching(
    userItineraries: ProcessedItinerary[],
    candidateItineraries: ProcessedItinerary[],
    currentUserId: string
  ): Promise<TravelBuddyMatch[]> {
    console.log('Running advanced matching algorithm...');

    // Step 1: Create destination index for fast lookup
    const destinationIndex = this.createDestinationIndex(candidateItineraries);
    
    // Step 2: Create temporal index for date overlap checks
    const temporalIndex = this.createTemporalIndex(candidateItineraries);

    const allMatches: TravelBuddyMatch[] = [];

    // Step 3: Process each user itinerary using indexed lookups
    for (const userItinerary of userItineraries) {
      console.log(` Processing user itinerary: ${userItinerary.destination}`);

      // Fast destination-based filtering using index
      const locationCandidates = this.getLocationCandidates(userItinerary, destinationIndex);
      console.log(`Found ${locationCandidates.length} location candidates`);

      // Fast temporal filtering using index
      const temporalCandidates = this.getTemporalCandidates(userItinerary, temporalIndex);
      console.log(`Found ${temporalCandidates.length} temporal candidates`);

      // Intersection of both filters
      const qualifiedCandidates = locationCandidates.filter(candidate =>
        temporalCandidates.some(temporal => temporal.id === candidate.id)
      );

      console.log(` ${qualifiedCandidates.length} candidates passed initial filtering`);

      // Step 4: Batch calculate match scores for qualified candidates only
      const matches = await this.batchCalculateMatches(
        userItinerary, 
        qualifiedCandidates, 
        currentUserId
      );

      allMatches.push(...matches);
    }

    // Step 5: Deduplicate and sort efficiently
    return this.efficientDeduplicationAndSort(allMatches);
  }

  /**
   * Create spatial index for destination-based lookups
   */
  private static createDestinationIndex(
    itineraries: ProcessedItinerary[]
  ): Map<string, ProcessedItinerary[]> {
    const index = new Map<string, ProcessedItinerary[]>();

    for (const itinerary of itineraries) {
      // Index by normalised destination
      const key = itinerary.normalisedDestination;
      if (!index.has(key)) {
        index.set(key, []);
      }
      index.get(key)!.push(itinerary);

      // Also index by destination tokens for partial matches
      for (const token of itinerary.destinationTokens) {
        if (!index.has(token)) {
          index.set(token, []);
        }
        index.get(token)!.push(itinerary);
      }
    }

    return index;
  }

 
  private static createTemporalIndex(
    itineraries: ProcessedItinerary[]
  ): ProcessedItinerary[] {
    // Sort by start date for efficient temporal queries
    return [...itineraries].sort((a, b) => 
      a.parsedDates.start.getTime() - b.parsedDates.start.getTime()
    );
  }

  /**
   *  Get location candidates using destination index
   */
  private static getLocationCandidates(
    userItinerary: ProcessedItinerary,
    destinationIndex: Map<string, ProcessedItinerary[]>
  ): ProcessedItinerary[] {
    const candidates = new Set<ProcessedItinerary>();

    // Exact match
    const exactMatches = destinationIndex.get(userItinerary.normalisedDestination) || [];
    exactMatches.forEach(match => candidates.add(match));

    // Token-based partial matches
    for (const token of userItinerary.destinationTokens) {
      const tokenMatches = destinationIndex.get(token) || [];
      tokenMatches.forEach(match => candidates.add(match));
    }

    return Array.from(candidates);
  }

  /**
   *  Get temporal candidates using sorted temporal index
   */
  private static getTemporalCandidates(
    userItinerary: ProcessedItinerary,
    temporalIndex: ProcessedItinerary[]
  ): ProcessedItinerary[] {
    const userStart = userItinerary.parsedDates.start.getTime();
    const userEnd = userItinerary.parsedDates.end.getTime();

    // Use filtering for temporal range queries
    return temporalIndex.filter(candidate => {
      const candStart = candidate.parsedDates.start.getTime();
      const candEnd = candidate.parsedDates.end.getTime();
      
      // Check for date overlap: (start1 <= end2) && (start2 <= end1)
      return userStart <= candEnd && candStart <= userEnd;
    });
  }

  /**
   *  Batch calculate match scores with cached user details
   */
  private static async batchCalculateMatches(
    userItinerary: ProcessedItinerary,
    candidates: ProcessedItinerary[],
    currentUserId: string
  ): Promise<TravelBuddyMatch[]> {
    // Step 1: Batch fetch user details with caching
    const uniqueUserIds = [...new Set(candidates.map(c => c.owner))];
    const userDetailsMap = await this.batchGetUserDetails(uniqueUserIds);

    // Step 2: Batch check existing connections
    const connectionChecks = await this.batchCheckConnections(currentUserId, uniqueUserIds);

    // Step 3: Calculate matches in parallel
    const matchPromises = candidates.map(async (candidate) => {
      const matchScore = this.calculateOptimisedMatchScore(userItinerary, candidate);
      
      if (matchScore <= 0.3) return null; // Early exit for low scores

      const userDetails = userDetailsMap.get(candidate.owner);
      const existingConnection = connectionChecks.get(candidate.owner);

      return {
        userId: candidate.owner,
        userName: userDetails?.name || 'Anonymous',
        userAvatar: userDetails?.avatar,
        itineraryId: candidate.id,
        destination: candidate.destination,
        startDate: candidate.parsedDates.start,
        endDate: candidate.parsedDates.end,
        interests: candidate.interests,
        budget: candidate.budget,
        matchScore,
        commonInterests: this.findCommonInterests(userItinerary.interests, candidate.interests),
        isConnected: !!existingConnection,
        chatId: existingConnection || undefined
      } as TravelBuddyMatch;
    });

    const results = await Promise.all(matchPromises);
    return results.filter(match => match !== null) as TravelBuddyMatch[];
  }

  /**
   *  Batch get user details with intelligent caching
   */
  private static async batchGetUserDetails(
    userIds: string[]
  ): Promise<Map<string, {name: string, avatar?: string}>> {
    const result = new Map();
    const toFetch: string[] = [];
    const now = Date.now();

    // Check cache first
    for (const userId of userIds) {
      const cached = this.userCache[userId];
      if (cached && (now - cached.lastFetched) < this.CACHE_TTL) {
        result.set(userId, cached);
      } else {
        toFetch.push(userId);
      }
    }

    // Batch fetch uncached users
    if (toFetch.length > 0) {
      console.log(`Fetching ${toFetch.length} user details from database`);
      
      const userDocs = await Promise.all(
        toFetch.map(userId => db.collection('users').doc(userId).get())
      );

      for (let i = 0; i < toFetch.length; i++) {
        const userId = toFetch[i];
        const doc = userDocs[i];
        
        if (doc.exists()) {
          const userData = doc.data();
          const userInfo = {
            name: userData?.displayName || userData?.username || 'Anonymous',
            avatar: userData?.photoURL || userData?.avatar,
            lastFetched: now
          };
          
          // Cache and add to result
          this.userCache[userId] = userInfo;
          result.set(userId, userInfo);
        }
      }
    }

    return result;
  }

  /**
   * Batch check existing connections
   */
  private static async batchCheckConnections(
    currentUserId: string,
    userIds: string[]
  ): Promise<Map<string, string | null>> {
    const result = new Map();
    const toCheck: string[] = [];

    // Check cache first
    for (const userId of userIds) {
      const cacheKey = `${currentUserId}-${userId}`;
      if (this.connectionCache.has(cacheKey)) {
        result.set(userId, this.connectionCache.get(cacheKey)!);
      } else {
        toCheck.push(userId);
      }
    }

    // Batch check uncached connections
    if (toCheck.length > 0) {
      console.log(`Checking ${toCheck.length} connections`);
      
      const existingChats = await db
        .collection('communities')
        .where('category', '==', 'Travel Buddies')
        .where('isPublic', '==', false)
        .where('members', 'array-contains', currentUserId)
        .get();

      // Process all chats once
      for (const userId of toCheck) {
        let chatId = null;
        
        for (const doc of existingChats.docs) {
          const data = doc.data();
          if (data.members && data.members.includes(userId)) {
            chatId = doc.id;
            break;
          }
        }

        // Cache result
        const cacheKey = `${currentUserId}-${userId}`;
        this.connectionCache.set(cacheKey, chatId);
        result.set(userId, chatId);
      }
    }

    return result;
  }

  /**
   *  Enhanced match scoring with pre-computed values
   */
  private static calculateOptimisedMatchScore(
    itinerary1: ProcessedItinerary, 
    itinerary2: ProcessedItinerary
  ): number {
    let score = 0;

    // Interest similarity (40% of score) - precompute intersection
    const commonInterests = this.findCommonInterests(itinerary1.interests, itinerary2.interests);
    const maxInterests = Math.max(itinerary1.interests.length, itinerary2.interests.length);
    const interestScore = maxInterests > 0 ? commonInterests.length / maxInterests : 0;
    score += interestScore * 0.4;

    // Budget compatibility (30% of score)
    const budgetScore = itinerary1.budget === itinerary2.budget ? 1 : 0.5;
    score += budgetScore * 0.3;

    // Date proximity (30% of score) - using pre-parsed dates
    const dayDiff = Math.abs(
      itinerary1.parsedDates.start.getTime() - itinerary2.parsedDates.start.getTime()
    ) / (1000 * 60 * 60 * 24);
    const dateScore = Math.max(0, 1 - (dayDiff / 30));
    score += dateScore * 0.3;

    return Math.min(score, 1);
  }

  /**
   *  Efficient deduplication and sorting
   */
  private static efficientDeduplicationAndSort(matches: TravelBuddyMatch[]): TravelBuddyMatch[] {
    // Use Map for O(1) deduplication instead of Set with custom comparison
    const uniqueMatches = new Map<string, TravelBuddyMatch>();

    for (const match of matches) {
      const key = match.userId;
      const existing = uniqueMatches.get(key);
      
      // Keep the match with higher score
      if (!existing || match.matchScore > existing.matchScore) {
        uniqueMatches.set(key, match);
      }
    }

    // Convert to array and sort by score
    return Array.from(uniqueMatches.values())
      .sort((a, b) => b.matchScore - a.matchScore);
  }

  // Helper methods 
  private static normaliseDestination(destination: string): string {
    return destination.toLowerCase().trim().replace(/[^a-z\s]/g, '');
  }

  private static tokeniseDestination(destination: string): Set<string> {
    return new Set(
      this.normaliseDestination(destination)
        .split(/[\s,]+/)
        .filter(token => token.length > 2)
    );
  }

  private static findCommonInterests(interests1: string[], interests2: string[]): string[] {
    const set1 = new Set(interests1.map(i => i.toLowerCase()));
    return interests2.filter(interest => set1.has(interest.toLowerCase()));
  }

  private static parseTravelDates(itinerary: UserItinerary): {start: Date, end: Date} {
    const now = new Date();
    const createdAt = itinerary.createdAt?.toDate() || now;
    
    const durationMatch = itinerary.duration.match(/(\d+)[\s—-]*(\d+)?\s*days?/i);
    let days = 3;
    
    if (durationMatch) {
      const firstNum = parseInt(durationMatch[1]);
      const secondNum = durationMatch[2] ? parseInt(durationMatch[2]) : firstNum;
      days = Math.max(firstNum, secondNum);
    }
    
    const daysFromNow = Math.random() * 60 + 7;
    const start = new Date(now.getTime() + (daysFromNow * 24 * 60 * 60 * 1000));
    const end = new Date(start.getTime() + (days * 24 * 60 * 60 * 1000));
    
    return { start, end };
  }

  private static async getUserItineraries(userId: string): Promise<UserItinerary[]> {
    const snapshot = await db
      .collection('itineraries')
      .where('owner', '==', userId)
      .get();
    
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as UserItinerary[];
  }

  private static async getAllOtherItineraries(currentUserId: string): Promise<UserItinerary[]> {
    const snapshot = await db
      .collection('itineraries')
      .where('owner', '!=', currentUserId)
      .get();
    
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as UserItinerary[];
  }

  // Include existing methods for backward compatibility
  static async checkExistingConnection(userId1: string, userId2: string): Promise<string | null> {
    const cacheKey = `${userId1}-${userId2}`;
    if (this.connectionCache.has(cacheKey)) {
      return this.connectionCache.get(cacheKey)!;
    }

    try {
      const existingChats = await db
        .collection('communities')
        .where('category', '==', 'Travel Buddies')
        .where('isPublic', '==', false)
        .where('members', 'array-contains', userId1)
        .get();

      for (const doc of existingChats.docs) {
        const data = doc.data();
        if (data.members && data.members.includes(userId2)) {
          this.connectionCache.set(cacheKey, doc.id);
          return doc.id;
        }
      }
      
      this.connectionCache.set(cacheKey, null);
      return null;
    } catch (error) {
      console.error('Error checking existing connection:', error);
      throw error;
    }
  }

  static async createBuddyConnectionSafe(
    currentUserId: string, 
    buddyUserId: string, 
    buddyUserName: string
  ): Promise<string> {
    try {
      const existingChatId = await this.checkExistingConnection(currentUserId, buddyUserId);
      
      if (existingChatId) {
        console.log('Using existing connection:', existingChatId);
        return existingChatId;
      }

      return await this.createBuddyConnection(currentUserId, buddyUserId, buddyUserName);
      
    } catch (error) {
      console.error('Error in createBuddyConnectionSafe:', error);
      throw error;
    }
  }

  static async createBuddyConnection(currentUserId: string, buddyUserId: string, buddyName: string): Promise<string> {
    try {
      const currentUser = auth().currentUser;
      if (!currentUser) throw new Error('Not authenticated');

      const communityData = {
        name: `Travel Connection`,
        description: `Private travel buddy connection`,
        category: 'Travel Buddies',
        isPublic: false,
        isActive: true,
        imageUrl: 'https://images.unsplash.com/photo-1499540633125-484965b60031?q=80&w=1742&auto=format&fit=crop',
        members: [currentUserId, buddyUserId],
        createdBy: currentUserId,
        createdAt: FieldValue.serverTimestamp(),
        tags: ['private', 'travel-buddies'],
        filters: [],
        recentActivity: 'Connection created'
      };

      const communityRef = await db.collection('communities').add(communityData);

      await Promise.all([
        db.collection('users').doc(currentUserId).set({
          joinedCommunities: FieldValue.arrayUnion(communityRef.id)
        }, { merge: true }),
        db.collection('users').doc(buddyUserId).set({
          joinedCommunities: FieldValue.arrayUnion(communityRef.id)
        }, { merge: true })
      ]);

      await db.collection('communities').doc(communityRef.id).collection('messages').add({
        content: `${currentUser.displayName || 'Someone'} connected with ${buddyName} as travel buddies!`,
        senderId: 'system',
        senderName: 'System',
        timestamp: FieldValue.serverTimestamp(),
        type: 'system'
      });

      // Clear cache
      this.connectionCache.delete(`${currentUserId}-${buddyUserId}`);
      this.connectionCache.delete(`${buddyUserId}-${currentUserId}`);

      return communityRef.id;
      
    } catch (error) {
      console.error('Error creating buddy connection:', error);
      throw error;
    }
  }
}