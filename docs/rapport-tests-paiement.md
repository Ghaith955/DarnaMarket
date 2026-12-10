# Rapport de tests — paiement et commandes

Généré le 02/12/2026 2:07:17 AM par `npm run test:payments` contre http://localhost:5000/api.

Niveau de réalisme : **A — carte simulée** (passerelle « Darna Pay » intégrée, aucun argent réel).
Règles du groupe : expiration carte 15 min · COD max 3 000 TND · 3 appels avant annulation · paiement tardif : réactivation si stock, sinon remboursement.

**Résultat : 22/22 OK**

| N° | Test | Statut | Résultat observé |
|---|---|---|---|
| T1 | COD, commande normale | OK | CMD-000003 « à confirmer », stock réservé (30 → 29) |
| T2 | COD, client injoignable | OK | annulée après 3 appels, stock libéré, aucune facture |
| T3 | COD, refus à la livraison | OK | retournée, stock remis (28 → 29), aucun encaissement |
| T4 | COD, annulation avant préparation | OK | annulée par le client, stock libéré (27 → 29) |
| T5 | COD, écart de caisse | OK | écart −5,000 TND noté ; facture FAC-2026-000002 inchangée (152.500 TND) |
| T6 | Carte acceptée | OK | CMD-000008 payée par notification signée, stock décompté (25 → 24), facture FAC-2026-000003 |
| T7 | Carte refusée puis réussie | OK | refus « Carte refusée par la banque », commande restée validée, puis payée |
| T8 | Abandon (échéance dépassée) | OK | expirée à l'échéance, stock libéré (22 → 23) [échéance avancée en base] |
| T9 | Notification rejouée | OK | 3 envois (dont 2 simultanés) → réponses 200, une seule commande payée, une seule facture |
| T10 | Mauvaise signature | OK | rejetée (HTTP 400, sans explication), journalisée, commande inchangée |
| T11 | Montant différent | OK | notification à 1,000 TND pour 152.500 TND rejetée, commande inchangée |
| T12 | Notification perdue + rapprochement | OK | restée « validée » sans notification ; le rapprochement l'a passée payée (CMD-000014 (ACCEPTED)) |
| T13 | Paiement après expiration | OK | notification après échéance : stock encore disponible → commande réactivée et payée (règle du groupe) |
| T14 | Annulation après paiement | OK | remboursée via la passerelle, avoir AV-2026-000001 (−217.000 TND), stock remis (22 → 23) |
| T15 | Retour partiel | OK | avoir partiel AV-2026-000002 de 145.500 TND, 1 article remis en stock |
| T16 | Double clic sur Payer | OK | 2 validations → 1 commande ; 2 clics « Payer » → 1 transaction (SUCCEEDED/SUCCEEDED, doublon détecté) |
| T17 | Dernier article, deux acheteurs | OK | un seul achat réussi (201/409), l'autre voit « indisponible », stock jamais négatif |
| T18 | Passerelle en panne | OK | message clair (« Le paiement par carte est momentanément indisponible. Votre … »), aucune commande créée, bascule COD possible |
| S5 | Stock après commande et annulation | OK | disponible 23 → 22 → 23 |
| S7 | Cas limites du panier | OK | quantité 0→400, quantité négative→400, quantité décimale→400, quantité > stock→409, panier vide→400, produit refusé→409 |
| S9 | Facture : calcul et numérotation | OK | 11 documents : HT + TVA = TTC partout, numéros continus sans trou ni doublon |
| S12 | Commande mixte : un fournisseur ne traite pas les articles d’un autre | OK | fournisseur partiel : 403 sur les opérations, ne voit que sa ligne ; l'administration traite la commande |

Raccourci utilisé : pour T8 et T13, l’échéance de la commande est avancée directement en base au lieu d’attendre 15 minutes.
