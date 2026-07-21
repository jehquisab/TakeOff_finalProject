import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ImageSourcePropType } from 'react-native';
import { SafetyInfo } from '../services/fetchSafetyInfo';



export interface CommunityMessage {
  id: string;
  communityId: string;
  senderId: string;
  senderName: string;
  content: string;
  type: 'text' | 'image' | 'itinerary_share';
  metadata?: {
    itineraryId?: string;
    imageUrl?: string;
  };
  createdAt: any;
  isEdited?: boolean;
}

export interface TripDates {
  startDate: string;  // ISO date string (YYYY-MM-DD)
  endDate: string;    // ISO date string (YYYY-MM-DD)
  duration: number;   // number of nights
}

export type Itinerary = {
  id: string;
  owner: string;
  destination: string;
  duration: string;
  interests: string[];
  budget: string;
  content: string; // JSON string of StructuredItinerary
  createdAt: any;
  tripDates?: TripDates;  // When user actually plans to travel
  tripType?: 'weekend' | 'week' | 'specific';
};

export type ItineraryDraft = {
  id: string;
  departureLocation: string;
  destination: string;
  duration: string;
  interests: string[];
  budget: string;
  content: string;
  tripDates?: TripDates;  // When user actually plans to travel
  tripType: 'weekend' | 'week' | 'specific';
};

export const generateFutureDates = (durationType: string): TripDates => {
  const today = new Date();
  
  switch (durationType) {
    case 'weekend': {
      // Find next weekend (Friday to Sunday)
      const daysUntilFriday = (5 - today.getDay() + 7) % 7 || 7;
      const startDate = new Date(today);
      startDate.setDate(today.getDate() + daysUntilFriday);
      
      const endDate = new Date(startDate);
      endDate.setDate(startDate.getDate() + 2); // Sunday
      
      return {
        startDate: startDate.toISOString().split('T')[0],
        endDate: endDate.toISOString().split('T')[0],
        duration: 2
      };
    }
    
    case 'week': {
      // Start next Monday, 7 nights
      const daysUntilMonday = (1 - today.getDay() + 7) % 7 || 7;
      const startDate = new Date(today);
      startDate.setDate(today.getDate() + daysUntilMonday);
      
      const endDate = new Date(startDate);
      endDate.setDate(startDate.getDate() + 7);
      
      return {
        startDate: startDate.toISOString().split('T')[0],
        endDate: endDate.toISOString().split('T')[0],
        duration: 7
      };
    }
    
    default:
      // Fallback to next weekend
      return generateFutureDates('weekend');
  }
};

export type RootStackParamList = {
  Landing: undefined;
  Login: undefined;
  Signup: undefined;
  Main: undefined;
}

export type PlanStackParamList = {
  TripsOverview: undefined;
  GenerateTrip: undefined;
  TripDetails: 
    | {
      mode: 'draft'; 
      draft: ItineraryDraft}
    | {
      mode: 'saved'; 
      tripId: string;
      savedTrip?: Itinerary;
    };
  LoadingScreen: {
    departureLocation: string;
    destination:string;
    durationDescription: string;
    budget: string;
    interests: string [];
    tripDates?: TripDates;
  };
  
};

export type LandingPageNavigationProp = 
{
  navigation: NativeStackNavigationProp<RootStackParamList,
  'Landing'>;
};

export type BulletItemProps = {
  emoji: string;
  text: string | React.ReactNode; 
};


export type Country = { 
  name: { common: string }, 
  cca2?: string, 
  latlng?: [number, number];
};

export type Result = {
  id: string;
  label: string;           // "London, United Kingdom" or "Morocco"
  kind: 'city' | 'country';
  countryCode?: string;    // ISO2 (for flag)
};

export type SearchResult = {
  id: string;
  label: string;
  kind: 'city' | 'country';
  imageUrl?: ImageSourcePropType;
  safetyInfo?: SafetyInfo;
  countryCode: string;
  lat: number;
  lng: number;
  savedAt: string;
};

export type RangeSelectHandler = (
  start: string,
  end: string,
  allDates: string[] // every YYYY-MM-DD in the range
) => void;

export type TripCalendarProps = {
  onRangeSelect?: RangeSelectHandler;
};
