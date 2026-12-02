import fs from 'fs/promises';
import path from 'path';

/**
 * E-mails simulés : écrits dans backend/outbox/ (ignoré par git) et résumés dans la console.
 * Pour un vrai envoi en ligne, brancher ici un service d'e-mail par API (voir fiche hébergement, cas 13).
 */
const OUTBOX = path.resolve(__dirname, '../../outbox');

export async function sendMail(to: string, subject: string, text: string) {
  try {
    await fs.mkdir(OUTBOX, { recursive: true });
    const file = path.join(OUTBOX, `${new Date().toISOString().replace(/[:.]/g, '-')}_${to.replace(/[^a-z0-9@.]/gi, '_')}.txt`);
    await fs.writeFile(file, `To: ${to}\nSubject: ${subject}\n\n${text}\n`, 'utf8');
    console.log(`[mail] → ${to} : ${subject}`);
  } catch (e) {
    console.warn('[mail] échec écriture', (e as Error).message);
  }
}
