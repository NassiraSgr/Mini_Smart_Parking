// Stockage securise de la session sur le telephone
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export type Session = {
  token: string;
  username: string;
  role: 'admin' | 'client';
};

const CLE = 'smartparking_session';

// expo-secure-store n'existe pas sur le web : la session reste en memoire
const disponible = Platform.OS !== 'web';

export async function lireSession(): Promise<Session | null> {
  if (!disponible) return null;
  try {
    const texte = await SecureStore.getItemAsync(CLE);
    return texte ? JSON.parse(texte) : null;
  } catch {
    return null;
  }
}

export async function enregistrerSession(session: Session) {
  if (disponible) await SecureStore.setItemAsync(CLE, JSON.stringify(session));
}

export async function supprimerSession() {
  if (disponible) await SecureStore.deleteItemAsync(CLE);
}
