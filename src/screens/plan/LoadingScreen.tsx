import React, { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { Images } from '../../../assets';
import Colours from '../../constants/colours';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ItineraryDraft, PlanStackParamList } from '../../types/types';
import { generateItinerary } from '../../services/itineraryService';
import FastImage from '@d11/react-native-fast-image';
import { useTheme } from '../../contexts/themeContext';

type Props = NativeStackScreenProps<PlanStackParamList, 'LoadingScreen'>;

const LoadingScreen: React.FC<Props> = ({ route, navigation }) => {
  const { theme, isDarkMode } = useTheme();  
 
  const { 
    departureLocation, 
    destination, 
    durationDescription, 
    budget, 
    interests, 
    tripDates 
  } = route.params;

  useEffect(() => {
    const generateDraftItinerary = async () => {
      try {
        console.log('Starting itinerary generation...');
        console.log('Trip dates received:', tripDates);
        
        // Generate the itinerary
        const generatedContent = await generateItinerary(
          departureLocation,
          destination,
          durationDescription,
          interests,
          budget
        );

        console.log('Itinerary generated successfully');

        // Determine trip type based on how dates were selected
        let tripType: 'weekend' | 'week' | 'specific' = 'specific';
        if (durationDescription?.includes('weekend')) tripType = 'weekend';
        else if (durationDescription?.includes('week')) tripType = 'week';

        
        const draft: ItineraryDraft = {
          id: '', // Will be set when saved
          departureLocation,
          destination,
          duration: durationDescription,
          budget,
          interests,
          content: generatedContent,
          tripDates: tripDates || undefined,  
          tripType: tripType,                 
        };

        // Navigate to TripDetails with the generated content
        navigation.replace('TripDetails', { 
          mode: 'draft', 
          draft 
        });

      } catch (error) {
        console.error('Error in generateAndSaveItinerary:', error);
        
        // Navigate back to GenerateTrip with error
        navigation.goBack();
      }
    };

    generateDraftItinerary();
  }, [departureLocation, destination, durationDescription, budget, interests, tripDates, navigation]);

  const styles = useMemo(() => createStyles(theme, isDarkMode), [theme, isDarkMode]);

  return (
    <View style={styles.container}>
      <View style={styles.contentContainer}>
        <Text style={styles.headingStyle}> 
          EXCITING NEWS INCOMING{'\n'}
        </Text>
        <Text style={styles.textStyle}> 
          One sec!{'\n'}{'\n'} Generating your dream vacay with OpenAI 🎉
        </Text>
        
        <ActivityIndicator 
          size="large" 
          color={Colours.accent} 
          style={styles.spinner}
        />
        
        <FastImage 
          source={Images.GlobeGif}
          style={styles.gifStyle}
          resizeMode={FastImage.resizeMode.contain}
        />
       
        <Text style={styles.subtextStyle}> 
          Almost ready to TakeOff...
        </Text>
        
        {/* Show trip dates preview if available */}
        {tripDates && (
          <Text style={styles.tripInfoStyle}>
            {new Date(tripDates.startDate).toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'short'
            })} - {new Date(tripDates.endDate).toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'short',
              year: 'numeric'
            })} ({tripDates.duration} nights)
          </Text>
        )}
      </View>
    </View>
 );
};
export default LoadingScreen;

const createStyles = (theme: any, isDarkMode: boolean) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.overlay,
    justifyContent: 'center',
    alignItems: 'center',
  },
  contentContainer: {
    backgroundColor: theme.card,
    padding: 20,
    borderRadius: 20,
    alignItems: 'center',
    maxWidth: '90%',
  },
  headingStyle: {
    fontFamily: 'Montserrat-Bold',
    fontSize: 20,
    color: theme.primary,
    marginBottom: 10,
    textAlign: 'center',
  },
  textStyle: {
    fontFamily: 'Montserrat-Medium',
    fontSize: 16,
    color: theme.text,
    marginBottom: 20,
    textAlign: 'center',
  },
  subtextStyle: {
    fontFamily: 'Montserrat-Regular',
    fontSize: 14,
    color: theme.textSecondary,
    marginTop: 15,
    textAlign: 'center',
  },
  tripInfoStyle: {
    fontFamily: 'Montserrat-Medium',
    fontSize: 12,
    color: theme.accent,
    marginTop: 10,
    textAlign: 'center',
    backgroundColor: theme.background,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
  },
  spinner: {
    marginVertical: 20,
  },
  gifStyle: {
    width: 120,
    height: 120,
    marginVertical: 10,
  },
});