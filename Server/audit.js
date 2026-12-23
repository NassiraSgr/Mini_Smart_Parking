
const express = require("express");
const { obtenirDB } = require("./mongo");
const { verifierToken, exigerAdmin } = require("./auth");

const routeur = express.Router();

const CATEGORIES = ["CONNEXION", "COUPURE", "TENTATIVE", "ERREUR"];

routeur.get("/api/audit", verifierToken, exigerAdmin, async (req, res) => {
    try {
        const categorie = req.query.categorie
            ? String(req.query.categorie)
            : "";

        const source = req.query.source
            ? String(req.query.source)
            : "";

        // Vérifier la catégorie demandée
        if (categorie && !CATEGORIES.includes(categorie)) {
            return res.status(400).json({
                success: false,
                code: "REQUETE_INVALIDE",
                message: "Categorie inconnue"
            });
        }

        // Construire le filtre MongoDB
        const filtre = {};

        if (categorie) filtre.categorie = categorie;
        if (source) filtre.source = source;

        const collection = obtenirDB().collection("audit_logs");

        // Récupérer les audits et les sources disponibles
        const [documents, sources] = await Promise.all([
            collection.find(filtre)
                .sort({ timestamp: -1 })
                .limit(200)
                .toArray(),

            collection.distinct("source")
        ]);

        // Garder la compatibilité avec l'ancien format SQLite
        const data = documents.map(doc => ({
            ...doc,
            horodatage: doc.timestamp
                ? doc.timestamp.toISOString()
                : ""
        }));

        res.json({
            success: true,
            data,
            sources: sources.sort()
        });

    } catch (error) {
        console.error(
            "[ERREUR] Lecture audit MongoDB :",
            error.message
        );

        res.status(500).json({
            success: false,
            code: "ERREUR_INTERNE",
            message: "Impossible de consulter le journal d'audit"
        });
    }
});

module.exports = { routeur };
