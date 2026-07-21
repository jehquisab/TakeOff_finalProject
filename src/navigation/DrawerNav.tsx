import React from 'react';
import { createDrawerNavigator } from '@react-navigation/drawer';
import BottomTabs from './BottomTabs'; 
import Translator from '../screens/translator/Translator';
import Quests from '../screens/quests/Quests';
import Communities from '../screens/communities/communitiesHome';
import CommunitiesNav from './CommunitiesNav';
import SafetyInsights from '../screens/safety/SafetyInsights';
import Settings from '../screens/settings/Settings';
import Colours from '../constants/colours';
import TravelBuddyRecs from '../screens/communities/travelBuddyRecs';

const Drawer = createDrawerNavigator();

export default function DrawerNav() {
  return (
    <Drawer.Navigator  
      screenOptions={{
      headerShown: false,
      swipeEnabled: true,
      swipeEdgeWidth: 100,
      drawerType: 'slide',
      drawerActiveTintColor: Colours.accent,
      drawerInactiveTintColor: '#7f8c8d',
      drawerLabelStyle: {
        fontSize: 16,
        fontWeight: '500',
        textAlign: 'left',
        writingDirection: 'ltr',
      },
    }}
    >
      <Drawer.Screen name="MainTabs" component={BottomTabs} options={{ drawerLabel: 'Home' }} />
      <Drawer.Screen name="Quests" component={Quests} />
      <Drawer.Screen name="Communities" component={CommunitiesNav} />
      <Drawer.Screen name="Travel Buddies" component={TravelBuddyRecs} />
      <Drawer.Screen name="Safety Insights" component={SafetyInsights} />
      <Drawer.Screen name="Translator" component={Translator} />
      <Drawer.Screen name="Settings" component={Settings} />
    </Drawer.Navigator>
  );
}

