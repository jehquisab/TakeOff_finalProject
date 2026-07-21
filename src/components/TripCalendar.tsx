import React, {useState}from 'react';
import {Calendar} from 'react-native-calendars';
import { StyleSheet } from 'react-native';
import {TripCalendarProps} from '../types/types'


const TripCalendar: React.FC <TripCalendarProps> = ({ onRangeSelect }) => {
  // First tap stores the start date, second tap completes the range
  const [startDate, setStartDate] = useState<string | null>(null);
    const [markedDates, setMarkedDates] = useState<Record<string, any>>({});

  const buildMarkedRangeUTC  = (a: string, b: string) => {
  
  // Parse into UTC dates 
  const [sa, sb] = [a, b].sort(); 
  const [y1, m1, d1] = sa.split('-').map(Number);
  const [y2, m2, d2] = sb.split('-').map(Number);

  let current = new Date(Date.UTC(y1, m1 - 1, d1));
  const last   = new Date(Date.UTC(y2, m2 - 1, d2));

  const dates: Record<string, any> = {};
  const allDates: string[] = [];

  while (current.getTime() <= last.getTime()) {
    const dateStr = current.toISOString().slice(0, 10); //  YYYY-MM-DD
    allDates.push(dateStr);

    if (dateStr === sa) {
      dates[dateStr] = { startingDay: true, color: 'orange', textColor: 'white' };
    } else if (dateStr === sb) {
      dates[dateStr] = { endingDay: true, color: 'orange', textColor: 'white' };
    } else {
      dates[dateStr] = { color: 'orange', textColor: 'white' };
    }

    // advance exactly one day in UTC
    current.setUTCDate(current.getUTCDate() + 1);
  }

  return { dates, allDates, start: sa, end: sb };
};

    const onDayPress = (day: any) => {
      if (!startDate) {
        // First click shows a single-day period 
        setStartDate(day.dateString);
        setMarkedDates({
          [day.dateString]: { 
            startingDay: true, 
            endingDay: true, 
            color: 'orange', 
            textColor: 'white' 
          }
        });
      } else {
        // Second click builds the full range and update UI
        const { dates, allDates, start, end } = buildMarkedRangeUTC(startDate, day.dateString);
              setMarkedDates(dates);
              onRangeSelect?.(start, end, allDates);

               // Reset so the next tap starts a brand new selection
              setStartDate(null)
                      
      
    }
  };

  return (
      <Calendar
          style={styles.calendarStyle}
          markingType="period"
          onDayPress={onDayPress}
          markedDates={markedDates}
          hideArrows={false}
          enableSwipeMonths={true}
          monthFormat={' MMMM yyyy'}
          
          />

  );
};

const styles = StyleSheet.create({
  calendarStyle: {
    borderWidth: 1,
    borderColor: 'gray',
    height: 350,
    elevation: 8,
    borderRadius: 25,
    //width: '100%'
  },
});

export default TripCalendar;