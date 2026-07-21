export type SafetyInfo = {
  advisoryLevel: string;
  colour: string;
  details?: string; 
};

const defaultInfo: SafetyInfo = {
  advisoryLevel: "No official risk data available. If you searched a city, try the country instead.",
  colour: "#606060ff",
};

const govUkAdvisoryMap: Record<string, SafetyInfo> = {
  "avoid_all_travel_to_whole_country": {
     advisoryLevel: "FCDO advises against all travel", 
     colour: "#ef0101ff"
  }, 
  "avoid_all_but_essential_travel_to_whole_country": { 
    advisoryLevel: "FCDO advises against all but essential travel", 
    colour: "#ef0101ff" 
  },
  "avoid_all_travel_to_parts": { 
    advisoryLevel: "FCDO advises against all travel to some areas", 
    colour: "#e38501ff"
  },
  "avoid_all_but_essential_travel_to_parts": { 
    advisoryLevel:  "FCDO advises against non-essential travel to some areas",
    colour: "#ddcb02ff" 
  },
  "none": { 
    advisoryLevel: "No special travel restrictions", 
    colour: "#01ae07ff" 
  },
};

//Convert country names to gov.uk format
function fixCountryName(country: string): string {
  // Remove "(the)" and other parentheses content
  let fixed = country
              .toLowerCase()
              .replace(/\s*\([^)]*\)/g, '')
              .replace(/['’]/g, " ")  
              .replace(/\bsaint\b/g, "st");

  
  // Handle specific problem countries
  const countryFixes: Record<string, string> = {
    'russian federation': 'russia',
    'united states of america': 'usa',
    'united states': 'usa',
    'united kingdom': 'uk',
    'saint martin': 'st-maarten'
  };
  
  if (countryFixes[fixed]) {
    return countryFixes[fixed];
  }

  return fixed.replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>?/gm, "").trim();
}

function extractFirstSentence(text: string, maxLen = 200): string {
  if (!text) return "";
  const sentences = text.split(/(?<=[.!?])\s+/);
  let first = sentences[0] || "";
  if (first.length > maxLen) {
    return first.slice(0, maxLen).trim() + "…";
  }
  return first;
}

export const fetchSafetyInfo = async (country: string): Promise<SafetyInfo> => {
    const fixedCountryName = fixCountryName(country);
    console.log(` Fixed country name: "${country}" → "${fixedCountryName}"`);

  try {
    const res = await fetch(`https://www.gov.uk/api/content/foreign-travel-advice/${fixedCountryName}`);
    if (!res.ok) {
      return defaultInfo;
    }

    const data = await res.json();

    const alertArray: string[] = data?.details?.alert_status || [];

    if (alertArray.length > 0) {
      const key = alertArray[0];
      const mapping = govUkAdvisoryMap[key];
      if (mapping) return mapping;
      return { advisoryLevel: key, colour: "gray" };
    }

    // Case 2: no official advisory, derive from summary/change_description
    const summaryHtml = data?.details?.summary || data?.details?.change_description || "";
    const plainText = stripHtml(summaryHtml);
    const details = extractFirstSentence(plainText);

    return {
      advisoryLevel: govUkAdvisoryMap["none"].advisoryLevel,
      colour: govUkAdvisoryMap["none"].colour,
      details: details || undefined,
    };

  } catch (err) {
    console.error("Error fetching gov.uk safety info:", err);
    return defaultInfo;
  }
};