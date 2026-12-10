/** Zones de livraison, frais TTC (millimes) et autorisation du paiement à la livraison. */
export const ZONES = {
  GRAND_TUNIS: { label: 'Grand Tunis (Tunis, Ariana, Ben Arous, Manouba)', feeMillimes: 7_000, cod: true },
  NORD_SAHEL: { label: 'Nord & Sahel (Bizerte, Nabeul, Sousse, Monastir, Mahdia…)', feeMillimes: 9_000, cod: true },
  CENTRE_SUD: { label: 'Centre & Sud (Sfax, Kairouan, Gabès, Gafsa, Tozeur…)', feeMillimes: 12_000, cod: true },
  ILES: { label: 'Îles (Djerba, Kerkennah)', feeMillimes: 15_000, cod: false },
} as const;
export type Zone = keyof typeof ZONES;

/** Livraison offerte à partir de ce montant d'articles TTC. */
export const FREE_SHIPPING_FROM_MILLIMES = 2_000_000;
