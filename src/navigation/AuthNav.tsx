import React, { useEffect, useState } from 'react';
import { onAuthState, auth} from '../services/firebase';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import type { FirebaseAuthTypes } from '@react-native-firebase/auth';
import { ThemeProvider, useTheme } from '../contexts/themeContext'; 

import Login from '../screens/auth/Login';
import Signup from '../screens/auth/Signup';
import LandingPage from '../screens/landing/LandingPage';
import DrawerNav from './DrawerNav';

const Stack = createStackNavigator();

// Create a themed navigation container
const ThemedNavigationContainer: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { theme } = useTheme();
  
  return (
    <NavigationContainer
      theme={{
        dark: true,
        colors: {
          primary: theme.primary,
          background: theme.background,
          card: theme.card,
          text: theme.text,
          border: theme.border,
          notification: theme.primary,
        },
        fonts: {
          regular: { fontFamily: 'System', fontWeight: 'normal' as const },
          medium: { fontFamily: 'System', fontWeight: '500' as const },
          bold: { fontFamily: 'System', fontWeight: '700' as const },
          heavy: { fontFamily: 'System', fontWeight: '900' as const },
        },
      }}
    >
      {children}
    </NavigationContainer>
  );
};

const AuthNavigation: React.FC = () => {
  const [initializing, setInitializing] = useState(true);
  const [user, setUser] = useState<FirebaseAuthTypes.User | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthState(user => {
      setUser(user);
      setInitializing(false);
    });

    return unsubscribe;
  }, []);

  if (initializing) return null; 
  
  return (
    <ThemedNavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {user ? (
          <Stack.Screen name="Main" component={DrawerNav} />
        ) : (
          <>
            <Stack.Screen name="LandingPage" component={LandingPage} />
            <Stack.Screen name="Login" component={Login} />
            <Stack.Screen name="Signup" component={Signup} />
          </>
        )}
      </Stack.Navigator>
    </ThemedNavigationContainer>
  );
};

const AuthNav: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthNavigation />
    </ThemeProvider>
  );
};

export default AuthNav;