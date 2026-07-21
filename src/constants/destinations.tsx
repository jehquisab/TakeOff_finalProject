export type Destination = {
  id: string;
  latitude: number;
  longitude: number;
  name: string;
  riskScore: number;
  communities: string[];
  description?: string;
  bestTimeToVisit?: string;
  averageCost?: string;
  topAttractions?: string[];
  imageUrl?: string;
};


