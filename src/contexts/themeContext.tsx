import React, { createContext, useState, useContext, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Theme, ThemeContextType, ThemeMode } from '../types/themes.types';
import Colours from '../constants/colours';

// Theme definitions
const lightTheme: Theme = {
  // Core colors
  background: '#FFFFFF',
  surface: '#F8F9FA',
  primary: '#007AFF',
  secondary: '#5856D6',
  accent: Colours.accent,
  
  // Text colors
  text: '#000000',
  textSecondary: '#666666',
  textDisabled: '#CCCCCC',
  
  // UI elements
  border: '#E0E0E0',
  divider: '#F0F0F0',
  shadow: '#000000',
  
  // Status colors
  error: '#FF3B30',
  success: '#34C759',
  warning: '#FFCC00',
  info: '#007AFF',
  
  // Component specific
  card: '#FFFFFF',
  buttonBackground: '#007AFF',
  inputBackground: '#F8F9FA',
  
  // Navigation
  navigationBackground: '#FFFFFF',
  navigationText: '#000000',
  tabBarActive: '#007AFF',
  tabBarInactive: '#8E8E93',
  tabBarBackground: '#F8F9FA',
};

const darkTheme: Theme = {
  // Core colors
  background: '#0d0c0cff',
  surface: '#1C1C1E',
  primary: '#0A84FF',
  secondary: '#5E5CE6',
  accent: Colours.accent,
  
  // Text colors
  text: '#FFFFFF',
  textSecondary: '#AEAEB2',
  textDisabled: '#48484A',
  
  // UI elements
  border: '#38383A',
  divider: '#2C2C2E',
  shadow: '#FFFFFF',
  
  // Status colors
  error: '#FF453A',
  success: '#30D158',
  warning: '#FFD60A',
  info: '#0A84FF',
  
  // Component specific
  card: '#2C2C2E',
  buttonBackground: '#0A84FF',
  inputBackground: '#1C1C1E',
  
  // Navigation
  navigationBackground: '#1C1C1E',
  navigationText: '#000000ff',
  tabBarActive: '#0A84FF',
  tabBarInactive: '#8E8E93',
  tabBarBackground: '#1C1C1E',
};

const THEME_STORAGE_KEY = 'themePreference';

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

interface ThemeProviderProps {
  children: ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  const [isDarkMode, setIsDarkMode] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    loadThemePreference();
  }, []);

  const loadThemePreference = async (): Promise<void> => {
    try {
      const savedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme !== null) {
        const themeMode: ThemeMode = JSON.parse(savedTheme);
        setIsDarkMode(themeMode === 'dark');
      }
    } catch (error) {
      console.error('Error loading theme preference:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleTheme = async (): Promise<void> => {
    try {
      const newMode: ThemeMode = isDarkMode ? 'light' : 'dark';
      setIsDarkMode(!isDarkMode);
      await AsyncStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(newMode));
    } catch (error) {
      console.error('Error saving theme preference:', error);
    }
  };

  const theme = isDarkMode ? darkTheme : lightTheme;

  const value: ThemeContextType = {
    theme,
    isDarkMode,
    toggleTheme,
    isLoading,
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};