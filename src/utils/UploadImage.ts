import { getApp } from '@react-native-firebase/app';
import { getStorage, ref, getDownloadURL, putFile } from '@react-native-firebase/storage';

export const uploadImage = async (localUri: string, path: string): Promise<string> => {
  try {
    const storage = getStorage(getApp());
    const storageRef = ref(storage, path);
    
    await putFile(storageRef, localUri);
    return await getDownloadURL(storageRef);
  } catch (err) {
    console.error('uploadImage error:', err);
    throw err;
  }
};
