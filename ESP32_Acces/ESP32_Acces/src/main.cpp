
#include <Arduino.h>
#include <WiFi.h>
#include <PubSubClient.h>
#include <LiquidCrystal_I2C.h>
#include <ESP32Servo.h>
#include "secrets.h" // identifiants MQTT (fichier ignore par Git)


// LEDs globales du parking
#define LED_VERTE 25
#define LED_ROUGE 26

// Configuration MQTT
const char* mqtt_server = "host.wokwi.internal";//host.wokwi.internal
const int mqtt_port = 1883;

const char* mqtt_user = MQTT_USER;
const char* mqtt_password = MQTT_PASSWORD;

// Topics MQTT
const char* topic_P01 = "smartparking/places/P01";
const char* topic_P02 = "smartparking/places/P02";
const char* topic_barriere = "smartparking/barriere/commande";
const char* topic_etat_barriere = "smartparking/barriere/etat";
const char* topic_status = "smartparking/status/esp32_acces";


// Client Wi-Fi
WiFiClient espClient;

// Client MQTT
PubSubClient client(espClient);
// Configuration de l'ecran LCD
LiquidCrystal_I2C lcd(0x27, 16, 2);

// Configuration du servomoteur
#define SERVO_PIN 18

Servo barriere;

// Etat actuel de la barriere
bool barriereOuverte = false;

void publierEtatBarriere();

 // États des places de parking
bool placeP01Occupee = false;
bool placeP02Occupee = false;


void callback(char* topic, byte* payload, unsigned int length) {

    // Convertir le message MQTT en String
    String message = "";

    for (unsigned int i = 0; i < length; i++) {
        message += (char)payload[i];
    }

    // Vérifier le topic et mettre à jour l'état
    if (strcmp(topic, topic_P01) == 0) {
        placeP01Occupee = (message == "Occupee");
    }

    else if (strcmp(topic, topic_P02) == 0) {
        placeP02Occupee = (message == "Occupee");
    }

    // Afficher les informations reçues
    Serial.print("Message recu | Topic : ");
    Serial.print(topic);
    Serial.print(" | Etat : ");
    Serial.println(message);


    // Gestion des commandes de la barriere
    if (strcmp(topic, topic_barriere) == 0) {

        if (message == "OUVRIR") {

            if (!placeP01Occupee || !placeP02Occupee) {

                Serial.println("Acces autorise - Ouverture de la barriere");

                barriere.write(90);
                barriereOuverte = true;

                publierEtatBarriere();

            } else {
                Serial.println("[TENTATIVE] Parking complet - Acces refuse");
            }
        }

        // SORTIE et URGENCE : ouvrir meme si le parking est complet
        else if (message == "SORTIE" || message == "URGENCE") {

            Serial.print("Ouverture de la barriere - Commande : ");
            Serial.println(message);

            barriere.write(90);
            barriereOuverte = true;

            publierEtatBarriere();
        }

        else if (message == "FERMER") {

            Serial.println("Fermeture de la barriere");

            barriere.write(0);
            barriereOuverte = false;

            publierEtatBarriere();
        }

        else {
            Serial.print("[ERREUR] Commande inconnue : ");
            Serial.println(message);
        }
    }


    
}


void afficherParking() {
    lcd.clear();

    lcd.setCursor(0, 0);
    lcd.print("P01: ");
    lcd.print(placeP01Occupee ? "Occupee" : "Libre");

    lcd.setCursor(0, 1);
    lcd.print("P02: ");
    lcd.print(placeP02Occupee ? "Occupee" : "Libre");
}


void gererLEDsGlobales() {
    bool parkingComplet = placeP01Occupee && placeP02Occupee;

    if (parkingComplet) {
        digitalWrite(LED_VERTE, LOW);
        digitalWrite(LED_ROUGE, HIGH);
    } else {
        digitalWrite(LED_VERTE, HIGH);
        digitalWrite(LED_ROUGE, LOW);
    }
}


// Publier l'etat actuel de la barriere
void publierEtatBarriere() {

    const char* etat = barriereOuverte ? "OUVERTE" : "FERMEE";

    bool resultat = client.publish(topic_etat_barriere, etat, true);

    Serial.print("Etat barriere publie : ");

    if (resultat) {
        Serial.println(etat);
    } else {
        Serial.println("[ERREUR] Echec de publication");
    }
}


void reconnectMQTT() {

    while (!client.connected()) {

        Serial.println("[TENTATIVE] Connexion au broker MQTT...");

        // LWT : le broker publie "offline" a notre place si la connexion est perdue
        if (client.connect("ESP32_Acces", mqtt_user, mqtt_password,
                           topic_status, 1, true, "offline")) {

            Serial.println("[CONNEXION] Connexion MQTT reussie !");

            // Signaler que l'objet est en ligne (message conserve par le broker)
            client.publish(topic_status, "online", true);

            // Renvoyer l'etat reel de la barriere apres un demarrage ou une coupure
            publierEtatBarriere();

            // S'abonner aux topics MQTT
            bool subP01 = client.subscribe(topic_P01);
            bool subP02 = client.subscribe(topic_P02);
            bool subBarriere = client.subscribe(topic_barriere);

            // Afficher les resultats
            Serial.print("Abonnement P01 : ");
            Serial.println(subP01 ? "OK" : "ECHEC");

            Serial.print("Abonnement P02 : ");
            Serial.println(subP02 ? "OK" : "ECHEC");

            Serial.print("Abonnement barriere : ");
            Serial.println(subBarriere ? "OK" : "ECHEC");
        }

        else {

            Serial.print("[ERREUR] Echec MQTT, code : ");
            Serial.println(client.state());

            Serial.println("Nouvelle tentative dans 5 secondes...");
            delay(5000);
        }
    }
}




void setup() {

    Serial.begin(115200);

    // Configuration des LEDs
    pinMode(LED_VERTE, OUTPUT);
    pinMode(LED_ROUGE, OUTPUT);

    // Initialisation du servomoteur
    barriere.attach(SERVO_PIN); // permet d'attacher le servomoteur a gpio 18
    barriere.write(0); // place le servomoteur a 0 degre, donc la position est ferme 

    // Initialisation de l'ecran LCD
    lcd.init();
    lcd.backlight();
    lcd.clear();

    lcd.setCursor(0, 0);
    lcd.print("Smart Parking");

    lcd.setCursor(0, 1);
    lcd.print("Initialisation...");

    // Connexion Wi-Fi
    WiFi.begin("Wokwi-GUEST", "");

    Serial.print("[TENTATIVE] Connexion Wi-Fi");

    while (WiFi.status() != WL_CONNECTED) {
        delay(500);
        Serial.print(".");
    }

    Serial.println();
    Serial.println("[CONNEXION] Wi-Fi connecte avec succes !");

    // Configuration du broker MQTT
    client.setServer(mqtt_server, mqtt_port);
    // Configuration du Keep Alive MQTT
    client.setKeepAlive(10);

    // Associer la fonction callback
    client.setCallback(callback);

    // Connexion MQTT
    reconnectMQTT();
}



void loop() {

    // Verifier la connexion MQTT
    if (!client.connected()) {
        Serial.println("[COUPURE] Connexion MQTT perdue");
        reconnectMQTT();
    }

    // Traiter les messages MQTT
    client.loop();

    // Actualiser l'affichage uniquement si un etat change
    static bool ancienP01 = false;
    static bool ancienP02 = false;
    static bool premierAffichage = true;

    if (premierAffichage ||
        placeP01Occupee != ancienP01 ||
        placeP02Occupee != ancienP02) {

        afficherParking();
        gererLEDsGlobales();

        ancienP01 = placeP01Occupee;
        ancienP02 = placeP02Occupee;

        premierAffichage = false;
    }

    delay(10);
}