# Comptes de test — Darna Market

Comptes **fictifs** pour tester chaque rôle (ils n'ont pas de vraie boîte mail).

| Rôle | Nom | E-mail | Mot de passe | Téléphone | Ville | Statut |
|---|---|---|---|---|---|---|
| ADMIN | Sana Khelifi | admin@darnamarket.tn | Admin@2026 | +216 71 123 456 | Tunis | actif |
| FOURNISSEUR | Karim Ben Salah | karim.bensalah@darnamarket.tn | Karim@2026 | +216 98 214 365 | Sfax | validé |
| FOURNISSEUR | Nour Gharbi | nour.gharbi@darnamarket.tn | Nour@2026 | +216 22 478 901 | Sousse | validé |
| FOURNISSEUR | Sami Jlassi | sami.jlassi@darnamarket.tn | Sami@2026 | +216 55 332 187 | Nabeul | **en attente** de validation admin (connexion refusée tant qu'il n'est pas validé) |
| CLIENT | Amina Trabelsi | amina.trabelsi@darnamarket.tn | Amina@2026 | +216 97 560 432 | Tunis | actif (a des commandes, dont une livrée → peut laisser un avis) |
| CLIENT | Youssef Mejri | youssef.mejri@darnamarket.tn | Youssef@2026 | +216 20 884 719 | Bizerte | actif |
| CLIENT | Rim Hammami | rim.hammami@darnamarket.tn | Rim@2026 | +216 53 906 278 | Monastir | **bloquée** (connexion refusée) |

Pour tester :
- **Admin** : valider Sami Jlassi (Fournisseurs), valider/rejeter le produit « Étagère murale » (Produits), bloquer/débloquer un client.
- **Fournisseur** : ajouter un produit avec plusieurs images, ajuster le stock, changer le statut d'une commande.
- **Client** : parcourir, filtrer, ajouter au panier, commander, laisser un avis sur un produit livré.

Paiement par carte (passerelle **simulée**, aucun argent réel) :
- `4242 4242 4242 4242` → acceptée · `4000 0000 0000 0002` → refusée (date future quelconque, CVC 3 chiffres).

Mots de passe oubliés : le lien de réinitialisation est écrit dans `backend/outbox/` (e-mail simulé).
