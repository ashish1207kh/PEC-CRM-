const {getDefaultConfig}=require('expo/metro-config');
const path=require('node:path');
const config=getDefaultConfig(__dirname);
// Expo already depends on Babel runtime. Resolve it from Expo's context under isolated pnpm installs.
config.resolver.extraNodeModules={
 ...config.resolver.extraNodeModules,
 'expo-modules-core':path.dirname(require.resolve('expo-modules-core/package.json',{paths:[path.dirname(require.resolve('expo/package.json'))]})),
 '@babel/runtime':path.dirname(require.resolve('@babel/runtime/package.json',{paths:[path.dirname(require.resolve('expo/package.json'))]}))
};
module.exports=config;
