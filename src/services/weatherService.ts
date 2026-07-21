import axios from 'axios';
import { OPENWEATHER_KEY } from '@env';

const WEATHER_CONFIG = {
  BASE_URL: 'https://api.openweathermap.org/data/2.5',
  API_KEY:  OPENWEATHER_KEY,
};

export interface WeatherAlert {
  id: string;
  type: 'weather';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  location: string;
  timestamp: Date;
  expiresAt?: Date;
}

export interface WeatherSafetyData {
  temperature: number;
  humidity: number;
  visibility: number;
  weatherCondition: string;
  alerts: WeatherAlert[];
  safetyRecommendations: string[];
}

class WeatherService {
  async getWeatherSafetyData(lat: number, lon: number): Promise<WeatherSafetyData | null> {
    console.log('Weather Service: Starting API call...');
    try {
      // If no API key, return mock data
      if (!WEATHER_CONFIG.API_KEY) {
        return this.getMockWeatherData();
      }

      const apiUrl = `${WEATHER_CONFIG.BASE_URL}/weather`;

      const response = await axios.get(apiUrl, {
        params: {
          lat,
          lon,
          appid: WEATHER_CONFIG.API_KEY,
          units: 'metric'
        },
        timeout: 5000
      });

      return this.processWeatherData(response.data);
    } catch (error: any) {
      return this.getMockWeatherData();
    }
  }

  //Process real weather API response
  private processWeatherData(data: any): WeatherSafetyData {
    const alerts: WeatherAlert[] = [];
    const recommendations: string[] = [];

    // Generate safety alerts based on weather conditions
    if (data.main.temp > 35) {
      alerts.push({
        id: `heat_${Date.now()}`,
        type: 'weather',
        severity: 'high',
        title: 'Extreme Heat Warning',
        description: 'Temperature exceeds 35°C. Stay hydrated and avoid prolonged sun exposure.',
        location: data.name,
        timestamp: new Date(),
        expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000) // 8 hours
      });
      recommendations.push('Carry extra water and seek shade frequently');
    }

    if (data.main.humidity > 80) {
      recommendations.push('High humidity - pace yourself during outdoor activities');
    }

    if (data.visibility < 1000) {
      alerts.push({
        id: `visibility_${Date.now()}`,
        type: 'weather',
        severity: 'medium',
        title: 'Poor Visibility',
        description: 'Visibility is reduced. Exercise caution when walking or driving.',
        location: data.name,
        timestamp: new Date()
      });
    }

    return {
      temperature: data.main.temp,
      humidity: data.main.humidity,
      visibility: data.visibility,
      weatherCondition: data.weather[0].main,
      alerts,
      safetyRecommendations: recommendations
    };
  }

  private getMockWeatherData(): WeatherSafetyData {
    console.log('Using mock weather data (API fallback)');
    
    const scenarios = [
      {
        temperature: 22,
        humidity: 65,
        visibility: 10000,
        weatherCondition: 'Clear',
        alerts: [{
          id: 'uv_warning',
          type: 'weather' as const,
          severity: 'medium' as const,
          title: 'High UV Index',
          description: 'UV index is 7. Use sunscreen and wear protective clothing.',
          location: 'George Town, Grand Cayman',
          timestamp: new Date()
        }],
        safetyRecommendations: [
          'Apply SPF 30+ sunscreen',
          'Wear sunglasses and hat',
          'Stay hydrated',
        ]
      },
      {
        temperature: 18,
        humidity: 75,
        visibility: 8000,
        weatherCondition: 'Clouds',
        alerts: [{
          id: 'cloudy_weather',
          type: 'weather' as const,
          severity: 'low' as const,
          title: 'Overcast Conditions',
          description: 'Cloudy weather expected. Good conditions for outdoor activities.',
          location: 'London, UK',
          timestamp: new Date()
        }],
        safetyRecommendations: [
          'Perfect weather for sightseeing',
          'No sun protection needed',
          'Comfortable temperature for walking',
        ]
      },
       {
        temperature: 36,
        humidity: 80,
        visibility: 900,
        weatherCondition: 'Random',
        alerts: [{
          id: 'catastrophy',
          type: 'weather' as const,
          severity: 'low' as const,
          title: 'Random Conditions',
          description: 'Random weather expected. Random conditions for outdoor activities.',
          location: 'Randomville',
          timestamp: new Date()
        }],
        safetyRecommendations: [
          'Extremely dangerous and random conditions. NO SIGHTSEEING!',
        ]
      }
    ];

    return scenarios[Math.floor(Math.random() * scenarios.length)];
  }

}

export const weatherService = new WeatherService();
export default weatherService;