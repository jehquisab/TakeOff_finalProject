import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { PlanStackParamList } from '../types/types'

import GenerateTrip from '../screens/plan/GenerateTrip';
import TripsOverview from '../screens/plan/TripsOverview';
import TripDetails from '../screens/plan/TripDetails';
import LoadingScreen from '../screens/plan/LoadingScreen';

const PlanStack = createStackNavigator<PlanStackParamList>();

const PlanNav = () => {
  return (
      <PlanStack.Navigator screenOptions={{ headerShown: false }}>
        <PlanStack.Screen name="TripsOverview" component={TripsOverview} />
        <PlanStack.Screen name="GenerateTrip" component={GenerateTrip} />
        <PlanStack.Screen 
          name="LoadingScreen" 
          component={LoadingScreen} 
          options={{ 
            presentation: 'transparentModal',
            gestureEnabled: false, 
          }} 
        />
        <PlanStack.Screen name="TripDetails" component={TripDetails} />
      </PlanStack.Navigator>
  );
};

export default PlanNav;