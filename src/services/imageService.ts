import { ImageSourcePropType } from "react-native";
import { UNSPLASH_ACCESS_KEY } from "@env";
import { Images } from "../../assets";

export const fetchDestinationImage = async (destination: string): Promise<ImageSourcePropType> => {
  try {
    const response = await fetch(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(destination)}&client_id=${UNSPLASH_ACCESS_KEY}&orientation=landscape&per_page=1`);
    if (response.status === 429) {
      console.warn("Unsplash rate limit hit");
      return Images.DefaultTripPic;
    }
    if (!response.ok) 
        throw new Error("Unsplash error");

    const data = await response.json();
    if (data.results?.[0].urls.regular){
        return {uri: data.results?.[0]?.urls?.regular};
    }
     return Images.DefaultTripPic;
  } catch {
    return Images.DefaultTripPic;
  }
};
