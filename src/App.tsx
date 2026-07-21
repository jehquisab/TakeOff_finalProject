import { GestureHandlerRootView } from 'react-native-gesture-handler';
import React from 'react';
import AuthNav from './navigation/AuthNav';

const App = () => {

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthNav />
    </GestureHandlerRootView>
  );
};

export default App;