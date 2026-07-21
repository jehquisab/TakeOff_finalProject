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
  secureSignUp, 
  security, 
  TakeOffSecurityError, 
  SecurityError,
  db,
  FieldValue
} from '../../services/firebase';
import CustomButton from '../../components/CustomButton';
import Colours from '../../constants/colours';
import Icon from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../contexts/themeContext'; 


const Signup = ({ navigation }: any) => {
  const { theme, isDarkMode } = useTheme(); 

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [username, setUsername] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // Validation states
  const [emailValid, setEmailValid] = useState<boolean | null>(null);
  const [passwordValid, setPasswordValid] = useState<boolean | null>(null);
  const [confirmPasswordValid, setConfirmPasswordValid] = useState<boolean | null>(null);
  const [usernameValid, setUsernameValid] = useState<boolean | null>(null);
  const [formValid, setFormValid] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [isKeyboardVisible, setKeyboardVisible] = useState(false);

  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const confirmPasswordRef = useRef<TextInput>(null);
  const usernameRef = useRef<TextInput>(null);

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

  // Real-time validation stack
  useEffect(() => {
    if (email.length > 0) {
      const isValid = security.validateEmail(email);
      setEmailValid(isValid);
    } else {
      setEmailValid(null);
    }
  }, [email]);

  useEffect(() => {
    if (username.length > 0) {
      const isValid = validateUsername(username);
      setUsernameValid(isValid);
    } else {
      setUsernameValid(null);
    }
  }, [username]);

  useEffect(() => {
    if (password.length > 0) {
      const isValid = validatePassword(password);
      setPasswordValid(isValid);
    } else {
      setPasswordValid(null);
    }
  }, [password]);

  useEffect(() => {
    if (confirmPassword.length > 0) {
      const isValid = password === confirmPassword && password.length > 0;
      setConfirmPasswordValid(isValid);
    } else {
      setConfirmPasswordValid(null);
    }
  }, [confirmPassword, password]);

  // Form validity check
  useEffect(() => {
    const isFormValid = 
      emailValid === true && 
      passwordValid === true && 
      confirmPasswordValid === true &&
      usernameValid === true;
    setFormValid(isFormValid);
  }, [emailValid, passwordValid, confirmPasswordValid, usernameValid]);

  const validateUsername = (username: string): boolean => {
    const trimmed = username.trim();
    // Username: 3-20 characters, alphanumeric and underscores only
    const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/;
    return usernameRegex.test(trimmed);
  };

  const validatePassword = (password: string): boolean => {
    // Password: minimum 8 characters, at least one letter and one number
    const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d@$!%*#?&]{8,}$/;
    return passwordRegex.test(password);
  };

  // Check username uniqueness
  const checkUsernameAvailability = async (username: string): Promise<boolean> => {
    try {
      const querySnapshot = await db
      .collection('users')
      .where('username', '==', username.trim().toLowerCase())
      .get();

      return querySnapshot.empty; // Returns true if username is available
    } catch (error) {
      console.warn('Username availability check failed:', error);
      return true; // Allow signup even if check fails
    }
  };
  
   const styles = React.useMemo(() => createStyles(theme, isDarkMode), [theme, isDarkMode]);

  const getInputStyle = (isValid: boolean | null) => {
    if (isValid === null) return [styles.input, { 
      borderColor: theme.border, 
      backgroundColor: theme.inputBackground,
      color: theme.text 
    }];
    return isValid ? [styles.inputValid, { 
      color: theme.text 
    }] : [styles.inputInvalid, { 
      color: theme.text 
    }];
  };

  const handleSignup = async () => {
    Keyboard.dismiss();
    
    const cleanEmail = email.trim();
    const cleanUsername = username.trim();
    setErrorMessage('');

    // Validation checks
    if (!cleanEmail || !password || !confirmPassword || !cleanUsername) {
      setErrorMessage('Please fill in all fields');
      return;
    }

    if (!emailValid) {
      setErrorMessage('Please enter a valid email address');
      emailRef.current?.focus();
      return;
    }

    if (!usernameValid) {
      setErrorMessage('Username must be 3-20 characters, letters, numbers, and underscores only');
      usernameRef.current?.focus();
      return;
    }

    if (!passwordValid) {
      setErrorMessage('Password must be at least 8 characters with letters and numbers');
      passwordRef.current?.focus();
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match');
      confirmPasswordRef.current?.focus();
      return;
    }

    try {
      setLoading(true);
      
      // Check username availability
      const isUsernameAvailable = await checkUsernameAvailability(cleanUsername);
      if (!isUsernameAvailable) {
        setErrorMessage('Username is already taken. Please choose another.');
        usernameRef.current?.focus();
        return;
      }

      // Create user account with secure signup
      const userCredential = await secureSignUp(cleanEmail, password);
      console.log('Signup successful');
      
      // Store user profile in Firestore
      await db
            .collection('users')
            .doc(userCredential.user.uid)
            .set({
              email: cleanEmail,
              username: cleanUsername,
              displayName: cleanUsername,
              createdAt: FieldValue.serverTimestamp(),
              questsCompleted: 0,
              badgesEarned: [],
              communities: [],
  });

  

      // Show success message
      Alert.alert(
        'Get Ready to TakeOff!', 
        `Welcome aboard, ${cleanUsername}. You're gonna love it here.`,
        [
          { 
            text: 'Get Started', 
            onPress: () => {
              // Navigation will be handled automatically by AuthNav
              console.log('User signed up successfully, navigation will happen naturally');
            }
          }
        ]
      );
      
    } catch (error: any) {
      console.log('Signup error:', error);
      
      if (error instanceof TakeOffSecurityError) {
        //custom error messages
        switch (error.code) {
          case SecurityError.invalidEmail:
            setErrorMessage('Please enter a valid email address');
            emailRef.current?.focus();
            break;
          case SecurityError.emailInUse:
            setErrorMessage('An account with this email already exists');
            Alert.alert(
              'Account Exists',
              'An account with this email already exists. Would you like to sign in instead?',
              [
                { text: 'Sign In', onPress: () => navigation.navigate('Login') },
                { text: 'Try Different Email', style: 'cancel' }
              ]
            );
            return;
          case SecurityError.weakPassword:
            setErrorMessage('Password is too weak. Please use at least 8 characters with letters and numbers');
            passwordRef.current?.focus();
            break;
          default:
            setErrorMessage('Account creation failed. Please try again.');
        }
      } else {
        setErrorMessage('Account creation failed. Please check your connection and try again.');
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
        <View style={[{ flex: 1 }, { backgroundColor: theme.background }]}>
          {/* Responsive Header */}
          <View 
            style={[
              styles.headerContainer,
              { height: isKeyboardVisible ? 220 : 350 }
            ]}
          >
            <View style={styles.centeredBox}>
              <Text style={styles.tagline}>Where solo adventures</Text>
              <Text style={[
                styles.appName, 
                { fontSize: isKeyboardVisible ? 50 : 60 }
              ]}>TakeOff</Text>
            </View>
          </View>

          <View style={styles.container}>
            <Text style={[styles.auth, { color: Colours.accent }]}>Sign Up</Text>
            
            {/* Username Input */}
            <View style={styles.inputContainer}>
              <TextInput
                ref={usernameRef}
                placeholder="Username"
                placeholderTextColor={theme.textSecondary}
                style={getInputStyle(usernameValid)}
                autoCorrect={false}
                autoCapitalize="none"
                value={username}
                onChangeText={setUsername}
                returnKeyType="next"
                onSubmitEditing={() => emailRef.current?.focus()}
                editable={!loading}
              />
              {usernameValid === false && (
                <Text style={styles.errorText}>
                  Username must be 3-20 characters, letters, numbers, and underscores only
                </Text>
              )}
              {usernameValid === true && (
                <Text style={styles.successText}>✓ Valid username</Text>
              )}
            </View>

            {/* Email Input */}
            <View style={styles.inputContainer}>
              <TextInput
                ref={emailRef}
                placeholder="Email Address"
                placeholderTextColor={theme.textSecondary}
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
                accessibilityHint="Enter your email address for your account"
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
                  placeholderTextColor={theme.textSecondary}
                  secureTextEntry={!showPassword}
                  style={[getInputStyle(passwordValid), styles.passwordInput]}
                  autoCapitalize="none"
                  value={password}
                  onChangeText={setPassword}
                  returnKeyType="next"
                  onSubmitEditing={() => confirmPasswordRef.current?.focus()}
                  editable={!loading}
                  accessibilityLabel="Password input"
                  accessibilityHint="Create a secure password with at least 8 characters"
                />
                <TouchableOpacity
                  style={styles.eyeButton}
                  onPress={() => setShowPassword(!showPassword)}
                  accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                >
                  <Icon 
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'} 
                    size={22} 
                    color={theme.textSecondary} 
                  />
                </TouchableOpacity>
              </View>
              {passwordValid === false && (
                <Text style={styles.errorText}>
                  Password must be at least 8 characters with letters and numbers
                </Text>
              )}
              {passwordValid === true && (
                <Text style={styles.successText}>✓ Strong password</Text>
              )}
            </View>

            {/* Confirm Password Input with Visibility Toggle */}
            <View style={styles.inputContainer}>
              <View style={styles.passwordContainer}>
                <TextInput
                  ref={confirmPasswordRef}
                  placeholder="Confirm Password"
                  placeholderTextColor={theme.textSecondary}
                  secureTextEntry={!showConfirmPassword}
                  style={[getInputStyle(confirmPasswordValid), styles.passwordInput]}
                  autoCapitalize="none"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  returnKeyType="go"
                  onSubmitEditing={handleSignup}
                  editable={!loading}
                  accessibilityLabel="Confirm password input"
                  accessibilityHint="Re-enter your password to confirm it matches"
                />
                <TouchableOpacity
                  style={styles.eyeButton}
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  accessibilityLabel={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                >
                  <Icon 
                    name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'} 
                    size={22} 
                    color={theme.textSecondary} 
                  />
                </TouchableOpacity>
              </View>
              {confirmPasswordValid === false && (
                <Text style={styles.errorText}>Passwords do not match</Text>
              )}
              {confirmPasswordValid === true && (
                <Text style={styles.successText}>✓ Passwords match</Text>
              )}
            </View>

            {/* Error Message Display */}
            {errorMessage ? (
              <View style={[styles.errorContainer, { backgroundColor: theme.error + '10', borderLeftColor: theme.error }]}>
                <Icon name="warning-outline" size={18} color={theme.error} style={styles.warningIcon} />
                <Text style={[styles.errorMessage, { color: theme.error }]}>{errorMessage}</Text>
              </View>
            ) : null}
            
            {/* Signup Button */}
            <CustomButton
              label={loading ? 'Creating Account...' : 'Create Account'}
              onPress={handleSignup}
              disabled={loading || !formValid}
              style={[
                styles.signupButton,
                (!formValid || loading) ? styles.disabledButton : {}
              ]}
            />

            {/* Login Link */}
            <Text
              style={[styles.switchText, { color: theme.textSecondary }]}
              onPress={() => !loading && navigation.navigate('Login')}
              accessibilityRole="button"
              accessibilityLabel="Navigate to login page"
            >
              Already have an account? <Text style={[styles.loginLink, { color: Colours.accent }]}>Sign In</Text>
            </Text>
          </View>
        </View>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
};

export default Signup;

const createStyles = (theme: any, isDarkMode: boolean) => StyleSheet.create({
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
    borderColor: theme.border,
    padding: 15, 
    color: theme.text,
    borderRadius: 12,
    fontFamily: 'Montserrat-Regular',
    fontSize: 16,
    backgroundColor: theme.inputBackground,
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
    backgroundColor: isDarkMode ? '#1b2d1b' : '#f8fff8',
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
    backgroundColor: isDarkMode ? '#1b2d1b' : '#f8fff8',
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
  signupButton: {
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
  loginLink: {
    color: Colours.accent,
    fontFamily: 'Montserrat-SemiBold',
    textDecorationLine: 'underline',
  },
});