import React, { useState, useEffect, useMemo } from 'react';
import { View, ScrollView, StyleSheet, Alert } from 'react-native';
import AvatarPicker from './AvatarPicker';
import EditProfileForm from './EditProfileForm';
import { auth, db } from '../../services/firebase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../../contexts/themeContext';

const Profile = () => {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarUrlLoaded, setAvatarUrlLoaded] = useState(false);
  
  // Get theme from context
  const { theme, isDarkMode } = useTheme();

  useEffect(() => {
    const fetchAvatar = async () => {
      const uid = auth().currentUser?.uid;
      if (!uid) return;

      try {
        // Try local storage first
        const cachedUrl = await AsyncStorage.getItem(`avatarUrl_${uid}`);
        if (cachedUrl) {
          setAvatarUrl(cachedUrl);
        }

        // Then refresh from Firestore in the background
        const userDoc = await db
                          .collection('users')
                          .doc(uid)
                          .get();

        if (userDoc.exists()) {
          const data = userDoc.data();
          if (data?.avatarUrl && data.avatarUrl !== cachedUrl) {
            setAvatarUrl(data.avatarUrl);
            await AsyncStorage.setItem(`avatarUrl_${uid}`, data.avatarUrl);
          }
        }
      } catch (err) {
        console.error('Error fetching avatar:', err);
      } finally {
        setAvatarUrlLoaded(true);
      }
    };
    fetchAvatar();
  }, []);

  // Memoize styles to prevent unnecessary re-renders
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <ScrollView 
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        {avatarUrlLoaded && (
          <AvatarPicker avatarUrl={avatarUrl} onChange={setAvatarUrl} />
        )}
        <EditProfileForm onUpdated={() => Alert.alert('Success', 'Profile updated.')} />
        <View style={styles.spacer} />
      </ScrollView>
    </View>
  );
};

const createStyles = (theme: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  scrollContainer: {
    padding: 16,
    backgroundColor: theme.background,
    flexGrow: 1,
  },
  spacer: { 
    height: 16 
  }
});

export default Profile;