import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

interface Page { title: string; sections: { h: string; p: string[] }[] }

/**
 * Pages légales (S14 / J7). Texte en français, rédigé pour un site PÉDAGOGIQUE :
 * à faire relire et compléter avant toute mise en ligne réelle (niveau H3).
 */
const PAGES: Record<string, Page> = {
  cgv: {
    title: 'Conditions générales de vente',
    sections: [
      { h: 'Objet', p: ['Les présentes conditions encadrent les commandes passées sur Darna Market, place de marché de meubles et de décoration réunissant des fournisseurs tunisiens. Ce site est un projet pédagogique : aucune vente, aucun paiement et aucune livraison réels n’ont lieu.'] },
      { h: 'Prix', p: ['Les prix sont indiqués en dinars tunisiens (TND), toutes taxes comprises, avec la TVA applicable à chaque produit (19 % par défaut). Les frais de livraison dépendent de la zone et sont affichés avant la validation. Le total est figé au moment où vous validez la commande.'] },
      { h: 'Commande', p: ['La commande est enregistrée quand vous cliquez sur « Commander ». Les articles sont alors réservés pour vous. Un numéro de commande vous est communiqué et une confirmation vous est envoyée.'] },
      { h: 'Paiement', p: [
        'Paiement à la livraison : vous réglez en espèces au livreur. Notre équipe vous appelle d’abord pour confirmer l’adresse ; sans réponse après trois appels, la commande est annulée. Ce mode est limité à 3 000 TND par commande et n’est pas proposé pour les îles.',
        'Paiement par carte : vous êtes redirigé vers la page de la passerelle de paiement ; Darna Market ne voit jamais votre numéro de carte. Vous disposez de 15 minutes pour payer, après quoi la réservation est libérée. Sur ce site, la passerelle est simulée : utilisez uniquement les cartes d’essai.',
      ] },
      { h: 'Facture', p: ['La facture est émise à la confirmation du paiement par carte, ou à la livraison pour le paiement à la livraison. Une facture n’est jamais supprimée : toute annulation ou tout retour donne lieu à un avoir.'] },
      { h: 'Annulation et retour', p: ['Vous pouvez annuler une commande tant qu’elle n’est pas en préparation, depuis la page de la commande. Après livraison, un retour d’article intact est accepté : le remboursement correspondant est effectué et un avoir est émis.'] },
      { h: 'Livraison', p: ['Voir la page « Livraison » pour les zones, les tarifs et les délais.'] },
    ],
  },
  mentions: {
    title: 'Mentions légales',
    sections: [
      { h: 'Éditeur', p: ['Darna Market — projet réalisé dans le cadre du module « Gestion d’un E-commerce », M1 Cybernétique. Site pédagogique sans activité commerciale.'] },
      { h: 'Hébergement', p: ['Version de démonstration exécutée localement (niveau H0). L’hébergeur et son adresse seront indiqués ici en cas de mise en ligne.'] },
      { h: 'Données de démonstration', p: ['Les produits, comptes et commandes présents sur le site sont fictifs. Les photographies proviennent d’un service d’images libres (picsum.photos).'] },
    ],
  },
  confidentialite: {
    title: 'Politique de confidentialité',
    sections: [
      { h: 'Données collectées', p: ['Nom, e-mail, téléphone et adresse de livraison : uniquement ce qui est nécessaire pour traiter une commande. Les mots de passe sont stockés sous forme hachée. Aucun numéro de carte n’est collecté ni conservé par la boutique.'] },
      { h: 'Utilisation', p: ['Ces données servent à créer votre compte, livrer vos commandes et émettre les factures. Elles ne sont ni vendues ni cédées.'] },
      { h: 'Conservation et droits', p: ['Conformément à la loi organique n° 2004-63 relative à la protection des données personnelles, vous pouvez demander l’accès, la rectification ou la suppression de vos données via la page Contact. Toute mise en ligne avec des données réelles de clients exige de se renseigner auprès de l’INPDP au préalable.'] },
      { h: 'Stockage local', p: ['Le navigateur conserve votre panier, votre langue et votre jeton de session. Aucun cookie publicitaire n’est utilisé.'] },
    ],
  },
  livraison: {
    title: 'Livraison',
    sections: [
      { h: 'Zones et tarifs', p: ['Grand Tunis : 7,000 TND · Nord et Sahel : 9,000 TND · Centre et Sud : 12,000 TND · Îles (Djerba, Kerkennah) : 15,000 TND, paiement par carte uniquement. Livraison offerte dès 2 000 TND d’articles.'] },
      { h: 'Déroulement', p: ['Après confirmation (ou paiement), le colis est préparé puis remis au livreur ; vous êtes prévenu à chaque étape. En cas d’absence, une nouvelle tentative est organisée avant le retour du colis.'] },
    ],
  },
};

@Component({
  selector: 'app-legal',
  standalone: true,
  imports: [RouterLink],
  template: `
  <article class="page max-w-3xl">
    @if (content(); as c) {
      <h1 class="h1">{{ c.title }}</h1>
      <p class="notice-warn mb-8">Site pédagogique : aucun paiement réel, aucune livraison réelle.</p>
      @for (s of c.sections; track s.h) {
        <section class="mb-8">
          <h2 class="h2">{{ s.h }}</h2>
          @for (p of s.p; track $index) { <p class="text-ink-soft leading-relaxed mb-3 max-w-[68ch]">{{ p }}</p> }
        </section>
      }
      <p class="text-sm text-ink-mute">Une question ? <a routerLink="/contact" class="link">Contactez-nous</a>.</p>
    } @else {
      <p>Page introuvable.</p>
    }
  </article>`,
})
export class LegalComponent {
  page = input.required<string>();
  content = computed(() => PAGES[this.page()]);
}
