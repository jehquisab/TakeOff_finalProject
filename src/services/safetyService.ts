// // FIXED: safetyService.ts - Only fetches country-level data from gov.uk
// import AsyncStorage from '@react-native-async-storage/async-storage';

// export interface TravelAdvisory {
//   advisoryLevel: string;
//   advisoryColor: string;
//   riskLevel: string;
//   details: string;
//   lastUpdated: Date;
//   source: string;
// }

// export interface LocationSafety {
//   city: string;
//   country: string;
//   coordinates: {
//     latitude: number;
//     longitude: number;
//   };
//   travelAdvisory: TravelAdvisory;
//   emergencyNumbers: {
//     police: string;
//     ambulance: string;
//     fire: string;
//   };
//   safeZones?: Array<{
//     name: string;
//     type: 'embassy' | 'hospital' | 'police_station' | 'safe_zone';
//     coordinates: { latitude: number; longitude: number };
//     address: string;
//     phone?: string;
//   }>;
// }

// export interface SafetyAlert {
//   id: string;
//   title: string;
//   description: string;
//   type: 'travel_advisory' | 'crime' | 'weather' | 'health' | 'traffic' | 'security';
//   severity: 'low' | 'medium' | 'high' | 'critical';
//   location: string;
//   timestamp: Date;
//   actionRequired: boolean;
// }

// class EnhancedSafetyService {
//   private readonly CACHE_KEY = 'travel_advisory_cache';
//   private readonly CACHE_DURATION = 6 * 60 * 60 * 1000; // 6 hours

//   /**
//    * Get safety data for a location - only uses COUNTRY data from gov.uk
//    */
//   async getSafetyDataForLocation(city: string, country: string): Promise<LocationSafety | null> {
//     try {
//       console.log(`Fetching UK Government travel advisory for COUNTRY: ${country}`);
      
//       // Check cache first (by country, not city)
//       const cachedData = await this.getCachedAdvisory(country);
//       if (cachedData) {
//         console.log('Using cached country travel advisory');
//         return this.buildLocationSafety(city, country, cachedData);
//       }

//       // Only try to fetch country-level data
//       const travelAdvisory = await this.fetchCountryTravelAdvisory(country);
      
//       if (travelAdvisory) {
//         await this.cacheAdvisory(country, travelAdvisory);
//         return this.buildLocationSafety(city, country, travelAdvisory);
//       }

//       // Fallback to intelligent defaults
//       return this.getFallbackSafetyData(city, country);
      
//     } catch (error) {
//       console.error('Safety data fetch error:', error);
//       return this.getFallbackSafetyData(city, country);
//     }
//   }

//   /**
//    * Fetch travel advisory - COUNTRY LEVEL ONLY
//    */
//   private async fetchCountryTravelAdvisory(country: string): Promise<TravelAdvisory | null> {
//     try {
//       // Convert country name to gov.uk format
//       const countrySlug = this.formatCountryForGovAPI(country);
      
//       console.log(`Fetching gov.uk advisory for COUNTRY: ${countrySlug}`);
      
//       const controller = new AbortController();
//       const timeoutId = setTimeout(() => controller.abort(), 5000);
      
//       const response = await fetch(`https://www.gov.uk/api/travel-advice/${countrySlug}`, {
//         method: 'GET',
//         headers: {
//           'Accept': 'application/json',
//           'User-Agent': 'TakeOff-Travel-App/1.0',
//         },
//         signal: controller.signal,
//       });

//       clearTimeout(timeoutId);

//       if (response.ok) {
//         const data = await response.json();
//         console.log('Successfully fetched from UK Gov API');
//         return this.parseUKGovResponse(data);
//       } else {
//         console.warn(`UK Gov API returned ${response.status} for ${country}`);
//         throw new Error(`HTTP ${response.status}`);
//       }
      
//     } catch (error) {
//       if (typeof error === 'object' && error !== null && 'name' in error && (error as any).name === 'AbortError') {
//         console.warn('UK Gov API timeout after 5 seconds');
//       } else {
//         console.warn('UK Gov API error:', error);
//       }
      
//       // fallback
//       return this.getIntelligentTravelAdvisory(country);
//     }
//   }

//   /**
//    *  Parse UK Government API response
//    */
//   private parseUKGovResponse(data: any): TravelAdvisory {
//     try {
//       const details = data.details || data;
      
//       // Extract the summary safely
//       let advisoryLevel = 'Exercise normal precautions';
//       let riskLevel = 'Low';
//       let detailsText = `No specific travel restrictions for this destination. Follow standard travel precautions.`;

//       if (details.summary) {
//         const summary = details.summary.toLowerCase();
//         if (summary.includes('do not travel')) {
//           advisoryLevel = 'Do not travel';
//           riskLevel = 'Very High';
//         } else if (summary.includes('reconsider')) {
//           advisoryLevel = 'Reconsider travel';
//           riskLevel = 'High';
//         } else if (summary.includes('increased caution')) {
//           advisoryLevel = 'Exercise increased caution';
//           riskLevel = 'Medium';
//         }
        
//         detailsText = details.summary;
//       }
      
//       return {
//         advisoryLevel,
//         advisoryColor: this.getRiskColor(riskLevel),
//         riskLevel,
//         details: detailsText,
//         lastUpdated: new Date(details.updated_at || Date.now()),
//         source: 'UK Foreign, Commonwealth & Development Office'
//       };
      
//     } catch (error) {
//       console.error('Error parsing UK Gov response:', error);
//       return this.getDefaultTravelAdvisory();
//     }
//   }

//   /**
//    * ENHANCED: Intelligent defaults with better country coverage
//    */
//   private getIntelligentTravelAdvisory(country: string): TravelAdvisory {
//     console.log(`Using intelligent default for ${country}`);
    
//     // Very safe countries
//     const veryLowRiskCountries = [
//       'United Kingdom', 'Ireland', 'Iceland', 'Norway', 'Denmark', 'Sweden', 
//       'Finland', 'Switzerland', 'Netherlands', 'Luxembourg', 'Austria', 
//       'Germany', 'Belgium', 'France', 'Spain', 'Portugal', 'Italy',
//       'Japan', 'South Korea', 'Singapore', 'Australia', 'New Zealand', 'Canada'
//     ];

//     // Generally safe
//     const lowRiskCountries = [
//       'United States', 'Czech Republic', 'Poland', 'Estonia', 'Latvia', 
//       'Lithuania', 'Slovenia', 'Croatia', 'Greece', 'Cyprus', 'Malta',
//       'Israel', 'United Arab Emirates', 'Qatar', 'Bahrain', 'Kuwait',
//       'Chile', 'Uruguay', 'Costa Rica'
//     ];

//     // Some safety concerns
//     const mediumRiskCountries = [
//       'India', 'Thailand', 'Indonesia', 'Malaysia', 'Philippines', 'Vietnam',
//       'China', 'Russia', 'Turkey', 'Egypt', 'Jordan', 'Morocco',
//       'South Africa', 'Brazil', 'Argentina', 'Mexico', 'Colombia'
//     ];

//     if (veryLowRiskCountries.includes(country)) {
//       return {
//         advisoryLevel: 'Exercise normal precautions',
//         advisoryColor: '#27ae60',
//         riskLevel: 'Very Low',
//         details: `${country} is generally very safe for travelers. Standard travel precautions apply.`,
//         lastUpdated: new Date(),
//         source: 'Intelligent Assessment (Gov API unavailable)'
//       };
//     }

//     if (lowRiskCountries.includes(country)) {
//       return {
//         advisoryLevel: 'Exercise normal precautions',
//         advisoryColor: '#85bd1dff',
//         riskLevel: 'Low',
//         details: `${country} is generally safe for travelers. Be aware of your surroundings and follow standard safety precautions.`,
//         lastUpdated: new Date(),
//         source: 'Intelligent Assessment (Gov API unavailable)'
//       };
//     }

//     if (mediumRiskCountries.includes(country)) {
//       return {
//         advisoryLevel: 'Exercise increased caution',
//         advisoryColor: '#f39c12',
//         riskLevel: 'Medium',
//         details: `Exercise increased caution when traveling to ${country}. Stay alert and be aware of local conditions and potential risks.`,
//         lastUpdated: new Date(),
//         source: 'Intelligent Assessment (Gov API unavailable)'
//       };
//     }

//     // Unknown country
//     return {
//       advisoryLevel: 'Exercise increased caution',
//       advisoryColor: '#f39c12',
//       riskLevel: 'Medium',
//       details: `Travel advisory temporarily unavailable for ${country}. Exercise normal travel precautions and stay informed of local conditions.`,
//       lastUpdated: new Date(),
//       source: 'Conservative Assessment (Gov API unavailable)'
//     };
//   }

//   /**
//    * Get risk color for UI consistency
//    */
//   private getRiskColor(riskLevel: string): string {
//     switch (riskLevel) {
//       case 'Very High': return '#e74c3c';
//       case 'High': return '#e67e22';
//       case 'Medium': return '#f39c12';
//       case 'Low': return '#85bd1dff';
//       case 'Very Low': return '#27ae60';
//       default: return '#95a5a6';
//     }
//   }

//   /**
//    * Country name to API slug mapping
//    */
//   private formatCountryForGovAPI(country: string): string {
//     // More comprehensive mapping for gov.uk API
//     const countryMappings: { [key: string]: string } = {
//       'United States': 'usa',
//       'United Kingdom': 'uk',
//       'South Korea': 'south-korea',
//       'New Zealand': 'new-zealand',
//       'South Africa': 'south-africa',
//       'Saudi Arabia': 'saudi-arabia',
//       'United Arab Emirates': 'united-arab-emirates',
//       'Czech Republic': 'czech-republic',
//       'Bosnia and Herzegovina': 'bosnia-and-herzegovina',
//       'North Korea': 'north-korea',
//       'Sri Lanka': 'sri-lanka',
//       'Papua New Guinea': 'papua-new-guinea',
//       'Dominican Republic': 'dominican-republic',
//       'Costa Rica': 'costa-rica',
//       'Puerto Rico': 'puerto-rico',
//       'saint lucia': 'st-lucia'
//     };

//     if (countryMappings[country]) {
//       return countryMappings[country];
//     }

//     return country
//       .toLowerCase()
//       .replace(/\s+/g, '-')
//       .replace(/[^a-z0-9\-]/g, '');
//   }

//   /**
//    * Cache management
//    */
//   private async getCachedAdvisory(country: string): Promise<TravelAdvisory | null> {
//     try {
//       const cacheKey = `${this.CACHE_KEY}_${country}`;
//       const cached = await AsyncStorage.getItem(cacheKey);
      
//       if (cached) {
//         const { data, timestamp } = JSON.parse(cached);
        
//         if (Date.now() - timestamp < this.CACHE_DURATION) {
//           return {
//             ...data,
//             lastUpdated: new Date(data.lastUpdated)
//           };
//         }
//       }
      
//       return null;
//     } catch {
//       return null;
//     }
//   }

//   private async cacheAdvisory(country: string, advisory: TravelAdvisory): Promise<void> {
//     try {
//       const cacheKey = `${this.CACHE_KEY}_${country}`;
//       const cacheData = {
//         data: advisory,
//         timestamp: Date.now()
//       };
      
//       await AsyncStorage.setItem(cacheKey, JSON.stringify(cacheData));
//     } catch (error) {
//       console.warn('Failed to cache advisory:', error);
//     }
//   }

//   /**
//    * Build complete LocationSafety object
//    */
//   private buildLocationSafety(city: string, country: string, travelAdvisory: TravelAdvisory): LocationSafety {
//     return {
//       city,
//       country,
//       coordinates: { latitude: 0, longitude: 0 }, 
//       travelAdvisory,
//       emergencyNumbers: this.getEmergencyNumbers(country),
//     };
//   }

//   /**
//    * Emergency numbers database
//    */
//   private getEmergencyNumbers(country: string): { police: string; ambulance: string; fire: string } {
//     const emergencyNumbers: { [key: string]: { police: string; ambulance: string; fire: string } } = {
//       'United Kingdom': { police: '999', ambulance: '999', fire: '999' },
//       'Ireland': { police: '999', ambulance: '999', fire: '999' },
//       'United States': { police: '911', ambulance: '911', fire: '911' },
//       'Canada': { police: '911', ambulance: '911', fire: '911' },
//       'Australia': { police: '000', ambulance: '000', fire: '000' },
//       'New Zealand': { police: '111', ambulance: '111', fire: '111' },
//       'Germany': { police: '110', ambulance: '112', fire: '112' },
//       'France': { police: '17', ambulance: '15', fire: '18' },
//       'Spain': { police: '091', ambulance: '112', fire: '080' },
//       'Italy': { police: '113', ambulance: '118', fire: '115' },
//       'Japan': { police: '110', ambulance: '119', fire: '119' },
//       'South Korea': { police: '112', ambulance: '119', fire: '119' },
//       'China': { police: '110', ambulance: '120', fire: '119' },
//       'India': { police: '100', ambulance: '108', fire: '101' },
//       'Thailand': { police: '191', ambulance: '1669', fire: '199' },
//       'Singapore': { police: '999', ambulance: '995', fire: '995' },
//     };

//     return emergencyNumbers[country] || { police: '112', ambulance: '112', fire: '112' };
//   }


//   private getDefaultTravelAdvisory(): TravelAdvisory {
//     return {
//       advisoryLevel: 'Exercise normal precautions',
//       advisoryColor: '#27ae60',
//       riskLevel: 'Low',
//       details: 'No specific travel advisory available. Exercise normal travel precautions and stay informed of local conditions.',
//       lastUpdated: new Date(),
//       source: 'Default Safety Assessment'
//     };
//   }

//   private getFallbackSafetyData(city: string, country: string): LocationSafety {
//     return {
//       city,
//       country,
//       coordinates: { latitude: 0, longitude: 0 },
//       travelAdvisory: this.getIntelligentTravelAdvisory(country),
//       emergencyNumbers: this.getEmergencyNumbers(country),
//     };
//   }

//   /**
//    * Generate safety alerts
//    */
//   async generateSafetyAlerts(locationSafety: LocationSafety): Promise<SafetyAlert[]> {
//     const alerts: SafetyAlert[] = [];
//     const advisory = locationSafety.travelAdvisory;
    
//     // Main advisory alert for non-low risk
//     if (advisory.riskLevel !== 'Very Low' && advisory.riskLevel !== 'Low') {
//       alerts.push({
//         id: `advisory_${Date.now()}`,
//         title: `${advisory.riskLevel} Risk Travel Advisory`,
//         description: `UK Government advises: ${advisory.advisoryLevel}`,
//         type: 'travel_advisory',
//         severity: advisory.riskLevel === 'Very High' ? 'critical' : 
//                   advisory.riskLevel === 'High' ? 'high' : 'medium',
//         location: `${locationSafety.city}, ${locationSafety.country}`,
//         timestamp: new Date(),
//         actionRequired: advisory.riskLevel === 'Very High'
//       });
//     }

//     // Positive alert for very safe locations
//     if (advisory.riskLevel === 'Very Low') {
//       alerts.push({
//         id: `positive_${Date.now()}`,
//         title: 'Safe Travel Destination',
//         description: 'This destination has excellent safety standards. Enjoy your travels!',
//         type: 'travel_advisory',
//         severity: 'low',
//         location: `${locationSafety.city}, ${locationSafety.country}`,
//         timestamp: new Date(),
//         actionRequired: false
//       });
//     }

//     return alerts;
//   }
// }

// export const enhancedSafetyService = new EnhancedSafetyService();