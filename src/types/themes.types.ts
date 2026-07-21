export interface Theme {
  // Core colors
  background: string;
  surface: string;
  primary: string;
  secondary: string;
  accent: string;
  
  // Text colors
  text: string;
  textSecondary: string;
  textDisabled: string;
  
  // UI elements
  border: string;
  divider: string;
  shadow: string;
  
  // Status colors
  error: string;
  success: string;
  warning: string;
  info: string;
  
  // Component specific
  card: string;
  buttonBackground: string;
  inputBackground: string;
  
  // Navigation
  navigationBackground: string;
  navigationText: string;
  tabBarActive: string;
  tabBarInactive: string;
  tabBarBackground: string;
}

export interface ThemeContextType {
  theme: Theme;
  isDarkMode: boolean;
  toggleTheme: () => Promise<void>;
  isLoading: boolean;
}

export type ThemeMode = 'light' | 'dark';