import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import LoginScreen from '@/components/login-screen';
import { AuthProvider, useAuth } from '@/context/auth-context';
import { JournalProvider } from '@/context/journal-context';

SplashScreen.preventAutoHideAsync();

// Sans session : ecran de connexion, sinon les onglets
function Contenu() {
  const { session, chargement } = useAuth();

  if (chargement) return null;
  return session ? <AppTabs /> : <LoginScreen />;
}

export default function TabLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <JournalProvider>
        <AuthProvider>
          <Contenu />
        </AuthProvider>
      </JournalProvider>
    </ThemeProvider>
  );
}
