import axios from 'axios';
import { OPENAI_API_KEY } from '@env';

export interface ItineraryDay {
  day: number;
  date?: string;
  title: string;
  activities: {
    morning: Activity[];
    afternoon: Activity[];
    evening: Activity[];
  };
}

export interface Activity {
  time: string;
  title: string;
  description: string;
  location?: string;
  estimatedCost?: string;
  transportTip?: string;
}

export interface Accommodation {
  name: string;
  address: string;
  price: string;
  imageUrl?: string;
  coordinates?: {
    lat: number;
    lng: number;
  };
  rating?: number;
  description: string;
}

export interface FlightOption {
  airline: string;
  departure: string;
  arrival: string;
  price: string;
  duration: string;
  bookingUrl?: string;
}

export interface StructuredItinerary {
  departureLocation: string;
  destination: string;
  duration: string;
  budget: string;
  interests: string[];
  flights: FlightOption[];
  accommodations: Accommodation[];
  dailyPlan: ItineraryDay[];
  totalEstimatedCost: string;
  tips: string[];
}

function generateTokenEfficientPrompt(
  departureLocation: string,
  destination: string,
  duration: string | null,
  interests: string[],
  budget: string
): string {
  
  const budgetDetails = {
    'Budget': 'hostels (£20-40), street food/markets (£8-15), free museums, walking tours, public transport',
    'Mid-range': 'boutique hotels/B&Bs (£80-150), local restaurants (£25-45), mix of free/paid attractions (£15-30), some taxis', 
    'Luxury': 'premium/5-star hotels (£200+), fine dining (£50-100+), private tours (£80-200), convenience transport, exclusive experiences'
  };

  const interestFocus = interests.map(interest => {
    const details = {
      'Culture & History': 'museums, historical landmarks, heritage sites, cultural districts, local traditions',
      'Food & Drink': 'signature dishes, food markets, cooking classes, wine/beer tastings, street food tours',
      'Nature & Outdoors': 'parks, gardens, hiking trails, scenic viewpoints, outdoor activities, nature reserves',
      'Art & Architecture': 'galleries, iconic buildings, street art districts, design museums, architectural tours',
      'Nightlife & Entertainment': 'rooftop bars, live music venues, theater shows, night markets, local nightlife districts',
      'Shopping': 'local markets, boutique districts, artisan workshops, unique souvenirs, vintage stores',
      'Adventure Sports': 'extreme activities, adventure sports, adrenaline experiences, guided outdoor adventures',
      'Religious & Spiritual': 'temples, churches, spiritual sites, meditation centers, pilgrimage routes',
      'Photography': 'Instagram-worthy spots, golden hour locations, panoramic viewpoints, unique architecture',
      'Local Experiences': 'neighborhood tours, local family visits, community experiences, hidden gems'
    };
    return details[interest as keyof typeof details] || interest;
  }).join(', ');

  return `You are an expert solo travel planner. Create a comprehensive ${duration} itinerary from ${departureLocation} to ${destination} with ${budget} budget.

FOCUS AREAS: ${interestFocus}
BUDGET STYLE: ${budgetDetails[budget as keyof typeof budgetDetails]}

Respond with detailed JSON (no markdown):

{
  "destination": "${destination}",
  "duration": "${duration}",
  "budget": "${budget}",
  "interests": ${JSON.stringify(interests)},
  "flights": [
    {
      "airline": "Pick from real airlines that actually operate between ${departureLocation} and ${destination} (use IATA-recognized carriers only, e.g., American Airlines, Lufthansa, British Airways).",
      "departure": "Exact route from ${departureLocation} airport code to ${destination} airport code.",
      "arrival": "${destination} Main Airport - include airport code",
      "price": "... realistic range ...",
      "duration": "Realistic flight time including connections",
      "bookingUrl": "https://www.skyscanner.com"
    }
  ],
  "accommodations": [
    {
      "name": "Choose real hotels, hostels, or Airbnb-style accommodations located in ${destination}. Prefer highly rated properties from Booking.com/Tripadvisor.",
      "address": "Exact address in best area for solo travelers",
      "price": "... realistic range ...",
      "rating": "From 1.0 to 5.0",
      "description": "Describe why this accommodation is suited for solo travelers. Keep concise."
    }
  ],
  "dailyPlan": [
    {
      "day": 1,
      "title": "Arrival & Neighborhood Discovery",
      "activities": {
        "morning": [
          {
            "time": "10:30",
            "title": "Airport Transfer & Hotel Check-in",
            "description": "Detailed transport instructions, what to expect at airport, check-in process, first impressions tips",
            "location": "Airport to accommodation",
            "estimatedCost": "${budget === 'Budget' ? '£15-25' : budget === 'Mid-range' ? '£25-40' : '£40-80'}",
            "transportTip": "Specific transport method: train line, bus number, taxi estimate, walking directions"
          }
        ],
        "afternoon": [
          {
            "time": "14:30",
            "title": "Neighborhood Orientation Walk",
            "description": "Comprehensive area exploration: key landmarks to find, essential services (pharmacy, ATM, grocery), local vibe assessment, safety overview",
            "location": "Area surrounding accommodation",
            "estimatedCost": "Free",
            "transportTip": "Walking route suggestions, areas to avoid, local navigation tips"
          },
          {
            "time": "16:00",
            "title": "First Cultural Immersion",
            "description": "Specific attraction based on interests: museum visit, historical site, local market, gallery - with detailed why it's perfect for first day",
            "location": "Specific named location relevant to interests",
            "estimatedCost": "${budget === 'Budget' ? '£8-15' : budget === 'Mid-range' ? '£15-25' : '£25-45'}",
            "transportTip": "How to get there, what to expect, timing recommendations"
          }
        ],
        "evening": [
          {
            "time": "19:30",
            "title": "Welcome Dinner Experience",
            "description": "Detailed restaurant recommendation: specific cuisine type, signature dishes to try, atmosphere description, solo dining tips",
            "location": "Named restaurant or specific dining district",
            "estimatedCost": "${budget === 'Budget' ? '£20-30' : budget === 'Mid-range' ? '£35-55' : '£60-100'}",
            "transportTip": "Best route from afternoon location, reservation needs, local dining customs"
          }
        ]
      }
    }
  ],
  "totalEstimatedCost": "${budget === 'Budget' ? '£400-700' : budget === 'Mid-range' ? '£800-1300' : '£1500-2500'}",
  "tips": [
    "Specific safety tip relevant to ${destination} for solo travelers",
    "Cultural etiquette essential for this destination", 
    "Transportation hack specific to ${destination}",
    "Best apps/resources for ${destination}",
    "Emergency numbers and key phrases in local language"
  ]
}

CRITICAL: Include ALL days for complete ${duration}. Each activity needs comprehensive details. Be specific about locations, realistic about costs, include solo travel safety considerations.`;
}

export async function generateItinerary(
  departureLocation: string,
  destination: string, 
  duration: string | null, 
  interests: string[], 
  budget: string
): Promise<string> {
  
  const prompt = generateTokenEfficientPrompt(departureLocation,destination, duration, interests, budget);

  try {
    const response = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: 'gpt-3.5-turbo',
        messages: [
          { 
            role: 'system', 
            content: 'You are a professional solo travel expert with 15+ years experience. Provide detailed, comprehensive itineraries. Be specific about locations, costs, transport, and solo travel safety. Include rich descriptions that help travelers visualize experiences. Never truncate or use "..." - provide complete responses.' 
          },
          { 
            role: 'user', 
            content: prompt 
          }
        ],
        temperature: 0.7, 
        max_tokens: 4000, 
      },
      {
        headers: {
          Authorization: `Bearer ${OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        timeout: 60000,
      }
    );

    const content = response.data?.choices?.[0]?.message?.content;
    
    if (!content) {
      throw new Error('No content received from OpenAI');
    }

    // Enhanced debugging and validation
    console.log('Raw OpenAI Response Length:', content.length);
    console.log('First 200 chars:', content.substring(0, 200));
    console.log('Last 200 chars:', content.substring(content.length - 200));
    
    let cleanedContent = content.trim();
    
    // Remove markdown if present
    cleanedContent = cleanedContent.replace(/```json\n?/g, '').replace(/```\n?/g, '');
    
    // Extract JSON boundaries
    const jsonStart = cleanedContent.indexOf('{');
    const jsonEnd = cleanedContent.lastIndexOf('}');
    
    if (jsonStart === -1 || jsonEnd === -1) {
      console.error('No valid JSON boundaries found');
      console.log('Content:', cleanedContent);
      const fallbackItinerary = createSimpleFallback(departureLocation,destination, duration, budget, interests);
      return JSON.stringify(fallbackItinerary, null, 2);
    }
    
    cleanedContent = cleanedContent.substring(jsonStart, jsonEnd + 1);
    console.log('Extracted JSON length:', cleanedContent.length);

    // Validate JSON structure
    try {
      const parsedItinerary = JSON.parse(cleanedContent) as StructuredItinerary;
      
      // More detailed validation
      if (!parsedItinerary.destination) {
        console.error('Missing destination field');
        throw new Error('Missing destination');
      }
      
      if (!parsedItinerary.dailyPlan || !Array.isArray(parsedItinerary.dailyPlan)) {
        console.error('Missing or invalid dailyPlan field');
        throw new Error('Invalid dailyPlan');
      }
      
      if (parsedItinerary.dailyPlan.length === 0) {
        console.error('Empty dailyPlan array');
        throw new Error('Empty dailyPlan');
      }
      
      console.log(`Generated complete itinerary with ${parsedItinerary.dailyPlan.length} days`);
      return cleanedContent;
      
    } catch (parseError) {
      console.error('JSON Parse Error:', parseError);
      console.log('Problematic JSON:', cleanedContent.substring(0, 500));
      const fallbackItinerary = createSimpleFallback(departureLocation,destination, duration, budget, interests);
      return JSON.stringify(fallbackItinerary, null, 2);
    }
    
  } catch (err: any) {
    console.error('OpenAI API error:', err.response?.data || err.message);
    
    if (err.response?.status === 429) {
      const fallback = createSimpleFallback(departureLocation,destination, duration, budget, interests);
      fallback.tips.unshift('Rate limit reached. Please try again in a moment.');
      return JSON.stringify(fallback, null, 2);
    }
    
    const errorItinerary = createSimpleFallback(departureLocation, destination, duration, budget, interests);
    errorItinerary.tips.unshift('Failed to generate itinerary. Please try again.');
    return JSON.stringify(errorItinerary, null, 2);
  }
}

// Simple fallback generator
function createSimpleFallback(
  departureLocation: string,
  destination: string,
  duration: string | null,
  budget: string,
  interests: string[]
): StructuredItinerary {
  const budgetRanges = {
    'Budget': '£300-500',
    'Mid-range': '£600-900',
    'Luxury': '£1200+'
  };

  return {
    departureLocation,
    destination,
    duration: duration || 'Multi-day trip',
    budget,
    interests,
    flights: [{
      airline: 'Major Airline',
      departure: 'London LHR - 09:00',
      arrival: `${destination} - 14:00`,
      price: budget === 'Budget' ? '£150-250' : budget === 'Mid-range' ? '£300-500' : '£500+',
      duration: '3-8h',
      bookingUrl: 'https://www.skyscanner.net'
    }],
    accommodations: [{
      name: budget === 'Budget' ? 'Central Hostel' : budget === 'Mid-range' ? 'City Hotel' : 'Luxury Resort',
      address: `${destination} City Center`,
      price: budget === 'Budget' ? '£25-50/night' : budget === 'Mid-range' ? '£80-120/night' : '£200+/night',
      description: `Well-located ${budget.toLowerCase()} accommodation for solo travelers`,
      rating: budget === 'Budget' ? 4.0 : budget === 'Mid-range' ? 4.3 : 4.7
    }],
    dailyPlan: [{
      day: 1,
      title: 'Arrival & Exploration',
      activities: {
        morning: [{
          time: '10:00',
          title: 'Arrival & Check-in',
          description: 'Arrive and get settled',
          estimatedCost: 'Included'
        }],
        afternoon: [{
          time: '14:00',
          title: 'City Center Tour',
          description: 'Explore main attractions',
          estimatedCost: budget === 'Budget' ? '£15' : budget === 'Mid-range' ? '£25' : '£40'
        }],
        evening: [{
          time: '19:00',
          title: 'Local Dining',
          description: 'Experience local cuisine',
          estimatedCost: budget === 'Budget' ? '£20' : budget === 'Mid-range' ? '£35' : '£60'
        }]
      }
    }],
    totalEstimatedCost: budgetRanges[budget as keyof typeof budgetRanges] || '£600-900',
    tips: [
      `Research ${destination} public transport options`,
      'Keep emergency contacts accessible',
      'Download offline maps before traveling',
      'Inform bank of travel plans'
    ]
  };
}

// Helper function to parse itinerary for components
export function parseItinerary(itineraryJson: string): StructuredItinerary | null {
  try {
    const parsed = JSON.parse(itineraryJson) as StructuredItinerary;
    return parsed;
  } catch (error) {
    console.error('Error parsing itinerary JSON:', error);
    return null;
  }
}