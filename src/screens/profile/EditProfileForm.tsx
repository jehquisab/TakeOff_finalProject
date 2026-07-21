import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, TextInput, StyleSheet, Alert, TouchableOpacity, ScrollView } from 'react-native';
import DropDownPicker from 'react-native-dropdown-picker';
import { auth, db, updateUsername } from '../../services/firebase';
import CustomButton from '../../components/CustomButton';
import { useTheme } from '../../contexts/themeContext';

interface Props {
  onUpdated: () => void;
}

const EditProfileForm = ({ onUpdated }: Props) => {
  // Get theme context
  const { theme, isDarkMode } = useTheme();
 
  const [username, setUsername] = useState('')
  const [editedUsername, setEditedUsername] = useState(false);

  const [email, setEmail] = useState('');
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(null);
  const [gender, setGender] = useState([
    { label: 'Prefer not to say', value: 'prefer_not_to_say' },
    { label: 'Female', value: 'female' },
    { label: 'Male', value: 'male' },
    { label: 'Non-binary', value: 'non_binary' },
    { label: 'Other', value: 'other' },
  ]);

  const handlePasswordReset = async () => {
    const user = auth().currentUser;
    if (user?.email) {
      await auth().sendPasswordResetEmail(user.email);
      Alert.alert('Password Reset', 'A password reset email has been sent.');
    }
  };

  useEffect(() => {
    const load = async () => {
      const uid = auth().currentUser?.uid;
      if (uid) {
        const docSnap = await db
                        .collection('users')
                        .doc(uid)
                        .get();

        if (docSnap.exists()) {
          const data = docSnap.data()!;
          setUsername(data.username || '');
          setEmail(data.email || '');
          setValue(data.gender || null);
        } else {
          console.warn('User document does not exist.');
        }
      }
    };
    load();
  }, []);

  const handleUsernameUpdate = async () => {
    try {
      const updated = await updateUsername(username);
      setUsername(updated); // refresh local state
      setEditedUsername(false);
      onUpdated();
    } catch (error: any) {
      console.error('Error updating username:', error);
      Alert.alert('Error', 'Failed to update username. Please try again.');
    }
  };

  const updateProfile = async () => {
    const uid = auth().currentUser?.uid;
    if (!uid) return;

    try {
      await db
            .collection('users')
            .doc(uid)
            .update({
              username,
              gender: value,
            });

      if (auth().currentUser) {
        await auth().currentUser?.updateProfile({ displayName: username });
      }
      onUpdated();
    } catch (error) {
      Alert.alert('Error', 'Failed to update profile.');
      console.error(error);
    }
  };

  // Memoize styles for performance optimization
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>
        Your Information
      </Text>
      
      {/* Username Section */}
      <View style={styles.inputRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Username</Text>
          {editedUsername ? (
            <TextInput
              value={username}
              onChangeText={setUsername}
              style={styles.valueInput}
              placeholder="Enter new username"
              placeholderTextColor={theme.textSecondary}
            />
          ) : (
            <Text style={styles.valueText}>
              {username}
            </Text>
          )}
        </View>
        {editedUsername ? (
          <TouchableOpacity onPress={handleUsernameUpdate}>
            <Text style={[styles.editLink, { color: theme.primary }]}>Save</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={() => setEditedUsername(true)}>
            <Text style={[styles.editLink, { color: theme.primary }]}>Edit</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Email Section */}
      <View style={styles.input}>
        <Text style={styles.inputTitle}>Email</Text>
        <Text style={styles.inputValue}>
          {email}
        </Text>
      </View>

      {/* Password Section */}
      <View style={styles.input}>
        <Text style={styles.inputTitle}>Password</Text>
        <Text style={styles.inputValue}>
          {'********'}
        </Text>
      </View>

      {/* Password Reset Link */}
      <TouchableOpacity onPress={handlePasswordReset}>
        <Text style={[styles.resetLink, { color: theme.primary }]}>
          Forgot Password? Reset
        </Text>
      </TouchableOpacity>
     
      {/* Gender Section */}
      <View style={styles.input}>
        <Text style={styles.inputTitle}>Gender</Text>
        <DropDownPicker
          open={open}
          value={value}
          items={gender}
          setOpen={setOpen}
          setValue={setValue}
          setItems={setGender}
          style={[styles.picker, { 
            backgroundColor: theme.inputBackground,
            borderColor: theme.border 
          }]}
          dropDownContainerStyle={[styles.dropdownContainer, {
            backgroundColor: theme.surface,
            borderColor: theme.border,
          }]}
          textStyle={[styles.pickerText, { color: theme.text }]}
          labelStyle={{ color: theme.text }}
          selectedItemLabelStyle={{ color: theme.primary }}
          listMode="SCROLLVIEW"
          maxHeight={200}
        />
      </View>

      {/* Update Button */}
      <CustomButton
        label="Update Profile"
        onPress={updateProfile}
        style={styles.updateButton}
      />
    </ScrollView>
  );
};

const createStyles = (theme: any) => StyleSheet.create({
  container: {
    flex: 1,
  },
  title: {
    fontSize: 20,
    fontFamily: 'Montserrat-SemiBold',
    marginBottom: 20,
    color: theme.text, 
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: theme.border, 
    borderRadius: 20,
    padding: 10,
    marginBottom: 15,
    backgroundColor: theme.inputBackground, 
  },
  label: {
    fontFamily: 'Montserrat-Regular',
    marginBottom: 4,
    color: theme.textSecondary,
  },
  valueText: {
    fontFamily: 'Montserrat-Medium',
    fontSize: 16,
    color: theme.text, 
  },
  valueInput: {
    fontFamily: 'Montserrat-Medium',
    fontSize: 16,
    padding: 0,
    color: theme.text, 
  },
  editLink: {
    fontFamily: 'Montserrat-SemiBold',
    fontSize: 14,
    marginRight: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: theme.border,
    marginBottom: 15,
    padding: 10,
    borderRadius: 20,
    backgroundColor: theme.inputBackground, 
  },
  inputTitle: {
    color: theme.textSecondary, 
    fontFamily: 'Montserrat-Regular'
  },
  inputValue: {
    color: theme.text, 
    fontFamily: 'Montserrat-Medium',
  },
  resetLink: {
    textDecorationLine: 'underline',
    fontFamily: 'Montserrat-Regular',
    marginTop: -5,
    marginBottom: 20,
    textAlign: 'right',
    marginRight: 10,
  },
  picker: {
    borderRadius: 10,
  },
  dropdownContainer: {
    borderRadius: 10,
  },
  pickerText: {
    fontFamily: 'Montserrat-Medium',
    fontSize: 16,
  },
  updateButton: {
    marginBottom: 100,
  },
});

export default EditProfileForm;