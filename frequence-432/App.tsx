import { isRunningInExpoGo } from 'expo';
import { StatusBar } from 'expo-status-bar';
import type { ComponentType } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DevBuildRequiredScreen } from './src/screens/DevBuildRequiredScreen';

// Chargement différé : importer FFmpeg dans Expo Go ferait planter l'app dès le démarrage.
const Screen: ComponentType = isRunningInExpoGo()
  ? DevBuildRequiredScreen
  : (require('./src/screens/HomeScreen') as typeof import('./src/screens/HomeScreen')).HomeScreen;

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Screen />
    </SafeAreaProvider>
  );
}
