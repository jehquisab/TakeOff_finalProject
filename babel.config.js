module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins:[['module:react-native-dotenv',{
    moduleName: '@env', 
    path: '.env', 
    allowUndefined: true, 
    safe: false, 
    blacklist:null, 
    whitelist:null
  }],
   'react-native-reanimated/plugin'],

};
