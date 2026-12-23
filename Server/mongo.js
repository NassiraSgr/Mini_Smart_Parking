require('dotenv').config();

const { MongoClient } = require('mongodb');

const uri = process.env.MONGODB_URI;

if (!uri) {
  throw new Error('MONGODB_URI est absente du fichier .env');
}

const client = new MongoClient(uri);

let database;

async function connecterMongoDB() {
  try {
    await client.connect();

    database = client.db('smartparking');

    await database.command({ ping: 1 });

    // Collection des evenements IoT
    await database.collection('parking_events').createIndex({
      timestamp: -1,
    });

    await database.collection('parking_events').createIndex({
      source: 1,
    });

    await database.collection('parking_events').createIndex({
      entity: 1, //les evenements de P01 O P02
    });

    // Collection des journaux d'audit
    await database.collection('audit_logs').createIndex({
      timestamp: -1,
    });

    await database.collection('audit_logs').createIndex({
      categorie: 1, //TENTATIVE, ERREUR OU CONNEXION
    });

    await database.collection('audit_logs').createIndex({
      source: 1, //esp32, serveur ou utilisateur
    });

    console.log('Collections et index MongoDB prepares !');

    console.log('Connexion MongoDB Atlas reussie !');

    return database;
  } catch (error) {
    console.error('Erreur connexion MongoDB :', error.message);
    throw error;
  }
}

function obtenirDB() {
  if (!database) {
    throw new Error("MongoDB n'est pas encore connecte");
  }

  return database;
}

async function fermerMongoDB() {
  await client.close();
}



/**
 * Enregistrer un evenement IoT dans MongoDB
 */
async function enregistrerEvenementParking(evenement) {
    const collection = obtenirDB().collection("parking_events");

    await collection.insertOne({
        ...evenement,
        timestamp: evenement.timestamp || new Date()
    });
}

/**
 * Enregistrer un evenement de securite dans MongoDB
 */
async function enregistrerAuditMongo({
    source,
    type_objet,
    categorie,
    statut,
    details = ""
}) {
    const collection = obtenirDB().collection("audit_logs");

    await collection.insertOne({
        source,
        type_objet,
        categorie,
        statut,
        details: String(details).slice(0, 500),
        timestamp: new Date()
    });
}

module.exports = {
    connecterMongoDB,
    obtenirDB,
    fermerMongoDB,
    enregistrerEvenementParking,
    enregistrerAuditMongo
};