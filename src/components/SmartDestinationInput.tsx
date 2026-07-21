import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  TextInput,
  FlatList,
  TouchableOpacity,
  Text,
  StyleSheet,
  Keyboard,
  ScrollView
} from 'react-native';
import { Country, SearchResult } from '../types/types';
import { flagEmoji } from '../utils/flagEmoji';
import { GEODB_KEY } from '@env';

export default function SmartDestinationInput({
  value,
  onChange,
  onSelect,
  onDropdownOpen,
  placeholder = 'Search destinations',
  limit = 10,
}: {
  value: string;
  onChange: (v: string) => void;
  onSelect: (picked: SearchResult) => void;
  onDropdownOpen?: (isOpen: boolean) => void; 
  placeholder?: string;
  limit?: number;
}) {
  const [q, setQ] = useState(value);
  const [countries, setCountries] = useState<Country[]>([]);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const inputRef = useRef<TextInput>(null);
  
  // Headers for GeoDB
  const headers = {
    'X-RapidAPI-Key': GEODB_KEY,
    'X-RapidAPI-Host': 'wft-geo-db.p.rapidapi.com',
  };

  // Load countries once (REST Countries)
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(
          'https://restcountries.com/v3.1/all?fields=name,cca2,latlng'
        );
        const data: Country[] = await res.json();
        data.sort((a, b) => a.name.common.localeCompare(b.name.common));
        setCountries(data);
      } catch (e) {
        console.warn('Countries fetch error', e);
      }
    })();
  }, []);

  // Keep local text synced if parent changes it
  useEffect(() => setQ(value), [value]);

  // Notify parent when dropdown open state changes
  useEffect(() => {
    onDropdownOpen?.(open);
  }, [open, onDropdownOpen]);

  // Country matches (local filter)
  const countryResults: SearchResult[] = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return countries
      .filter((c) => c.name.common.toLowerCase().includes(t))
      .slice(0, limit)
      .map((c) => ({
        id: `country:${c.name.common}`,
        label: c.name.common,
        kind: 'country',
        countryCode: c.cca2 ?? '',
        lat: c.latlng?.[0] ?? 0,
        lng:  c.latlng?.[1] ?? 0,
        savedAt: '',
      }));
  }, [q, countries, limit]);

  // City matches (GeoDB API)
  const fetchCityResults = async (query: string): Promise<SearchResult[]> => {
    try {
      const res = await fetch(
        `https://wft-geo-db.p.rapidapi.com/v1/geo/cities?namePrefix=${encodeURIComponent(
          query
        )}&limit=${limit}&sort=-population`,
        { headers }
      );
      const json = await res.json();
      return (json.data || []).map((c: any) => ({
        id: `city:${c.id}`,
        label: `${c.city}, ${c.country}`,
        kind: 'city',
        countryCode: c.countryCode,
        lat: c.latitude,
        lng: c.longitude,
      }));
    } catch (e) {
      console.warn('City fetch error', e);
      return [];
    }
  };

  // Update results when query changes
  useEffect(() => {
    const runSearch = async () => {
      const t = q.trim();
      if (!t) {
        setResults([]);
        setOpen(false);
        return;
      }

      // Get local country matches
      const cResults = countryResults;

      // Get city matches from API
      const ciResults = await fetchCityResults(t);

      // Merge (cities first, then countries)
      const combined = [...ciResults, ...cResults];
      setResults(combined);
      setOpen(combined.length > 0);
    };

    runSearch();
  }, [q, countryResults]);

  const handleChange = (text: string) => {
    setQ(text);
    onChange(text);
    setOpen(true);
  };

  const handleSelect = (result: SearchResult) => {
    onChange(result.label);
    onSelect(result);
    setOpen(false);
    setResults([]);
    setTimeout(() => {
      inputRef.current?.blur();
      Keyboard.dismiss();
    }, 0);
  };

  const handleFocus = () => {
    if (results.length > 0) {
      setOpen(true);
    }
  };

  const handleBlur = () => {
    // Delay closing to allow for item selection
    setTimeout(() => {
      setOpen(false);
    }, 150);
  };

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <TextInput
        ref={inputRef}
        value={q}
        onChangeText={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        placeholder={placeholder}
        placeholderTextColor="#888"
        style={styles.input}
        autoCorrect={false}
        autoCapitalize="words"
        returnKeyType="search"
      />

      {open && results.length > 0 && (
         <ScrollView
          keyboardShouldPersistTaps="handled"
          style={styles.list}
          contentContainerStyle={{ paddingVertical: 4 }}
          nestedScrollEnabled={true} 
        >
          {results.map((item) => {
            const flag = flagEmoji(item.countryCode);
            return (
              <TouchableOpacity
                key={item.id}
                style={styles.item}
                onPress={() => handleSelect(item)}
              >
                <Text style={styles.itemText}>
                  {flag ? `${flag} ` : ''}
                  {item.label}{' '}
                  {item.kind === 'country' ? '(Country)' : '(City)'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', alignSelf: 'center', zIndex: 1000 },
  input: {
    height: 44,
    width: '100%',
    fontFamily: 'Montserrat-Regular',
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    paddingHorizontal: 12,
    backgroundColor: '#fff',
    marginBottom: 10,
    color: '#000000ff',
  },
  list: {
    backgroundColor: '#fff',
    borderRadius: 8,
    marginTop: 6,
    maxHeight: 220,
    borderWidth: 1,
    borderColor: '#fff',
    zIndex: 1000,
    elevation: 4,
  },
  item: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    color: '#000',
  },
  itemText: {
    fontSize: 16,
    fontFamily: 'Montserrat-Regular',
    color: '#000',
  },
});