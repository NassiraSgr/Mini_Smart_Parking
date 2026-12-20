// API REST : consulter le journal d'audit (admin seulement)
const express = require("express");
const { CATEGORIES, lireLogs, lireSources } = require("./db");
const { verifierToken, exigerAdmin } = require("./auth");

const routeur = express.Router();

// Exemple : GET /api/audit?categorie=COUPURE&source=esp32_places
routeur.get("/api/audit", verifierToken, exigerAdmin, (req, res) => {
    const categorie = req.query.categorie ? String(req.query.categorie) : "";
    const source = req.query.source ? String(req.query.source) : "";

    if (categorie && !CATEGORIES.includes(categorie)) {
        return res.status(400).json({
            success: false,
            code: "REQUETE_INVALIDE",
            message: "Categorie inconnue"
        });
    }

    res.json({
        success: true,
        data: lireLogs({ categorie, source }),
        sources: lireSources()
    });
});

module.exports = { routeur };
