
const express = require("express");
const { obtenirDB } = require("./mongo");
const { verifierToken, exigerAdmin } = require("./auth");

const routeur = express.Router();

routeur.get(
    "/api/historique",
    verifierToken,
    exigerAdmin,
    async (req, res) => {
        try {
            const { source, entity, dateDebut, dateFin } = req.query;

            const filtre = {};

            if (source) filtre.source = String(source);
            if (entity) filtre.entity = String(entity);

            if (dateDebut || dateFin) {
                filtre.timestamp = {};

                if (dateDebut) {
                    const debut = new Date(dateDebut);

                    if (isNaN(debut.getTime())) {
                        return res.status(400).json({
                            success: false,
                            message: "Date de debut invalide"
                        });
                    }

                    filtre.timestamp.$gte = debut;
                }

                if (dateFin) {
                    const fin = new Date(dateFin);

                    if (isNaN(fin.getTime())) {
                        return res.status(400).json({
                            success: false,
                            message: "Date de fin invalide"
                        });
                    }

                    filtre.timestamp.$lte = fin;
                }
            }

            const collection = obtenirDB().collection("parking_events");

            const [documents, total] = await Promise.all([
                collection.find(filtre)
                    .sort({ timestamp: -1 })
                    .limit(500)
                    .toArray(),

                collection.countDocuments(filtre)
            ]);

            res.json({
                success: true,
                total,
                data: documents
            });

        } catch (error) {
            console.error(
                "[ERREUR] Lecture historique MongoDB :",
                error.message
            );

            res.status(500).json({
                success: false,
                message: "Impossible de consulter l'historique"
            });
        }
    }
);

module.exports = { routeur };
