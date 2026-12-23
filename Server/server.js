// Charger les variables d'environnement
require("dotenv").config();
// Bibliotheques pour le serveur HTTP et WebSocket
const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const cors = require("cors");

// Importer la bibliothèque MQTT
const mqtt = require("mqtt");

// Modules de securite et d'audit
// const { ajouterLog } = require("./db");
const {
    connecterMongoDB, //pour etablir la fonction avec mongo
    enregistrerEvenementParking, //pour enregistrer les changements d'etat recues depuis mosquitto
    enregistrerAuditMongo
} = require("./mongo");
const auth = require("./auth");
const audit = require("./audit");
const historique = require("./historique");
const chatbot = require("./chatbot");
const {
    COMMANDES, antiRafale, parkingComplet, tracerCommande, valeurValide
} = require("./securite");
const { suivreJournalBroker } = require("./journal_broker");
// Connexion a MongoDB avant le demarrage du serveur
const mongoPret = connecterMongoDB();
// Initialisation de l'application Express
const app = express();

// Autoriser les requetes HTTP provenant de l'application mobile
app.use(cors());

// Permettre au serveur de recevoir des donnees JSON
app.use(express.json());

// Routes /api/login et /api/audit
app.use(auth.routeur);
app.use(audit.routeur);
app.use(historique.routeur);
app.use(chatbot.routeur);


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
app.get("/api/parking", auth.verifierToken, (req, res) => {
    res.json({
        success: true,
        data: etatParking
    });
});

// Enregistrer un journal d'audit dans MongoDB
function ajouterLog({ source, type_objet, categorie, statut, details = "" }) {
    mongoPret
        .then(() => {
            return enregistrerAuditMongo({
                source,
                type_objet,
                categorie,
                statut,
                details
            });
        })
        .catch(error => {
            console.error(
                "[ERREUR] Ecriture audit MongoDB :",
                error.message
            );
        });
}

// API REST : commander la barriere (admin seulement)
app.post("/api/barriere", auth.verifierToken, auth.exigerAdmin, antiRafale, (req, res) => {
    const { commande } = req.body || {};

    if (!COMMANDES.includes(commande)) {
        tracerCommande(req, "ANOMALIE", "Commande invalide : " + String(commande).slice(0, 50));
        return res.status(400).json({
            success: false,
            code: "COMMANDE_INVALIDE",
            message: "Commande invalide"
        });
    }

    // Parking complet : seules SORTIE et URGENCE peuvent ouvrir
    if (commande === "OUVRIR" && parkingComplet(etatParking)) {
        tracerCommande(req, "DENIED", "OUVRIR refuse, parking complet");
        return res.status(409).json({
            success: false,
            code: "PARKING_COMPLET",
            message: "Parking complet : ouverture refusee"
        });
    }

    // Broker deconnecte : refuser, pour ne pas executer la commande plus tard
    if (!mqttClient.connected) {
        tracerErreurCommande(req, commande, "broker MQTT deconnecte");
        return res.status(503).json({
            success: false,
            code: "BROKER_DECONNECTE",
            message: "Broker MQTT deconnecte, commande non envoyee"
        });
    }

    mqttClient.publish(
        "smartparking/barriere/commande",
        commande,
        (error) => {
            if (error) {
                tracerErreurCommande(req, commande, error.message);
                return res.status(500).json({
                    success: false,
                    code: "ERREUR_MQTT",
                    message: "Erreur lors de l'envoi de la commande MQTT"
                });
            }

            tracerCommande(req, "OK", "Commande envoyee : " + commande);

            res.json({
                success: true,
                message: "Commande envoyee : " + commande
            });
        }
    );
});

// Tracer une commande qui n'a pas pu etre envoyee au broker
function tracerErreurCommande(req, commande, raison) {
    ajouterLog({
        source: "fog_server",
        type_objet: "serveur Fog",
        categorie: "ERREUR",
        statut: "ANOMALIE",
        details: `Commande ${commande} non envoyee (${raison}) | ${req.utilisateur.username}`
    });
}

// Requete illisible (JSON invalide) : reponse simple, sans details internes
app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    console.error("[ERREUR] Requete HTTP :", error.message);
    const statutHttp = error.status || 500;
    res.status(statutHttp).json({
        success: false,
        code: "REQUETE_INVALIDE",
        message: statutHttp < 500 ? "Requete invalide" : "Erreur interne du serveur"
    });
});

console.log("Serveur HTTP et WebSocket initialises !");

// Tracer un evenement WebSocket de l'application mobile
function tracerWebSocket(categorie, statut, details) {
    ajouterLog({
        source: "Mobile",
        type_objet: "client mobile",
        categorie,
        statut,
        details
    });
}

// Gestion des connexions WebSocket
wss.on("connection", (ws, req) => {

    // Gerer les erreurs WebSocket
    ws.on("error", (error) => {
        tracerWebSocket("ERREUR", "ANOMALIE", "Erreur WebSocket : " + error.message);
    });

    // Token obligatoire : ws://serveur:3000/?token=...
    const token = new URLSearchParams((req.url || "").split("?")[1]).get("token");
    const utilisateur = auth.lireToken(token);

    if (!utilisateur) {
        tracerWebSocket("TENTATIVE", "DENIED", "WebSocket refuse : token absent ou invalide");
        ws.close(4001, "Token invalide");
        return;
    }

    const nomEtRole = `${utilisateur.username} (${utilisateur.role})`;

    console.log("Nouveau client WebSocket connecte !");
    tracerWebSocket("CONNEXION", "OK", "WebSocket connecte : " + nomEtRole);

    // Fermer la connexion quand le token expire
    const finSession = setTimeout(
        () => ws.close(4001, "Token expire"),
        utilisateur.exp * 1000 - Date.now()
    );

    // Detecter les clients disparus sans fermeture (Wi-Fi coupe)
    ws.estVivant = true;
    ws.on("pong", () => {
        ws.estVivant = true;
    });

    // Envoyer un message de bienvenue au client
    ws.send(JSON.stringify({
        type: "CONNECTION",
        message: "Connexion WebSocket etablie avec succes !"
    }));

    // Detecter la deconnexion du client
    ws.on("close", () => {
        clearTimeout(finSession);
        console.log("Client WebSocket deconnecte.");
        tracerWebSocket("COUPURE", "OK", "WebSocket deconnecte : " + nomEtRole);
    });
    // Envoyer l'etat actuel du parking au nouveau client
    ws.send(JSON.stringify({
        type: "PARKING_STATE",
        data: etatParking
    }));

});

// Toutes les 15 secondes : couper les clients qui ne repondent plus
setInterval(() => {
    wss.clients.forEach((client) => {
        if (client.estVivant === false) {
            return client.terminate();
        }
        client.estVivant = false;
        client.ping();
    });
}, 15000);

// Diffuser un message a tous les clients WebSocket connectes
function diffuserAuxClients(donnees) {

    const messageJSON = JSON.stringify(donnees);

    wss.clients.forEach((client) => {

        if (client.readyState === WebSocket.OPEN) {
            client.send(messageJSON);
        }

    });
}

// Topic du statut du serveur (online / offline)
const TOPIC_STATUS_SERVEUR = "smartparking/status/fog_server";

// Configuration du broker MQTT
const mqttClient = mqtt.connect({
    host: process.env.MQTT_HOST,
    port: Number(process.env.MQTT_PORT),
    username: process.env.MQTT_USERNAME,
    password: process.env.MQTT_PASSWORD,

    clientId: "smartparking_node_server",
    reconnectPeriod: 5000,
    keepalive: 10,

    // Ne pas garder les messages en attente si le broker est coupe
    queueQoSZero: false,

    // LWT : publie par le broker si le serveur disparait
    will: {
        topic: TOPIC_STATUS_SERVEUR,
        payload: "offline",
        qos: 1,
        retain: true
    }
});

// Topics que le serveur doit écouter
const topics = [
    "smartparking/places/P01",
    "smartparking/places/P02",
    "smartparking/barriere/etat",
    "smartparking/status/#"
];

// Type de chaque objet du parking (pour l'audit)
const TYPES_OBJETS = {
    esp32_places: "capteur",
    esp32_acces: "actionneur"
};

// Dernier statut connu de chaque objet (online / offline)
const statutsObjets = {};

// Suivi de la connexion au broker pour ne pas repeter les traces
let brokerConnecte = false;
let derniereErreurBroker = "";

function tracerBroker(categorie, statut, details) {
    ajouterLog({
        source: "fog_server",
        type_objet: "serveur Fog",
        categorie,
        statut,
        details
    });
}

// Tracer le statut d'un objet : "offline" vient du LWT
function traiterStatut(topic, statut) {
    const objet = topic.slice("smartparking/status/".length);

    // Le serveur trace deja sa propre connexion
    if (objet === "fog_server" || statutsObjets[objet] === statut) {
        return;
    }
    statutsObjets[objet] = statut;

    const enLigne = statut === "online";
    ajouterLog({
        source: objet,
        type_objet: TYPES_OBJETS[objet] || "inconnu",
        categorie: enLigne ? "CONNEXION" : "COUPURE",
        statut: enLigne ? "OK" : "ANOMALIE",
        details: enLigne ? "Objet en ligne" : "Objet hors ligne (LWT)"
    });
}

// Lorsque le serveur se connecte au broker
mqttClient.on("connect", () => {

    console.log("Connexion MQTT reussie depuis Node.js !");

    brokerConnecte = true;
    derniereErreurBroker = "";
    tracerBroker("CONNEXION", "OK", "Connecte au broker MQTT");
    mqttClient.publish(TOPIC_STATUS_SERVEUR, "online", { qos: 1, retain: true });

    // S'abonner aux topics
    mqttClient.subscribe(topics, (error) => {

        if (error) {
            tracerBroker("ERREUR", "ANOMALIE", "Erreur abonnement MQTT : " + error.message);
        } else {
            console.log("Abonnement aux topics MQTT reussi !");
            topics.forEach(topic => {
                console.log("Topic ecoute :", topic);
            });
        }
    });
});

// Lorsqu'un message MQTT est reçu
mqttClient.on("message", async (topic, payload) => {
    try {
        await mongoPret;

    const message = payload.toString();

    // Valeur aberrante : tracer et ignorer (ni etat, ni diffusion)
    if (!valeurValide(topic, message)) {
        const objet = topic.startsWith("smartparking/places/") ? "esp32_places"
            : topic === "smartparking/barriere/etat" ? "esp32_acces"
            : topic.split("/").pop();

        ajouterLog({
            source: objet,
            type_objet: TYPES_OBJETS[objet] || "inconnu",
            categorie: "TENTATIVE",
            statut: "ANOMALIE",
            details: `Valeur MQTT invalide sur ${topic} : ${message.slice(0, 100)}`
        });
        return;
    }

    // Mettre a jour l'etat global du parking
    // Enregistrer les changements d'etat dans MongoDB
    if (
        topic === "smartparking/places/P01" ||
        topic === "smartparking/places/P02" ||
        topic === "smartparking/barriere/etat"
    ) {
        let ancienneValeur;
        let entity;
        let source;

        if (topic === "smartparking/places/P01") {
            ancienneValeur = etatParking.P01;
            entity = "P01";
            source = "esp32_places";
            etatParking.P01 = message;

        } else if (topic === "smartparking/places/P02") {
            ancienneValeur = etatParking.P02;
            entity = "P02";
            source = "esp32_places";
            etatParking.P02 = message;

        } else {
            ancienneValeur = etatParking.barriere;
            entity = "barriere";
            source = "esp32_acces";
            etatParking.barriere = message;
        }

        // Enregistrer uniquement si l'etat a change
        if (ancienneValeur !== message) {
            enregistrerEvenementParking({
                source,
                entity,
                type: "CHANGEMENT_ETAT",
                ancienneValeur,
                nouvelleValeur: message
            }).catch(error => {
                console.error(
                    "Erreur enregistrement evenement MongoDB :",
                    error.message
                );
            });
        }

    } else if (topic.startsWith("smartparking/status/")) {
        traiterStatut(topic, message);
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

    } catch (error) {
        console.error(
            "Erreur lors du traitement du message MQTT :",
            error.message
        );
    }
});

// Gestion des erreurs
mqttClient.on("error", (error) => {
    const raison = error.message || error.code || "inconnue";
    console.error("Erreur MQTT :", raison);

    // Tracer une seule fois la meme erreur (reconnexion toutes les 5 secondes)
    if (raison !== derniereErreurBroker) {
        derniereErreurBroker = raison;
        ajouterLog({
            source: "fog_server",
            type_objet: "broker",
            categorie: "ERREUR",
            statut: "ANOMALIE",
            details: "Erreur broker MQTT : " + raison
        });
    }
});

// Lorsque la connexion au broker est perdue
mqttClient.on("close", () => {
    if (brokerConnecte) {
        brokerConnecte = false;
        tracerBroker("COUPURE", "ANOMALIE", "Connexion au broker MQTT perdue");
    }
});

// Lors d'une tentative de reconnexion
mqttClient.on("reconnect", () => {
    console.log("Tentative de reconnexion MQTT...");
});

// Tracer aussi les refus constates par le broker
suivreJournalBroker();

// Port du serveur
const PORT = Number(process.env.PORT) || 3000;


mongoPret
    .then(() => {
        console.log("MongoDB est pret. Demarrage du serveur...");

        httpServer.listen(PORT, "0.0.0.0", () => {
            console.log("--------------------------------");
            console.log("Smart Parking Server demarre !");
            console.log("Serveur HTTP : http://localhost:" + PORT);
            console.log("Serveur WebSocket : ws://localhost:" + PORT);
            console.log("--------------------------------");
        });
    })
    .catch(error => {
        console.error(
            "Demarrage impossible : MongoDB indisponible.",
            error.message
        );
        process.exit(1);
    });