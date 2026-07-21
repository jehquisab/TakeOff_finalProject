import { useState, useEffect, useCallback } from 'react';
import { Platform, PermissionsAndroid, Alert } from "react-native";
import Geolocation from "@react-native-community/geolocation";

interface LocationData {
  latitude: number;
  longitude: number;
  country: {
    code: string;
    name: string;
  } | null;
}

interface UseLocationDetectionReturn {
  locationData: LocationData | null;
  isDetecting: boolean;
  hasPermission: boolean;
  error: string | null;
  detectLocation: () => Promise<void>;
  retryDetection: () => Promise<void>;
}

export const countryToLanguage: { [key: string]: string } = {
  // Spanish-speaking countries
  'ES': 'es', 'MX': 'es', 'AR': 'es', 'CL': 'es', 'PE': 'es', 'CO': 'es', 
  'EC': 'es', 'BO': 'es', 'UY': 'es', 'PY': 'es',
  
  // French-speaking countries
  'FR': 'fr', 'CA': 'fr', 'BE': 'fr', 'CH': 'fr',
  
  // Portuguese-speaking countries
  'PT': 'pt',              
  'BR': 'pt',              
  
  // Major European languages
  'DE': 'de', 'AT': 'de',  // German
  'IT': 'it',              // Italian
  'NL': 'nl',              // Dutch
  'GR': 'el',              // Greek
  'TR': 'tr',              // Turkish
  'CZ': 'cs',              // Czech
  'PL': 'pl',              // Polish
  'HU': 'hu',              // Hungarian
  'DK': 'da',              // Danish
  'SE': 'sv',              // Swedish
  'NO': 'no',              // Norwegian
  'FI': 'fi',              // Finnish
  'RU': 'ru',              // Russian
  'UA': 'uk',              // Ukrainian
  'BG': 'bg',              // Bulgarian
  'RO': 'ro',              // Romanian
  
  // Asian countries
  'JP': 'ja',              // Japanese
  'CN': 'zh',              // Chinese
  'KR': 'ko',              // Korean
  'TH': 'th',              // Thai
  'VN': 'vi',              // Vietnamese
  'ID': 'id',              // Indonesian
  'MY': 'ms',              // Malay
  'IN': 'hi',              // Hindi
  'LK': 'si',              // Sinhala
  'PH': 'fil',             // Filipino
  
  // Arabic-speaking countries
  'SA': 'ar', 'AE': 'ar', 'EG': 'ar', 'MA': 'ar', 'JO': 'ar',
  
  // Swahili-speaking countries
  'KE': 'sw', 'TZ': 'sw',
  
  // English fallback for major English-speaking countries
  'US': 'en', 'GB': 'en', 'AU': 'en', 'NZ': 'en', 'IE': 'en', 'ZA': 'en',
  'SG': 'en',              // Singapore (English as lingua franca)
  
  // Caribbean
  'JM': 'jam',             // Jamaican Patois
};

// Reverse geocoding service
const getCountryFromCoordinates = async (
  latitude: number, 
  longitude: number
): Promise<{ code: string; name: string } | null> => {
  try {
    console.log(`Getting country for coordinates: ${latitude}, ${longitude}`);
    
    const response = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`,
      { 
        method: 'GET',
        headers: {
          'Accept': 'application/json',
        }
      }
    );
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    console.log('Geocoding response:', data);

    if (data.countryCode && data.countryName) {
      return {
        code: data.countryCode,
        name: data.countryName
      };
    }
    
    return null;
  } catch (error) {
    console.error('Error getting country from coordinates:', error);
    return null;
  }
};

// Android permission handler
const requestLocationPermission = async (): Promise<boolean> => {
  if (Platform.OS !== 'android') {
    return true;
  }
  
  try {
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      {
        title: 'Location Permission Required',
        message: 'TakeOff needs location access for location-based features.',
        buttonNeutral: 'Ask Me Later',
        buttonNegative: 'Cancel',
        buttonPositive: 'OK',
      }
    );
    
    const hasPermission = granted === PermissionsAndroid.RESULTS.GRANTED;
    console.log('Location permission granted:', hasPermission);
    return hasPermission;
  } catch (err) {
    console.warn('Permission request error:', err);
    return false;
  }
};

export const useLocationDetection = (autoDetect: boolean = false): UseLocationDetectionReturn => {
  const [locationData, setLocationData] = useState<LocationData | null>(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const [hasPermission, setHasPermission] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const showLocationError = useCallback((message: string) => {
    setError(message);
    Alert.alert(
      'Location Detection',
      `${message}\n\nPlease try again or use manual selection.`,
      [{ text: 'OK' }]
    );
  }, []);

  const detectLocation = useCallback(async (): Promise<void> => {
    try {
      setIsDetecting(true);
      setError(null);
      
      // Request permissions first
      const permissionGranted = await requestLocationPermission();
      if (!permissionGranted) {
        Alert.alert(
          'Location Permission Required',
          'To use location-based features, please enable location permission in Settings > Apps > TakeOff > Permissions.',
          [
            { text: 'Manual Selection', onPress: () => setHasPermission(false) },
          ]
        );
        setIsDetecting(false);
        return;
      }

      setHasPermission(true);

      // Get current position
      Geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          console.log(`Current position: ${latitude}, ${longitude}`);
          
          // Get country from coordinates
          const countryData = await getCountryFromCoordinates(latitude, longitude);
          
          if (countryData) {
            const locationInfo: LocationData = {
              latitude,
              longitude,
              country: countryData
            };
            
            setLocationData(locationInfo);
            console.log(`Detected country: ${countryData.code}, ${countryData.name}`);
          } else {
            console.log('Could not detect country from location');
            showLocationError('Could not determine your country');
          }
          
          setIsDetecting(false);
        },
        (error) => {
          console.error('Geolocation error:', error);
          showLocationError('Could not access your location');
          setIsDetecting(false);
        },
        {
         enableHighAccuracy: true, 
         timeout: 10000, 
         maximumAge: 0, 
        }
      );
      
    } catch (error) {
      console.error('Error in location detection:', error);
      showLocationError('Location detection failed');
      setIsDetecting(false);
    }
  }, [showLocationError]);

  const retryDetection = useCallback(async (): Promise<void> => {
    await detectLocation();
  }, [detectLocation]);

  // Auto-detect on mount if requested
  useEffect(() => {
    if (autoDetect) {
      detectLocation();
    }
  }, [autoDetect, detectLocation]);

  return {
    locationData,
    isDetecting,
    hasPermission,
    error,
    detectLocation,
    retryDetection
  };
};

export const getLanguageFromCountryCode = (countryCode: string): string => {
  return countryToLanguage[countryCode] || 'en';
};