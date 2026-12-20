// Session de l'utilisateur : login, deconnexion et appels avec token
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';

import { useJournal } from '@/context/journal-context';
import { appelerApi, ErreurApi } from '@/services/api';
import {
  enregistrerSession,
  lireSession,
  Session,
  supprimerSession,
} from '@/services/stockage';

type Auth = {
  session: Session | null;
  chargement: boolean;
  messageSession: string;
  connecter: (username: string, password: string) => Promise<void>;
  deconnecter: (message?: string) => void;
  appeler: (chemin: string, corps?: object) => Promise<any>;
};

// Codes qui correspondent a un refus du serveur (et pas a une panne)
const CODES_REFUS = [
  'PARKING_COMPLET',
  'RATE_LIMITED',
  'ADMIN_REQUIS',
  'TOKEN_INVALIDE',
  'IDENTIFIANTS_INVALIDES',
];

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { ajouterEvenement } = useJournal();
  const [session, setSession] = useState<Session | null>(null);
  const [chargement, setChargement] = useState(true);
  const [messageSession, setMessageSession] = useState('');

  // Retrouver la session enregistree au demarrage
  useEffect(() => {
    lireSession().then((ancienne) => {
      setSession(ancienne);
      setChargement(false);
    });
  }, []);

  const deconnecter = useCallback((message = '') => {
    setSession(null);
    setMessageSession(message);
    supprimerSession().catch(() => {});
  }, []);

  // Garder une trace locale de chaque erreur ou refus
  const tracerErreur = useCallback(
    (error: unknown) => {
      if (error instanceof ErreurApi) {
        ajouterEvenement(CODES_REFUS.includes(error.code) ? 'REFUS' : 'ERREUR', error.message);
      }
    },
    [ajouterEvenement],
  );

  const connecter = useCallback(
    async (username: string, password: string) => {
      try {
        const resultat = await appelerApi('/api/login', { corps: { username, password } });
        setMessageSession('');
        setSession(resultat.data);
        // Si l'enregistrement echoue, la session reste valable en memoire
        enregistrerSession(resultat.data).catch(() =>
          ajouterEvenement('ERREUR', 'Session non enregistrée sur le téléphone.'),
        );
      } catch (error) {
        tracerErreur(error);
        throw error;
      }
    },
    [ajouterEvenement, tracerErreur],
  );

  // Appel avec token ; session expiree : retour a l'ecran de connexion
  const token = session?.token;
  const appeler = useCallback(
    async (chemin: string, corps?: object) => {
      try {
        return await appelerApi(chemin, { token, corps });
      } catch (error) {
        tracerErreur(error);
        if (error instanceof ErreurApi && error.code === 'TOKEN_INVALIDE') {
          deconnecter(error.message);
        }
        throw error;
      }
    },
    [token, tracerErreur, deconnecter],
  );

  return (
    <AuthContext.Provider
      value={{ session, chargement, messageSession, connecter, deconnecter, appeler }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth doit etre utilise dans AuthProvider');
  return auth;
}
