import { LocationData, Quest } from './questService';

interface OpenAIQuestResponse {
  quests: {
    title: string;
    description: string;
    points: number;
    difficulty: 'easy' | 'medium' | 'hard';
    category: string;
  }[];
}

interface GenerateQuestsParams {
  locationData: LocationData;
  completedQuestTitles?: string[];
  activeQuestTitles?: string[];
  maxQuests?: number;
}

class OpenAIQuestService {
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(baseUrl: string, apiKey: string) {
    this.baseUrl = baseUrl;
    this.apiKey = apiKey;
  }

  /**
   * Generate location-specific quests using OpenAI
   */
  async generateQuests({
    locationData,
    completedQuestTitles = [],
    activeQuestTitles = [],
    maxQuests = 6
  }: GenerateQuestsParams): Promise<{ success: boolean; data?: Quest[]; error?: string }> {
    try {
      const prompt = this.buildPrompt(locationData, completedQuestTitles, activeQuestTitles, maxQuests);
      
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini', 
          messages: [
            {
              role: 'system',
              content: 'You are a travel quest generator that creates engaging, culturally authentic, and safe travel challenges for tourists. Always respond with valid JSON only.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: 0.8,
          max_tokens: 1500,
          response_format: { type: 'json_object' }
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('OpenAI API error:', response.status, errorText);
        return {
          success: false,
          error: `OpenAI API error: ${response.status} ${response.statusText}`
        };
      }

      const result = await response.json();
      const content = result.choices?.[0]?.message?.content;
      
      if (!content) {
        return {
          success: false,
          error: 'No content received from OpenAI'
        };
      }

      const parsedResponse: OpenAIQuestResponse = JSON.parse(content);
      
      if (!parsedResponse.quests || !Array.isArray(parsedResponse.quests)) {
        return {
          success: false,
          error: 'Invalid response format from OpenAI'
        };
      }

      const quests: Quest[] = parsedResponse.quests.map((quest, index) => ({
        id: this.generateQuestId(locationData, quest.title, index),
        title: quest.title,
        description: quest.description,
        points: quest.points,
        difficulty: quest.difficulty,
        category: quest.category,
        color: this.getQuestColor(index)
      }));

      console.log(`Generated ${quests.length} quests for ${locationData.country?.name || 'Unknown Location'}`);
      
      return {
        success: true,
        data: quests
      };

    } catch (error) {
      console.error('Error generating quests:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  }


  private buildPrompt(
    locationData: LocationData,
    completedQuestTitles: string[],
    activeQuestTitles: string[],
    maxQuests: number
  ): string {
    const countryName = locationData.country?.name || 'the current location';

    const excludedQuests = [...completedQuestTitles, ...activeQuestTitles];
    const exclusionText = excludedQuests.length > 0 
      ? `\n\nIMPORTANT: Avoid generating quests similar to these already completed/active ones: ${excludedQuests.join(', ')}`
      : '';

    return `Generate ${maxQuests} unique, engaging travel quests specifically for ${countryName}. Each quest should be:

1. **Culturally Authentic**: Based on real local customs, foods, landmarks, or experiences unique to this location
2. **Accessible**: Doable by most tourists with reasonable effort and budget
3. **Safe**: No dangerous, illegal, or inappropriate activities
4. **Specific**: Include actual local elements (food names, landmark names, cultural practices)
5. **Varied**: Mix of different difficulty levels and experience types

Categories to consider: Food, Culture, Adventure, Language, Social, Art, History, Nature, Entertainment, Shopping, Architecture, Festivals

Point Guidelines:
- Easy (80-120 points): Simple activities, trying food, basic sightseeing
- Medium (130-180 points): Moderate challenges, cultural interactions, learning experiences  
- Hard (190-250 points): Complex challenges, multi-step activities, significant cultural immersion

Ensure a good distribution: ~50% easy, ~30% medium, ~20% hard quests.${exclusionText}

Respond with valid JSON in this exact format:
{
  "quests": [
    {
      "title": "Quest Title (max 25 characters)",
      "description": "Detailed, engaging description with specific local elements (max 120 characters)",
      "points": 100,
      "difficulty": "easy",
      "category": "Food"
    }
  ]
}`;
  }

  /**
   * Generate a unique quest ID based on location and quest details
   */
  private generateQuestId(locationData: LocationData, title: string, index: number): string {
    const countryCode = locationData.country?.code?.toLowerCase() || 'loc';
    const titleSlug = title.toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, '-')
      .substring(0, 15);
    
    const timestamp = Date.now().toString().slice(-6); // Last 6 digits for uniqueness
    
    return `${countryCode}-ai-${titleSlug}-${index}-${timestamp}`;
  }

  /**
   * Get a color for the quest based on index
   */
  private getQuestColor(index: number): string {
    const colors = [
      '#FF6B6B', // Red
      '#4ECDC4', // Teal  
      '#45B7D1', // Blue
      '#F39C12', // Orange
      '#9B59B6', // Purple
      '#E74C3C', // Dark Red
      '#2ECC71', // Green
      '#F1C40F', // Yellow
      '#E67E22', // Dark Orange
      '#8E44AD'  // Dark Purple
    ];
    
    return colors[index % colors.length];
  }
}

// Fallback quests in case OpenAI is unavailable
export const fallbackQuests: Quest[] = [
  {
    id: 'fallback-1',
    title: 'Learn Local Greetings',
    description: 'Learn to say hello, please, and thank you in the local language',
    points: 80,
    difficulty: 'easy',
    category: 'Language',
    color: '#FF6B6B'
  },
  {
    id: 'fallback-2',
    title: 'Try Local Cuisine',
    description: 'Try a traditional dish that is native to your current location',
    points: 120,
    difficulty: 'easy',
    category: 'Food',
    color: '#4ECDC4'
  },
  {
    id: 'fallback-3',
    title: 'Cultural Landmark Visit',
    description: 'Visit a significant cultural or historical landmark and learn its story',
    points: 140,
    difficulty: 'medium',
    category: 'Culture',
    color: '#45B7D1'
  },
  {
    id: 'fallback-4',
    title: 'Local Transport Challenge',
    description: 'Navigate the local public transportation system to reach a destination',
    points: 130,
    difficulty: 'medium',
    category: 'Adventure',
    color: '#F39C12'
  },
  {
    id: 'fallback-5',
    title: 'Make Local Connection',
    description: 'Strike up a conversation with a local person and learn about their culture',
    points: 200,
    difficulty: 'hard',
    category: 'Social',
    color: '#9B59B6'
  },
  {
    id: 'fallback-6',
    title: 'Street Art Discovery',
    description: 'Find and photograph 3 pieces of interesting local street art or murals',
    points: 110,
    difficulty: 'easy',
    category: 'Art',
    color: '#E74C3C'
  }
];

export default OpenAIQuestService;