import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TextInput, FlatList } from 'react-native';


type ParkingState = {
  P01: string;
  P02: string;
  barriere: string;
};

const API_URL = 'http://192.168.1.106:3000';
const WS_URL = 'ws://192.168.1.106:3000';

const INITIAL_STATE: ParkingState = {
  P01: 'Inconnu',
  P02: 'Inconnu',
  barriere: 'Inconnue',
};

export default function Index() {
  const [parking, setParking] = useState<ParkingState>(INITIAL_STATE);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const recupererEtatParking = async () => {
      try {
        const response = await fetch(`${API_URL}/api/parking`);
        const resultat = await response.json();

        if (resultat.success) {
          setParking(resultat.data);
          console.log('Etat du parking recu :', resultat.data);
        }
      } catch (error) {
        console.error('Erreur de connexion au serveur :', error);
      } finally {
        setLoading(false);
      }
    };

    recupererEtatParking();
  }, []);

  useEffect(() => {
    const ws = new WebSocket(WS_URL);

    ws.onopen = () => {
      console.log('Connexion WebSocket etablie !');
    };

    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);

      if (message.type === 'MQTT_UPDATE') {
        const { topic, value } = message;

        if (topic === 'smartparking/places/P01') {
          setParking((ancien) => ({ ...ancien, P01: value }));
        } else if (topic === 'smartparking/places/P02') {
          setParking((ancien) => ({ ...ancien, P02: value }));
        } else if (topic === 'smartparking/barriere/etat') {
          setParking((ancien) => ({ ...ancien, barriere: value }));
        }
      }
    };

    ws.onerror = (error) => {
      console.error('Erreur WebSocket :', error);
    };

    return () => {
      ws.close();
    };
  }, []);

  const places = [parking.P01, parking.P02];

  const total = 2;

  const libres = places.filter((etat) => etat === 'Libre').length;

  const occupees = places.filter(
    (etat) => etat === 'Occupee' || etat === 'Occupée',
  ).length;

  const parkingComplet = libres === 0;

  const etatGlobal = parkingComplet
    ? 'Parking complet'
    : 'Places disponibles';


  const ouvrirBarriere = async () => {
      try {
        const response = await fetch(`${API_URL}/api/barriere`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            commande: 'OUVRIR',
          }),
        });

        const resultat = await response.json();

        console.log('Commande ouverture :', resultat);
      } catch (error) {
        console.error('Erreur ouverture barriere :', error);
      }
    };

  const fermerBarriere = async () => {
    try {
      const response = await fetch(`${API_URL}/api/barriere`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          commande: 'FERMER',
        }),
      });

      const resultat = await response.json();

      console.log('Commande fermeture :', resultat);
    } catch (error) {
      console.error('Erreur fermeture barriere :', error);
    }
  };

  const toggleBarriere = () => {
    if (parking.barriere === 'OUVERTE') {
      fermerBarriere();
    } else {
      ouvrirBarriere();
    }
  };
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
            <Text style={styles.number}>{total}</Text>
          </View>

          <View style={[styles.card, styles.freeCard]}>
            <Text>Libres</Text>
            <Text style={styles.number}>{libres}</Text>
          </View>

          <View style={[styles.card, styles.occupiedCard]}>
            <Text>Occupées</Text>
            <Text style={styles.number}>{occupees}</Text>
          </View>
        </View>
        {/* Etat global du parking */}
        <View style={styles.globalStatus}>
          <Text style={styles.globalStatusText}>
            {etatGlobal}
          </Text>
        </View>
        {/* Etat de la barriere */}
        <View style={styles.barrierStatus}>
          <Text style={styles.barrierStatusText}>
            Barrière : {parking.barriere}
          </Text>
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
          <Text style={styles.sectionTitle}>Liste des places</Text>

          <FlatList
            data={[
              { id: 'P01', state: parking.P01 },
              { id: 'P02', state: parking.P02 },
            ]}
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

          <Pressable
            style={styles.secondaryButton}
            onPress={toggleBarriere}
          >
            <Text style={styles.secondaryButtonText}>
              {
                parking.barriere === 'OUVERTE' ? 'Fermer la barrière' : 'Ouvrir la barrière'
              }
            </Text>
          </Pressable>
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
    color: '#032B59',
  },

  placeholder: {
    color: '#94A3B8',
  },

  statsZone: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  globalStatus: {
    backgroundColor: '#EBF3FF',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },

  globalStatusText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#032B59',
  },
  barrierStatus: {
    backgroundColor: '#FFF7ED',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FED7AA',
  },

  barrierStatusText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#9A3412',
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
    borderBottomColor: '#E2E8F0',
  },

  spotText: {
    fontSize: 15,
    color: '#334155',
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
