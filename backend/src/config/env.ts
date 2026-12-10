import 'dotenv/config';

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Variable d'environnement manquante : ${name} (voir backend/.env.example)`);
  return v;
}

const num = (name: string, def: number) => (process.env[name] ? Number(process.env[name]) : def);

export const env = {
  port: num('PORT', 5000),
  /** Vide : base MongoDB intégrée en mémoire, remplie avec les données de démonstration (voir config/db.ts). */
  mongoUri: process.env.MONGO_URI || '',
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:4200',
  /** Adresse publique de l'API : la passerelle y envoie ses notifications. */
  publicApiUrl: process.env.PUBLIC_API_URL || `http://localhost:${num('PORT', 5000)}/api`,
  /** Secret partagé boutique <-> passerelle simulée, pour signer les notifications (HMAC-SHA256). */
  webhookSecret: required('PAYMENT_WEBHOOK_SECRET'),
  isProd: process.env.NODE_ENV === 'production',
};

/**
 * Règles choisies par le groupe (fiche paiement, page 1).
 * Modifiables par variables d'environnement pour les tests (ex. CARD_EXPIRY_MINUTES=1).
 */
export const rules = {
  currency: 'TND',
  cardExpiryMinutes: num('CARD_EXPIRY_MINUTES', 15),
  codMaxMillimes: num('COD_MAX_TND', 3000) * 1000,
  callsBeforeCancel: num('COD_CALLS_BEFORE_CANCEL', 3),
  /** Paiement reçu après expiration : on réactive si le stock existe encore, sinon on rembourse. */
  latePayment: 'REACTIVATE_IF_STOCK_ELSE_REFUND' as const,
  defaultVatRate: 19,
};
