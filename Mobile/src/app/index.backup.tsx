import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  TextInput,
  FlatList,
} from "react-native";

const PARKING_DATA = [
  { id: "P01", state: "Libre" },
  { id: "P02", state: "Occupée" },
 
];

export default function Index() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.mainContainer}>
        {/* Zone 1 : Header */}
        <View style={styles.headerZone}>
          <Text style={styles.headerText}>Smart Parking</Text>
          <Text style={styles.subtitle}>
            Gestion intelligente du parking du campus
          </Text>
        </View>

        {/* Zone 2 : Recherche */}
        {/* <View style={styles.searchZone}>
          <Text style={styles.placeholder}>
            Rechercher une place (ex. P01)...
          </Text>
        </View> */}
        <View style={styles.searchZone}>
          <TextInput
            style={styles.searchInput}
            placeholder="Rechercher une place (ex. P01)..."
            placeholderTextColor="#94A3B8"
          />
        </View>

        {/* Zone 3 : Statistiques */}
        <View style={styles.statsZone}>
          <View style={[styles.card, styles.totalCard]}>
            <Text>Total</Text>
            <Text style={styles.number}>5</Text>
          </View>

          <View style={[styles.card, styles.freeCard]}>
            <Text>Libres</Text>
            <Text style={styles.number}>3</Text>
          </View>

          <View style={[styles.card, styles.occupiedCard]}>
            <Text>Occupées</Text>
            <Text style={styles.number}>2</Text>
          </View>
        </View>

        {/* Zone 4 : Liste */}
        {/* <View style={styles.listZone}>
          <Text style={styles.sectionTitle}>Places disponibles</Text>
          <Text>P01 - Libre (120m)</Text>
          <Text>P02 - Occupée (180m)</Text>
          <Text>P03 - Libre (250m)</Text>
          <Text>P04 - Libre (320m)</Text>
          <Text>P05 - Occupée (400m)</Text>
        </View> */}
        <View style={styles.listZone}>
          <Text style={styles.sectionTitle}>
            Liste des places
          </Text>

          <FlatList
            data={PARKING_DATA}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <View style={styles.spotRow}>
                <Text style={styles.spotText}>
                  {item.id} - {item.state} 
                </Text>
              </View>
            )}
          />
        </View>
        {/* Zone 5 : Actions */}
        <View style={styles.actionsZone}>
          <View style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Voir sur la carte</Text>
          </View>

          <View style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>
              Simuler changement statut P01
            </Text>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FBFF',
  },

  mainContainer: {
    flex: 1,
    padding: 16,
    gap: 16,
  },

  headerZone: {
    gap: 5,
  },

  headerText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#032B59',
  },

  subtitle: {
    fontSize: 14,
    color: '#64748B',
  },

  searchZone: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
  },

  searchInput: {
    fontSize: 14,
    color: "#032B59",
  },

  placeholder: {
    color: '#94A3B8',
  },

  statsZone: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },

  card: {
    flex: 1,
    padding: 12,
    borderRadius: 12,
    gap: 8,
  },

  totalCard: {
    backgroundColor: '#EBF3FF',
  },

  freeCard: {
    backgroundColor: '#E6F8F0',
  },

  occupiedCard: {
    backgroundColor: '#FEE2E2',
  },

  number: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#032B59',
  },

  listZone: {
    flex: 1,
    minHeight: 120,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 14,
  },

  spotRow: {
  padding: 12,
  borderBottomWidth: 1,
  borderBottomColor: "#E2E8F0",
},

spotText: {
  fontSize: 15,
  color: "#334155",
},

  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#032B59',
  },

  actionsZone: {
    gap: 10,
  },

  primaryButton: {
    backgroundColor: '#0066FF',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
  },

  primaryButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },

  secondaryButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#0066FF',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
  },

  secondaryButtonText: {
    color: '#0066FF',
    fontWeight: 'bold',
  },
});
