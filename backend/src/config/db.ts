import mongoose from 'mongoose';
import { env } from './env';

/**
 * Connexion MongoDB.
 * - MONGO_URI défini (local, ou MongoDB Atlas en ligne) : base persistante.
 * - MONGO_URI absent (hébergement gratuit sans base externe) : base MongoDB en mémoire,
 *   remplie avec les données de démonstration à chaque démarrage. Les commandes passées
 *   disparaissent au redémarrage du serveur (fiche hébergement, cas 6) : ajouter MONGO_URI pour les garder.
 */
export async function connectDb() {
  mongoose.set('strictQuery', true);
  if (env.mongoUri) {
    await mongoose.connect(env.mongoUri);
    return;
  }
  console.warn('[db] MONGO_URI absent : base de démonstration en mémoire (données réinitialisées à chaque démarrage)');
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  // Cache WiredTiger limité : l'offre gratuite de Render n'a que 512 Mo de mémoire.
  const mem = await MongoMemoryServer.create({ instance: { args: ['--wiredTigerCacheSizeGB', '0.25'] } });
  await mongoose.connect(mem.getUri('darna-market'));
  const { seedDemo } = await import('../seed');
  await seedDemo();
}
