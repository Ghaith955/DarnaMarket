/**
 * Argent : toujours des entiers en millimes (1 TND = 1000 millimes), jamais de flottants.
 * Les conversions en dinars ne servent qu'aux entrées/sorties JSON.
 */
export const toMillimes = (tnd: number) => Math.round(Number(tnd) * 1000);
export const toTnd = (millimes: number) => millimes / 1000;

export interface TaxLine { quantity: number; unitTtc: number; vatRate: number }

/**
 * Prix affichés TTC. Pour chaque ligne : HT = arrondi(TTC × 100 / (100 + taux)), TVA = TTC − HT.
 * Ainsi HT + TVA = TTC exactement, ligne par ligne, puis par taux.
 */
export function splitLine(l: TaxLine) {
  const ttc = l.unitTtc * l.quantity;
  const ht = Math.round((ttc * 100) / (100 + l.vatRate));
  return { ttc, ht, vat: ttc - ht };
}

export function taxSummary(lines: TaxLine[]) {
  const byRate = new Map<number, { rate: number; ht: number; vat: number; ttc: number }>();
  for (const l of lines) {
    const s = splitLine(l);
    const r = byRate.get(l.vatRate) ?? { rate: l.vatRate, ht: 0, vat: 0, ttc: 0 };
    r.ht += s.ht; r.vat += s.vat; r.ttc += s.ttc;
    byRate.set(l.vatRate, r);
  }
  const rates = [...byRate.values()].sort((a, b) => a.rate - b.rate);
  const total = rates.reduce((t, r) => ({ ht: t.ht + r.ht, vat: t.vat + r.vat, ttc: t.ttc + r.ttc }), { ht: 0, vat: 0, ttc: 0 });
  return { rates, ...total };
}
