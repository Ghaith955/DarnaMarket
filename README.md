# Darna Market

Place de marché de meubles et de décoration (projet pédagogique, M1 Cybernétique).

- `backend/` : API Node / Express 5 / TypeScript / MongoDB
- `frontend/` : Angular 19 (FR / EN / AR, arabe en RTL)
- `docs/rapport-tests-paiement.md` : rapport généré des tests T1 à T18 (fiche paiement) et S5, S7, S9, S12 (fiche d'entretien)

## Lancer en local (niveau H0)

Prérequis : Node 20+, MongoDB sur `localhost:27017`.

```bash
cd backend && cp .env.example .env   # puis remplir JWT_SECRET et PAYMENT_WEBHOOK_SECRET
npm install && npm run seed          # base de démonstration (données fictives, efface la base)
npm run dev                          # API sur http://localhost:5000
cd ../frontend && npm install && npm start   # site sur http://localhost:4200
```

Rejouer les tests de paiement (API démarrée, base fraîchement initialisée) :

```bash
cd backend && npm run seed && npm run test:payments
```

Comptes de test : voir `USERS.md`.

## Paiement — niveau A (carte simulée)

| Mode | Fonctionnement |
|---|---|
| À la livraison (COD) | Commande « À confirmer », stock réservé, appel de confirmation, préparation, expédition, livraison avec montant encaissé, facture à la livraison. |
| Carte | Commande « En attente de paiement » avec stock réservé 15 min, redirection vers la page hébergée de la passerelle **simulée** « Darna Pay », notification **signée HMAC-SHA256** au serveur, facture à la confirmation. La boutique ne voit jamais le numéro de carte. |

Cartes d'essai : `4242 4242 4242 4242` (acceptée), `4000 0000 0000 0002` (refusée).

**Règles du groupe** (modifiables dans `.env`) : expiration carte 15 min · COD maximum 3 000 TND (et pas de COD pour les îles) · 3 appels sans réponse avant annulation · paiement reçu après expiration : réactivation si le stock existe encore, sinon remboursement.

Points clés du code :

- statuts et passages permis : `backend/src/services/order.service.ts` (`TRANSITIONS`), chaque changement est atomique et part d'un statut précis ;
- réservation atomique du stock (jamais négatif, un seul acheteur pour le dernier article) : `backend/src/services/stock.service.ts` ;
- contrôle des notifications (signature, doublon, montant, devise, statut) : `backend/src/services/payment.service.ts` ;
- argent en millimes entiers, TVA ligne par ligne, HT + TVA = TTC : `backend/src/utils/money.ts` ;
- factures et avoirs numérotés sans trou, jamais supprimés : `backend/src/services/invoice.service.ts` ;
- rapprochement et expiration (toutes les 5 min / 30 s, et bouton dans *Administration › Paiements*) ;
- double clic : clé d'idempotence côté commande, une seule transaction réussie par session côté passerelle.

## Variables d'environnement (sans valeurs)

| Variable | Rôle |
|---|---|
| `PORT` | Port de l'API |
| `MONGO_URI` | Base MongoDB |
| `JWT_SECRET` | **Secret** de signature des sessions |
| `JWT_EXPIRES_IN` | Durée de session |
| `FRONTEND_URL` | Origine autorisée (CORS) et liens des e-mails |
| `PUBLIC_API_URL` | Adresse publique de l'API (en ligne : `https://…/api`), utilisée pour la notification de paiement |
| `PAYMENT_WEBHOOK_SECRET` | **Secret** partagé avec la passerelle (HMAC) |
| `CARD_EXPIRY_MINUTES`, `COD_MAX_TND`, `COD_CALLS_BEFORE_CANCEL` | Règles du groupe |

Le fichier `.env` et le dossier `backend/outbox/` (e-mails simulés) sont exclus de Git.

## Avant une mise en ligne (fiche hébergement)

- Mettre `showDemoAccounts: false` dans `frontend/src/environments/environment.ts` et changer les mots de passe de démonstration (ils sont publics dans `USERS.md`).
- HTTPS obligatoire ; `PUBLIC_API_URL` en `https`.
- Le limiteur de tentatives et l'interrupteur de la passerelle sont en mémoire : prévus pour une seule instance.
- Photos de démonstration : [Unsplash](https://unsplash.com/license) (usage gratuit, lien direct vers le CDN), choisies pour correspondre à chaque produit (`backend/src/seed.ts`).
