// Charger les variables d'environnement
require("dotenv").config();
// Bibliotheques pour le serveur HTTP et WebSocket
const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const cors = require("cors");

// Importer la bibliothèque MQTT
const mqtt = require("mqtt");

// Initialisation de l'application Express
const app = express();

// Autoriser les requetes HTTP provenant de l'application mobile
app.use(cors());

// Permettre au serveur de recevoir des donnees JSON
app.use(express.json());

// Creation du serveur HTTP
const httpServer = http.createServer(app);

// Creation du serveur WebSocket
const wss = new WebSocket.Server({
    server: httpServer
});

// Etat global du parking
const etatParking = {
    P01: "Inconnu",
    P02: "Inconnu",
    barriere: "Inconnue"
};

// API REST : recuperer l'etat actuel du parking
app.get("/api/parking", (req, res) => {
    res.json({
        success: true,
        data: etatParking
    });
});

// API REST : commander la barriere
app.post("/api/barriere", (req, res) => {
    const { commande } = req.body;

    if (commande !== "OUVRIR" && commande !== "FERMER") {
        return res.status(400).json({
            success: false,
            message: "Commande invalide"
        });
    }

    mqttClient.publish(
        "smartparking/barriere/commande",
        commande,
        (error) => {
            if (error) {
                return res.status(500).json({
                    success: false,
                    message: "Erreur lors de l'envoi de la commande MQTT"
                });
            }

            res.json({
                success: true,
                message: "Commande envoyee : " + commande
            });
        }
    );
});
console.log("Serveur HTTP et WebSocket initialises !");

// Gestion des connexions WebSocket
wss.on("connection", (ws) => {

    console.log("Nouveau client WebSocket connecte !");

    // Envoyer un message de bienvenue au client
    ws.send(JSON.stringify({
        type: "CONNECTION",
        message: "Connexion WebSocket etablie avec succes !"
    }));

    // Detecter la deconnexion du client
    ws.on("close", () => {
        console.log("Client WebSocket deconnecte.");
    });
    // Envoyer l'etat actuel du parking au nouveau client
    ws.send(JSON.stringify({
        type: "PARKING_STATE",
        data: etatParking
    }));

    // Gerer les erreurs WebSocket
    ws.on("error", (error) => {
        console.error("Erreur WebSocket :", error.message);
    });

});

// Diffuser un message a tous les clients WebSocket connectes
function diffuserAuxClients(donnees) {

    const messageJSON = JSON.stringify(donnees);

    wss.clients.forEach((client) => {

        if (client.readyState === WebSocket.OPEN) {
            client.send(messageJSON);
        }

    });
}

// Configuration du broker MQTT
const mqttClient = mqtt.connect({
    host: process.env.MQTT_HOST,
    port: Number(process.env.MQTT_PORT),
    username: process.env.MQTT_USERNAME,
    password: process.env.MQTT_PASSWORD,

    clientId: "smartparking_node_server",
    reconnectPeriod: 5000
});

// Topics que le serveur doit écouter
const topics = [
    "smartparking/places/P01",
    "smartparking/places/P02",
    "smartparking/barriere/etat"
];

// Lorsque le serveur se connecte au broker
mqttClient.on("connect", () => {

    console.log("Connexion MQTT reussie depuis Node.js !");

    // S'abonner aux topics
    mqttClient.subscribe(topics, (error) => {

        if (error) {
            console.error("Erreur abonnement MQTT :", error);
        } else {
            console.log("Abonnement aux topics MQTT reussi !");
            topics.forEach(topic => {
                console.log("Topic ecoute :", topic);
            });
        }
    });
});

// Lorsqu'un message MQTT est reçu
mqttClient.on("message", (topic, payload) => {

    const message = payload.toString();

    // Mettre a jour l'etat global du parking
    if (topic === "smartparking/places/P01") {
        etatParking.P01 = message;
    } else if (topic === "smartparking/places/P02") {
        etatParking.P02 = message;
    } else if (topic === "smartparking/barriere/etat") {
        etatParking.barriere = message;
    }

    console.log("===== MESSAGE MQTT RECU =====");
    console.log("Topic :", topic);
    console.log("Message :", message);
    console.log("=============================");

    // Preparer les donnees pour les clients WebSocket
    const donnees = {
        type: "MQTT_UPDATE",
        topic: topic,
        value: message
    };

    // Transmettre les donnees aux clients connectes
    diffuserAuxClients(donnees);
});

// Gestion des erreurs
mqttClient.on("error", (error) => {
    console.error("Erreur MQTT :", error.message);
});

// Lors d'une tentative de reconnexion
mqttClient.on("reconnect", () => {
    console.log("Tentative de reconnexion MQTT...");
});


// Port du serveur
const PORT = Number(process.env.PORT) || 3000;

// Demarrer le serveur HTTP et WebSocket
httpServer.listen(PORT, "0.0.0.0", () => {
    console.log("--------------------------------");
    console.log("Smart Parking Server demarre !");
    console.log("Serveur HTTP : http://localhost:" + PORT);
    console.log("Serveur WebSocket : ws://localhost:" + PORT);
    console.log("--------------------------------");
});