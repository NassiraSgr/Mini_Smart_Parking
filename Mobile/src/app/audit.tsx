import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomTabInset } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';

type LigneAudit = {
  id: number;
  horodatage: string;
  source: string;
  type_objet: string;
  categorie: string;
  statut: string;
  details: string;
};

type Filtre = { nom: string; valeur: string };

const CATEGORIES: Filtre[] = [
  { nom: 'Toutes', valeur: '' },
  { nom: 'CONNEXION', valeur: 'CONNEXION' },
  { nom: 'COUPURE', valeur: 'COUPURE' },
  { nom: 'TENTATIVE', valeur: 'TENTATIVE' },
  { nom: 'ERREUR', valeur: 'ERREUR' },
];

// PC 1 = ESP32 des places, PC 2 = ESP32 de la barriere
const SOURCES: Filtre[] = [
  { nom: 'Toutes', valeur: '' },
  { nom: 'PC 1', valeur: 'esp32_places' },
  { nom: 'PC 2', valeur: 'esp32_acces' },
  { nom: 'Fog', valeur: 'fog_server' },
  { nom: 'Mobile', valeur: 'Mobile' },
  { nom: 'Objet non autorisé', valeur: 'objet non autorisé' },
];

const COULEURS: Record<string, string> = {
  OK: '#166534',
  DENIED: '#B91C1C',
  RATE_LIMITED: '#9A3412',
  ANOMALIE: '#6B21A8',
};

type BarreProps = {
  titre: string;
  filtres: Filtre[];
  choix: string;
  onChoix: (valeur: string) => void;
};

// Une ligne de boutons pour choisir un filtre
function BarreFiltres({ titre, filtres, choix, onChoix }: BarreProps) {
  return (
    <View style={styles.barre}>
      <Text style={styles.barreTitre}>{titre}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.filtres}>
          {filtres.map(({ nom, valeur }) => {
            const actif = valeur === choix;
            return (
              <Pressable
                key={nom}
                accessibilityState={{ selected: actif }}
                style={[styles.filtre, actif && styles.filtreActif]}
                onPress={() => onChoix(valeur)}>
                <Text style={[styles.filtreTexte, actif && styles.filtreTexteActif]}>{nom}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

// Journal d'audit global (admin seulement, le serveur refuse aussi les clients)
export default function AuditScreen() {
  const { session, appeler } = useAuth();
  const [categorie, setCategorie] = useState('');
  const [source, setSource] = useState('');
  const [lignes, setLignes] = useState<LigneAudit[]>([]);
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(false);

  const estAdmin = session?.role === 'admin';

  const lireAudit = useCallback(async () => {
    const parametres = `categorie=${encodeURIComponent(categorie)}&source=${encodeURIComponent(source)}`;
    const resultat = await appeler(`/api/audit?${parametres}`);
    return resultat.data as LigneAudit[];
  }, [appeler, categorie, source]);

  // Charger a l'ouverture de l'onglet et a chaque changement de filtre
  useFocusEffect(
    useCallback(() => {
      if (!estAdmin) return;
      let actif = true; // ignorer la reponse d'un ancien filtre
      lireAudit()
        .then((donnees) => {
          if (!actif) return;
          setLignes(donnees);
          setErreur('');
        })
        .catch((error) => {
          if (actif) setErreur(error.message);
        });
      return () => {
        actif = false;
      };
    }, [estAdmin, lireAudit]),
  );

  const actualiser = async () => {
    setChargement(true);
    try {
      setLignes(await lireAudit());
      setErreur('');
    } catch (error) {
      setErreur((error as Error).message);
    }
    setChargement(false);
  };

  if (!estAdmin) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Text style={styles.reserve}>{"Écran réservé à l'administrateur."}</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <Text style={styles.titre}>Audit global</Text>
      <BarreFiltres
        titre="Catégorie"
        filtres={CATEGORIES}
        choix={categorie}
        onChoix={setCategorie}
      />
      <BarreFiltres titre="Source" filtres={SOURCES} choix={source} onChoix={setSource} />

      {erreur ? <Text style={styles.erreur}>{erreur}</Text> : null}

      <FlatList
        data={lignes}
        keyExtractor={(item) => String(item.id)}
        refreshing={chargement}
        onRefresh={actualiser}
        contentContainerStyle={styles.liste}
        ListEmptyComponent={
          erreur ? undefined : <Text style={styles.vide}>Aucun événement pour ces filtres.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.ligne}>
            <View style={styles.ligneHaut}>
              <Text style={styles.categorie}>{item.categorie}</Text>
              <Text style={[styles.statut, { color: COULEURS[item.statut] }]}>{item.statut}</Text>
            </View>
            <Text style={styles.details}>{item.details}</Text>
            <Text style={styles.infos}>
              {item.source} ({item.type_objet}) ·{' '}
              {new Date(item.horodatage).toLocaleString('fr-FR')}
            </Text>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FBFF' },
  titre: { fontSize: 24, fontWeight: 'bold', color: '#032B59', padding: 16 },
  reserve: { padding: 24, fontSize: 16, color: '#334155' },
  barre: { paddingHorizontal: 16, paddingBottom: 12, gap: 6 },
  barreTitre: { fontSize: 13, color: '#64748B' },
  filtres: { flexDirection: 'row', gap: 8 },
  filtre: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  filtreActif: { backgroundColor: '#0066FF', borderColor: '#0066FF' },
  filtreTexte: { color: '#032B59', fontSize: 13 },
  filtreTexteActif: { color: '#FFFFFF', fontWeight: 'bold' },
  erreur: { color: '#B91C1C', paddingHorizontal: 16, paddingBottom: 8 },
  liste: { paddingHorizontal: 16, paddingBottom: BottomTabInset + 16, gap: 8 },
  vide: { color: '#64748B', fontSize: 14 },
  ligne: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 4,
  },
  ligneHaut: { flexDirection: 'row', justifyContent: 'space-between' },
  categorie: { fontWeight: 'bold', color: '#032B59' },
  statut: { fontWeight: 'bold' },
  details: { fontSize: 15, color: '#334155' },
  infos: { fontSize: 12, color: '#64748B' },
});
