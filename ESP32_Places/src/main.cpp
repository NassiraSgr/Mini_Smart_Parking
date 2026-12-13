
#include <Arduino.h>
#include <WiFi.h>
#include <PubSubClient.h>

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
const char* mqtt_server = "host.wokwi.internal";
const int mqtt_port = 1883;

const char* mqtt_user = "smartparking";
const char* mqtt_password = "NaSsira22";

// Topics MQTT
const char* topic_P01 = "smartparking/places/P01";
const char* topic_P02 = "smartparking/places/P02";

// Client Wi-Fi et client MQTT
WiFiClient espClient;
PubSubClient client(espClient);



float mesurerDistance(int trigPin, int echoPin) {

    digitalWrite(trigPin, LOW);
    delayMicroseconds(2);

    digitalWrite(trigPin, HIGH);
    delayMicroseconds(10);

    digitalWrite(trigPin, LOW);

    long duree = pulseIn(echoPin, HIGH, 30000);

    // Afficher la durée brute reçue
    Serial.print("TRIG GPIO ");
    Serial.print(trigPin);
    Serial.print(" | ECHO GPIO ");
    Serial.print(echoPin);
    Serial.print(" | Duree : ");
    Serial.println(duree);

    if (duree == 0) {
        return -1;
    }

    float distance = (duree * 0.0343) / 2.0;

    return distance;
}


bool estOccupee(float distance) {

    const float SEUIL_OCCUPATION = 50.0;

    if (distance == -1) {
        return false;
    }

    return distance < SEUIL_OCCUPATION;
}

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


void reconnectMQTT() {

    while (!client.connected()) {

        Serial.print("Connexion au broker MQTT...");

        if (client.connect("ESP32_Places", mqtt_user, mqtt_password)) {

            Serial.println("Connexion MQTT reussie !");

        } else {

            Serial.print("Echec MQTT, code : ");
            Serial.println(client.state());

            Serial.println("Nouvelle tentative dans 5 secondes...");
            delay(5000);
        }
    }
}


void publierEtatParking(const char* topic, bool occupee) {

    const char* etat = occupee ? "Occupee" : "Libre";

    client.publish(topic, etat, true);

    Serial.print("Publication MQTT | Topic : ");
    Serial.print(topic);
    Serial.print(" | Etat : ");
    Serial.println(etat);
}

// Fonction exécutée une seule fois au démarrage
void setup() {

    // Initialisation de la communication série
    Serial.begin(115200);
    // Connexion au Wi-Fi de Wokwi
    Serial.println();
    Serial.println("Connexion au Wi-Fi...");

    WiFi.begin("Wokwi-GUEST", "");//demander a esp32 de se connecter au wifi wokwi

    while (WiFi.status() != WL_CONNECTED) { //WL_CONNECTED indique que la connexion est etablie
        delay(500);
        Serial.print(".");
    }

    Serial.println();
    Serial.println("Wi-Fi connecte avec succes !");
    Serial.print("Adresse IP : ");
    Serial.println(WiFi.localIP());//affiche l'adresse ip attribue a esp32


    // Configuration du serveur MQTT
    client.setServer(mqtt_server, mqtt_port);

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

// Fonction exécutée continuellement

// void loop() {

//     // Mesurer la distance de la place P01
//     float distanceP01 = mesurerDistance(TRIG_P01, ECHO_P01);

//     // Mesurer la distance de la place P02
//     float distanceP02 = mesurerDistance(TRIG_P02, ECHO_P02);

//     // Afficher les résultats
//     Serial.println("===== SMART PARKING =====");

//     if (distanceP01 == -1) {
//         Serial.println("P01 : Aucune mesure recue");
//     } else {
//         Serial.print("P01 : ");
//         Serial.print(distanceP01);
//         Serial.println(" cm");
//     }

//     if (distanceP02 == -1) {
//         Serial.println("P02 : Aucune mesure recue");
//     } else {
//         Serial.print("P02 : ");
//         Serial.print(distanceP02);
//         Serial.println(" cm");
//     }

//     Serial.println("=========================");

//     delay(1000);
// }


void loop() {

    // Vérifier la connexion MQTT
    if (!client.connected()) {
        reconnectMQTT();
    }

    client.loop();

    float distanceP01 = mesurerDistance(TRIG_P01, ECHO_P01);
    float distanceP02 = mesurerDistance(TRIG_P02, ECHO_P02);

    // Déterminer l'état de chaque place
    bool occupeeP01 = estOccupee(distanceP01);
    bool occupeeP02 = estOccupee(distanceP02);

    // Publier les états sur MQTT
    publierEtatParking(topic_P01, occupeeP01);
    publierEtatParking(topic_P02, occupeeP02);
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