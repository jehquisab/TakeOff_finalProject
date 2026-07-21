 import React, { 
  useState,
  useEffect,
  useRef
} from 'react';
import { 
  View, 
  Text, 
  TextInput,  
  StyleSheet, 
  Alert,
  TouchableOpacity,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback
} from 'react-native';
import { 
  secureLogIn, 
  security, 
  TakeOffSecurityError, 
  SecurityError,
  db,
  resetPassword
} from '../../services/firebase';
import CustomButton from '../../components/CustomButton';
import Colours from '../../constants/colours';
import Icon from 'react-native-vector-icons/Ionicons';
import messaging from '@react-native-firebase/messaging';

const Login = ({ navigation }: any) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);
  const [loading, setLoading] = useState(false);

  const [emailValid, setEmailValid] = useState<boolean | null>(null);
  const [formValid, setFormValid] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  const requestNotificationPermission = async () => {
  try {
    const authStatus = await messaging().requestPermission();
    const enabled =
      authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
      authStatus === messaging.AuthorizationStatus.PROVISIONAL;
    
    if (enabled) {
      console.log('Notification permission granted');
      return true;
    }
    return false;
  } catch (error) {
    console.log('Permission request failed:', error);
    return false;
  }
};

const showWelcomeNotification = async (userName: string) => {
  try {
    // Request permission first
    const hasPermission = await requestNotificationPermission();
    if (!hasPermission) {
      console.log('No notification permission');
      return;
    }

    // Get FCM token for this device
    const fcmToken = await messaging().getToken();
    console.log('FCM Token:', fcmToken);
    
    // For now, we'll just log it - later you can send this to your server
    console.log(`Welcome back notification would be sent to ${userName}`);
    
  } catch (error) {
    console.log('Notification setup error:', error);
  }
};
    useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener('keyboardDidShow', () => {
      setKeyboardVisible(true);
    });
    const keyboardDidHideListener = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardVisible(false);
    });

    return () => {
      keyboardDidHideListener?.remove();
      keyboardDidShowListener?.remove();
    };
  }, []);

  // Real-time email validation
  useEffect(() => {
    if (email.length > 0) {
      const isValid = security.validateEmail(email);
      setEmailValid(isValid);
    } else {
      setEmailValid(null);
    }
  }, [email]);

   useEffect(() => {
    const isFormValid = emailValid === true && password.length > 0;
    setFormValid(isFormValid);
  }, [emailValid, password]);

  // Debug state changes
  useEffect(() => {
    console.log('DEBUG: Login component - email valid:', emailValid, 'form valid:', formValid);
  }, [emailValid, formValid]);

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      Alert.alert(
        'Email Required', 
        'Please enter your email address first, then try forgot password.',
        [{ text: 'OK', onPress: () => emailRef.current?.focus() }]
      );
      return;
    }
    
    if (!security.validateEmail(email.trim())) {
      Alert.alert('Invalid Email', 'Please enter a valid email address first.');
      return;
    }
    
    try {
      await resetPassword(email.trim());
      Alert.alert(
        'Password Reset Sent', 
        'If an account exists with this email, you will receive reset instructions shortly.',
        [{ text: 'OK' }]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to send password reset email. Please try again later.');
    }
  };

  // Get input style based on validation
  const getInputStyle = (isValid: boolean | null) => {
    if (isValid === null) return styles.input; // No validation yet
    return isValid ? styles.inputValid : styles.inputInvalid;
  };

  const handleLogin = async () => {
    // Dismiss keyboard
    Keyboard.dismiss();
    
    const cleanEmail = email.trim();
    setErrorMessage('');

    if (!cleanEmail || !password) {
      setErrorMessage('Please fill in all fields');
      return;
    }

    if (!emailValid) {
      setErrorMessage('Please enter a valid email address');
      return;
    }

    try {
      setLoading(true);
      
      //Authenticate user with secure login
      const userCredential = await secureLogIn(cleanEmail, password);
      console.log('Login successful');
      
      //Retrieve username from Firestore
      try {
        const userDocRef = db.collection('users').doc(userCredential.user.uid);
        const userDoc = await userDocRef.get();
        
        let username = 'Traveler'; 
        
        if (userDoc.exists()) {
          const userData = userDoc.data();
          username = userData?.username || 
                    userData?.displayName || 
                    userCredential.user.displayName ||
                    userCredential.user.email?.split('@')[0] ||
                    'Traveler';
        } else {
          // Try to extract from user credential if document doesn't exist
          username = userCredential.user.displayName ||
                    userCredential.user.email?.split('@')[0] ||
                    'Traveler';
        }
        
        console.log('DEBUG: Login successful');
        console.log(`Welcome back: ${username} (${cleanEmail})`);
        await showWelcomeNotification(username);

        
      // Show success message to user
            Alert.alert(
              'Get Ready to TakeOff!', 
              `Welcome back, ${username}. We've missed you.`,
              [
                { 
                  text: 'Continue', 
                  onPress: () => {
                    // AuthNav handles nav here
                    console.log('User login successful');
                  }
                }
              ]
            );
        
      } catch (userDataError) {
        // If username retrieval fails, still proceed with login
        console.warn('Failed to retrieve username:', userDataError);
        console.log('DEBUG: Using fallback, login successful');
      }
      
    } catch (error: any) {
      console.log('Login error:', error);
      
      if (error instanceof TakeOffSecurityError) {
        //custom error messages 
        switch (error.code) {
          case SecurityError.invalidEmail:
            setErrorMessage('Please enter a valid email address');
            emailRef.current?.focus();
            break;
          case SecurityError.acctLocked:
          case SecurityError.tooManyAttempts:
            setErrorMessage(error.message); // Shows lockout time
            break;
          case SecurityError.unauthAccess:
            // forgot password option offered to user
            Alert.alert(
              'Login Failed',
              'Invalid email or password. Need help accessing your account?',
              [
                { text: 'Forgot Password?', onPress: handleForgotPassword },
                { text: 'Try Again', style: 'cancel' }
              ]
            );
            return;
          default:
            setErrorMessage('Login failed. Please try again.');
        }
      } else {
       
        setErrorMessage('Login failed. Please check your connection and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView 
      style={{ flex: 1 }} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View style={{ flex: 1 }}>
          {/* Responsive Header */}
          <View 
            style={[
              styles.headerContainer,
              { height: isKeyboardVisible ? 250 : 450 }
            ]}
          >
            <View style={styles.centeredBox}>
              <Text style={styles.tagline}>Where solo adventures</Text>
              <Text style={styles.appName}>TakeOff</Text>
            </View>
          </View>

          <View style={styles.container}>
            <Text style={styles.auth}>Login</Text>
            
            {/* Email Input Section */}
            <View style={styles.inputContainer}>
              <TextInput
                ref={emailRef}
                placeholder="Email Address"
                placeholderTextColor="#999"
                style={getInputStyle(emailValid)}
                autoCorrect={false}
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                editable={!loading}
                accessibilityLabel="Email input"
                accessibilityHint="Enter your email address"
              />
              {emailValid === false && (
                <Text style={styles.errorText}>Please enter a valid email address</Text>
              )}
              {emailValid === true && (
                <Text style={styles.successText}>✓ Valid email</Text>
              )}
            </View>

            {/* Password Input with Visibility Toggle */}
            <View style={styles.inputContainer}>
              <View style={styles.passwordContainer}>
                <TextInput
                  ref={passwordRef}
                  placeholder="Password"
                  placeholderTextColor="#999"
                  secureTextEntry={!showPassword}
                  style={[styles.input, styles.passwordInput]}
                  autoCapitalize="none"
                  value={password}
                  onChangeText={setPassword}
                  returnKeyType="go"
                  onSubmitEditing={handleLogin}
                  editable={!loading}
                  accessibilityLabel="Password input"
                  accessibilityHint="Enter your password"
                />
                <TouchableOpacity
                  style={styles.eyeButton}
                  onPress={() => setShowPassword(!showPassword)}
                  accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                >
                  <Icon 
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'} 
                    size={22} 
                    color="#666" 
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Forgot Password Link */}
            <TouchableOpacity 
              onPress={handleForgotPassword}
              style={styles.forgotPasswordContainer}
            >
              <Text style={styles.forgotPasswordText}>
                Forgot Password?
              </Text>
            </TouchableOpacity>

            {/* Error Message Display */}
            {errorMessage ? (
              <View style={styles.errorContainer}>
                <Icon name="warning-outline" size={18} color="#c62828" style={styles.warningIcon} />
                <Text style={styles.errorMessage}>{errorMessage}</Text>
              </View>
            ) : null}
            
            {/* Login Button */}
            <CustomButton
              label={loading ? 'Signing in...' : 'Sign In'}
              onPress={handleLogin}
              disabled={loading || !formValid}
              style={[
                styles.loginButton,
                (!formValid || loading) ? styles.disabledButton : {}
              ]}
            />

            {/* Sign Up Link */}
            <Text
            style={styles.switchText}
            onPress={() => !loading && navigation.navigate('Signup')}
            accessibilityRole="button"
            accessibilityLabel="Navigate to sign up page"
            >
            Don't have an account? <Text style={styles.signUpLink}>Sign Up</Text>
            </Text>
          </View>
            </View>
            </TouchableWithoutFeedback>
            </KeyboardAvoidingView>
  );
};

export default Login;

const styles = StyleSheet.create({
  headerContainer: {
    paddingHorizontal: 20,
    backgroundColor: Colours.accent,
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  tagline:{
    fontFamily: 'Montserrat-LightItalic',
    fontSize: 16,
    textAlign: 'center',
    color: '#fff',
    marginBottom: 10,
  },
  appName: {
    fontFamily: 'LeckerliOne-Regular',
    fontSize: 60,
    textAlign: 'center',
    color: '#fff',
    width: '100%',
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4,
  },
  auth: {
    fontFamily: 'LeckerliOne-Regular',
    fontSize: 45,
    color: Colours.accent,
    textAlign: 'center',
    marginBottom: 30,
    marginTop: -10
  },
  centeredBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: { 
    flex: 1,
    justifyContent: 'center', 
    padding: 20,
  },
  inputContainer: {
    marginBottom: 15,
  },
  input: { 
    borderWidth: 1, 
    borderColor: '#ddd', 
    padding: 15, 
    borderRadius: 12,
    fontFamily: 'Montserrat-Regular',
    fontSize: 16,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  inputValid: {
    borderWidth: 2,
    borderColor: '#4CAF50', 
    padding: 15,
    borderRadius: 12,
    fontFamily: 'Montserrat-Regular',
    fontSize: 16,
    backgroundColor: '#f8fff8',
    shadowColor: '#4CAF50',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  inputInvalid: {
    borderWidth: 2,
    borderColor: '#f44336', 
    padding: 15,
    borderRadius: 12,
    fontFamily: 'Montserrat-Regular',
    fontSize: 16,
    backgroundColor: '#fff8f8',
    shadowColor: '#f44336',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  passwordInput: {
    flex: 1,
    marginBottom: 0,
  },
  eyeButton: {
    position: 'absolute',
    right: 15,
    padding: 5,
  },
  errorText: {
    color: '#f44336',
    fontSize: 12,
    fontFamily: 'Montserrat-Regular',
    marginTop: 5,
    marginLeft: 15,
  },
  successText: {
    color: '#4CAF50',
    fontSize: 12,
    fontFamily: 'Montserrat-Medium',
    marginTop: 5,
    marginLeft: 15,
  },
  forgotPasswordContainer: {
    alignSelf: 'flex-end',
    marginBottom: 10,
  },
  forgotPasswordText: {
    color: Colours.accent,
    fontFamily: 'Montserrat-Medium',
    fontSize: 14,
    textDecorationLine: 'underline',
  },
  errorContainer: {
    backgroundColor: '#ffebee',
    padding: 12,
    borderRadius: 10,
    marginTop: 10,
    marginBottom: 10,
    borderLeftWidth: 4,
    borderLeftColor: '#f44336',
    flexDirection: 'row',
    alignItems: 'center',
  },
  warningIcon: {
    marginRight: 8,
  },
  errorMessage: {
    color: '#c62828',
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    flex: 1,
  },
  loginButton: {
    marginTop: 10,
    marginBottom: 20,
  },
  disabledButton: {
    opacity: 0.6,
  },
  switchText: { 
    textAlign: 'center',
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    fontSize: 14,
  },
  signUpLink: {
    color: Colours.accent,
    fontFamily: 'Montserrat-SemiBold',
    textDecorationLine: 'underline',
  },
});
