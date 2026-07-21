import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Linking,
  ActivityIndicator,
  TextInput,
  FlatList,
  Keyboard,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { fetchSafetyInfo, SafetyInfo } from '../../services/fetchSafetyInfo';
import weatherService, { WeatherSafetyData } from '../../services/weatherService';
import { flagEmoji } from '../../utils/flagEmoji';
import Colours from '../../constants/colours';

// Country interface for REST Countries API
interface Country {
  name: { common: string };
  cca2: string;
  latlng: [number, number];
}

// Search result interface
interface SearchResult {
  id: string;
  label: string;
  kind: 'country';
  countryCode: string;
  lat: number;
  lng: number;
}

// Enhanced interfaces for the safety data
interface TravelAdvisory {
  advisoryLevel: string;
  riskLevel: string;
  details: string;
  colour: string;
  lastUpdated: Date;
  source: string;
}

interface SafetyAlert {
  id: string;
  title: string;
  description: string;
  type: 'travel_advisory' | 'crime' | 'weather' | 'health' | 'security';
  severity: 'low' | 'medium' | 'high' | 'critical';
  location: string;
  timestamp: Date;
  actionRequired: boolean;
}

interface CountrySafety {
  country: string;
  coordinates: { latitude: number; longitude: number };
  travelAdvisory: TravelAdvisory;
  emergencyNumbers: {
    police: string;
    ambulance: string;
    fire: string;
  };
  weatherData?: WeatherSafetyData | null;
  alerts: SafetyAlert[];
}

// Smart Country Input Component (Countries Only)
const SmartCountryInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
  onSelect: (country: SearchResult) => void;
  placeholder?: string;
}> = ({ value, onChange, onSelect, placeholder = 'Search for a country...' }) => {
  const [query, setQuery] = useState(value);
  const [countries, setCountries] = useState<Country[]>([]);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);

  // Load countries from REST Countries API
  useEffect(() => {
    const loadCountries = async () => {
      try {
        const response = await fetch('https://restcountries.com/v3.1/all?fields=name,cca2,latlng');
        const data: Country[] = await response.json();
        data.sort((a, b) => a.name.common.localeCompare(b.name.common));
        setCountries(data);
      } catch (error) {
        console.warn('Error loading countries:', error);
      }
    };

    loadCountries();
  }, []);

  // Keep query synced with prop value
  useEffect(() => {
    setQuery(value);
  }, [value]);

  // Filter countries based on query
  const countryResults: SearchResult[] = useMemo(() => {
    const searchTerm = query.trim().toLowerCase();
    if (!searchTerm) return [];

    return countries
      .filter((country) => country.name.common.toLowerCase().includes(searchTerm))
      .slice(0, 8) // Limit to 8 results
      .map((country) => ({
        id: `country:${country.name.common}`,
        label: country.name.common,
        kind: 'country' as const,
        countryCode: country.cca2,
        lat: country.latlng?.[0] || 0,
        lng: country.latlng?.[1] || 0,
      }));
  }, [query, countries]);

  // Update results when query changes
  useEffect(() => {
    setResults(countryResults);
    setShowDropdown(countryResults.length > 0 && query.length > 0);
  }, [countryResults, query]);

  const handleInputChange = (text: string) => {
    setQuery(text);
    onChange(text);
    setShowDropdown(true);
  };

  const handleSelect = (result: SearchResult) => {
    setQuery(result.label);
    onChange(result.label);
    onSelect(result);
    setShowDropdown(false);
    Keyboard.dismiss();
  };

  return (
    <View style={styles.inputContainer}>
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#666" style={styles.searchIcon} />
        <TextInput
          value={query}
          onChangeText={handleInputChange}
          onFocus={() => setShowDropdown(results.length > 0)}
          placeholder={placeholder}
          placeholderTextColor="#888"
          style={styles.searchInput}
          autoCorrect={false}
          autoCapitalize="words"
          returnKeyType="search"
        />
      </View>

      {showDropdown && results.length > 0 && (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          style={styles.dropdown}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const flag = flagEmoji(item.countryCode);
            return (
              <TouchableOpacity
                style={styles.dropdownItem}
                onPress={() => handleSelect(item)}
              >
                <Text style={styles.dropdownItemText}>
                  {flag ? `${flag} ` : ''}
                  {item.label}
                </Text>
                <Ionicons name="chevron-forward" size={16} color="#666" />
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
};

// Enhanced Safety Service
class EnhancedSafetyService {
  async getCountryAdvisory(countryName: string, coordinates: { latitude: number; longitude: number }): Promise<CountrySafety | null> {
    try {
      console.log(`Fetching comprehensive data for: ${countryName}`);
      console.log(`Coordinates: ${coordinates.latitude}, ${coordinates.longitude}`);
      
      // Send COUNTRY NAME to gov.uk API
      const safetyInfo: SafetyInfo = await fetchSafetyInfo(countryName);
      
      // Convert SafetyInfo to TravelAdvisory
      const travelAdvisory = this.convertSafetyInfoToAdvisory(safetyInfo, countryName);
      
      // Send COORDINATES to weather service
      let weatherData: WeatherSafetyData | null = null;
      try {
        weatherData = await weatherService.getWeatherSafetyData(coordinates.latitude, coordinates.longitude);
        console.log('Weather data loaded successfully');
      } catch (error) {
        console.warn('Weather service failed:', error);
      }
      
      // Generate alerts
      const alerts = await this.generateAlerts(countryName, travelAdvisory, weatherData);
      
      return {
        country: countryName,
        coordinates,
        travelAdvisory,
        emergencyNumbers: this.getEmergencyNumbers(countryName),
        weatherData,
        alerts
      };
      
    } catch (error) {
      console.error('Advisory fetch error:', error);
      return null;
    }
  }

  private convertSafetyInfoToAdvisory(safetyInfo: SafetyInfo, country: string): TravelAdvisory {
    const riskLevel = this.colourToRiskLevel(safetyInfo.colour);
    
    return {
      advisoryLevel: safetyInfo.advisoryLevel,
      riskLevel: riskLevel,
      details: safetyInfo.details || this.getDefaultDetails(country, safetyInfo.advisoryLevel),
      colour: safetyInfo.colour,
      lastUpdated: new Date(),
      source: 'UK Foreign, Commonwealth & Development Office'
    };
  }

  private colourToRiskLevel(colour: string): string {
    switch (colour) {
      case '#01ae07ff': return 'Very Low';
      case '#ddcb02ff': return 'Medium';
      case '#e38501ff': return 'High';
      case '#ef0101ff': return 'Very High';
      case '#606060ff': return 'Unknown';
      default: return 'Low';
    }
  }

  private getDefaultDetails(country: string, advisoryLevel: string): string {
    if (advisoryLevel.includes('No special travel restrictions')) {
      return `${country} is considered safe for travel with standard precautions.`;
    }
    return `Current travel advisory in effect for ${country}. Stay informed of local conditions.`;
  }

  private async generateAlerts(country: string, travelAdvisory: TravelAdvisory, weatherData: WeatherSafetyData | null): Promise<SafetyAlert[]> {
    const alerts: SafetyAlert[] = [];

    // Travel advisory alerts
    if (travelAdvisory.riskLevel === 'Very High' || travelAdvisory.riskLevel === 'High') {
      alerts.push({
        id: `advisory_${Date.now()}`,
        title: `${travelAdvisory.riskLevel} Risk Travel Advisory`,
        description: `FCDO advisory: ${travelAdvisory.advisoryLevel}`,
        type: 'travel_advisory',
        severity: travelAdvisory.riskLevel === 'Very High' ? 'critical' : 'high',
        location: country,
        timestamp: new Date(),
        actionRequired: travelAdvisory.riskLevel === 'Very High'
      });
    }

    // Weather-based alerts
    if (weatherData?.alerts) {
      weatherData.alerts.forEach((weatherAlert, index) => {
        alerts.push({
          id: `weather_${Date.now()}_${index}`,
          title: weatherAlert.title || 'Weather Alert',
          description: weatherAlert.description || 'Severe weather conditions expected.',
          type: 'weather',
          severity: weatherAlert.severity || 'medium',
          location: country,
          timestamp: new Date(),
          actionRequired: (weatherAlert.severity === 'high' || weatherAlert.severity === 'critical')
        });
      });
    }

    // Positive alert for very safe locations
    if (travelAdvisory.riskLevel === 'Very Low' && alerts.length === 0) {
      alerts.push({
        id: `positive_${Date.now()}`,
        title: 'Safe Travel Destination',
        description: 'This destination has excellent safety standards. Enjoy your travels!',
        type: 'travel_advisory',
        severity: 'low',
        location: country,
        timestamp: new Date(),
        actionRequired: false
      });
    }

    return alerts.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  private getEmergencyNumbers(country: string): { police: string; ambulance: string; fire: string } {
    const numbers: { [key: string]: { police: string; ambulance: string; fire: string } } = {
      'United Kingdom': { police: '999', ambulance: '999', fire: '999' },
      'United States': { police: '911', ambulance: '911', fire: '911' },
      'Germany': { police: '110', ambulance: '112', fire: '112' },
      'France': { police: '17', ambulance: '15', fire: '18' },
      'Spain': { police: '091', ambulance: '112', fire: '080' },
      'Italy': { police: '113', ambulance: '118', fire: '115' },
      'Japan': { police: '110', ambulance: '119', fire: '119' },
      'Australia': { police: '000', ambulance: '000', fire: '000' },
      'Canada': { police: '911', ambulance: '911', fire: '911' },
    };

    return numbers[country] || { police: '112', ambulance: '112', fire: '112' };
  }
}

const safetyService = new EnhancedSafetyService();

// Helper functions
const getWeatherIcon = (condition?: string): string => {
  if (!condition) return 'help-circle';
  
  switch (condition.toLowerCase()) {
    case 'clear': return 'sunny';
    case 'clouds': return 'cloud';
    case 'rain':
    case 'drizzle': return 'rainy';
    case 'thunderstorm': return 'thunderstorm';
    case 'snow': return 'snow';
    case 'mist':
    case 'fog': return 'cloudy';
    default: return 'partly-sunny';
  }
};

const getWeatherColor = (weatherData?: WeatherSafetyData | null): string => {
  if (!weatherData) return '#95a5a6';
  if (weatherData.alerts && weatherData.alerts.length > 0) return '#e74c3c';
  if (weatherData.temperature > 35) return '#e74c3c';
  if (weatherData.temperature < 0) return '#3498db';
  if (weatherData.temperature >= 18 && weatherData.temperature <= 25) return '#27ae60';
  return '#f39c12';
};

// Main Component
const SafetyInsights: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCountry, setSelectedCountry] = useState<SearchResult | null>(null);
  const [countrySafety, setCountrySafety] = useState<CountrySafety | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCountrySelect = async (country: SearchResult) => {
    setSelectedCountry(country);
    setSearchQuery(country.label);
    setLoading(true);
    setError(null);

    try {
      console.log(`Selected country: ${country.label}`);
      console.log(`Coordinates: ${country.lat}, ${country.lng}`);
      
      // Send country NAME to gov.uk, coordinates to weather service
      const advisory = await safetyService.getCountryAdvisory(
        country.label, 
        { latitude: country.lat, longitude: country.lng }
      );
      
      if (advisory) {
        setCountrySafety(advisory);
        console.log('Advisory loaded successfully');
      } else {
        setError('Unable to fetch travel advisory for this country');
      }
    } catch (err) {
      console.error('Country select error:', err);
      setError('Failed to load travel advisory');
    } finally {
      setLoading(false);
    }
  };

  const getRiskColor = (riskLevel: string): string => {
    switch (riskLevel) {
      case 'Very High': return '#ef0101ff';
      case 'High': return '#e38501ff';
      case 'Medium': return '#ddcb02ff';
      case 'Low': return '#85bd1dff';
      case 'Very Low': return '#01ae07ff';
      case 'Unknown': return '#606060ff';
      default: return '#95a5a6';
    }
  };

  const getRiskIcon = (riskLevel: string): string => {
    switch (riskLevel) {
      case 'Very High': return 'ban';
      case 'High': return 'alert-circle';
      case 'Medium': return 'warning';
      case 'Low': return 'information-circle';
      case 'Very Low': return 'checkmark-circle';
      case 'Unknown': return 'help-circle';
      default: return 'help-circle';
    }
  };

  const getAlertColor = (severity: string): string => {
    switch (severity) {
      case 'critical': return '#e74c3c';
      case 'high': return '#e67e22';
      case 'medium': return '#f39c12';
      case 'low': return '#3498db';
      default: return '#95a5a6';
    }
  };

  const getAlertIcon = (type: string): string => {
    switch (type) {
      case 'travel_advisory': return 'document-text';
      case 'crime': return 'alert-circle';
      case 'weather': return 'cloud';
      case 'health': return 'medical';
      case 'security': return 'shield-outline';
      default: return 'information-circle';
    }
  };

  const handleEmergencyCall = (number: string) => {
    Alert.alert(
      'Emergency Call',
      `Call ${number}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Call',
          onPress: () => {
            Linking.openURL(`tel:${number}`).catch(() => {
              Alert.alert('Error', 'Unable to make call');
            });
          }
        }
      ]
    );
  };

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Safety Insights</Text>
        <Text style={styles.headerSubtitle}>Official UK government travel advice & weather</Text>
      </View>

      {/* Smart Country Search */}
      <View style={styles.searchSection}>
        <SmartCountryInput
          value={searchQuery}
          onChange={setSearchQuery}
          onSelect={handleCountrySelect}
          placeholder="Search for a country..."
        />

        {/* Popular Countries */}
        <View style={styles.popularCountries}>
          <Text style={styles.popularTitle}>Popular Destinations:</Text>
          <View style={styles.countryChips}>
            {['United Kingdom', 'United States', 'France', 'Germany', 'Spain', 'Japan'].map((country) => (
              <TouchableOpacity
                key={country}
                style={[
                  styles.countryChip,
                  selectedCountry?.label === country && styles.countryChipSelected
                ]}
                onPress={() => {
                  // Create a mock SearchResult for quick selection
                  const mockResult: SearchResult = {
                    id: `country:${country}`,
                    label: country,
                    kind: 'country',
                    countryCode: country === 'United Kingdom' ? 'GB' : country === 'United States' ? 'US' : country.substring(0, 2).toUpperCase(),
                    lat: country === 'United Kingdom' ? 51.5 : country === 'United States' ? 39.8 : 46.6,
                    lng: country === 'United Kingdom' ? -0.1 : country === 'United States' ? -98.5 : 2.3,
                  };
                  handleCountrySelect(mockResult);
                }}
              >
                <Text style={[
                  styles.countryChipText,
                  selectedCountry?.label === country && styles.countryChipTextSelected
                ]}>
                  {country}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>

      {/* Loading */}
      {loading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colours.accent} />
          <Text style={styles.loadingText}>Loading travel advisory...</Text>
        </View>
      )}

      {/* Error */}
      {error && (
        <View style={styles.errorContainer}>
          <Ionicons name="warning" size={24} color="#e74c3c" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Results */}
      {countrySafety && !loading && (
        <View style={styles.resultsSection}>
          {/* Travel Advisory Card */}
          <View style={[
            styles.advisoryCard,
            { borderLeftColor: getRiskColor(countrySafety.travelAdvisory.riskLevel) }
          ]}>
            <View style={styles.countryHeader}>
              <Text style={styles.countryTitle}>{countrySafety.country}</Text>
              <View style={[
                styles.riskBadge,
                { backgroundColor: getRiskColor(countrySafety.travelAdvisory.riskLevel) }
              ]}>
                <Ionicons 
                  name={getRiskIcon(countrySafety.travelAdvisory.riskLevel)} 
                  size={14} 
                  color="#fff" 
                />
                <Text style={styles.riskBadgeText}>
                  {countrySafety.travelAdvisory.riskLevel}
                </Text>
              </View>
            </View>

            <View style={styles.advisoryContent}>
              <Text style={[
                styles.advisoryLevel,
                { color: getRiskColor(countrySafety.travelAdvisory.riskLevel) }
              ]}>
                {countrySafety.travelAdvisory.advisoryLevel}
              </Text>

              <Text style={styles.advisoryDetails}>
                {countrySafety.travelAdvisory.details}
              </Text>

              <Text style={styles.source}>
                Source: {countrySafety.travelAdvisory.source}
              </Text>
            </View>

            {/* Emergency Numbers */}
            <View style={styles.emergencySection}>
              <Text style={styles.emergencyTitle}>Emergency Numbers</Text>
              <View style={styles.emergencyButtons}>
                <TouchableOpacity
                  style={[styles.emergencyButton, { backgroundColor: '#3498db' }]}
                  onPress={() => handleEmergencyCall(countrySafety.emergencyNumbers.police)}
                >
                  <Ionicons name="shield" size={16} color="#fff" />
                  <Text style={styles.emergencyButtonText}>
                    Police: {countrySafety.emergencyNumbers.police}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.emergencyButton, { backgroundColor: '#e74c3c' }]}
                  onPress={() => handleEmergencyCall(countrySafety.emergencyNumbers.ambulance)}
                >
                  <Ionicons name="medical" size={16} color="#fff" />
                  <Text style={styles.emergencyButtonText}>
                    Medical: {countrySafety.emergencyNumbers.ambulance}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Weather Card */}
          {countrySafety.weatherData && (
            <View style={styles.weatherCard}>
              <View style={styles.weatherHeader}>
                <Ionicons 
                  name={getWeatherIcon(countrySafety.weatherData.weatherCondition)} 
                  size={24} 
                  color={getWeatherColor(countrySafety.weatherData)} 
                />
                <Text style={styles.weatherTitle}>Current Weather</Text>
                <Text style={styles.weatherTemp}>
                  {Math.round(countrySafety.weatherData.temperature)}°C
                </Text>
              </View>
              
              <View style={styles.weatherDetails}>
                <Text style={styles.weatherCondition}>
                  {countrySafety.weatherData.weatherCondition}
                </Text>
                <Text style={styles.weatherMeta}>
                  Humidity: {countrySafety.weatherData.humidity}% • Visibility: {Math.round(countrySafety.weatherData.visibility/1000)}km
                </Text>
              </View>

              {countrySafety.weatherData.safetyRecommendations?.length > 0 && (
                <View style={styles.weatherRecommendations}>
                  {countrySafety.weatherData.safetyRecommendations.map((tip, index) => (
                    <Text key={index} style={styles.weatherTip}>• {tip}</Text>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* Alerts */}
          <View style={styles.alertsSection}>
            <Text style={styles.alertsTitle}>Safety Alerts ({countrySafety.alerts.length})</Text>
            
            {countrySafety.alerts.map((alert) => (
              <View 
                key={alert.id} 
                style={[styles.alertCard, { borderLeftColor: getAlertColor(alert.severity) }]}
              >
                <View style={styles.alertHeader}>
                  <Ionicons 
                    name={getAlertIcon(alert.type)} 
                    size={20} 
                    color={getAlertColor(alert.severity)} 
                  />
                  <Text style={styles.alertTitle}>{alert.title}</Text>
                  <Text style={[styles.alertSeverity, { color: getAlertColor(alert.severity) }]}>
                    {alert.severity.toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.alertDescription}>{alert.description}</Text>
                {alert.actionRequired && (
                  <View style={styles.actionBadge}>
                    <Text style={styles.actionText}>Action Required</Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Instructions */}
      {!selectedCountry && (
        <View style={styles.instructionsContainer}>
          <Ionicons name="globe-outline" size={64} color="#95a5a6" />
          <Text style={styles.instructionsTitle}>Get Travel Advice</Text>
          <Text style={styles.instructionsText}>
            Search for any country above to view official UK government travel advisories and current weather conditions.
          </Text>
        </View>
      )}
    </ScrollView>
  );
};


const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: 'Montserrat-Bold', 
    color: '#1a1a1a',
    textAlign: 'center',
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 16,
    fontFamily: 'Montserrat-Regular', 
    color: '#666',
    textAlign: 'center',
  },
  searchSection: {
    padding: 20,
  },
  inputContainer: {
    position: 'relative',
    zIndex: 1000,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  searchIcon: {
    marginRight: 10,
    color: '#666',
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'Montserrat-Regular',
    color: '#1a1a1a',
  },
  dropdown: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderRadius: 8,
    maxHeight: 250,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    zIndex: 1000,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  dropdownItemText: {
    fontSize: 16,
    fontFamily: 'Montserrat-Regular',
    color: '#1a1a1a',
  },
  popularCountries: {
    marginTop: 20,
  },
  popularTitle: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: '#1a1a1a',
    marginBottom: 12,
  },
  countryChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  countryChip: {
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#ddd',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 1,
  },
  countryChipSelected: {
    backgroundColor: Colours.accent,
    borderColor: Colours.accent,
  },
  countryChipText: {
    fontSize: 14,
    fontFamily: 'Montserrat-Medium',
    color: '#666',
  },
  countryChipTextSelected: {
    color: '#fff',
    fontFamily: 'Montserrat-SemiBold',
  },
  loadingContainer: {
    alignItems: 'center',
    padding: 40,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    marginHorizontal: 20,
    backgroundColor: '#ffeaea',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ffcdd2',
  },
  errorText: {
    marginLeft: 10,
    fontSize: 16,
    fontFamily: 'Montserrat-Medium',
    color: '#e74c3c',
  },
  resultsSection: {
    padding: 20,
  },
  advisoryCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    borderLeftWidth: 4,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  countryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  countryTitle: {
    fontSize: 22,
    fontFamily: 'Montserrat-Bold',
    color: '#1a1a1a',
    flex: 1,
  },
  riskBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
  },
  riskBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontFamily: 'Montserrat-Bold',
    marginLeft: 6,
  },
  advisoryContent: {
    marginBottom: 20,
  },
  advisoryLevel: {
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    marginBottom: 10,
  },
  advisoryDetails: {
    fontSize: 15,
    fontFamily: 'Montserrat-Regular',
    lineHeight: 22,
    color: '#555',
    marginBottom: 15,
  },
  source: {
    fontSize: 12,
    fontFamily: 'Montserrat-Italic',
    color: '#888',
  },
  emergencySection: {
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingTop: 15,
  },
  emergencyTitle: {
    fontSize: 16,
    fontFamily: 'Montserrat-Bold',
    color: '#1a1a1a',
    marginBottom: 10,
  },
  emergencyButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  emergencyButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 8,
  },
  emergencyButtonText: {
    color: '#fff',
    fontSize: 12,
    fontFamily: 'Montserrat-Bold',
    marginLeft: 8,
  },

  // Weather card styles
  weatherCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginTop: 15,
    borderLeftWidth: 4,
    borderLeftColor: Colours.accent,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  weatherHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  weatherTitle: {
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    color: '#1a1a1a',
    flex: 1,
    marginLeft: 12,
  },
  weatherTemp: {
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    color: '#1a1a1a',
  },
  weatherDetails: {
    marginBottom: 15,
  },
  weatherCondition: {
    fontSize: 16,
    fontFamily: 'Montserrat-SemiBold',
    color: '#333',
    marginBottom: 5,
  },
  weatherMeta: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
  },
  weatherRecommendations: {
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
  },
  weatherTip: {
    fontSize: 13,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    lineHeight: 18,
    marginBottom: 4,
  },

  // Alerts styles
  alertsSection: {
    marginTop: 15,
  },
  alertsTitle: {
    fontSize: 18,
    fontFamily: 'Montserrat-Bold',
    color: '#1a1a1a',
    marginBottom: 12,
  },
  alertCard: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 12,
    marginBottom: 10,
    borderLeftWidth: 4,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 1,
  },
  alertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  alertTitle: {
    fontSize: 16,
    fontFamily: 'Montserrat-Bold',
    color: '#1a1a1a',
    flex: 1,
    marginLeft: 10,
  },
  alertSeverity: {
    fontSize: 10,
    fontFamily: 'Montserrat-Bold',
    marginBottom: 2,
  },
  alertDescription: {
    fontSize: 14,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    lineHeight: 20,
    marginBottom: 8,
  },
  actionBadge: {
    backgroundColor: '#ffeaea',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  actionText: {
    fontSize: 12,
    fontFamily: 'Montserrat-Bold',
    color: '#e74c3c',
  },
  instructionsContainer: {
    alignItems: 'center',
    padding: 40,
    marginTop: 20,
  },
  instructionsTitle: {
    fontSize: 20,
    fontFamily: 'Montserrat-Bold',
    color: '#1a1a1a',
    marginTop: 15,
    marginBottom: 10,
  },
  instructionsText: {
    fontSize: 15,
    fontFamily: 'Montserrat-Regular',
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 300,
  },
});

export default SafetyInsights;