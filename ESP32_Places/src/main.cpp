
#include <Arduino.h>
#include <WiFi.h>
#include <PubSubClient.h>
#include "secrets.h" // identifiants MQTT (fichier ignore par Git)

#define TRIG_P01 5
#define ECHO_P01 18

#define TRIG_P02 19
#define ECHO_P02 21

#define LED_RED_P01 25
#define LED_GREEN_P01 26

#define LED_RED_P02 27
#define LED_GREEN_P02 14

// ===== CONFIGURATION MQTT =====

// Informations du broker MQTT
const char* mqtt_server = "host.wokwi.internal";// host.wokwi.internal
const int mqtt_port = 1883;

const char* mqtt_user = MQTT_USER;
const char* mqtt_password = MQTT_PASSWORD;

// Topics MQTT
const char* topic_P01 = "smartparking/places/P01";
const char* topic_P02 = "smartparking/places/P02";
const char* topic_status = "smartparking/status/esp32_places";

// Nombre de mesures identiques avant de valider un changement d'etat
const int NB_MESURES = 3;

// Resultats possibles d'une mesure
const int ETAT_INCONNU = -2;
const int ERREUR_CAPTEUR = -1;
const int ETAT_LIBRE = 0;
const int ETAT_OCCUPEE = 1;

// Suivi de l'anti-rebond pour une place
struct SuiviPlace {
    int derniereMesure;   // resultat de la derniere mesure
    int compteur;         // nombre de mesures identiques a la suite
    int etatPublie;       // dernier etat valide publie (Libre / Occupee)
    bool enErreur;        // capteur en erreur (pour ne l'afficher qu'une fois)
};

SuiviPlace suiviP01 = {ETAT_INCONNU, 0, ETAT_INCONNU, false};
SuiviPlace suiviP02 = {ETAT_INCONNU, 0, ETAT_INCONNU, false};

void republierEtats();

// Client Wi-Fi et client MQTT
WiFiClient espClient;
PubSubClient client(espClient);


//Fonction qui permet de musuré la distance
float mesurerDistance(int trigPin, int echoPin) {

    digitalWrite(trigPin, LOW);
    delayMicroseconds(2);

    digitalWrite(trigPin, HIGH);
    delayMicroseconds(10);

    digitalWrite(trigPin, LOW);
//mesure la durée du signal (d'echo) reçu par le capteur ultrason
    long duree = pulseIn(echoPin, HIGH, 30000);

    // Afficher la durée brute reçue
    Serial.print("TRIG GPIO ");
    Serial.print(trigPin);
    Serial.print(" | ECHO GPIO ");
    Serial.print(echoPin);
    Serial.print(" | Duree : ");
    Serial.println(duree);
    //
    if (duree == 0) {
        return -1;
    }

    float distance = (duree * 0.0343) / 2.0; //convention en cm

    return distance;
}

// Fonction pour déterminer si une place est occupée en fonction de la distance mesurée
bool estOccupee(float distance) {

    const float SEUIL_OCCUPATION = 50.0;

    if (distance == -1) {
        return false;
    }

    return distance < SEUIL_OCCUPATION;
}
// Fonction pour gérer l'état des LEDs en fonction de la distance mesurée
void gererLEDs(float distance, int ledRouge, int ledVerte) {

    if (distance == -1) {
        // Aucune mesure : éteindre les deux LEDs
        digitalWrite(ledRouge, LOW);
        digitalWrite(ledVerte, LOW);
    }
    else if (estOccupee(distance)) {
        // Place occupée
        digitalWrite(ledRouge, HIGH);
        digitalWrite(ledVerte, LOW);
    }
    else {
        // Place libre
        digitalWrite(ledRouge, LOW);
        digitalWrite(ledVerte, HIGH);
    }
}

// Fonction pour se reconnecter au broker MQTT si la connexion est perdue
void reconnectMQTT() {
   
    while (!client.connected()) {

        Serial.println("[TENTATIVE] Connexion au broker MQTT...");

        // LWT : le broker publie "offline" a notre place si la connexion est perdue
        if (client.connect("ESP32_Places", mqtt_user, mqtt_password,
                           topic_status, 1, true, "offline")) {

            Serial.println("[CONNEXION] Connexion MQTT reussie !");

            // Signaler que l'objet est en ligne (message conserve par le broker)
            client.publish(topic_status, "online", true);
            

            // c'est juste pour le teste / a supprime par la suite 
            bool resultat = client.publish(
                "smartparking/barriere/commande",
                "OUVRIR"
            );

            Serial.print("[TEST ACL] Tentative de publication : ");
            Serial.println(resultat ? "Acceptee par le client" : "Echec");

            // Renvoyer les derniers etats connus apres une coupure
            republierEtats();

        } else {

            Serial.print("[ERREUR] Echec MQTT, code : ");
            Serial.println(client.state());

            Serial.println("Nouvelle tentative dans 5 secondes...");
            delay(5000);
        }
    }
}

// Fonction pour publier l'état d'une place sur MQTT
void publierEtatParking(const char* topic, bool occupee) {

    const char* etat = occupee ? "Occupee" : "Libre";

    bool resultat = client.publish(topic, etat, true);

    Serial.print(resultat ? "Publication MQTT | Topic : " : "[ERREUR] Echec de publication | Topic : ");
    Serial.print(topic);
    Serial.print(" | Etat : ");
    Serial.println(etat);
}

// Fonction pour renvoyer les derniers etats valides apres une reconnexion
void republierEtats() {

    if (suiviP01.etatPublie != ETAT_INCONNU) {
        publierEtatParking(topic_P01, suiviP01.etatPublie == ETAT_OCCUPEE);
    }

    if (suiviP02.etatPublie != ETAT_INCONNU) {
        publierEtatParking(topic_P02, suiviP02.etatPublie == ETAT_OCCUPEE);
    }
}

// Fonction anti-rebond : publie seulement si l'etat change
// et si les 3 dernieres mesures sont identiques
void traiterMesure(const char* nom, const char* topic, float distance, SuiviPlace &suivi) {

    int mesure;

    if (distance == -1) {
        mesure = ERREUR_CAPTEUR;
    } else {
        mesure = estOccupee(distance) ? ETAT_OCCUPEE : ETAT_LIBRE;
    }

    // Compter les mesures identiques a la suite
    if (mesure == suivi.derniereMesure) {
        if (suivi.compteur < NB_MESURES) {
            suivi.compteur++;
        }
    } else {
        suivi.derniereMesure = mesure;
        suivi.compteur = 1;
    }

    // Pas encore assez de mesures identiques
    if (suivi.compteur < NB_MESURES) {
        return;
    }

    // Erreur capteur : on garde le dernier etat valide, on ne publie pas "Libre"
    if (mesure == ERREUR_CAPTEUR) {
        if (!suivi.enErreur) {
            Serial.print("[ERREUR] Capteur sans reponse : ");
            Serial.println(nom);
            suivi.enErreur = true;
        }
        return;
    }

    suivi.enErreur = false;

    // Publier uniquement si l'etat a change
    if (mesure != suivi.etatPublie) {
        suivi.etatPublie = mesure;
        publierEtatParking(topic, mesure == ETAT_OCCUPEE);
    }
}

// Fonction exécutée une seule fois au démarrage
void setup() {

    // Initialisation de la communication série
    Serial.begin(115200);
    // Connexion au Wi-Fi de Wokwi
    Serial.println();
    Serial.println("[TENTATIVE] Connexion au Wi-Fi...");

    WiFi.begin("Wokwi-GUEST", "");//demander a esp32 de se connecter au wifi wokwi

    while (WiFi.status() != WL_CONNECTED) { //WL_CONNECTED indique que la connexion est etablie
        delay(500);
        Serial.print(".");
    }

    Serial.println();
    Serial.println("[CONNEXION] Wi-Fi connecte avec succes !");
    Serial.print("Adresse IP : ");
    Serial.println(WiFi.localIP());//affiche l'adresse ip attribue a esp32


    // Configuration du serveur MQTT
    client.setServer(mqtt_server, mqtt_port);
    // Keep Alive court pour detecter rapidement une coupure (LWT)
    client.setKeepAlive(10);

    // Connexion au broker MQTT
    reconnectMQTT();

    pinMode(TRIG_P01, OUTPUT);
    pinMode(ECHO_P01, INPUT);

    pinMode(TRIG_P02, OUTPUT);
    pinMode(ECHO_P02, INPUT);

    pinMode(LED_RED_P01, OUTPUT);
    pinMode(LED_GREEN_P01, OUTPUT);
    pinMode(LED_RED_P02, OUTPUT);
    pinMode(LED_GREEN_P02, OUTPUT);

    Serial.println("   SMART PARKING - ESP32 PLACES");
    Serial.println("Initialisation des capteurs et des LEDs terminée.");

}



void loop() {

    // Vérifier la connexion MQTT
    if (!client.connected()) {
        Serial.println("[COUPURE] Connexion MQTT perdue");
        reconnectMQTT();
    }

    client.loop();

    float distanceP01 = mesurerDistance(TRIG_P01, ECHO_P01);
    float distanceP02 = mesurerDistance(TRIG_P02, ECHO_P02);

    // Valider les mesures et publier les changements d'état sur MQTT
    traiterMesure("P01", topic_P01, distanceP01, suiviP01);
    traiterMesure("P02", topic_P02, distanceP02, suiviP02);

    // Gestion des LEDs de P01
    gererLEDs(distanceP01, LED_RED_P01, LED_GREEN_P01);

    // Gestion des LEDs de P02
    gererLEDs(distanceP02, LED_RED_P02, LED_GREEN_P02);

    Serial.println("===== SMART PARKING =====");

    if (distanceP01 == -1) {
        Serial.println("P01 : Aucune mesure recue");
    } else {
        Serial.print("P01 : ");
        Serial.print(distanceP01);
        Serial.print(" cm - ");
        Serial.println(estOccupee(distanceP01) ? "Occupee" : "Libre");
    }

    if (distanceP02 == -1) {
        Serial.println("P02 : Aucune mesure recue");
    } else {
        Serial.print("P02 : ");
        Serial.print(distanceP02);
        Serial.print(" cm - ");
        Serial.println(estOccupee(distanceP02) ? "Occupee" : "Libre");
    }

    Serial.println("=========================");

    delay(1000);
}