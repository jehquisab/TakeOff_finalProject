import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import CommunitiesHome from '../screens/communities/communitiesHome';
import CommunityChat from '../screens/communities/communityChat';
import TravelBuddyRecs from '../screens/communities/travelBuddyRecs';

const Stack = createStackNavigator();

const CommunitiesNav = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="CommunitiesHome" component={CommunitiesHome}  />
      <Stack.Screen name="CommunityChat" component={CommunityChat}  />
       <Stack.Screen name="Travel Buddies" component={TravelBuddyRecs}  />
    </Stack.Navigator>
  );
};

export default CommunitiesNav;
