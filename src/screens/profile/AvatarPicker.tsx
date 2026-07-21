import React from 'react';
import { View,Image, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import Ionicons from "react-native-vector-icons/Ionicons";
import { auth, db } from '../../services/firebase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { uploadImage } from '../../utils/UploadImage';
import { requestImagePermission } from '../../utils/RequestPermissions';
import {Images} from '../../../assets';
import Colours from '../../constants/colours';


interface Props {
  avatarUrl: string | null;
  onChange: (url: string) => void;
}

const AvatarPicker = ({ avatarUrl, onChange }: Props) => {
  const uid = auth().currentUser?.uid;

  const handleImagePick = async () => {
    console.log('image change button pressed')

    const hasPermission = await requestImagePermission();
        if (!hasPermission) {
            Alert.alert('Permission denied', 'Cannot select an image without permission.');
        return;
  }

    const result = await launchImageLibrary({ mediaType: 'photo' });
    console.log('Image picker result:', result)
try{
    if (result?.assets && result.assets[0].uri && uid) {
        console.log('Selected URI:', result.assets[0].uri);

      const localUri = result.assets[0].uri;
      console.log('Extracted URI:', localUri)
      const path = `avatars/${uid}/avatar.jpg`;
      console.log('Uploading image to:', path)

      const downloadUrl = await uploadImage(localUri, path);
      //save to firestore
      await db
          .collection( 'users')
          .doc(uid)
          .set(
            { avatarUrl: downloadUrl },
            { merge: true }
          );

      //cache locally
      await AsyncStorage.setItem(`avatarUrl_${uid}`, downloadUrl);

      //update UI
      onChange(downloadUrl);
      console.log('Avatar state updated and cached');
    } 
  } catch (error)
  {
    console.error('Avatar update failed: ', error)
  }
};

  return (
    <TouchableOpacity onPress={handleImagePick} style={styles.wrapper}>
      <Image
        source={avatarUrl ? { uri: avatarUrl } : Images.Avatar}
        style={styles.avatar}
    />
    <View style={styles.cameraIcon}>
     <Ionicons name="camera" size={24} color={Colours.accent}  />
     </View>
    </TouchableOpacity>
  );
};


export default AvatarPicker;

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    position: 'relative', 
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  cameraIcon: {
    position: 'absolute',
    bottom: -7,
    right: 145,
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 4,
    elevation: 3, 
    shadowColor: '#000',  
    shadowOpacity: 0.3,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
});
