import { env, rules } from './config/env';
import { connectDb } from './config/db';
import { app } from './app';
import { expireOverdue, reconcile } from './services/order.service';

async function main() {
  await connectDb();
  app.listen(env.port, () => {
    console.log(`API sur http://localhost:${env.port}`);
    console.log(`Paiement carte : SIMULÉ (niveau A) · expiration ${rules.cardExpiryMinutes} min · COD max ${rules.codMaxMillimes / 1000} TND`);
  });

  // Expiration des commandes carte non payées (toutes les 30 s).
  setInterval(() => expireOverdue().then(n => n && console.log(`[tâche] ${n} commande(s) expirée(s), stock libéré`)).catch(e => console.error('[tâche] expiration', e)), 30_000);
  // Rapprochement avec la passerelle (toutes les 5 min ; aussi déclenchable depuis l'administration).
  setInterval(() => reconcile().then(r => r.recovered.length && console.log('[tâche] rapprochement', r)).catch(e => console.error('[tâche] rapprochement', e)), 5 * 60_000);
}

main().catch(err => {
  console.error('Démarrage impossible :', err.message);
  process.exit(1);
});
