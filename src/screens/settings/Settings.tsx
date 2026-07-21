import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Switch,
  ScrollView,
  Alert,
  Share
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Colours from '../../constants/colours';
import { useTheme } from '../../contexts/themeContext';
import { 
  deleteAccount, 
  TakeOffSecurityError 
} from '../../services/firebase';
import CustomModal from '../../components/CustomModal';

interface SettingsItemProps {
  title: string;
  subtitle?: string;
  icon: string;
  onPress?: () => void;
  showToggle?: boolean;
  toggleValue?: boolean;
  onToggleChange?: (value: boolean) => void;
  showArrow?: boolean;
  isDestructive?: boolean;
}

const SettingsItem: React.FC<SettingsItemProps> = ({
  title,
  subtitle,
  icon,
  onPress,
  showToggle = false,
  toggleValue = false,
  onToggleChange,
  showArrow = true,
  isDestructive = false
}) => {
  const { theme } = useTheme(); 
  
  return (
    <TouchableOpacity 
      style={[styles.settingsItem, { backgroundColor: theme.card, borderBottomColor: theme.divider }]} 
      onPress={onPress}
      disabled={showToggle}
    >
      <View style={styles.settingsItemLeft}>
        <View style={[
          styles.iconContainer,
          { backgroundColor: isDestructive ? '#ffebee' : theme.surface },
          isDestructive && styles.destructiveIconContainer
        ]}>
          <Ionicons 
            name={icon} 
            size={20} 
            color={isDestructive ? '#ff3b30' : theme.primary} 
          />
        </View>
        <View style={styles.textContainer}>
          <Text style={[
            styles.settingsTitle,
            { color: isDestructive ? '#ff3b30' : theme.text },
            isDestructive && styles.destructiveText
          ]}>
            {title}
          </Text>
          {subtitle && (
            <Text style={[styles.settingsSubtitle, { color: theme.textSecondary }]}>
              {subtitle}
            </Text>
          )}
        </View>
      </View>
      <View style={styles.settingsItemRight}>
        {showToggle ? (
          <Switch
            value={toggleValue}
            onValueChange={onToggleChange}
            trackColor={{ false: theme.border, true: theme.primary }}
            thumbColor={toggleValue ? theme.background : theme.textDisabled}
            ios_backgroundColor={theme.border}
          />
        ) : (
          showArrow && (
            <Ionicons 
              name="chevron-forward" 
              size={20} 
              color={theme.textSecondary} 
            />
          )
        )}
      </View>
    </TouchableOpacity>
  );
};

const SettingsSection: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children
}) => {
  const { theme } = useTheme();
  
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: theme.text }]}>
        {title}
      </Text>
      <View style={[styles.sectionContent, { backgroundColor: theme.card }]}>
        {children}
      </View>
    </View>
  );
};

const Settings: React.FC = () => {
  const { theme, isDarkMode, toggleTheme } = useTheme(); 
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);

  const handleAbout = () => {
    Alert.alert(
      'About',
      'TakeOff App\nVersion 1.0.0\n\nDiscover amazing places and complete quests around the world!'
    );
  };

  const handleSupport = () => {
    Alert.alert(
      'Support',
      'Need help? Contact us at: \nsupport@takeoff.app'
    );
  };

  const handleShareApp = async () => {
    try {
      await Share.share({
        message: 'Check out this amazing TakeOff app! Download it and start your solo travel adventure today!',
        title: 'TakeOff App'
      });
    } catch (error) {
      console.error('Error sharing app:', error);
    }
  };

  const handleSignOut = async () => {
    try {
      const { doSignOut } = await import('../../services/firebase');
      await doSignOut();
      console.log('User signed out successfully');
    } catch (error: any) {
      console.error('Sign out error:', error);
      
      if (error instanceof TakeOffSecurityError) {
        Alert.alert('Sign Out Failed', error.message);
      } else {
        Alert.alert('Error', 'Failed to sign out. Please try again.');
      }
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await deleteAccount();
      console.log('Account deleted successfully');
    } catch (error) {
      console.error('Delete account error:', error);
      
      if (error instanceof TakeOffSecurityError) {
        Alert.alert('Account Deletion Failed', error.message);
      } else {
        Alert.alert('Error', 'Failed to delete account. Please try again.');
      }
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
        <View style={styles.headerRow}>
          <Text style={[styles.headerTitle, { color: theme.text }]}>
            Settings
          </Text>
          <Ionicons name="settings-outline" size={36} color={theme.primary} style={{marginTop:-10}}/>
        </View>
        <Text style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
          Customize your travel experience
        </Text>
      </View>

      {/* Preferences Section */}
      <SettingsSection title="Preferences">
        <SettingsItem
          title="Dark Mode"
          subtitle={isDarkMode ? "Dark theme enabled" : "Light theme enabled"}
          icon={isDarkMode ? "moon" : "sunny-outline"}
          showToggle={true}
          toggleValue={isDarkMode}
          onToggleChange={toggleTheme}
        />
      </SettingsSection>

      {/* App Section */}
      <SettingsSection title="App">
        <SettingsItem
          title="Share App"
          subtitle="Tell your friends about TakeOff"
          icon="share-outline"
          onPress={handleShareApp}
        />
        
        <SettingsItem
          title="About"
          subtitle="App version and information"
          icon="information-circle-outline"
          onPress={handleAbout}
        />
        
        <SettingsItem
          title="Support"
          subtitle="Get help and contact us"
          icon="help-circle-outline"
          onPress={handleSupport}
        />
      </SettingsSection>

      {/* Account Management Section */}
      <SettingsSection title="Account Management">
        <SettingsItem
          title="Sign Out"
          subtitle="Sign out of your account"
          icon="log-out-outline"
          onPress={() => setShowSignOutModal(true)}
          showArrow={false}
          isDestructive={true}
        />
        
        <SettingsItem
          title="Delete Account"
          subtitle="Permanently delete your account and all data"
          icon="trash-outline"
          onPress={() => setShowDeleteAccountModal(true)}
          showArrow={false}
          isDestructive={true}
        />
      </SettingsSection>

      {/* Sign Out Modal */}
      <CustomModal
        visible={showSignOutModal}
        onCancel={() => setShowSignOutModal(false)}
        onConfirm={() => {
          setShowSignOutModal(false);
          handleSignOut();
        }}
        title="Sign Out"
        message="Are you sure you want to sign out of your account?"
        confirmText="Sign Out"
        cancelText="Cancel"
        isDestructive={true}
        icon="log-out-outline"
      />

      {/* Delete Account Modal */}
      <CustomModal
        visible={showDeleteAccountModal}
        onCancel={() => setShowDeleteAccountModal(false)}
        onConfirm={() => {
          setShowDeleteAccountModal(false);
          handleDeleteAccount();
        }}
        title="Delete Account"
        message="This action cannot be undone. All your data, itineraries, and progress will be permanently deleted."
        confirmText="Delete Forever"
        cancelText="Keep Account"
        isDestructive={true}
        icon="warning-outline"
      />

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: theme.textSecondary }]}>
          TakeOff v1.0.0
        </Text>
        <Text style={[styles.footerSubtext, { color: theme.textDisabled }]}>
          For Solo Travelers by Solo Travelers 🌍
        </Text>
      </View>
    </ScrollView>
  );
};
export default Settings;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 20,
    borderBottomWidth: 1,
  },
  headerRow:{
    flexDirection: "row",       
    alignItems: "center",       
    justifyContent: "center" 
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: 'Montserrat-Bold',
    textAlign: 'center',
    marginRight: 15,
    marginBottom: 5,
  },
  headerSubtitle: {
    fontSize: 16,
    fontFamily: 'Montserrat-Regular',
    textAlign: 'center',
  },
  section: {
    marginTop: 20,
    marginHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    marginBottom: 10,
    paddingHorizontal: 5,
  },
  sectionContent: {
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  settingsItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
  },
  settingsItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingsItemRight: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 15,
  },
  destructiveIconContainer: {
    backgroundColor: '#ffebee',
  },
  textContainer: {
    flex: 1,
  },
  settingsTitle: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    marginBottom: 2,
  },
  destructiveText: {
    color: '#ff3b30',
  },
  settingsSubtitle: {
    fontSize: 13,
    fontFamily: 'Montserrat-Regular',
    lineHeight: 18,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 30,
    paddingHorizontal: 20,
  },
  footerText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    marginBottom: 5,
  },
  footerSubtext: {
    fontSize: 12,
    fontFamily: 'Montserrat-Regular',
  },
});