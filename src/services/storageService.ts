import { storageRef, db, auth } from './firebase';

export interface UserProfile {
  uid: string;
  displayName: string;
  username: string;
  email?: string;
  photoURL?: string;
  joinedCommunities?: string[];
  createdAt?: any;
  lastLoginAt?: any;
  isActive?: boolean;
}


export const uploadUserAvatar = async (imageUri: string, userId?: string): Promise<string> => {
  try {
    const uid = userId || auth().currentUser?.uid;
    if (!uid) {
      throw new Error('User not authenticated');
    }

    // Create a unique filename with timestamp
    const timestamp = Date.now();
    const filename = `avatars/${uid}_${timestamp}.jpg`;
    
    // Create reference to Firebase Storage
    const reference = storageRef.ref(filename);
    
    // Upload the file
    await reference.putFile(imageUri);
    
    // Get the download URL
    const downloadURL = await reference.getDownloadURL();
    
    // Update user profile in Firestore
    await updateUserProfile(uid, { photoURL: downloadURL });
    
    return downloadURL;
  } catch (error) {
    console.error('Error uploading avatar:', error);
    throw error;
  }
};

export const getUserProfile = async (userId: string): Promise<UserProfile | null> => {
  try {
    const userDoc = await db.collection('users').doc(userId).get();
    
    if (!userDoc.exists) {
      return null;
    }
    
    const userData = userDoc.data();
    return {
      uid: userId,
      displayName: userData?.displayName || userData?.name || 'Anonymous',
      username: userData?.username || userData?.displayName || 'user',
      email: userData?.email,
      photoURL: userData?.photoURL || userData?.avatar,
      joinedCommunities: userData?.joinedCommunities || [],
      createdAt: userData?.createdAt,
      lastLoginAt: userData?.lastLoginAt,
      isActive: userData?.isActive || false,
    };
  } catch (error) {
    console.error('Error getting user profile:', error);
    return null;
  }
};

export const updateUserProfile = async (userId: string, updates: Partial<UserProfile>): Promise<void> => {
  try {
    await db.collection('users').doc(userId).set(updates, { merge: true });
  } catch (error) {
    console.error('Error updating user profile:', error);
    throw error;
  }
};

export const getMultipleUserProfiles = async (userIds: string[]): Promise<UserProfile[]> => {
  try {
    if (userIds.length === 0) return [];
    
    const batches: string[][] = [];
    for (let i = 0; i < userIds.length; i += 10) {
      batches.push(userIds.slice(i, i + 10));
    }
    
    const allProfiles: UserProfile[] = [];
    
    for (const batch of batches) {
      const querySnapshot = await db
        .collection('users')
        .where('__name__', 'in', batch)
        .get();
      
      const batchProfiles = querySnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          uid: doc.id,
          displayName: data?.displayName || data?.name || 'Anonymous',
          username: data?.username || data?.displayName || 'user',
          email: data?.email,
          photoURL: data?.photoURL || data?.avatar,
          joinedCommunities: data?.joinedCommunities || [],
          createdAt: data?.createdAt,
          lastLoginAt: data?.lastLoginAt,
          isActive: data?.isActive || false,
        };
      });
      
      allProfiles.push(...batchProfiles);
    }
    
    return allProfiles;
  } catch (error) {
    console.error('Error getting multiple user profiles:', error);
    return [];
  }
};

export const deleteUserAvatar = async (userId: string): Promise<void> => {
  try {
    const userProfile = await getUserProfile(userId);
    
    if (userProfile?.photoURL) {
      // Extract filename from URL and delete from storage
      const reference = storageRef.refFromURL(userProfile.photoURL);
      await reference.delete();
      
      // Update user profile to remove photoURL
      await updateUserProfile(userId, { photoURL: '' });
    }
  } catch (error) {
    console.error('Error deleting user avatar:', error);
    throw error;
  }
};


export const deleteCommunity = async (communityId: string): Promise<boolean> => {
  try {
    const currentUserId = auth().currentUser?.uid;
    if (!currentUserId) {
      throw new Error('User not authenticated');
    }
    
    // Get community data to verify creator
    const communityDoc = await db.collection('communities').doc(communityId).get();
    
    if (!communityDoc.exists) {
      throw new Error('Community not found');
    }
    
    const communityData = communityDoc.data();
    
    // Only allow creator to delete the community
    if (communityData?.createdBy !== currentUserId) {
      throw new Error('Only the community creator can delete this community');
    }
    
    
    
    // Soft delete: mark as deleted and hide from public view
    await db.collection('communities').doc(communityId).update({
      isDeleted: true,
      deletedAt: new Date(),
      deletedBy: currentUserId,
      isActive: false,
      isPublic: false, // Hide from public view
      // Keep all other data for safety/audit purposes
    });
    
    // Remove community from all users' joinedCommunities arrays
    const members = communityData?.members || [];
    const batch = db.batch();
    
    for (const memberId of members) {
      const userRef = db.collection('users').doc(memberId);
      batch.update(userRef, {
        joinedCommunities: require('@react-native-firebase/firestore').FieldValue.arrayRemove(communityId)
      });
    }
    
    await batch.commit();
    
    return true;
  } catch (error) {
    console.error('Error deleting community:', error);
    throw error;
  }
};

export const isUserCommunityCreator = async (communityId: string, userId?: string): Promise<boolean> => {
  try {
    const uid = userId || auth().currentUser?.uid;
    if (!uid) return false;
    
    const communityDoc = await db.collection('communities').doc(communityId).get();
    
    if (!communityDoc.exists) return false;
    
    const communityData = communityDoc.data();
    return communityData?.createdBy === uid;
  } catch (error) {
    console.error('Error checking community creator:', error);
    return false;
  }
};

export const getCommunityMembersWithProfiles = async (
  communityId: string, 
  limit: number = 20
): Promise<UserProfile[]> => {
  try {
    const communityDoc = await db.collection('communities').doc(communityId).get();
    
    if (!communityDoc.exists) {
      return [];
    }
    
    const communityData = communityDoc.data();
    const memberIds = (communityData?.members || []).slice(0, limit);
    
    if (memberIds.length === 0) {
      return [];
    }
    
    return await getMultipleUserProfiles(memberIds);
  } catch (error) {
    console.error('Error getting community members with profiles:', error);
    return [];
  }
};
