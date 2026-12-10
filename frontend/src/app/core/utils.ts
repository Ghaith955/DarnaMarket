/** Couleur des pastilles de statut : bleu = en cours, vert = terminé avec succès, rouge = arrêté, ocre = attend quelqu'un. */
export const STATUS_TONE: Record<string, 'wait' | 'progress' | 'done' | 'stop' | 'neutral'> = {
  PENDING: 'wait', APPROVED: 'done', REJECTED: 'stop', BLOCKED: 'stop', ACTIVE: 'done',
  TO_CONFIRM: 'wait', VALIDATED: 'wait', PAID: 'progress', PREPARING: 'progress', SHIPPED: 'progress',
  DELIVERED: 'done', EXPIRED: 'neutral', CANCELLED: 'stop', RETURNED: 'neutral', REFUNDED: 'neutral',
};

/** Comptes fictifs affichés sur la page de connexion en développement uniquement. */
export const DEMO_ACCOUNTS = [
  { role: 'ADMIN', name: 'Sana Khelifi', email: 'admin@darnamarket.tn', password: 'Admin@2026' },
  { role: 'FOURNISSEUR', name: 'Karim Ben Salah', email: 'karim.bensalah@darnamarket.tn', password: 'Karim@2026' },
  { role: 'CLIENT', name: 'Amina Trabelsi', email: 'amina.trabelsi@darnamarket.tn', password: 'Amina@2026' },
  { role: 'CLIENT', name: 'Youssef Mejri', email: 'youssef.mejri@darnamarket.tn', password: 'Youssef@2026' },
] as const;

/** Clé d'idempotence d'une tentative de commande (un double clic renvoie la même commande). */
export const newKey = () => (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/[^A-Za-z0-9_-]/g, '');

/** Lit une image et la réduit (max 1000 px, JPEG) avant envoi à l'API. */
export function readImage(file: File, maxSize = 1000): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('image'));
      img.onload = () => {
        const ratio = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
