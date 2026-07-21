import auth, { FirebaseAuthTypes } from '@react-native-firebase/auth';
import firestore, { FirebaseFirestoreTypes }from '@react-native-firebase/firestore';
import storage from '@react-native-firebase/storage';
import validator from 'validator';
import * as Keychain from 'react-native-keychain';

// @ts-expect-error
globalThis.RNFB_SILENCE_MODULAR_DEPRECATION_WARNINGS = true;

export { auth };
export const db = firestore();
export const FieldValue = firestore.FieldValue;
export const storageRef = storage();

// Config for only accepting more secure passwords, lockouts after failed logins, and auto log out 
const securityConfig = {
  passwordMinLength: 8,
  maxLoginAttempts: 5,
  lockoutDuration: 15 * 60 * 1000, // lockout user for 15 mins after failed logins
  autoLogOutTime: 30 * 60 * 1000, // logout automatically after 30 mins //apply this
}

export enum SecurityError {
  invalidEmail = 'INVALID_EMAIL',
  weakPassword = 'WEAK_PASSWORD',
  acctLocked = 'ACCOUNT_LOCKED',  
  tooManyAttempts = 'TOO_MANY_ATTEMPTS',
  unauthAccess = 'UNAUTHORIZED_ACCESS',
  invalidInput = 'INVALID_INPUT',
  emailInUse = 'EMAIL_IN_USE'
}

export class TakeOffSecurityError extends Error {
  constructor(
    public code: SecurityError,
    message: string,
    public originalError?: any
  ) {
    super(message);
    this.name = 'TakeOffSecurityError';
  }
}

export const validateEmail = (email:string): boolean => {
  if (!email || typeof email !== 'string') return false;
  return validator.isEmail(email.trim());
}

export const validatePassword = (password:string): {
  isValid:boolean; 
  errors:string[]
} => {
  const errors: string[] = [];
  
  if (!password || typeof password !== 'string') {
    errors.push('Password is required');
    return { isValid: false, errors };
  }

  if (password.length < securityConfig.passwordMinLength) {
    errors.push(`Password must be at least ${securityConfig.passwordMinLength} characters long`);
  }

  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }

  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }

  if (!/\d/.test(password)) {
    errors.push('Password must contain at least one number');
  }

  if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }

  // Check for common weak passwords
  const commonPasswords = ['password', '123456', 'qwerty', 'admin', 'letmein', 'password123'];
  if (commonPasswords.includes(password.toLowerCase())) {
    errors.push('Password is too common. Please choose a more secure password');
  }

  return { isValid: errors.length === 0, errors };
};

//to avoid raw input going directly to Firebase
export const sanitiseInput = (input:string): string => {
  if (!input || typeof input !== 'string') return '';
  return validator.escape(input.trim());
};

const loginAttempts = new Map<string, { 
  count: number; 
  lastAttempt: number; 
  lockedUntil?: number 
}>();

const checkRateLimit = (email: string): void => {
  const now = Date.now();
  const attempts = loginAttempts.get(email);

  if (attempts) {
    // Check if account is locked
    if (attempts.lockedUntil && now < attempts.lockedUntil) {
      const remainingTime = Math.ceil((attempts.lockedUntil - now) / 60000);
      throw new TakeOffSecurityError(
        SecurityError.acctLocked,
        `Account temporarily locked. Try again in ${remainingTime} minutes.`
      );
    }

    // Reset if lockout period has passed
    if (attempts.lockedUntil && now >= attempts.lockedUntil) {
      loginAttempts.delete(email);
      return;
    }

    // Check if too many attempts
    if (attempts.count >= securityConfig.maxLoginAttempts) {
      attempts.lockedUntil = now + securityConfig.lockoutDuration;
      throw new TakeOffSecurityError(
        SecurityError.tooManyAttempts,
        'Too many failed login attempts. Account temporarily locked.'
      );
    }
  }
};

const recordLoginAttempt = (email: string, success: boolean): void => {
  const now = Date.now();
  
  if (success) {
    loginAttempts.delete(email);
    return;
  }

  const attempts = loginAttempts.get(email) || { count: 0, lastAttempt: 0 };
  attempts.count += 1;
  attempts.lastAttempt = now;
  loginAttempts.set(email, attempts);
};

export const clearSecureCredentials = async (): Promise<void> => {
  try {
    await Keychain.resetInternetCredentials('takeoff_auth');
  } catch (error) {
    console.warn('Failed to clear secure credentials:', error);
  }
};

export const secureLogIn = async (email: string, password: string): Promise<FirebaseAuthTypes.UserCredential> => {
  try {
    // Input validation
    const cleanEmail = sanitiseInput(email);
    
    if (!validateEmail(cleanEmail)) {
      throw new TakeOffSecurityError(
        SecurityError.invalidEmail,
        'Please enter a valid email address'
      );
    }

    if (!password || password.length === 0) {
      throw new TakeOffSecurityError(
        SecurityError.invalidInput,
        'Password is required'
      );
    }

    // Rate limiting check
    checkRateLimit(cleanEmail);

    // Attempt authentication
    const userCredential = await auth().signInWithEmailAndPassword(cleanEmail, password);
    
    // Record successful login
    recordLoginAttempt(cleanEmail, true);
  
    console.log(`Successful login: ${cleanEmail} at ${new Date().toISOString()}`);
    
    return userCredential;

  } catch (error: any) {
    // Record failed login attempt
    if (email) {
      recordLoginAttempt(sanitiseInput(email), false);
    }

    // Handle Firebase Auth errors
    if (error instanceof TakeOffSecurityError) {
      throw error;
    }

    // Convert Firebase errors to secure messages
    switch (error.code) {
      case 'auth/user-not-found':
      case 'auth/wrong-password':
        throw new TakeOffSecurityError(
          SecurityError.unauthAccess,
          'Invalid email or password',
          error
        );
      case 'auth/too-many-requests':
        throw new TakeOffSecurityError(
          SecurityError.tooManyAttempts,
          'Too many failed attempts. Please try again later.',
          error
        );
      case 'auth/network-request-failed':
        throw new TakeOffSecurityError(
          SecurityError.invalidInput,
          'Network error. Please check your connection.',
          error
        );
      default:
        throw new TakeOffSecurityError(
          SecurityError.unauthAccess,
          'Authentication failed. Please try again.',
          error
        );
    }
  }
};

export const secureSignUp = async (
  email: string, 
  password: string, 
  username?: string
): Promise<FirebaseAuthTypes.UserCredential> => {
  try {
    const cleanEmail = sanitiseInput(email);
    const cleanUsername = username ? sanitiseInput(username) : '';

    if (!validateEmail(cleanEmail)) {
      throw new TakeOffSecurityError(
        SecurityError.invalidEmail,
        'Please enter a valid email address'
      );
    }

    const passwordValidation = validatePassword(password);
    if (!passwordValidation.isValid) {
      throw new TakeOffSecurityError(
        SecurityError.weakPassword,
        passwordValidation.errors.join('. ')
      );
    }

    // Create user account
    const userCredential = await auth().createUserWithEmailAndPassword(cleanEmail, password);
    
    // Update profile if username provided
    if (cleanUsername && userCredential.user) {
        await userCredential.user.updateProfile({ 
          displayName: cleanUsername
      });
    }

    // Create secure user document
    if (userCredential.user) {
      await createUserDocument(userCredential.user, cleanUsername);
    }

    console.log(`New user registered: ${cleanEmail} at ${new Date().toISOString()}`);

    return userCredential;

  } catch (error: any) {
    if (error instanceof TakeOffSecurityError) {
      throw error;
    }

    // Handle Firebase Auth errors
    switch (error.code) {
      case 'auth/email-already-in-use':
        throw new TakeOffSecurityError(
          SecurityError.invalidInput,
          'An account with this email already exists',
          error
        );
      case 'auth/weak-password':
        throw new TakeOffSecurityError(
          SecurityError.weakPassword,
          'Password is too weak. Please choose a stronger password.',
          error
        );
      default:
        throw new TakeOffSecurityError(
          SecurityError.invalidInput,
          'Registration failed. Please try again.',
          error
        );
    }
  }
};

// Create secure user document
const createUserDocument = async (
  user: FirebaseAuthTypes.User, 
  username?: string
): Promise<void> => {
  try {
    const now = firestore.FieldValue.serverTimestamp();

    await firestore()
    .collection('users')
    .doc(user.uid)
    .set( 
    {
        email: user.email,
        displayName: username || user.displayName || '',
        username: username || user.displayName || '',
        createdAt: now,
        lastLoginAt: now,
        isActive: true,
        securityVersion: '1.0', 
      },
      { merge: true}
    );
  } catch (error) {
    console.error('Failed to create user document:', error);
    throw error;
  }
};

export const secureResetPassword = async (email: string): Promise<void> => {
  try {
    const cleanEmail = sanitiseInput(email);
    
    if (!validateEmail(cleanEmail)) {
      throw new TakeOffSecurityError(
        SecurityError.invalidEmail,
        'Please enter a valid email address'
      );
    }

    await auth().sendPasswordResetEmail( cleanEmail);
    
    // Always show success message to not reveal if email exists
    console.log(`Password reset requested for: ${cleanEmail}`);

  } catch (error: any) {
    // Always succeed to prevent email enumeration
    console.log('Password reset email sent (if account exists)');
  }
};

export const secureDeleteAccount = async (): Promise<void> => {
  try {
    const user = auth().currentUser;
    
    if (!user) {
      throw new TakeOffSecurityError(
        SecurityError.unauthAccess,
        'No authenticated user found'
      );
    }

    const userId = user.uid;
    console.log(`Starting account deletion for user: ${userId}`);

    // Step 1: Delete user's Firestore data
    await deleteUserData(userId);
    
    // Step 2: Clear secure credentials
    await clearSecureCredentials();
    
    // Step 3: Delete Firebase Auth account
    await user.delete();
    
    // Step 4: Clear cached data
    loginAttempts.clear();
    
    console.log(`Account successfully deleted for user: ${userId} at ${new Date().toISOString()}`);
    
  } catch (error: any) {
    console.error('Delete account error:', error);
    
    if (error instanceof TakeOffSecurityError) {
      throw error;
    }

    // Handle Firebase Auth errors
    switch (error.code) {
      case 'auth/requires-recent-login':
        throw new TakeOffSecurityError(
          SecurityError.unauthAccess,
          'For security reasons, please sign in again before deleting your account.',
          error
        );
      case 'auth/network-request-failed':
        throw new TakeOffSecurityError(
          SecurityError.invalidInput,
          'Network error. Please check your connection and try again.',
          error
        );
      default:
        throw new TakeOffSecurityError(
          SecurityError.unauthAccess,
          'Failed to delete account. Please try again later.',
          error
        );
    }
  }
};

/**
 * user data deletion from Firestore
 * Handles all collections that might contain user data
 */
const deleteUserData = async (userId: string): Promise<void> => {
  try {
    const batch = firestore().batch();
    
    // Delete main user document
    const userDocRef = firestore()
    .collection('users')
    .doc(userId);
    batch.delete(userDocRef);
    
    // Delete user's itineraries
    const itinerariesSnapshot = await firestore()
      .collection('itineraries')
      .where('userId', '==', userId)
      .get();

    itinerariesSnapshot.docs.forEach((docSnapshot) => {
      batch.delete(docSnapshot.ref);
    });
    
    // Delete user's quests/progress
    const questsSnapshot = await firestore()
      .collection('userQuests')
      .where('userId', '==', userId)
      .get();
   
    questsSnapshot.docs.forEach((docSnapshot) => {
      batch.delete(docSnapshot.ref);
    });
    
    // Delete user's community memberships
    const communitiesSnapshot = await firestore()
      .collection('communityMembers')
      .where('userId', '==', userId)
      .get();

    communitiesSnapshot.docs.forEach((docSnapshot) => {
      batch.delete(docSnapshot.ref);
    });
    
    // Delete user's messages 
    const messagesSnapshot = await firestore()
      .collection('messages')
      .where('senderId', '==', userId)
      .get();
      
    messagesSnapshot.docs.forEach((docSnapshot) => {
      batch.delete(docSnapshot.ref);
    });
    
    // Execute all deletions
    await batch.commit();
    
    console.log(`All Firestore data deleted for user: ${userId}`);
    
  } catch (error) {
    console.error('Error deleting user data from Firestore:', error);
    throw new TakeOffSecurityError(
      SecurityError.invalidInput,
      'Failed to delete user data. Please try again.',
      error
    );
  }
};

export const secureSignOut = async (): Promise<void> => {
  try {
    await clearSecureCredentials();
    await auth().signOut();
    
    // Clear any cached data
    loginAttempts.clear();
    
    console.log(`User signed out at ${new Date().toISOString()}`);
  } catch (error) {
    console.error('Sign out error:', error);
    throw new TakeOffSecurityError(
      SecurityError.unauthAccess,
      'Failed to sign out. Please try again.'
    );
  }
};

export const onAuthState = (cb: (u: FirebaseAuthTypes.User | null) => void) =>
  auth().onAuthStateChanged(cb);

export const signIn = secureLogIn;
export const signUp = secureSignUp;
export const resetPassword = secureResetPassword;
export const deleteAccount = secureDeleteAccount;
export const updateUsername = async (username: string) => {
  const user = auth().currentUser;
  if (!user) throw new Error('No user');

  const clean = sanitiseInput(username);

  await user.updateProfile({ 
    displayName: clean
  });

    await db
          .collection('users')
          .doc(user.uid)
          .set(
    { 
      username: clean, 
      displayName: clean, 
      updatedAt: firestore.FieldValue.serverTimestamp() },
    { 
      merge: true 
    }
  );

  return clean;

};
export const doSignOut = secureSignOut;

export const security = {
  validateEmail,
  validatePassword,
  sanitiseInput,
};