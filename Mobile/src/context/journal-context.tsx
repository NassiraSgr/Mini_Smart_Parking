// Trace locale : derniers evenements vus par l'application
import { createContext, ReactNode, useCallback, useContext, useState } from 'react';

const MAX_EVENEMENTS = 50;

export type TypeEvenement = 'ERREUR' | 'COUPURE' | 'RECONNEXION' | 'REFUS';

export type Evenement = {
  id: number;
  date: Date;
  type: TypeEvenement;
  message: string;
};

type Journal = {
  evenements: Evenement[];
  ajouterEvenement: (type: TypeEvenement, message: string) => void;
  viderJournal: () => void;
};

const JournalContext = createContext<Journal | null>(null);

let prochainId = 1;

export function JournalProvider({ children }: { children: ReactNode }) {
  const [evenements, setEvenements] = useState<Evenement[]>([]);

  const ajouterEvenement = useCallback((type: TypeEvenement, message: string) => {
    const evenement = { id: prochainId++, date: new Date(), type, message };
    // Le plus recent en premier, 50 au maximum
    setEvenements((anciens) => [evenement, ...anciens].slice(0, MAX_EVENEMENTS));
  }, []);

  const viderJournal = useCallback(() => setEvenements([]), []);

  return (
    <JournalContext.Provider value={{ evenements, ajouterEvenement, viderJournal }}>
      {children}
    </JournalContext.Provider>
  );
}

export function useJournal() {
  const journal = useContext(JournalContext);
  if (!journal) throw new Error('useJournal doit etre utilise dans JournalProvider');
  return journal;
}
