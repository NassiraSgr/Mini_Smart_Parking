import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomTabInset } from '@/constants/theme';
import { TypeEvenement, useJournal } from '@/context/journal-context';

const COULEURS: Record<TypeEvenement, string> = {
  ERREUR: '#B91C1C',
  COUPURE: '#9A3412',
  RECONNEXION: '#166534',
  REFUS: '#6B21A8',
};

// Trace locale de ce telephone (erreurs, coupures, reconnexions, refus)
export default function JournalScreen() {
  const { evenements, viderJournal } = useJournal();

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.entete}>
        <View style={styles.enteteTexte}>
          <Text style={styles.titre}>Journal local</Text>
          <Text style={styles.sousTitre}>50 derniers événements de ce téléphone</Text>
        </View>
        {evenements.length > 0 ? (
          <Pressable onPress={viderJournal} hitSlop={10}>
            <Text style={styles.lien}>Vider</Text>
          </Pressable>
        ) : null}
      </View>

      <FlatList
        data={evenements}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.liste}
        ListEmptyComponent={<Text style={styles.sousTitre}>Aucun événement.</Text>}
        renderItem={({ item }) => (
          <View style={styles.ligne}>
            <Text style={[styles.type, { color: COULEURS[item.type] }]}>
              {item.type} · {item.date.toLocaleTimeString('fr-FR')}
            </Text>
            <Text style={styles.message}>{item.message}</Text>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FBFF' },
  entete: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  enteteTexte: { flex: 1, gap: 4 },
  titre: { fontSize: 24, fontWeight: 'bold', color: '#032B59' },
  sousTitre: { fontSize: 14, color: '#64748B' },
  lien: { color: '#0066FF', fontWeight: 'bold' },
  liste: { paddingHorizontal: 16, paddingBottom: BottomTabInset + 16, gap: 8 },
  ligne: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 4,
  },
  type: { fontSize: 13, fontWeight: 'bold' },
  message: { fontSize: 15, color: '#334155' },
});
