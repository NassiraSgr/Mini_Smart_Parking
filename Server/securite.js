// Regles de securite du Fog : anti-rafale, parking complet, valeurs MQTT
const { enregistrerAuditMongo } = require("./mongo");

function ajouterLog({ source, type_objet, categorie, statut, details = "" }) {
    enregistrerAuditMongo({
        source,
        type_objet,
        categorie,
        statut,
        details
    }).catch(error => {
        console.error("[ERREUR] Ecriture audit MongoDB :", error.message);
    });
}

const CAPACITE_TOTALE = Number(process.env.CAPACITE_TOTALE) || 2;

// Anti-rafale : 3 commandes maximum par periode de 10 secondes
const MAX_COMMANDES = 3;
const PERIODE_MS = 10000;

const COMMANDES = ["OUVRIR", "FERMER", "SORTIE", "URGENCE"];

// Valeurs autorisees pour chaque topic
const VALEURS_AUTORISEES = {
    "smartparking/places/P01": ["Libre", "Occupee"],
    "smartparking/places/P02": ["Libre", "Occupee"],
    "smartparking/barriere/etat": ["OUVERTE", "FERMEE"]
};

// Dates des dernieres commandes de chaque utilisateur
const historique = new Map();

function tracerCommande(req, statut, raison) {
    const { username, role } = req.utilisateur;
    ajouterLog({
        source: "Mobile",
        type_objet: "client mobile",
        categorie: "TENTATIVE",
        statut,
        details: `${raison} | ${username} (${role})`
    });
}

// Middleware : limiter le nombre de commandes
function antiRafale(req, res, next) {

    // Une urgence ne doit jamais etre bloquee
    if (req.body && req.body.commande === "URGENCE") {
        return next();
    }

    const maintenant = Date.now();
    const { username } = req.utilisateur;
    const recentes = (historique.get(username) || []).filter(
        (date) => maintenant - date < PERIODE_MS
    );

    if (recentes.length >= MAX_COMMANDES) {
        historique.set(username, recentes);
        tracerCommande(req, "RATE_LIMITED", "Trop de commandes en 10 secondes");
        return res.status(429).json({
            success: false,
            code: "RATE_LIMITED",
            message: "Trop de tentatives, patientez quelques secondes"
        });
    }

    recentes.push(maintenant);
    historique.set(username, recentes);
    next();
}

// Le parking est complet si toutes les places sont occupees
function parkingComplet(etatParking) {
    const placesOccupees = [etatParking.P01, etatParking.P02].filter(
        (etat) => etat === "Occupee"
    ).length;

    return placesOccupees >= CAPACITE_TOTALE;
}

// Verifier qu'une valeur MQTT est attendue pour ce topic
function valeurValide(topic, valeur) {
    if (topic.startsWith("smartparking/status/")) {
        return valeur === "online" || valeur === "offline";
    }
    const valeurs = VALEURS_AUTORISEES[topic];
    return Boolean(valeurs) && valeurs.includes(valeur);
}

module.exports = { COMMANDES, antiRafale, parkingComplet, tracerCommande, valeurValide };
