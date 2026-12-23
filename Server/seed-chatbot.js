
require("dotenv").config();

const {
    connecterMongoDB,
    obtenirDB,
    fermerMongoDB
} = require("./mongo");

async function seed() {
    try {
        await connecterMongoDB();

        const db = obtenirDB();

        const parking = db.collection("parking_events");
        const audit = db.collection("audit_logs");

        // Ne remplacer que les données créées par ce seed
        await parking.deleteMany({ demoSeed: true });
        await audit.deleteMany({ demoSeed: true });

        function dateIlYAMinutes(minutes) {
            return new Date(Date.now() - minutes * 60000);
        }

        await parking.insertMany([
            {
                source: "esp32_places",
                entity: "P01",
                type: "CHANGEMENT_ETAT",
                ancienneValeur: "Libre",
                nouvelleValeur: "Occupee",
                timestamp: dateIlYAMinutes(120),
                demoSeed: true
            },
            {
                source: "esp32_places",
                entity: "P01",
                type: "CHANGEMENT_ETAT",
                ancienneValeur: "Occupee",
                nouvelleValeur: "Libre",
                timestamp: dateIlYAMinutes(119),
                demoSeed: true
            },
            {
                source: "esp32_places",
                entity: "P01",
                type: "CHANGEMENT_ETAT",
                ancienneValeur: "Libre",
                nouvelleValeur: "Occupee",
                timestamp: dateIlYAMinutes(118),
                demoSeed: true
            },
            {
                source: "esp32_places",
                entity: "P02",
                type: "CHANGEMENT_ETAT",
                ancienneValeur: "Libre",
                nouvelleValeur: "Occupee",
                timestamp: dateIlYAMinutes(90),
                demoSeed: true
            },
            {
                source: "esp32_acces",
                entity: "barriere",
                type: "CHANGEMENT_ETAT",
                ancienneValeur: "FERMEE",
                nouvelleValeur: "OUVERTE",
                timestamp: dateIlYAMinutes(85),
                demoSeed: true
            },
            {
                source: "esp32_acces",
                entity: "barriere",
                type: "CHANGEMENT_ETAT",
                ancienneValeur: "OUVERTE",
                nouvelleValeur: "FERMEE",
                timestamp: dateIlYAMinutes(84),
                demoSeed: true
            }
        ]);

        await audit.insertMany([
            {
                source: "Mobile",
                type_objet: "client mobile",
                categorie: "TENTATIVE",
                statut: "DENIED",
                details: "Acces refuse : utilisateur non autorise",
                timestamp: dateIlYAMinutes(80),
                demoSeed: true
            },
            {
                source: "esp32_places",
                type_objet: "capteur",
                categorie: "COUPURE",
                statut: "ANOMALIE",
                details: "Objet hors ligne (LWT)",
                timestamp: dateIlYAMinutes(60),
                demoSeed: true
            },
            {
                source: "fog_server",
                type_objet: "serveur Fog",
                categorie: "ERREUR",
                statut: "ANOMALIE",
                details: "Anomalie de démonstration",
                timestamp: dateIlYAMinutes(45),
                demoSeed: true
            },
            {
                source: "Mobile",
                type_objet: "client mobile",
                categorie: "CONNEXION",
                statut: "OK",
                details: "Connexion de démonstration réussie",
                timestamp: dateIlYAMinutes(30),
                demoSeed: true
            }
        ]);

        console.log("Données de démonstration insérées avec succès.");

    } catch (error) {
        console.error("Erreur seed :", error);
        process.exitCode = 1;
    } finally {
        await fermerMongoDB();
    }
}

seed();
