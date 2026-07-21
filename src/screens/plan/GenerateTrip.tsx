import React, {  useState, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, TextInput, ScrollView, ActivityIndicator, Alert, TouchableOpacity, Modal, Pressable} from 'react-native';
import { useNavigation, useFocusEffect} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { PlanStackParamList } from '../../types/types';
import {generateFutureDates, TripDates} from '../../types/types';
import DropDownPicker from 'react-native-dropdown-picker';
import Ionicons from "react-native-vector-icons/Ionicons";
import {GEODB_KEY} from '@env';
import CustomButton from '../../components/CustomButton';
import SmartDestinationInput from '../../components/SmartDestinationInput';
import Colours from '../../constants/colours';
import {interestsFilter, costs} from '../../constants/filterOptions';
import TripCalendar from '../../components/TripCalendar';
import FastImage from '@d11/react-native-fast-image';
import { Images } from '../../../assets';
import { useTheme } from '../../contexts/themeContext';

const GenerateTrip: React.FC = () => {
      const { theme, isDarkMode } = useTheme();

      const navigation = useNavigation<NativeStackNavigationProp<PlanStackParamList>>();

      //--- itinerary questions ---
      const [departureLocation, setDepartureLocation] = useState('');
      const [destination, setDestination] = useState('');
      const [interests, setInterests] = useState<string[]>([]);
      const [budget, setBudget] = useState('');
      // --- ^^ ---

      const [isGenerating, setIsGenerating] = useState(false);

      // --- duration related ---
      const [open, setOpen] = useState(false);
      const [durationValue, setDurationValue] =  useState<string | null>(null);
      const [days, setDays] = useState([
          { 
            label: "Weekend (2–3 days)", 
            value: "a weekend trip of 2–3 days"  
          },
          { 
            label:"Up to 1 week", 
            value: "a trip lasting up to 1 week" 
          },
          { 
            label:"Specific dates", 
            value:"specific start and end dates" 
          },
            ]);
      const [actualTripDates, setActualTripDates] = useState<TripDates | null>(null);
      // --- ^^ ---

      const [cityPickerOpen, setCityPickerOpen] = useState(false);
      const [countryCityOptions, setCountryCityOptions] = useState<Array<{ id: string; label: string }>>([]);
      const [cityLoading, setCityLoading] = useState(false);
      const [cityError, setCityError] = useState<string | null>(null);
      
      // Scroll control states
      const [scrollEnabled, setScrollEnabled] = useState(true);
      const [departureInputOpen, setDepartureInputOpen] = useState(false);
      const [destinationInputOpen, setDestinationInputOpen] = useState(false);

      // --- City modal state ---
      const [pickedCountryCode, setPickedCountryCode] = useState<string | null>(null);
      const [pickedCountryLabel, setPickedCountryLabel] = useState<string | null>(null);
      const [citySearchTerm, setCitySearchTerm] = useState('');

      //
      const [showCalendar, setShowCalendar] = useState(false);
      const [tripDates, setTripDates] = useState<null | {
        start: string; end: string; allDates: string[]; 
        }>(null);

      const styles = useMemo(() => createStyles(theme, isDarkMode), [theme, isDarkMode]);
      const modalStyles = useMemo(() => createModalStyles(theme, isDarkMode), [theme, isDarkMode]);
      
      // Monitor input open states and disable scroll when needed
      React.useEffect(() => {
        const inputIsOpen = departureInputOpen || destinationInputOpen || open;
        setScrollEnabled(!inputIsOpen);
      }, [departureInputOpen, destinationInputOpen, open]);
          
      const handleDurationChoice = (val: string | null) => {
        setDurationValue(val);

        if (val === "specific start and end dates") {
          setShowCalendar(true);
          setTripDates(null);
          setActualTripDates(null);
        } else {
          setShowCalendar(false);
          setTripDates(null);
          
          // Generate actual future trip dates based on selection
          if (val === "a weekend trip of 2–3 days") {
            const futureDates = generateFutureDates('weekend');
            setActualTripDates(futureDates);
          } else if (val === "a trip lasting up to 1 week") {
            const futureDates = generateFutureDates('week');
            setActualTripDates(futureDates);
          }
        }
      };

      const toggleInterest = (option: string) => {
            if (!interests.includes(option) && interests.length >= 5) {
              Alert.alert('You have selected the maximum of 5 interests.');
              return;
            }
            setInterests(prev =>
              prev.includes(option) ? prev.filter(i => i !== option) : [...prev, option]
            );
      };

      const fetchWithTimeout = async (
                url: string,
                options: RequestInit = {},
                timeoutMs = 8000
              ): Promise<Response> => {
                const controller = new AbortController();
                const id = setTimeout(() => controller.abort(), timeoutMs);
                try {
                  return await fetch(url, { ...options, signal: controller.signal });
                } finally {
                  clearTimeout(id);
                }
      };

      const fetchCitiesPage = async (countryCode: string, offset: number) => {
              const CITY_LIMIT = 10;
              const TIMEOUT_MS = 8000;

              const makeUrl = (base: string) =>
                `${base}/v1/geo/cities` +
                `?countryIds=${encodeURIComponent(countryCode)}` +
                `&limit=${CITY_LIMIT}` +
                `&offset=${offset}` +
                `&sort=-population` +
                `&minPopulation=0`;

              let res: Response | null = null;
              let json: any = null;

              // Try RapidAPI first
              try {
                res = await fetchWithTimeout(
                  makeUrl('https://wft-geo-db.p.rapidapi.com'),
                  {
                    headers: {
                      'X-RapidAPI-Key': (GEODB_KEY ?? '').toString(),
                      'X-RapidAPI-Host': 'wft-geo-db.p.rapidapi.com',
                    },
                  },
                  TIMEOUT_MS
                );
                json = await res.json();
              } catch {

              }

              // Fallback to free host if RapidAPI fails
              if (!res || !res.ok) {
                try {
                  res = await fetchWithTimeout(
                    makeUrl('https://geodb-free-service.wirefreethought.com'),
                    {},
                    TIMEOUT_MS
                  );
                  json = await res.json();
                } catch {
                  return [];
                }
              }

              if (!res || !res.ok || !json) return [];

              const data = Array.isArray(json?.data) ? json.data : [];
              return data.map((c: any) => ({
                id: String(c.id),
                label: `${c.city}, ${c.country}`,
              })) as Array<{ id: string; label: string }>;
      };

        const handlePickDeparture= async (result: { label: string; kind: 'city' | 'country'; countryCode?: string }) => {
                  console.log('handlePick dep hit:', result);
          // If user already picked a city, use it

                  if (result.kind === 'city') {
                    console.log ('location ' ,result.label)
                    setDepartureLocation(result.label);
                    return;
                  }

                  if (!result.countryCode) {
                    setCityError('No country code found for selection.');
                    return;
                  }

                  // Reset + open modal
                  setPickedCountryCode(result.countryCode);
                  setPickedCountryLabel(result.label);
                  setCitySearchTerm('');
                  setCityPickerOpen(true);
                  setCityLoading(true);
                  setCityError(null);
                  setCountryCityOptions([]);
                  

                  try {
                    const firstPage = await fetchCitiesPage(result.countryCode, 0);
                    setCountryCityOptions(firstPage);
                    
                    // If nothing came back, proceed at country level in the modal UI
                    if (firstPage.length === 0) {
                      setCityError('No cities found. You can generate an itinerary at the country level.');
                    }
                  } catch (e) {
                    // Network/timeout/etc – offer country-level fallback
                    setCityError('Could not load cities. You can generate an itinerary at the country level.');
                  } finally {
                    setCityLoading(false);
                  }

      };

        const handlePickDestination = async (result: { label: string; kind: 'city' | 'country'; countryCode?: string }) => {
                  console.log('handlePick hit:', result);
          // If user already picked a city, use it
                  if (result.kind === 'city') {
                    console.log ('location ' ,result.label)
                    setDestination(result.label);
                    return;
                  }

                  if (!result.countryCode) {
                    setCityError('No country code found for selection.');
                    return;
                  }

                  // Reset + open modal
                  setPickedCountryCode(result.countryCode);
                  setPickedCountryLabel(result.label);
                  setCitySearchTerm('');
                  setCityPickerOpen(true);
                  setCityLoading(true);
                  setCityError(null);
                  setCountryCityOptions([]);
                  

                  try {
                    const firstPage = await fetchCitiesPage(result.countryCode, 0);
                    setCountryCityOptions(firstPage);
                    
                    // If nothing came back, proceed at country level in the modal UI
                    if (firstPage.length === 0) {
                      setCityError('No cities found. You can generate an itinerary at the country level.');
                    }
                  } catch (e) {
                    // Network/timeout/etc – offer country-level fallback
                    setCityError('Could not load cities. You can generate an itinerary at the country level.');
                  } finally {
                    setCityLoading(false);
                  }

      };
                
     const handleGenerateItinerary = async () => {
        console.log('Generate tapped');
        
        // Validation
        if (!departureLocation) {
          Alert.alert('Error', 'Please select where you are departing from first');
          return;
        }

        if (!destination) {
          Alert.alert('Error', 'Please pick a destination first');
          return;
        }

        let durationDescription = durationValue ?? '';
        let finalTripDates = actualTripDates;

        if (durationValue === "specific start and end dates") {
          if (!tripDates || !actualTripDates) {
            Alert.alert('Error', 'Please pick your start and end dates.');
            return;
          }
          durationDescription = `a trip from ${actualTripDates.startDate} to ${actualTripDates.endDate}`;
        } else if (actualTripDates) {
          // For weekend/week selections, update description with actual dates
          durationDescription = `${durationValue} (${actualTripDates.startDate} to ${actualTripDates.endDate})`;
        }

        if (!budget) {
          Alert.alert('Error', 'Please select a budget level');
          return;
        }

        setIsGenerating(true);

        try {
          await new Promise(resolve => setTimeout(resolve, 100));

          console.log('Navigating to LoadingScreen with params:', {
            departureLocation,
            destination,
            durationDescription,
            budget,
            interests,
            tripDates: finalTripDates ?? undefined, 
          });

          navigation.navigate("LoadingScreen", {
            departureLocation,
            destination,
            durationDescription,
            budget,
            interests,
            tripDates: finalTripDates ?? undefined,
          });
          
          setTimeout(() => {
            setIsGenerating(false);
          }, 40000);
          
        } catch (error) {
          console.error('Navigation error:', error);
          Alert.alert('Error', 'Failed to start itinerary generation. Please try again.');
          setIsGenerating(false); 
        }
      };
      
      // Helper function to format dates for display
      const formatDisplayDate = (dateString: string): string => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric'
        });
      };

      useFocusEffect(
        useCallback(() => {
          // Always reset when screen gains focus
          setIsGenerating(false);
        }, [])
      );

      // Add cancel function
      const handleCancelGeneration = () => {
        setIsGenerating(false);
        Alert.alert('Cancelled', 'Itinerary generation cancelled');
      };

          //console.log('Destination chosen:' , destination)
            const filteredCities = countryCityOptions.filter(c =>
            c.label.toLowerCase().includes(citySearchTerm.trim().toLowerCase())
      );

return (
    <View style={styles.homeContainer}>
      
      <View style={styles.headerContainer}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back-outline" size={30} color={Colours.accent}/>
          </TouchableOpacity>
          <Text style = {styles.title}>
            Generate Itinerary
          </Text>
      </View>
    
      {/* Add scrollEnabled prop */}
      <ScrollView 
        contentContainerStyle={styles.scrollContainer} 
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        scrollEnabled={scrollEnabled} 
      >
          <Text style = {styles.subTitle}>
              Leaving From 
        </Text>
        <SmartDestinationInput
          value={departureLocation}
          onChange={setDepartureLocation}
          onSelect={handlePickDeparture}
          onDropdownOpen={(isOpen) => setDepartureInputOpen(isOpen)}  
        />

        <Text style = {styles.subTitle}>
              Destination 
        </Text>
        <SmartDestinationInput
          value={destination}
          onChange={setDestination}
          onSelect={handlePickDestination}
          onDropdownOpen={(isOpen) => setDestinationInputOpen(isOpen)}  
        />
        
        <Text style = {styles.subTitle}>
              Duration 
        </Text>
          <View style = {styles.filterContainer}>
              <DropDownPicker
                open={open}
                value={durationValue}
                items={days}
                setOpen={setOpen}
                setValue={setDurationValue}
                setItems={setDays}
                onChangeValue={handleDurationChoice}
                placeholder="Running away for how long? 👀"
                placeholderStyle={{
                  color:'#888'
                }}
                style={{
                  borderRadius: 10,
                  borderColor: '#ccc',
                  backgroundColor: '#ffffffff'
                }}
                textStyle={{
                  fontFamily: 'Montserrat-Regular',
                  fontSize: 16,
                  color: '#000000ff',
                }}
                listMode="SCROLLVIEW"
                dropDownContainerStyle={{ maxHeight: 200 }} 
              />
          </View>

          <View style = {styles.container}>
          </View>
          {durationValue === "specific start and end dates" && showCalendar && (
          <TripCalendar
              onRangeSelect={(start, end, allDates) => {
                setTripDates({ start, end, allDates });
                
                // Convert to  standard format
                const startDate = new Date(start);
                const endDate = new Date(end);
                const duration = Math.max(allDates.length - 1, 0);
                
                setActualTripDates({
                  startDate: startDate.toISOString().split('T')[0],
                  endDate: endDate.toISOString().split('T')[0],
                  duration
                });
                
                setShowCalendar(false);
              }}
            />
        )}

        {actualTripDates && (
          <View style={styles.tripDatesPreview}>
            <Text style={styles.tripDatesText}>
              Trip: {formatDisplayDate(actualTripDates.startDate)} to {formatDisplayDate(actualTripDates.endDate)}
            </Text>
            <Text style={styles.tripDatesSubtext}>
              ({actualTripDates.duration} nights)
            </Text>
          </View>
        )}


          <Text style = {styles.subTitle}>
              Interests
          </Text>

          <View style = {styles.filterContainer}>
              {interestsFilter.map(option => (
                <TouchableOpacity
                  key={option}
                  style={[
                    styles.pill,
                    interests.includes(option) && styles.pillSelected
                  ]}
                  onPress={() => toggleInterest(option)}
                >
                  <Text style={[
                    styles.pillText,
                    interests.includes(option) && styles.pillSelectedText
                  ]}
                  >
                    {option}
                  </Text>
                </TouchableOpacity>
              ))}
          </View>
          
          <Text style = {[styles.subTitle, {marginTop: 25, marginBottom: 5}]}>
              Cost
          </Text>

            <View style = {styles.filterContainer}>
              {costs.map(option => (
                <TouchableOpacity
                  key={option}
                  style={[
                    styles.pill,
                    budget === option && styles.pillSelected]}
                  onPress={() => setBudget(option)}
                >
                  <Text style={[
                    styles.pillText,
                    budget === option && styles.pillSelectedText
                  ]}
                  >
                    {option}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

          <CustomButton 
            label={isGenerating ? "Generating..." : "Generate Itinerary"}
            onPress={handleGenerateItinerary} 
            disabled={isGenerating}
            style={{
              marginTop: 30,
              marginBottom: 20, 
              opacity: isGenerating ? 0.7 : 1
            }}
          />
         </ScrollView>

        {/* Loading Overlay */}
        {isGenerating && (
          <View style={styles.loadingOverlay}>
            <View style={styles.loadingContent}>
              <Text style={styles.loadingHeading}> 
                EXCITING NEWS INCOMING{'\n'}
              </Text>
              <Text style={styles.loadingText}> 
                Generating your dream vacay with OpenAI!
              </Text>
              
              <FastImage 
                source={Images.GlobeGif}
                style={styles.loadingGif}
                resizeMode={FastImage.resizeMode.contain}
              />
            
              <Text style={styles.loadingSubtext}> 
                Almost ready to TakeOff...
              </Text>

              {/* Cancel Button */}
              <TouchableOpacity 
                style={styles.cancelButton}
                onPress={handleCancelGeneration}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View> )} 
        <Modal
          visible={cityPickerOpen}
          animationType="slide"
          transparent
          onRequestClose={() => setCityPickerOpen(false)}
        >
          <View style={modalStyles.backdrop}>
            <View style={modalStyles.sheet}>
              <View style={modalStyles.headerRow}>
                <Text style={modalStyles.title}>Pick a city</Text>
                <Pressable onPress={() => setCityPickerOpen(false)}>
                  <Text style={modalStyles.close}>Close</Text>
                </Pressable>
              </View>

              <TextInput
                value={citySearchTerm}
                onChangeText={setCitySearchTerm}
                placeholder={`Search cities in ${pickedCountryLabel ?? 'country'}`}
                placeholderTextColor="#888"
                style={modalStyles.search}
              />

              {cityLoading && countryCityOptions.length === 0 ? (
                <ActivityIndicator size="large" />
              ) : cityError ? (
                <>
                  <Text style={modalStyles.error}>{cityError}</Text>
                  {pickedCountryLabel ? (
                    <Pressable
                      onPress={() => {
                        setDestination(pickedCountryLabel);
                        setCityPickerOpen(false);
                      }}
                      style={[modalStyles.row, { alignItems: 'center' }]}
                    >
                      <Text style={[modalStyles.rowText, { color: Colours.accent }]}>
                        Use country: {pickedCountryLabel}
                      </Text>
                    </Pressable>
                  ) : null}
                </>
              ) : filteredCities.length === 0 ? (
                <Text style={modalStyles.empty}>No cities found.</Text>
              ) : (
                <ScrollView style={{ maxHeight: '70%' }}>
                  {filteredCities.map(opt => (
                    <TouchableOpacity
                      key={opt.id}
                      style={modalStyles.row}
                      onPress={() => {
                        setDestination(opt.label);
                        setCityPickerOpen(false);
                      }}
                    >
                      <Text style={modalStyles.rowText}>{opt.label}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
              
            </View>
          </View>
        </Modal>
        
      </View>

    );
  };

const createStyles = (theme: any, isDarkMode: boolean) => StyleSheet.create({
  homeContainer: {
    flex: 1,
    padding: 16,
    backgroundColor: theme.background,
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'relative',
    height: 60,
  },
  title: {
    marginRight: 50,
    textAlign: 'center',
    fontSize: 28,
    fontFamily: 'Montserrat-Bold',
    color: theme.text,
  },
  subTitle:{
    fontFamily: 'Montserrat-SemiBold', 
    fontSize: 18, 
    marginBottom: 5,
    color: theme.text,
  },
  sectionLabel: {
    fontFamily: 'Montserrat-SemiBold',
    fontSize: 18,
    marginBottom: 5,
    color: theme.text,
  },
  filterContainer: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
    marginBottom: 10,
  },
  pill: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 10,
    borderColor: Colours.accent,
    paddingVertical: 6,
    paddingHorizontal: 16,
  },
  pillText: {
    fontFamily: 'Montserrat-Regular',
    fontSize: 16,
    textAlign: 'center',
    color: Colours.accent,
  },
  pillSelected: {
    backgroundColor: Colours.accent,
    borderColor: Colours.accent,
  },
  pillSelectedText: {
    color: '#fff',
  },
  scrollContainer: {
    paddingBottom: 60, 
  },
  container: {
    justifyContent: 'space-between',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  itineraryContainer: {
    marginTop: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 8,
    backgroundColor: theme.card,
  },
  itineraryText: {
    fontSize: 16,
    marginBottom: 12,
    color: theme.text,
    fontFamily: 'Montserrat-Regular',
  },
  generateButton: {
    marginTop: 30,
    marginBottom: 20,
  },
  generateButtonDisabled: {
    opacity: 0.7,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: theme.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  loadingContent: {
    backgroundColor: theme.card,
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: '90%',
    shadowColor: theme.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 10,
  },
  loadingHeading: {
    fontFamily: 'Montserrat-ExtraBold',
    fontSize: 24,
    textAlign: 'center',
    color: Colours.accent,
    marginBottom: 10,
  },
  loadingText: {
    fontFamily: 'Montserrat-SemiBold',
    fontSize: 18,
    textAlign: 'center',
    marginBottom: 5,
    color: theme.text,
  },
  loadingGif: {
    width: 200,
    height: 200,
    marginVertical: 20,
  },
  loadingSubtext: {
    fontFamily: 'Montserrat-SemiBoldItalic',
    fontSize: 15,
    textAlign: 'center',
    color: theme.textSecondary,
    marginTop: 20,
    marginBottom: 20,
  },
  cancelButton: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: Colours.accent,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 24,
    marginTop: 10,
  },
  cancelButtonText: {
    fontFamily: 'Montserrat-SemiBold',
    fontSize: 16,
    color: Colours.accent,
    textAlign: 'center',
  },
  tripDatesPreview: {
    backgroundColor: theme.card,
    padding: 12,
    borderRadius: 8,
    marginVertical: 8,
    borderLeftWidth: 3,
    borderLeftColor: Colours.accent,
},
tripDatesText: {
  fontFamily: 'Montserrat-SemiBold',
  fontSize: 16,
  color: theme.text,
},
tripDatesSubtext: {
  fontFamily: 'Montserrat-Regular',
  fontSize: 14,
  color: theme.textSecondary,
  marginTop: 2,
},
});

const createModalStyles = (theme: any, isDarkMode: boolean) => StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: theme.card,
    padding: 16,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: '60%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontFamily: 'Montserrat-Bold',
    fontSize: 18,
    color: theme.text,
  },
  
  close: {
    fontFamily: 'Montserrat-Medium',
    fontSize: 16,
    color: Colours.accent,
  },
  row: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  rowText: {
    fontFamily: 'Montserrat-Regular',
    fontSize: 16,
    color: theme.text,
  },
  error: {
    color: '#c00',
    fontFamily: 'Montserrat-Medium',
  },
  empty: {
    color: theme.textDisabled,
    fontStyle: 'italic',
  },
  search: {
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
    backgroundColor: theme.card,
    color: theme.text,
    fontFamily: 'Montserrat-Regular',
    fontSize: 16,
  },
});

export default GenerateTrip;