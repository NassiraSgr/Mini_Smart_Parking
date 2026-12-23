// Authentification : login, token JWT et roles (client / admin)
const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const { enregistrerAuditMongo } = require("./mongo");

const JWT_SECRET = process.env.JWT_SECRET || "";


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


if (JWT_SECRET.length < 32) {
    console.error("[ERREUR] JWT_SECRET absent ou trop court dans .env (32 caracteres minimum)");
    process.exit(1);
}

// Comptes definis dans .env (mots de passe haches avec hash.js)
const comptes = [
    {
        username: process.env.ADMIN_USERNAME,
        hash: process.env.ADMIN_PASSWORD_HASH,
        role: "admin"
    },
    {
        username: process.env.CLIENT_USERNAME,
        hash: process.env.CLIENT_PASSWORD_HASH,
        role: "client"
    }
].filter((compte) => compte.username && compte.hash);

if (comptes.length < 2) {
    console.error("[ERREUR] Compte admin ou client manquant dans .env");
}

const routeur = express.Router();

// API REST : se connecter et recevoir un token
routeur.post("/api/login", async (req, res) => {
    const { username, password } = req.body || {};

    if (typeof username !== "string" || typeof password !== "string") {
        return res.status(400).json({
            success: false,
            code: "REQUETE_INVALIDE",
            message: "Nom d'utilisateur et mot de passe obligatoires"
        });
    }

    const compte = comptes.find((c) => c.username === username);
    const valide = compte ? await bcrypt.compare(password, compte.hash) : false;

    if (!valide) {
        ajouterLog({
            source: "Mobile",
            type_objet: "client mobile",
            categorie: "TENTATIVE",
            statut: "DENIED",
            details: "Echec de connexion, utilisateur : " + username.slice(0, 50)
        });
        return res.status(401).json({
            success: false,
            code: "IDENTIFIANTS_INVALIDES",
            message: "Nom d'utilisateur ou mot de passe incorrect"
        });
    }

    const token = jwt.sign(
        { username: compte.username, role: compte.role },
        JWT_SECRET,
        { expiresIn: "8h" }
    );

    ajouterLog({
        source: "Mobile",
        type_objet: "client mobile",
        categorie: "CONNEXION",
        statut: "OK",
        details: `Login reussi : ${compte.username} (${compte.role})`
    });

    res.json({
        success: true,
        data: { token, username: compte.username, role: compte.role }
    });
});

// Verifier un token : retourne l'utilisateur ou null
function lireToken(token) {
    try {
        return jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
    } catch {
        return null;
    }
}

// Middleware : token obligatoire
function verifierToken(req, res, next) {
    const entete = req.headers.authorization || "";
    const token = entete.startsWith("Bearer ") ? entete.slice(7) : "";
    const utilisateur = lireToken(token);

    if (!utilisateur) {
        ajouterLog({
            source: "Mobile",
            type_objet: "client mobile",
            categorie: "TENTATIVE",
            statut: "DENIED",
            details: `Token absent ou invalide : ${req.method} ${req.path}`
        });
        return res.status(401).json({
            success: false,
            code: "TOKEN_INVALIDE",
            message: "Session absente ou expiree, reconnectez-vous"
        });
    }

    req.utilisateur = utilisateur;
    next();
}

// Middleware : role admin obligatoire
function exigerAdmin(req, res, next) {
    if (req.utilisateur.role !== "admin") {
        const commande = req.body && req.body.commande
            ? " | commande : " + String(req.body.commande).slice(0, 50)
            : "";
        ajouterLog({
            source: "Mobile",
            type_objet: "client mobile",
            categorie: "TENTATIVE",
            statut: "DENIED",
            details: `Acces reserve a l'admin : ${req.utilisateur.username} (${req.utilisateur.role}) ${req.method} ${req.path}${commande}`
        });
        return res.status(403).json({
            success: false,
            code: "ADMIN_REQUIS",
            message: "Action reservee a l'administrateur"
        });
    }
    next();
}

module.exports = { routeur, lireToken, verifierToken, exigerAdmin };
