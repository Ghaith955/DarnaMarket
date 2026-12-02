import { Invoice } from '../models/invoice.model';
import { nextSeq } from '../models/counter.model';
import { User } from '../models/user.model';
import { OrderDoc } from '../models/order.model';
import { splitLine, taxSummary, TaxLine } from '../utils/money';

const year = () => new Date().getFullYear();
const pad = (n: number) => String(n).padStart(6, '0');

interface Line { label: string; sku?: string; quantity: number; unitTtcMillimes: number; vatRate: number }

function build(lines: Line[]) {
  const out = lines.map(l => {
    const s = splitLine({ quantity: l.quantity, unitTtc: l.unitTtcMillimes, vatRate: l.vatRate });
    return { ...l, htMillimes: s.ht, vatMillimes: s.vat, ttcMillimes: s.ttc };
  });
  const sum = taxSummary(lines.map<TaxLine>(l => ({ quantity: l.quantity, unitTtc: l.unitTtcMillimes, vatRate: l.vatRate })));
  return { lines: out, rates: sum.rates, totalHtMillimes: sum.ht, totalVatMillimes: sum.vat, totalMillimes: sum.ttc };
}

export const DELIVERY_VAT = 19;

/** Lignes facturables d'une commande (articles + frais de livraison). */
export function orderLines(o: OrderDoc, onlyDelivered = false): Line[] {
  const lines: Line[] = o.items
    .map(i => ({ label: i.title?.fr ?? '', sku: i.sku ?? undefined, quantity: onlyDelivered ? i.quantity - (i.returnedQty ?? 0) : i.quantity, unitTtcMillimes: i.unitMillimes, vatRate: i.vatRate }))
    .filter(l => l.quantity > 0);
  if (o.deliveryFeeMillimes > 0) lines.push({ label: 'Frais de livraison', quantity: 1, unitTtcMillimes: o.deliveryFeeMillimes, vatRate: DELIVERY_VAT });
  return lines;
}

async function customerSnapshot(o: OrderDoc) {
  const u = await User.findById(o.customer);
  const s = o.shipping!;
  return { name: s.fullName, email: u?.email ?? '', phone: s.phone, address: `${s.street}, ${s.zip} ${s.city}` };
}

/**
 * Facture : une seule par commande. On vérifie d'abord qu'elle n'existe pas, puis on prend le numéro :
 * ainsi une notification rejouée ne consomme pas de numéro (pas de trou) et ne crée pas de doublon.
 */
export async function issueInvoice(o: OrderDoc) {
  const existing = await Invoice.findOne({ order: o._id, kind: 'INVOICE' });
  if (existing) return existing;
  const data = build(orderLines(o));
  const number = `FAC-${year()}-${pad(await nextSeq('invoice'))}`;
  return Invoice.create({ number, kind: 'INVOICE', order: o._id, orderNumber: o.number, customer: await customerSnapshot(o), ...data });
}

/** Avoir : annule tout ou partie d'une facture. La facture d'origine n'est jamais modifiée. */
export async function issueCreditNote(o: OrderDoc, lines: Line[], reason: string) {
  const invoice = await Invoice.findOne({ order: o._id, kind: 'INVOICE' });
  if (!invoice || !lines.length) return null;
  const data = build(lines);
  const number = `AV-${year()}-${pad(await nextSeq('credit_note'))}`;
  return Invoice.create({ number, kind: 'CREDIT_NOTE', order: o._id, orderNumber: o.number, relatedInvoice: invoice._id, reason, customer: invoice.customer, ...data });
}
