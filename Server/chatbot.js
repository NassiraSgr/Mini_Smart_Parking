
const express = require("express");
const { obtenirDB } = require("./mongo");
const { verifierToken, exigerAdmin } = require("./auth");

const routeur = express.Router();

// Convertir la question en minuscules sans accents
function normaliser(texte) {
    return texte
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

// Déterminer la période demandée
function obtenirPeriode(question) {
    const maintenant = new Date();
    let debut = new Date(maintenant.getTime() - 24 * 60 * 60 * 1000);

    if (question.includes("aujourd'hui") || question.includes("aujourd hui")) {
        debut = new Date(maintenant);
        debut.setHours(0, 0, 0, 0);
    } else if (question.includes("semaine")) {
        debut = new Date(maintenant.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (question.includes("mois")) {
        debut = new Date(maintenant.getTime() - 30 * 24 * 60 * 60 * 1000);
    }

    return { $gte: debut, $lte: maintenant };
}

// Formater les dates
function formaterDate(date) {
    return new Date(date).toLocaleString("fr-FR");
}

// Route protégée : administrateur uniquement
routeur.post(
    "/api/chatbot",
    verifierToken,
    exigerAdmin,
    async (req, res) => {
        try {
            const question = String(req.body.question || "").trim();

            if (!question || question.length > 500) {
                return res.status(400).json({
                    success: false,
                    message: "Question vide ou trop longue."
                });
            }

            const q = normaliser(question);
            const periode = obtenirPeriode(q);

            const db = obtenirDB();
            const historique = db.collection("parking_events");
            const audit = db.collection("audit_logs");

            let reponse = "";
            let sources = [];

            // 1. Détection des refus DENIED
            if (
                q.includes("denied") ||
                q.includes("refus") ||
                q.includes("refuse")
            ) {
                const evenements = await audit.find({
                    statut: "DENIED",
                    timestamp: { $gte: periode.$gte, $lte: periode.$lte }
                })
                .sort({ timestamp: -1 })
                .limit(30)
                .toArray();

                sources = evenements;

                reponse = evenements.length
                    ? `${evenements.length} refus ont été enregistrés pendant la période demandée. Consulte les détails et les sources ci-dessous pour identifier les événements concernés.`
                    : "Aucun refus DENIED n'a été trouvé pendant cette période.";
            }

            // 2. Détection des coupures et LWT
            else if (
                q.includes("coupure") ||
                q.includes("lwt") ||
                q.includes("hors ligne") ||
                q.includes("deconnexion")
            ) {
                const evenements = await audit.find({
                    categorie: "COUPURE",
                    timestamp: { $gte: periode.$gte, $lte: periode.$lte }
                })
                .sort({ timestamp: -1 })
                .limit(50)
                .toArray();

                sources = evenements;

                const lwt = evenements.filter(e =>
                    (e.details || "").toLowerCase().includes("lwt")
                ).length;

                reponse = evenements.length
                    ? `${evenements.length} événement(s) de coupure ont été enregistrés, dont ${lwt} mentionnant explicitement LWT. Les sources et horodatages sont affichés ci-dessous.`
                    : "Aucune coupure enregistrée pendant cette période.";
            }

            // 3. Détection du flapping
            else if (
                q.includes("flapping") ||
                q.includes("oscillation") ||
                q.includes("changement rapide")
            ) {
                const evenements = await historique.find({
                    entity: { $in: ["P01", "P02"] },
                    type: "CHANGEMENT_ETAT",
                    timestamp: { $gte: periode.$gte, $lte: periode.$lte }
                })
                .sort({ timestamp: 1 })
                .limit(500)
                .toArray();

                const rapides = [];

                for (let i = 1; i < evenements.length; i++) {
                    const precedent = evenements[i - 1];
                    const actuel = evenements[i];

                    if (
                        precedent.entity === actuel.entity &&
                        new Date(actuel.timestamp) -
                        new Date(precedent.timestamp) <= 60000
                    ) {
                        rapides.push(actuel);
                    }
                }

                sources = rapides.slice(-30);

                reponse = rapides.length
                    ? `${rapides.length} changement(s) rapproché(s) ont été détectés à moins de 60 secondes d'intervalle sur une même place. Cela peut signaler un comportement de type flapping, à examiner.`
                    : "Aucun changement rapide correspondant au seuil de 60 secondes n'a été détecté.";
            }

            // 4. Analyse de la barrière
            else if (
                q.includes("barriere") ||
                q.includes("ouverture") ||
                q.includes("fermeture")
            ) {
                const evenements = await historique.find({
                    entity: "barriere",
                    timestamp: { $gte: periode.$gte, $lte: periode.$lte }
                })
                .sort({ timestamp: -1 })
                .limit(100)
                .toArray();

                sources = evenements;

                reponse = evenements.length
                    ? `${evenements.length} changement(s) d'état de la barrière ont été enregistrés pendant cette période.`
                    : "Aucun changement d'état de la barrière n'a été enregistré pendant cette période.";
            }

            // 5. Résumé général de l'activité
            else if (
                q.includes("resume") ||
                q.includes("activite") ||
                q.includes("historique") ||
                q.includes("evenement")
            ) {
                const [evenements, journaux] = await Promise.all([
                    historique.find({
                        timestamp: periode
                    }).sort({ timestamp: -1 }).limit(200).toArray(),

                    audit.find({
                        timestamp: periode
                    }).sort({ timestamp: -1 }).limit(200).toArray()
                ]);

                sources = [
                    ...evenements.slice(0, 10),
                    ...journaux.slice(0, 10)
                ];

                const coupures = journaux.filter(
                    e => e.categorie === "COUPURE"
                ).length;

                const refus = journaux.filter(
                    e => e.statut === "DENIED"
                ).length;

                reponse =
                    `Résumé de la période :\n` +
                    `- ${evenements.length} événement(s) IoT.\n` +
                    `- ${journaux.length} log(s) d'audit.\n` +
                    `- ${coupures} coupure(s).\n` +
                    `- ${refus} refus d'accès DENIED.\n` +
                    `Les événements consultés sont présentés comme sources ci-dessous.`;
            }

            // Question non reconnue
            else {
                reponse =
                    "Je peux répondre aux questions sur l'activité du parking, " +
                    "les refus DENIED, les coupures LWT, le flapping et la barrière. " +
                    "Essaie par exemple : « Résume l'activité aujourd'hui ».";
            }

            res.json({
                success: true,
                reponse,
                sources: sources.map(e => ({
                    source: e.source,
                    entity: e.entity || e.type_objet,
                    categorie: e.categorie || e.type,
                    statut: e.statut || "",
                    details: e.details || "",
                    ancienneValeur: e.ancienneValeur || "",
                    nouvelleValeur: e.nouvelleValeur || "",
                    timestamp: e.timestamp
                }))
            });

        } catch (error) {
            console.error("[CHATBOT]", error.message);

            res.status(500).json({
                success: false,
                message: "Erreur lors de l'analyse des données."
            });
        }
    }
);

module.exports = { routeur };
