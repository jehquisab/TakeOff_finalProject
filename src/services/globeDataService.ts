import axios from 'axios';
import { OPENAI_API_KEY } from "@env";

export interface TravelData {
    description: string;
    bestTimeToVisit: string;
    averageCost: string;
    topAttractions: string[];
    confidence: 'high' | 'medium' | 'low';
}

export interface EnhancedCityData {
    name: string;
    country: string;
    description: string;
    bestTimeToVisit: string;
    averageCost: string;
    topAttractions: string[];
    dataSource: string;
}

export async function getTravelData(
    cityName: string, 
    countryName: string
): Promise<TravelData> {
  
  const prompt = `You are a travel expert. Provide specific travel information for ${cityName}, ${countryName}.

    Respond with ONLY a valid JSON object in this exact format:

    {
        "description": "1 short sentence (max 20 words) that gives an interesting summary of the city",
        "bestTimeToVisit": "Best months",
        "averageCost": "Average daily cost per day converted to GBP",
        "topAttractions": [
            "Actual Attraction Name 1",
            "Actual Attraction Name 2", 
            "Actual Attraction Name 3",
            "Actual Attraction Name 4",
            "Actual Attraction Name 5"
        ],
        "confidence": "confidence"
    }

    Requirements:
    - description: One short sentence (max 20 words) that captures the essence of the city and makes it appealing.
    - bestTimeToVisit: Include specific month names 
    - averageCost: 2025 daily budget for solo travelers in GBP. Must display it as a range with the pound sign before the amounts
    - topAttractions: Use real attraction names, not generic descriptions
    - confidence: high/medium/low based on data reliability`;

  try {
    console.log(`Getting AI travel data for ${cityName}...`);
    
    const schema = {
        type: "object",
        additionalProperties: false,
        properties: {
            description: {
                type: "string"
            },
            bestTimeToVisit: { 
                type: "string" 
            },
            averageCost:     { 
                type: "string" 
            },
            topAttractions:  { 
                type: "array", 
                items: { 
                type: "string" 
                }, 
                minItems: 5, 
                maxItems: 5 
            },
            confidence: { 
                type: "string", 
                enum: ["high","medium","low"] 
            }
            },
            required: ["description","bestTimeToVisit","averageCost","topAttractions","confidence"]
};

const res = await axios.post(
  'https://api.openai.com/v1/responses',
  {
    model: 'gpt-4.1',
   
    input: [
      { 
        role: 'system', 
        content: [{ 
          type: 'input_text', 
          text: 'You are a professional travel advisor. Output JSON only.' 
        }] },
      { 
        role: 'user',   
        content: [{ 
          type: 'input_text', text: prompt 
        }] }
    ],
    temperature: 0.1,
    max_output_tokens: 800,
      text: { 
        format: {
          type: "json_schema", 
          name: "TravelData",
          schema: schema, 
          strict: true
        }
    }
      
  },
  { 
    headers: { 
      Authorization: `Bearer ${OPENAI_API_KEY}`, 
      'Content-Type': 'application/json' 
    }, 
    timeout: 100000 }
);

  let content: string | null = null;

    if (res.data?.output_text) 
      {
        content = res.data.output_text;
        console.log("content: " ,content);
      } 

    else if (Array.isArray(res.data?.output)) 
      {
        const blocks = res.data.output[0]?.content ?? [];
        const textBlock = blocks.find((b: any) => b.type === "output_text");
        console.log("blocks: ",blocks,"textBlock: ", textBlock)
      if (textBlock) 
        {
        content = textBlock.text;
        }
    }

    if (!content) {
      throw new Error('No content received from OpenAI');
    }

    // Parse the JSON response
    try {
      const travelData = JSON.parse(content) as TravelData;
     
      if (!travelData.bestTimeToVisit || !travelData.averageCost || !travelData.topAttractions) {
        throw new Error('Invalid travel data structure received');
      }
      
      console.log(`Generated travel data for ${cityName}`);
      return travelData;
      
    } catch (parseError) {
      console.error('Failed to parse OpenAI travel response:', parseError);
      console.log('Raw response:', content);
      
      // Return fallback data
      return getFallbackTravelData(cityName, countryName);
    }
    
  } catch (err: any) {
    console.error('OpenAI travel data error:', err.response?.data || err.message);
    
    // Return fallback data on any error
    return getFallbackTravelData(cityName, countryName);
  }
}

export async function getCityDescription(cityName: string, countryName: string): Promise<string> {
  try {
    const travelData = await getTravelData(cityName, countryName);
    return travelData.description;
  } catch (error) {
    console.error(`Error getting best time for ${cityName}:`, error);
    return getFallbackTravelData(cityName, countryName).description;
  }
}

export async function getBestTimeToVisit(cityName: string, countryName: string): Promise<string> {
  try {
    const travelData = await getTravelData(cityName, countryName);
    return travelData.bestTimeToVisit;
  } catch (error) {
    console.error(`Error getting best time for ${cityName}:`, error);
    return getFallbackTravelData(cityName, countryName).bestTimeToVisit;
  }
}

export async function getAverageCost(cityName: string, countryName: string): Promise<string> {
  try {
    const travelData = await getTravelData(cityName, countryName);
    return travelData.averageCost;
  } catch (error) {
    console.error(`Error getting cost for ${cityName}:`, error);
    return getFallbackTravelData(cityName, countryName).averageCost;
  }
}

export async function getTopAttractions(cityName: string, countryName: string): Promise<string[]> {
  try {
    const travelData = await getTravelData(cityName, countryName);
    return travelData.topAttractions;
  } catch (error) {
    console.error(`Error getting attractions for ${cityName}:`, error);
    return getFallbackTravelData(cityName, countryName).topAttractions;
  }
}

export async function getEnhancedDestinationData(
  cityName: string, 
  countryName: string
): Promise<EnhancedCityData> {
  
  try {
    console.log(`Getting complete travel data for ${cityName}...`);
    
    const travelData = await getTravelData(cityName, countryName);
    
    const enhancedData: EnhancedCityData = {
      name: cityName,
      country: countryName,
      description: travelData.description,
      bestTimeToVisit: travelData.bestTimeToVisit,
      averageCost: travelData.averageCost,
      topAttractions: travelData.topAttractions,
      dataSource: `OpenAI GPT (${travelData.confidence} confidence)`
    };
    
    console.log(`Enhanced ${cityName} successfully`);
    return enhancedData;
    
  } catch (error) {
    console.error(`Error enhancing ${cityName}:`, error);
    
    // Return fallback data
    return {
      name: cityName,
      country: countryName,
      description: getFallbackTravelData(cityName, countryName).description,
      bestTimeToVisit: getFallbackTravelData(cityName, countryName).bestTimeToVisit,
      averageCost: getFallbackTravelData(cityName, countryName).averageCost,
      topAttractions: getFallbackTravelData(cityName, countryName).topAttractions,
      dataSource: 'Fallback data'
    };
  }
}

export function getFallbackTravelData(cityName: string, countryName: string): TravelData {
  return {
    description: `Discover the highlights of ${cityName}, a unique destination worth exploring.`,
    bestTimeToVisit: "January - December",
    averageCost: "$50-100 USD per day",
    topAttractions: [
      `${cityName} Historic Center`,
      `${cityName} Main Museum`,
      `${cityName} Central Cathedral`,
      `${cityName} Public Gardens`,
      `${cityName} Cultural Quarter`,
    ],
    confidence: "low",
  };
}