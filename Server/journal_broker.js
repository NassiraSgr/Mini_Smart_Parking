// Lecture en continu du journal de Mosquitto pour tracer les refus du broker
const fs = require("fs");
const path = require("path");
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

const FICHIER = path.resolve(
    __dirname,
    process.env.MOSQUITTO_LOG || "../Broker/mosquitto.log"
);
const INTERVALLE_MS = 1000;

// Fichier des droits, dans le meme dossier que le journal
const FICHIER_ACL = path.join(path.dirname(FICHIER), "acl");

// Compte utilise par chaque client MQTT connecte
const comptesClients = new Map();

// Client dont l'abonnement est en cours de lecture dans le journal
let clientAbonnement = null;

// Verifier dans le fichier acl si un compte peut lire ce topic
function lectureAutorisee(compte, topic) {
    let compteActuel = "";

    return fs.readFileSync(FICHIER_ACL, "utf8").split(/\r?\n/).some((ligne) => {
        const [mot, droit, regle] = ligne.trim().split(/\s+/);

        if (mot === "user") {
            compteActuel = droit;
            return false;
        }
        if (mot !== "topic" || compteActuel !== compte || !["read", "readwrite"].includes(droit)) {
            return false;
        }
        // Meme topic, ou regle terminee par # qui couvre le topic demande
        return regle === topic
            || (regle.endsWith("/#") && topic.startsWith(regle.slice(0, -1)));
    });
}

function tracerAbonnementInterdit(client, compte, topic) {
    ajouterLog({
        source: "objet non autorisé",
        type_objet: "inconnu",
        categorie: "TENTATIVE",
        statut: "DENIED",
        details: `Abonnement interdit | client : ${client} | compte : ${compte} | topic : ${topic}`
    });
}

// Mosquitto accepte un abonnement interdit puis bloque les messages sans
// l'ecrire dans le journal : on compare donc chaque abonnement au fichier acl
function verifierAbonnement(ligne) {
    const connexion = ligne.match(/^[^ ]+ New client connected from \S+ as (.+) \(.*u'(.*)'\)\.$/);
    if (connexion) {
        comptesClients.set(connexion[1], connexion[2]);
    }

    const demande = ligne.match(/^[^ ]+ Received SUBSCRIBE from (.+)$/);
    if (demande) {
        clientAbonnement = demande[1];
        return;
    }

    // Les topics demandes suivent, un par ligne : "<tab>topic (QoS 0)"
    const abonnement = ligne.match(/^[^ ]+ \t(.+) \(QoS \d\)$/);
    if (abonnement && clientAbonnement) {
        const compte = comptesClients.get(clientAbonnement);
        if (compte && !lectureAutorisee(compte, abonnement[1])) {
            tracerAbonnementInterdit(clientAbonnement, compte, abonnement[1]);
        }
    } else if (/^[^ ]+ Sending SUBACK/.test(ligne)) {
        clientAbonnement = null;
    }

    const depart = ligne.match(/^[^ ]+ Client (.+) \[.*\] disconnected/);
    if (depart) {
        comptesClients.delete(depart[1]);
    }
}

// Analyser une ligne du journal Mosquitto
function analyserLigne(ligne) {
    verifierAbonnement(ligne);

    // Publication ou abonnement interdit par le fichier acl
    // "from" : l'objet a voulu publier | "to" : l'objet a voulu lire un topic interdit
    const refus = ligne.match(/^[^ ]+ Denied (PUBLISH|SUBSCRIBE) (from|to) (.+?) \((.*)$/);

    if (refus) {
        const [, action, sens, client, suite] = refus;
        const topic = (suite.match(/'(.*)'/) || [])[1] || "inconnu";
        const raison = action === "PUBLISH" && sens === "from"
            ? "Publication interdite"
            : "Abonnement interdit";

        ajouterLog({
            source: "objet non autorisé",
            type_objet: "inconnu",
            categorie: "TENTATIVE",
            statut: "DENIED",
            details: `${raison} | client : ${client} | topic : ${topic}`
        });
        return;
    }

    // Echec d'authentification : compte inconnu ou mauvais mot de passe
    const echec = ligne.match(
        /^[^ ]+ Client (.+) disconnected: .*(not authori[sz]ed|bad user)/i
    );

    if (echec) {
        ajouterLog({
            source: "objet non autorisé",
            type_objet: "inconnu",
            categorie: "ERREUR",
            statut: "DENIED",
            details: "Echec d'authentification MQTT | client : " + echec[1]
        });
    }
}

// Suivre le fichier : lire seulement ce qui est ajoute apres le demarrage
function suivreJournalBroker() {
    let position = null; // null : fichier pas encore ouvert
    let reste = Buffer.alloc(0);
    let erreurTracee = false;

    function lireNouveautes() {
        let descripteur;

        try {
            descripteur = fs.openSync(FICHIER, "r");
            const taille = fs.fstatSync(descripteur).size;

            if (position === null) {
                // Fichier deja present au demarrage : ignorer les anciennes lignes
                // Fichier apparu plus tard : tout lire
                position = erreurTracee ? 0 : taille;
            }

            // Fichier vide ou recree : recommencer au debut
            if (taille < position) {
                position = 0;
                reste = Buffer.alloc(0);
            }

            const bloc = Buffer.alloc(64 * 1024);

            while (position < taille) {
                const lus = fs.readSync(descripteur, bloc, 0, bloc.length, position);
                if (lus === 0) break;
                position += lus;

                // Garder la derniere ligne si elle est incomplete
                const donnees = Buffer.concat([reste, bloc.subarray(0, lus)]);
                const fin = donnees.lastIndexOf(10) + 1;
                reste = Buffer.from(donnees.subarray(fin));

                donnees.toString("utf8", 0, fin)
                    .split(/\r?\n/)
                    .filter(Boolean)
                    .forEach(analyserLigne);
            }
        } catch (error) {
            // Le serveur continue sans le journal : une seule trace
            if (!erreurTracee) {
                erreurTracee = true;
                ajouterLog({
                    source: "fog_server",
                    type_objet: "broker",
                    categorie: "ERREUR",
                    statut: "ANOMALIE",
                    details: `Journal Mosquitto illisible (${error.code || error.message}) : ${FICHIER}`
                });
            }
        } finally {
            if (descripteur !== undefined) fs.closeSync(descripteur);
        }
    }

    lireNouveautes();
    setInterval(lireNouveautes, INTERVALLE_MS);
}

module.exports = { suivreJournalBroker };
