import { Category } from '../models/category.model';
import { Product } from '../models/product.model';
import { Role, User } from '../models/user.model';

/** Lecture CSV minimale : séparateur « ; » ou « , » détecté, guillemets doubles, BOM UTF-8 retiré. */
export function parseCsv(text: string): string[][] {
  text = text.replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/, 1)[0];
  const sep = (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}

/** Image neutre (arche de porte) pour un produit importé sans photo. */
export const PLACEHOLDER = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500"><rect width="400" height="500" fill="#ECEEE8"/><path d="M120 420V230a80 80 0 0 1 160 0v190" fill="none" stroke="#7B8592" stroke-width="6"/></svg>');

export const CSV_COLUMNS = ['sku', 'title_fr', 'title_en', 'title_ar', 'description_fr', 'price', 'vat_rate', 'stock', 'category_slug', 'brand', 'image_url', 'vendor_email'] as const;

/**
 * Import du catalogue. Clé unique : la colonne « sku » (référence).
 * Référence existante → mise à jour (prix, stock, libellés…) ; nouvelle → création, produit approuvé.
 * Chaque ligne refusée est listée avec sa raison ; rien n'est importé à moitié pour une ligne.
 */
export async function importProducts(text: string, dryRun: boolean) {
  const rows = parseCsv(text);
  if (!rows.length) return { error: 'Fichier vide' };
  const header = rows[0].map(h => h.trim().toLowerCase());
  const missing = CSV_COLUMNS.filter(c => !['title_en', 'title_ar', 'brand', 'image_url', 'vat_rate'].includes(c) && !header.includes(c));
  if (missing.length) return { error: `Colonnes manquantes : ${missing.join(', ')}` };
  const col = (r: string[], name: string) => (r[header.indexOf(name)] ?? '').trim();

  const cats = new Map((await Category.find()).map(c => [c.slug, c._id]));
  const vendors = new Map((await User.find({ role: Role.FOURNISSEUR })).map(u => [u.email, u._id]));
  const report = { lines: rows.length - 1, created: 0, updated: 0, rejected: [] as { line: number; sku: string; reason: string }[], totalStock: 0, totalValueTnd: 0, dryRun };
  const seen = new Set<string>();

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i], line = i + 1;
    const sku = col(r, 'sku').toUpperCase();
    const reject = (reason: string) => report.rejected.push({ line, sku, reason });
    if (!/^[A-Z0-9-]{3,30}$/.test(sku)) { reject('Référence (sku) absente ou invalide'); continue; }
    if (seen.has(sku)) { reject('Référence en double dans le fichier'); continue; }
    seen.add(sku);
    const price = Number(col(r, 'price').replace(/\s/g, '').replace(',', '.'));
    if (!Number.isFinite(price) || price <= 0) { reject(`Prix invalide « ${col(r, 'price')} »`); continue; }
    const stock = Number(col(r, 'stock'));
    if (!Number.isInteger(stock) || stock < 0) { reject(`Stock invalide « ${col(r, 'stock')} »`); continue; }
    const vatRate = col(r, 'vat_rate') ? Number(col(r, 'vat_rate')) : 19;
    if (![0, 7, 13, 19].includes(vatRate)) { reject(`Taux de TVA invalide « ${col(r, 'vat_rate')} »`); continue; }
    const category = cats.get(col(r, 'category_slug').toLowerCase());
    if (!category) { reject(`Catégorie inconnue « ${col(r, 'category_slug')} »`); continue; }
    const vendor = vendors.get(col(r, 'vendor_email').toLowerCase());
    if (!vendor) { reject(`Fournisseur inconnu « ${col(r, 'vendor_email')} »`); continue; }
    const titleFr = col(r, 'title_fr');
    if (titleFr.length < 2) { reject('Titre manquant'); continue; }
    const img = col(r, 'image_url');
    if (img && !/^https:\/\//.test(img)) { reject('Image : adresse https attendue'); continue; }

    const data = {
      sku, title: { fr: titleFr, en: col(r, 'title_en'), ar: col(r, 'title_ar') },
      description: { fr: col(r, 'description_fr') || titleFr, en: '', ar: '' },
      priceMillimes: Math.round(price * 1000), vatRate, stock, category, vendor, brand: col(r, 'brand'),
    };
    const existing = await Product.findOne({ sku });
    if (existing && stock < existing.reserved) { reject(`Stock ${stock} inférieur aux réservations en cours (${existing.reserved})`); continue; }
    report.totalStock += stock;
    report.totalValueTnd += (data.priceMillimes * stock) / 1000;
    if (dryRun) { existing ? report.updated++ : report.created++; continue; }
    if (existing) {
      existing.set({ ...data, images: img ? [img] : existing.images });
      await existing.save();
      report.updated++;
    } else {
      await Product.create({ ...data, images: img ? [img] : [PLACEHOLDER], status: 'APPROVED' });
      report.created++;
    }
  }
  report.totalValueTnd = Math.round(report.totalValueTnd * 1000) / 1000;
  return report;
}
