// Base de donnees SQLite : journal d'audit du parking
const path = require("path");
const Database = require("better-sqlite3");

const CATEGORIES = ["CONNEXION", "COUPURE", "TENTATIVE", "ERREUR"];
const STATUTS = ["OK", "DENIED", "RATE_LIMITED", "ANOMALIE"];

const db = new Database(
    path.resolve(__dirname, process.env.DB_PATH || "smartparking.db")
);

// Creer la table au premier demarrage
db.exec(`
    CREATE TABLE IF NOT EXISTS audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        horodatage TEXT NOT NULL,
        source TEXT NOT NULL,
        type_objet TEXT NOT NULL,
        categorie TEXT NOT NULL CHECK (categorie IN ('CONNEXION', 'COUPURE', 'TENTATIVE', 'ERREUR')),
        statut TEXT NOT NULL CHECK (statut IN ('OK', 'DENIED', 'RATE_LIMITED', 'ANOMALIE')),
        details TEXT
    )
`);

const requeteAjout = db.prepare(`
    INSERT INTO audit_logs (horodatage, source, type_objet, categorie, statut, details)
    VALUES (?, ?, ?, ?, ?, ?)
`);

// Ajouter une ligne dans le journal d'audit
function ajouterLog({ source, type_objet, categorie, statut, details = "" }) {
    try {
        // Limiter la taille : certaines valeurs viennent de l'exterieur
        requeteAjout.run(
            new Date().toISOString(),
            String(source).slice(0, 100),
            type_objet,
            categorie,
            statut,
            String(details).slice(0, 500)
        );
        console.log(`[${categorie}] ${source} | ${statut} | ${details}`);
    } catch (error) {
        // Un probleme d'audit ne doit pas arreter le serveur
        console.error("[ERREUR] Ecriture audit :", error.message);
    }
}

// Lire les dernieres lignes du journal, avec filtres facultatifs
function lireLogs({ categorie, source, limite = 200 }) {
    const conditions = [];
    const valeurs = [];

    if (categorie) {
        conditions.push("categorie = ?");
        valeurs.push(categorie);
    }
    if (source) {
        conditions.push("source = ?");
        valeurs.push(source);
    }

    const filtre = conditions.length ? "WHERE " + conditions.join(" AND ") : "";

    return db
        .prepare(`SELECT * FROM audit_logs ${filtre} ORDER BY id DESC LIMIT ?`)
        .all(...valeurs, limite);
}

// Liste des sources connues (pour le filtre de l'application mobile)
function lireSources() {
    return db
        .prepare("SELECT DISTINCT source FROM audit_logs ORDER BY source")
        .all()
        .map((ligne) => ligne.source);
}

module.exports = { CATEGORIES, STATUTS, ajouterLog, lireLogs, lireSources };
