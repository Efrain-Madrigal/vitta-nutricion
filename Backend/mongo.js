const { MongoClient } = require('mongodb');

let client;
let database;
let connectionPromise;

async function connectToMongoDB() {
  if (database) return database;
  if (connectionPromise) return connectionPromise;
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Falta configurar MONGODB_URI en Backend/.env');
  connectionPromise = (async () => {
    const candidate = new MongoClient(uri, { serverSelectionTimeoutMS: 7000 });
    client = candidate;
    try {
      await candidate.connect();
      database = candidate.db(process.env.MONGODB_DB || 'la_nutria');
      await database.collection('users').createIndex({ email: 1 }, { unique: true });
      await database.collection('users').createIndex({ role: 1 });
      await database.collection('followups').createIndex({ patientId: 1, fecha: -1 });
      console.log(`Conectado a MongoDB: ${database.databaseName}`);
      return database;
    } catch (error) {
      await candidate.close().catch(() => {});
      client = undefined;
      database = undefined;
      throw error;
    }
  })();
  try { return await connectionPromise; }
  finally { if (!database) connectionPromise = undefined; }
}

async function disconnectFromMongoDB() {
  if (client) await client.close();
  client = undefined;
  database = undefined;
  connectionPromise = undefined;
}

module.exports = { connectToMongoDB, disconnectFromMongoDB };
