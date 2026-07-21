import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Modal,
  TextInput,
  Dimensions,
} from 'react-native';
import Colours from '../constants/colours';

// Popular travel languages with flags and native names
export const travelLangauges = [
  // Top 10 most common for solo travelers based on Forbes top10
  { code: 'en', name: 'English', nativeName: 'English', flag: '🇬🇧', popularity: 1 },
  { code: 'es', name: 'Spanish', nativeName: 'Español', flag: '🇪🇸', popularity: 2 },
  { code: 'fr', name: 'French', nativeName: 'Français', flag: '🇫🇷', popularity: 3 },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', flag: '🇵🇹', popularity: 4 },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', flag: '🇯🇵', popularity: 5 },
  { code: 'ko', name: 'Korean', nativeName: '한국어', flag: '🇰🇷', popularity: 6 },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', flag: '🇸🇦', popularity: 7 },
  { code: 'th', name: 'Thai', nativeName: 'ไทย', flag: '🇹🇭', popularity: 8 },
  { code: 'fil', name: 'Filipino', nativeName: 'Filipino', flag: '🇵🇭', popularity: 9 },
  { code: 'ban', name: 'Balinese', nativeName: 'Basa Bali', flag: '🇮🇩', popularity: 10},

  // European destinations
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands', flag: '🇳🇱', popularity: 11 },
  { code: 'sv', name: 'Swedish', nativeName: 'Svenska', flag: '🇸🇪', popularity: 12 },
  { code: 'da', name: 'Danish', nativeName: 'Dansk', flag: '🇩🇰', popularity: 13 },
  { code: 'no', name: 'Norwegian', nativeName: 'Norsk', flag: '🇳🇴', popularity: 14 },
  { code: 'fi', name: 'Finnish', nativeName: 'Suomi', flag: '🇫🇮', popularity: 15 },
  { code: 'el', name: 'Greek', nativeName: 'Ελληνικά', flag: '🇬🇷', popularity: 16 },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', flag: '🇹🇷', popularity: 17 },
  { code: 'cs', name: 'Czech', nativeName: 'Čeština', flag: '🇨🇿', popularity: 18 },
  { code: 'pl', name: 'Polish', nativeName: 'Polski', flag: '🇵🇱', popularity: 19 },
  { code: 'hu', name: 'Hungarian', nativeName: 'Magyar', flag: '🇭🇺', popularity: 20 },
  
  // Asian destinations
  { code: 'si', name: 'Sinhala', nativeName: 'සිංහල', flag: '🇱🇰', popularity: 21 },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', flag: '🇻🇳', popularity: 22 },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia', flag: '🇮🇩', popularity: 23 },
  { code: 'ms', name: 'Malay', nativeName: 'Bahasa Melayu', flag: '🇲🇾', popularity: 24 },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', flag: '🇮🇳', popularity: 25 },
  
  // Other useful languages
  { code: 'jam', name: 'Jamaican Patois', nativeName: 'Patwa', flag: '🇯🇲', popularity: 26 },
  { code: 'de', name: 'German', nativeName: 'Deutsch', flag: '🇩🇪', popularity: 27 },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', flag: '🇮🇹', popularity: 28 },
  { code: 'zh', name: 'Chinese', nativeName: '中文', flag: '🇨🇳', popularity: 29 },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', flag: '🇷🇺', popularity: 30 },
  { code: 'sw', name: 'Swahili', nativeName: 'Kiswahili', flag: '🇰🇪', popularity: 31 },
  { code: 'uk', name: 'Ukrainian', nativeName: 'Українська', flag: '🇺🇦', popularity: 32 },
  { code: 'bg', name: 'Bulgarian', nativeName: 'Български', flag: '🇧🇬', popularity: 33 },
  { code: 'ro', name: 'Romanian', nativeName: 'Română', flag: '🇷🇴', popularity: 34 },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', flag: '🇮🇳', popularity: 35 },
];

interface LanguageDropdownProps {
  selectedLanguage: string;
  onLanguageSelect: (languageCode: string) => void;
  disabled?: boolean;
}

const LanguageDropdown: React.FC<LanguageDropdownProps> = ({
  selectedLanguage,
  onLanguageSelect,
  disabled = false,
}) => {
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [searchLanguage, setSearchLanguage] = useState('');

  // Get selected language details
  const getSelectedLanguage = () => {
    return travelLangauges.find(lang => lang.code === selectedLanguage) || {
      code: selectedLanguage,
      name: 'Unknown',
      nativeName: selectedLanguage.toUpperCase(),
      flag: '🌍',
    };
  };

  // Filter languages based on search
  const getFilteredLanguages = () => {
    if (!searchLanguage.trim()) {
      // Show most popular languages first when no search
      return travelLangauges.sort((a, b) => a.popularity - b.popularity);
    }
    
    const query = searchLanguage.toLowerCase();
    return travelLangauges.filter(lang =>
      lang.name.toLowerCase().includes(query) ||
      lang.nativeName.toLowerCase().includes(query) ||
      lang.code.toLowerCase().includes(query)
    ).sort((a, b) => a.popularity - b.popularity);
  };

  const handleLanguageSelect = (languageCode: string) => {
    onLanguageSelect(languageCode);
    setIsModalVisible(false);
    setSearchLanguage('');
  };

  const selectedLang = getSelectedLanguage();

  return (
    <>
      {/* Dropdown Trigger Button */}
      <TouchableOpacity
        style={[styles.dropdownButton, disabled && styles.dropdownButtonDisabled]}
        onPress={() => !disabled && setIsModalVisible(true)}
        disabled={disabled}
      >
        <View style={styles.dropdownContent}>
          <Text style={styles.flag}>{selectedLang.flag}</Text>
          <View style={styles.languageInfo}>
            <Text style={styles.languageName}>{selectedLang.name}</Text>
            <Text style={styles.languageNative}>{selectedLang.nativeName}</Text>
          </View>
          <Text style={styles.dropdownArrow}>▼</Text>
        </View>
      </TouchableOpacity>

      {/* Language Selection Modal */}
      <Modal
        visible={isModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Language</Text>
              <TouchableOpacity
                onPress={() => setIsModalVisible(false)}
                style={styles.closeButton}
              >
                <Text style={styles.closeButtonText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Search Input */}
            <TextInput
              style={styles.searchInput}
              placeholder="Search languages..."
              value={searchLanguage}
              onChangeText={setSearchLanguage}
              autoFocus={false}
            />

            {/* Popular Languages Header */}
            {!searchLanguage.trim() && (
              <Text style={styles.sectionHeader}>
                Popular for Solo Travel
              </Text>
            )}

            {/* Language List */}
            <FlatList
              data={getFilteredLanguages()}
              keyExtractor={(item) => item.code}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 12 }}
              renderItem={({ item, index }) => (
                <TouchableOpacity
                  style={[
                    styles.languageItem,
                    item.code === selectedLanguage && styles.languageItemSelected,
                    index < 10 && !searchLanguage.trim() && styles.popularLanguageItem,
                  ]}
                  onPress={() => handleLanguageSelect(item.code)}
                >
                  <Text style={styles.languageFlag}>{item.flag}</Text>
                  <View style={styles.languageDetails}>
                    <Text style={[
                      styles.languageItemName,
                      item.code === selectedLanguage && styles.languageItemNameSelected
                    ]}>
                      {item.name}
                    </Text>
                    <Text style={[
                      styles.languageItemNative,
                      item.code === selectedLanguage && styles.languageItemNativeSelected
                    ]}>
                      {item.nativeName}
                    </Text>
                  </View>
                  {index < 10 && !searchLanguage.trim() && (
                    <Text style={styles.popularBadge}>★</Text>
                  )}
                  {item.code === selectedLanguage && (
                    <Text style={styles.selectedIndicator}>✓</Text>
                  )}
                </TouchableOpacity>
              )}
              style={styles.languageList}
            />
          </View>
        </View>
      </Modal>
    </>
  );
};

const { height: screenHeight } = Dimensions.get('window');

const styles = StyleSheet.create({
  dropdownButton: {
    borderWidth: 1,
    borderColor: '#ddd',
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 12,
    minHeight: 56,
  },
  dropdownButtonDisabled: {
    backgroundColor: '#f5f5f5',
    opacity: 0.6,
  },
  dropdownContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flag: {
    fontSize: 24,
    marginRight: 12,
  },
  languageInfo: {
    flex: 1,
  },
  languageName: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: '#333',
  },
  languageNative: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    marginTop: 2,
  },
  dropdownArrow: {
    fontSize: 12,
    color: '#666',
    marginLeft: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: screenHeight * 0.8,
    paddingBottom: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: 'Montserrat-Bold',
    color: '#333',
  },
  closeButton: {
    padding: 4,
  },
  closeButtonText: {
    fontSize: 18,
    color: '#666',
  },
  searchInput: {
    margin: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    fontSize: 16,
    fontFamily: 'Montserrat-Regular',
  },
  sectionHeader: {
    fontSize: 14,
    fontFamily: 'Montserrat-SemiBold',
    color: '#666',
    marginHorizontal: 16,
    marginBottom: 8,
  },
  languageList: {
    flex: 1,
  },
  languageItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  languageItemSelected: {
    backgroundColor: '#E3F2FD',
  },
  popularLanguageItem: {
    backgroundColor: '#FFF8E1',
  },
  languageFlag: {
    fontSize: 24,
    marginRight: 12,
  },
  languageDetails: {
    flex: 1,
  },
  languageItemName: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: '#333',
  },
  languageItemNameSelected: {
    color: Colours.accent,
  },
  languageItemNative: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    marginTop: 2,
  },
  languageItemNativeSelected: {
    color: Colours.accent,
  },
  popularBadge: {
    fontSize: 16,
    color: '#FFA000',
    marginRight: 8,
  },
  selectedIndicator: {
    fontSize: 18,
    color: Colours.accent,
    fontWeight: 'bold',
  },
});

export default LanguageDropdown;