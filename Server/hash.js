// Generer le hash d'un mot de passe pour le fichier .env
// Utilisation : node hash.js (le mot de passe est demande)
const readline = require("readline");
const bcrypt = require("bcryptjs");

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

rl.question("Mot de passe a hacher : ", (motDePasse) => {
    rl.close();

    if (!motDePasse) {
        console.error("Mot de passe vide");
        process.exitCode = 1;
        return;
    }

    console.log("Hash a copier dans .env :");
    console.log(bcrypt.hashSync(motDePasse, 10));
});
