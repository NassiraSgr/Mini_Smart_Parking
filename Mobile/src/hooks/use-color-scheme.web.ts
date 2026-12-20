import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

// Rien a surveiller : la valeur change seulement apres l'hydratation
const sansAbonnement = () => () => {};

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web
 */
export function useColorScheme() {
  // false pendant le rendu serveur et l'hydratation, puis true dans le navigateur
  const hasHydrated = useSyncExternalStore(
    sansAbonnement,
    () => true,
    () => false,
  );

  const colorScheme = useRNColorScheme();

  if (hasHydrated) {
    return colorScheme;
  }

  return 'light';
}
