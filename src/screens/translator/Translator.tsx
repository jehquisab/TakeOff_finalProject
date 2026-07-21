import React, { 
  useState, 
  useEffect 
} from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TextInput, 
  Alert, 
  ActivityIndicator,
  TouchableOpacity 
} from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { GOOGLE_TRANSLATION_KEY } from '@env';
import Colours from '../../constants/colours'; 
import LanguageDropdown from '../../components/LanguageDropdown';
import { travelLangauges } from '../../components/LanguageDropdown';
import { useLocationDetection, getLanguageFromCountryCode } from '../../services/locationService';


const GOOGLE_TRANSLATE_API_KEY = GOOGLE_TRANSLATION_KEY;
const GOOGLE_TRANSLATE_API_URL = 'https://translation.googleapis.com/language/translate/v2';


const translateWithGoogleAPI = async (
  text: string, 
  sourceLang: string, 
  targetLang: string
): Promise<string> => {
  try {
    console.log(`Translating "${text}" from "${sourceLang}" to ${targetLang}`);
    
    if (!GOOGLE_TRANSLATE_API_KEY) {
      throw new Error('Google Translate API key not configured');
    }
 
    const requestBody = {
      q: text,
      target: targetLang,
      source: sourceLang,
      format: 'text'
    };
    
    // Make API request with proper headers
    const response = await fetch(`${GOOGLE_TRANSLATE_API_URL}?key=${GOOGLE_TRANSLATE_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(requestBody)
    });
    
    // Handle HTTP errors
    if (!response.ok) {
      const errorData = await response.json();
      console.error('Google Translate API error:', errorData);
      
      // Provide user-friendly error messages
      if (response.status === 403) {
        throw new Error('Translation service unavailable. Please check your internet connection.');
      } else if (response.status === 400) {
        throw new Error('Invalid language or text format.');
      } else {
        throw new Error(`Translation failed: ${errorData.error?.message || 'Unknown error'}`);
      }
    }
    
    const data = await response.json();
    
    // Extract translated text 
    if (data.data && data.data.translations && data.data.translations.length > 0) {
      const translatedText = data.data.translations[0].translatedText;
      console.log(`Translation successful: "${translatedText}"`);
      return translatedText;
    } else {
      throw new Error('Unexpected response format from translation service');
    }
    
  } catch (error) {
    console.error('Translation error:', error);
    throw new Error('Translation service temporarily unavailable. Please check your internet connection and try again.');
  }
};


const getLanguageName = (code: string): string => {
  const language = travelLangauges.find(lang => lang.code === code);
  return language?.name || code.toUpperCase();
};

// Popular travel phrases for quick translation
const travelPhrases = [
  "Hello",
  "Thank you", 
  "I need help", 
  "I'm lost",
  "Emergency",
  "Where is the bathroom?",
  "How much does this cost?",
  "Do you speak English?",
  "Where is the train station?",
  "Can I have the check please?",
];

const Translator = () => {
  const [input, setInput] = useState('');
  const [translated, setTranslated] = useState('');
  const [sourceLang, setSourceLang] = useState('en'); 
  const [targetLang, setTargetLang] = useState('es'); 
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [showQuickPhrases, setShowQuickPhrases] = useState(true);

  const {
    locationData,
    isDetecting,
    hasPermission,
    error,
    detectLocation,
    retryDetection
  } = useLocationDetection(true);

  useEffect(() => {
    if (locationData?.country?.code) {
      const detectedLang = getLanguageFromCountryCode(locationData.country.code);
      setTargetLang(detectedLang);
    }
     }, [locationData]);

const handleTranslate = async (text?: string) => {
  const textToTranslate = text || input.trim();
  
  if (!textToTranslate) {
    Alert.alert('Enter Text', 'Please enter some text to translate.');
    return;
  }

  setIsTranslating(true);
  try {
    const result = await translateWithGoogleAPI(textToTranslate, sourceLang, targetLang);
    setTranslated(result);
  } catch (error) {
    console.error('Translation error:', error);
    Alert.alert(
      'Translation Error', 
      'Could not connect to translation service. Please check your internet connection and try again.'
    );
  } finally {
    setIsTranslating(false);
  }
};

//quick phrase translation handler
const handleQuickPhrase = (phrase: string) => {
  setInput(phrase);
  handleTranslate(phrase);
};

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Translator</Text>
      
      {/* Location detection status */}
      {isDetecting && (
        <View style={styles.statusContainer}>
          <ActivityIndicator size="small" color={Colours.accent} />
          <Text style={styles.statusText}>Detecting your location...</Text>
        </View>
      )}
      
      {/* Detection result */}
       {locationData?.country && !isDetecting && (
        <View style={styles.detectionResult}>
          <Text style={styles.detectionText}>
            📍 Detected: {locationData.country.name}
          </Text>
        </View>
      )}

      <ScrollView>
      {/* Manual language selection */}

        <View style={styles.languageSection}>
          <Text style={styles.sectionLabel}>From:</Text>
          <LanguageDropdown
            selectedLanguage={sourceLang}
            onLanguageSelect={setSourceLang}
            disabled={isTranslating}
          />
        </View>

        <View style={styles.languageSection}>
          <Text style={styles.sectionLabel}>To:</Text>
          <LanguageDropdown
            selectedLanguage={targetLang}
            onLanguageSelect={setTargetLang}
            disabled={isTranslating}
          />
        </View>

      {/* Main translation input */}
      <View style={styles.translationSection}>
        <Text style={styles.sectionLabel}>Text to Translate:</Text>
        <TextInput
          style={styles.textInput}
          placeholder="Enter text or select a quick phrase below..."
          value={input}
          onChangeText={setInput}
          multiline
          numberOfLines={3}
        />
        
        <TouchableOpacity 
          style={[styles.translateButton, isTranslating && styles.translateButtonDisabled]} 
          onPress={() => handleTranslate()}
          disabled={isTranslating}
        >
          <Text style={styles.translateButtonText}>
            {isTranslating ? 'Translating...' : 'Translate'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Translation result */}
      {translated ? (
        <View style={styles.result}>
          <Text style={styles.resultLabel}>
            Translated to {getLanguageName(targetLang)}:
          </Text>
          <Text style={styles.translated}>{translated}</Text>
        </View>
      ) : null}

      {/* Quick phrases toggle */}
      <TouchableOpacity 
        style={styles.toggleButton}
        onPress={() => setShowQuickPhrases(!showQuickPhrases)}
      >
        <Text style={styles.toggleButtonText}>
          {showQuickPhrases ? '▼' : '▶'} Quick Travel Phrases
        </Text>
      </TouchableOpacity>
      
      {/* Quick phrases */}
      {showQuickPhrases && (
        <View style={styles.quickPhrasesContainer}>
          {travelPhrases.map((phrase, index) => (
            <TouchableOpacity
              key={index}
              style={styles.phraseButton}
              onPress={() => handleQuickPhrase(phrase)}
            >
              <Text style={styles.phraseButtonText}>{phrase}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Retry location button */}
      <TouchableOpacity 
        style={styles.retryButton}
        onPress={retryDetection}
        disabled={isDetectingLocation}
      >
        <Text style={styles.retryButtonText}>
          Retry Location Detection
        </Text>
      </TouchableOpacity>
    </ScrollView>
    </View>
    
  );
};

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    padding: 20, 
    backgroundColor: '#fff' 
  },
  title: { 
    fontSize: 28,
    fontFamily: 'Montserrat-Bold',
    marginTop: 40,
    marginBottom: 20, 
    textAlign: 'center',
    color: Colours.accent
  },
  apiStatus: {
    padding: 8,
    borderRadius: 4,
    marginBottom: 12,
    alignItems: 'center',
  },
  apiWorking: {
    backgroundColor: '#E8F5E8',
  },
  apiFallback: {
    backgroundColor: '#FFF3E0',
  },
  apiStatusText: {
    fontSize: 12,
    fontFamily: 'Montserrat-Medium',
    color: '#666',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    padding: 12,
    backgroundColor: '#E3F2FD',
    borderRadius: 8,
  },
  statusText: {
    marginLeft: 8,
    color: '#1976D2',
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
  },
  detectionResult: {
    backgroundColor: '#E8F5E8',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  detectionText: {
    color: '#2E7D32',
    fontSize: 14,
    marginBottom: 4,
    fontFamily: 'Montserrat-Medium',
  },
  languageSection: {
    marginBottom: 20,
  },
  sectionLabel: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: '#333',
    marginBottom: 8,
  },
  translationSection: {
    marginBottom: 20,
  },
  textInput: { 
    borderWidth: 1, 
    borderColor: '#ddd', 
    backgroundColor: 'white',
    padding: 12, 
    borderRadius: 8,
    fontSize: 16,
    fontFamily: 'Montserrat-Regular',
    minHeight: 80,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
  translateButton: {
    backgroundColor: Colours.accent,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  translateButtonDisabled: {
    backgroundColor: '#ccc',
  },
  translateButtonText: {
    color: 'white',
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
  },
  toggleButton: {
    alignItems: 'center',
    marginBottom: 10,
  },
  toggleButtonText: {
    fontSize: 16,
    fontFamily: 'Montserrat-Medium',
    marginTop: 20,
    color: Colours.accent,
  },
  quickPhrasesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  phraseButton: {
    backgroundColor: '#ffffffff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colours.accent,
  },
  phraseButtonText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: Colours.accent,
  },
  result: { 
    marginTop: 10,
    padding: 16,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: Colours.accent,
  },
  resultLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
    fontFamily: 'Montserrat-Medium',
  },
  translated: { 
    fontSize: 18,
    color: '#333',
    lineHeight: 24,
    fontFamily: 'Montserrat-SemiBold',
  },
  retryButton: {
    alignItems: 'center',
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderRadius: 8,
    borderColor: Colours.accent
  },
  retryButtonText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    color: '#666',
  },
});

export default Translator;