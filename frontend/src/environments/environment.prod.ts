/** Version en ligne (Render) : remplace environment.ts au build de production (angular.json → fileReplacements). */
export const environment = {
  production: true,
  apiUrl: 'https://darna-market-api.onrender.com/api',
  /** Fiche hébergement : ne pas afficher les comptes de démonstration en ligne. */
  showDemoAccounts: false,
};
