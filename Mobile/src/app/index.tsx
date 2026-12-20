import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomTabInset } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useJournal } from '@/context/journal-context';
import { WS_URL } from '@/services/api';


type ParkingState = {
  P01: string;
  P02: string;
  barriere: string;
};
// Commandes de la barrière (admin seulement)
const COMMANDES = [
  { commande: 'OUVRIR', nom: 'Ouvrir' },
  { commande: 'FERMER', nom: 'Fermer' },
  { commande: 'SORTIE', nom: 'Sortie' },
  { commande: 'URGENCE', nom: 'Urgence' },
];
// Délai avant une nouvelle tentative de connexion WebSocket
const DELAI_RECONNEXION_MS = 3000;
// Code envoyé par le serveur quand le token est refusé
const CODE_TOKEN_REFUSE = 4001;
// Noms affichés pour les objets du parking
const NOMS_OBJETS: Record<string, string> = {
  esp32_places: 'ESP32 des places',
  esp32_acces: 'ESP32 de la barrière',
};
// Définir l'état initial du parking
const INITIAL_STATE: ParkingState = {
  P01: 'Inconnu',
  P02: 'Inconnu',
  barriere: 'Inconnue',
};
// Composant principal de l'application
export default function Index() {
  const [parking, setParking] = useState<ParkingState>(INITIAL_STATE);// État du parking( barriere ouverte ou fermer et aussi les places libres ou occuppés)
  const { session, deconnecter, appeler } = useAuth();
  const { ajouterEvenement } = useJournal();
  const [connecte, setConnecte] = useState(false);// WebSocket connecté ou non
  const [message, setMessage] = useState({ texte: '', erreur: false });// Résultat de la dernière commande
  const token = session?.token;
  const estAdmin = session?.role === 'admin';

// Connexion WebSocket avec le token : le serveur envoie d'abord l'état complet, puis les mises à jour
  useEffect(() => {
    if (!token) return;

    let ws: WebSocket;
    let minuterie: ReturnType<typeof setTimeout>;
    let arrete = false; // écran fermé ou déconnexion volontaire
    let coupureTracee = false; // une seule trace par coupure

    const connecterWebSocket = () => {
      ws = new WebSocket(`${WS_URL}/?token=${encodeURIComponent(token)}`);

      ws.onmessage = (event) => {// Lorsque le serveur envoie un message, le traiter
        if (arrete) return;
        const recu = JSON.parse(event.data);// Convertir le message JSON en objet JavaScript

        // Premier message : le token est accepté
        if (recu.type === 'CONNECTION') {
          setConnecte(true);
          if (coupureTracee) {
            ajouterEvenement('RECONNEXION', 'Connexion au serveur rétablie.');
            coupureTracee = false;
          }
        }

        // État complet, envoyé aussi après une reconnexion
        if (recu.type === 'PARKING_STATE') {
          setParking(recu.data);
        }

        if (recu.type === 'MQTT_UPDATE') {
          const { topic, value } = recu;// Extraire le topic et la valeur du message

          if (topic === 'smartparking/places/P01') {
            setParking((ancien) => ({ ...ancien, P01: value }));
          } else if (topic === 'smartparking/places/P02') {
            setParking((ancien) => ({ ...ancien, P02: value }));
          } else if (topic === 'smartparking/barriere/etat') {
            setParking((ancien) => ({ ...ancien, barriere: value }));
          } else if (topic.startsWith('smartparking/status/')) {
            const nom = NOMS_OBJETS[topic.split('/').pop()];
            if (nom && value === 'offline') {
              ajouterEvenement('COUPURE', `${nom} hors ligne.`);
            } else if (nom) {
              ajouterEvenement('RECONNEXION', `${nom} en ligne.`);
            }
          }
        }
      };

      ws.onclose = (event) => {// Connexion perdue ou refusée
        if (arrete) return;
        setConnecte(false);

        // Token refusé ou expiré : retour à l'écran de connexion
        if (event.code === CODE_TOKEN_REFUSE) {
          ajouterEvenement('REFUS', 'Session refusée par le serveur.');
          deconnecter('Votre session a expiré. Reconnectez-vous.');
          return;
        }

        if (!coupureTracee) {
          coupureTracee = true;
          ajouterEvenement('COUPURE', 'Serveur injoignable, reconnexion automatique en cours.');
        }
        minuterie = setTimeout(connecterWebSocket, DELAI_RECONNEXION_MS);
      };
    };

    connecterWebSocket();

    return () => {// Nettoyer la connexion WebSocket lorsque le composant est démonté
      arrete = true;
      clearTimeout(minuterie);
      ws.close();
    };
  }, [token, ajouterEvenement, deconnecter]);
  // Calculer le nombre de places libres et occupées
  const places = [parking.P01, parking.P02];

  const total = 2;

  const libres = places.filter((etat) => etat === 'Libre').length;

  const occupees = places.filter(
    (etat) => etat === 'Occupee' || etat === 'Occupée',
  ).length;

  const parkingComplet = occupees >= total;
  // Déterminer l'état global du parking
  const etatGlobal = parkingComplet
    ? 'Parking complet'
    : libres > 0
      ? 'Places disponibles'
      : 'État des places inconnu';

  // Envoyer une commande de barrière à l'API (OUVRIR, FERMER, SORTIE ou URGENCE)
  const envoyerCommande = async (commande: string) => {
    try {
      await appeler('/api/barriere', { commande });
      setMessage({ texte: `Commande ${commande} envoyée.`, erreur: false });
    } catch (error) {
      setMessage({ texte: (error as Error).message, erreur: true });
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.mainContainer}>
        {/* Zone 1 : Header */}
        <View style={styles.headerZone}>
          <Text style={styles.headerText}>Smart Parking</Text>
          <Text style={styles.subtitle}>
            Gestion intelligente du parking du campus
          </Text>
          <View style={styles.sessionRow}>
            <Text style={styles.subtitle}>
              {session?.username} ({session?.role})
            </Text>
            <Pressable onPress={() => deconnecter()} hitSlop={10}>
              <Text style={styles.logoutText}>Se déconnecter</Text>
            </Pressable>
          </View>
        </View>

        {/* Serveur injoignable : les valeurs affichées peuvent être anciennes */}
        {!connecte ? (
          <View style={styles.offlineBanner}>
            <Text style={styles.errorText}>
              Connexion au serveur en cours... Les états affichés peuvent être anciens.
            </Text>
          </View>
        ) : null}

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

          {[
            { id: 'P01', state: parking.P01 },
            { id: 'P02', state: parking.P02 },
          ].map((item) => (
            <View key={item.id} style={styles.spotRow}>
              <Text style={styles.spotText}>
                {item.id} - {item.state}
              </Text>
            </View>
          ))}
        </View>
        {/* Zone 5 : Actions */}
        <View style={styles.actionsZone}>
          <View style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Voir sur la carte</Text>
          </View>

          {/* Commandes de la barrière : admin seulement */}
          {estAdmin ? (
            <View style={styles.commandsRow}>
              {COMMANDES.map(({ commande, nom }) => (
                <Pressable
                  key={commande}
                  style={[
                    styles.secondaryButton,
                    styles.commandButton,
                    commande === 'URGENCE' && styles.urgencyButton,
                  ]}
                  onPress={() => envoyerCommande(commande)}
                >
                  <Text
                    style={[
                      styles.secondaryButtonText,
                      commande === 'URGENCE' && styles.errorText,
                    ]}
                  >
                    {nom}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          {message.texte ? (
            <Text style={message.erreur ? styles.errorText : styles.successText}>
              {message.texte}
            </Text>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
// Styles pour l'application  
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FBFF',
  },

  mainContainer: {
    flexGrow: 1,
    padding: 16,
    paddingBottom: BottomTabInset + 16,
    gap: 16,
  },

  headerZone: {
    gap: 5,
  },

  sessionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  logoutText: {
    color: '#0066FF',
    fontWeight: 'bold',
  },

  offlineBanner: {
    backgroundColor: '#FEE2E2',
    borderRadius: 12,
    padding: 12,
  },

  errorText: {
    color: '#B91C1C',
  },

  successText: {
    color: '#166534',
  },

  commandsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },

  commandButton: {
    flexGrow: 1,
    flexBasis: '45%',
  },

  urgencyButton: {
    borderColor: '#B91C1C',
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
