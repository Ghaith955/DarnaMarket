/**
 * Images responsives : pour les photos Unsplash (CDN imgix), on demande la largeur réellement affichée
 * au lieu de télécharger l'image de 900 px partout. Les autres sources sont renvoyées telles quelles.
 */
const isCdn = (u: string) => u.startsWith('https://images.unsplash.com/');

export function sized(url: string | undefined, w: number): string {
  if (!url || !isCdn(url)) return url ?? '';
  const u = new URL(url);
  u.searchParams.set('w', String(w));
  u.searchParams.set('h', String(Math.round(w * 1.25)));
  return u.toString();
}

export function srcset(url: string | undefined, widths = [360, 540, 720, 900]): string | null {
  return url && isCdn(url) ? widths.map(w => `${sized(url, w)} ${w}w`).join(', ') : null;
}
