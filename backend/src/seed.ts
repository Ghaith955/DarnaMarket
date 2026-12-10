/**
 * Remet la base de démonstration à zéro (données FICTIVES) : comptes, catégories, catalogue
 * et une commande COD livrée (Amina) pour pouvoir tester les avis et la facture.
 * Usage (depuis /backend) :  npm run seed
 */
import mongoose from 'mongoose';
import { connectDb } from './config/db';
import { User, Role } from './models/user.model';
import { Category } from './models/category.model';
import { Product } from './models/product.model';
import { OrderDoc } from './models/order.model';
import * as orders from './services/order.service';

const l = (fr: string, en: string, ar: string) => ({ fr, en, ar });
/**
 * Photos de démonstration : Unsplash (licence Unsplash, usage gratuit, lien direct autorisé — https://unsplash.com/license).
 * Recadrées en 4:5, format choisi par le CDN (WebP/AVIF), ~900 px : assez net pour la fiche produit, léger pour la grille.
 */
const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&h=1125&q=72`;
const PHOTOS: Record<string, string[]> = {
  'SAL-CAN-001': ['1759722665610-e13e59aa117b', '1759722665935-0967b4e0da93', '1565330502541-4937be8552e3'],
  'SAL-CAN-002': ['1555041469-a586c61ea9bc', '1759647020668-648cd90ddce4', '1631510083755-11ecb5172d81'],
  'SAL-TAB-001': ['1581428982868-e410dd047a90', '1777513538143-8525eb3943f6'],
  'CHB-LIT-001': ['1505693416388-ac5ce068fe85', '1560185128-e173042f79dd', '1618773928121-c32242e63f39'],
  'CHB-ARM-001': ['1782730951536-d81badeca960', '1643949914877-b20f30792c1e', '1672137233327-37b0c1049e77'],
  'CUI-TAB-001': ['1758977404039-6e834be8eca8', '1604578762246-41134e37f9cc', '1617806118233-18e1de247200'],
  'CUI-CHA-001': ['1650476524564-f94dc9669067', '1699588772787-1eed3b726e0a'],
  'DEC-LUM-001': ['1675767528117-963ce219b52a', '1630578877871-1a2f9d372fd2', '1673939859210-23d8444237ff'],
  'DEC-TAP-001': ['1723136240443-0ddeda3284eb', '1726206916341-4f638366c2ed', '1762012751357-c3eba1d494e8'],
  'DEC-MIR-001': ['1618220252344-8ec99ec624b1', '1619378396304-7ef156537d7e', '1617228206053-477863025d9c'],
  'DEC-VAS-002': ['1618722060945-b87f7326995b', '1674390521253-79caf82d0ceb', '1613424777445-f93a2a48e285'],
  'EQU-RAN-001': ['1766047125655-837fe02718f5', '1787917142802-a7deb450ad17', '1781032384657-320d38787e77'],
  'DEC-VAS-001': ['1597696929736-6d13bed8e6a8', '1631125915902-d8abe9225ff2', '1612196808214-b8e1d6145a8c'],
};
const imgs = (sku: string) => PHOTOS[sku].map(unsplash);

const users = [
  { key: 'admin', name: 'Sana Khelifi', email: 'admin@darnamarket.tn', password: 'Admin@2026', role: Role.ADMIN, phone: '+216 71 123 456', address: '5 Avenue Habib Bourguiba', city: 'Tunis', isApproved: true, isBlocked: false },
  { key: 'v1', name: 'Karim Ben Salah', email: 'karim.bensalah@darnamarket.tn', password: 'Karim@2026', role: Role.FOURNISSEUR, phone: '+216 98 214 365', address: 'Route de Tunis km 4', city: 'Sfax', isApproved: true, isBlocked: false },
  { key: 'v2', name: 'Nour Gharbi', email: 'nour.gharbi@darnamarket.tn', password: 'Nour@2026', role: Role.FOURNISSEUR, phone: '+216 22 478 901', address: '18 Rue de la Corniche', city: 'Sousse', isApproved: true, isBlocked: false },
  { key: 'v3', name: 'Sami Jlassi', email: 'sami.jlassi@darnamarket.tn', password: 'Sami@2026', role: Role.FOURNISSEUR, phone: '+216 55 332 187', address: 'Zone industrielle', city: 'Nabeul', isApproved: false, isBlocked: false },
  { key: 'c1', name: 'Amina Trabelsi', email: 'amina.trabelsi@darnamarket.tn', password: 'Amina@2026', role: Role.CLIENT, phone: '+216 97 560 432', address: '12 Rue de Marseille', city: 'Tunis', isApproved: true, isBlocked: false },
  { key: 'c2', name: 'Youssef Mejri', email: 'youssef.mejri@darnamarket.tn', password: 'Youssef@2026', role: Role.CLIENT, phone: '+216 20 884 719', address: '7 Rue Ibn Khaldoun', city: 'Bizerte', isApproved: true, isBlocked: false },
  { key: 'c3', name: 'Rim Hammami', email: 'rim.hammami@darnamarket.tn', password: 'Rim@2026', role: Role.CLIENT, phone: '+216 53 906 278', address: '3 Avenue de la République', city: 'Monastir', isApproved: true, isBlocked: true },
];

const categories: [string, ReturnType<typeof l>, string | null][] = [
  ['salon', l('Salon & Canapés', 'Living Room & Sofas', 'الصالون والأرائك'), null],
  ['canapes', l('Canapés', 'Sofas', 'أرائك'), 'salon'],
  ['tables-basses', l('Tables basses', 'Coffee tables', 'طاولات القهوة'), 'salon'],
  ['chambre', l('Chambre à coucher', 'Bedroom', 'غرفة النوم'), null],
  ['lits', l('Lits', 'Beds', 'أسرّة'), 'chambre'],
  ['armoires', l('Armoires', 'Wardrobes', 'خزائن'), 'chambre'],
  ['cuisine', l('Cuisine & Salle à manger', 'Kitchen & Dining', 'المطبخ وغرفة الطعام'), null],
  ['tables-manger', l('Tables à manger', 'Dining tables', 'طاولات الطعام'), 'cuisine'],
  ['chaises', l('Chaises', 'Chairs', 'كراسي'), 'cuisine'],
  ['decoration', l('Décoration', 'Decoration', 'الديكور'), null],
  ['luminaires', l('Luminaires', 'Lighting', 'الإضاءة'), 'decoration'],
  ['tapis', l('Tapis', 'Rugs', 'سجاد'), 'decoration'],
  ['miroirs', l('Miroirs', 'Mirrors', 'مرايا'), 'decoration'],
  ['equipement', l('Équipement intérieur', 'Home equipment', 'تجهيزات المنزل'), null],
  ['rangement', l('Rangement', 'Storage', 'تخزين'), 'equipement'],
];

type P = [sku: string, seed: string, title: ReturnType<typeof l>, desc: ReturnType<typeof l>, price: number, brand: string, cat: string, vendor: string, stock: number, status?: string, reason?: string];
const products: P[] = [
  ['SAL-CAN-001', 'canape-milano', l("Canapé d'angle Milano 5 places", 'Milano 5-seat corner sofa', 'أريكة ميلانو زاوية 5 مقاعد'), l("Canapé d'angle spacieux en tissu déperlant, structure en bois massif, coussins déhoussables.", 'Spacious corner sofa in water-repellent fabric, solid wood frame, removable covers.', 'أريكة زاوية واسعة بقماش مقاوم للماء، هيكل من الخشب الصلب، وسائد قابلة للفك.'), 1890, 'Confort+', 'canapes', 'v1', 8],
  ['SAL-CAN-002', 'canape-oslo', l('Canapé 3 places Oslo en velours', 'Oslo 3-seat velvet sofa', 'أريكة أوسلو مخمل 3 مقاعد'), l('Style scandinave, velours doux, pieds en métal doré.', 'Scandinavian style, soft velvet, gold metal legs.', 'تصميم اسكندنافي، مخمل ناعم، أرجل معدنية ذهبية.'), 1250, 'Nordika', 'canapes', 'v1', 12],
  ['SAL-TAB-001', 'table-atlas', l('Table basse en chêne Atlas', 'Atlas oak coffee table', 'طاولة قهوة أطلس من خشب البلوط'), l('Plateau en chêne massif et rangement latéral.', 'Solid oak top with side storage.', 'سطح من خشب البلوط الصلب مع تخزين جانبي.'), 340, 'Atlas Bois', 'tables-basses', 'v1', 20],
  ['CHB-LIT-001', 'lit-sahara', l('Lit double 160x200 Sahara avec rangement', 'Sahara double bed 160x200 with storage', 'سرير مزدوج صحراء 160x200 مع تخزين'), l('Tête de lit capitonnée et coffre de rangement sous le sommier.', 'Padded headboard and under-bed storage chest.', 'ظهر سرير مبطن وصندوق تخزين تحت السرير.'), 1450, 'Sahara', 'lits', 'v1', 5],
  ['CHB-ARM-001', 'armoire-sahara', l('Armoire 3 portes coulissantes', '3-door sliding wardrobe', 'خزانة 3 أبواب منزلقة'), l('Portes coulissantes avec miroir, penderie et étagères intérieures.', 'Sliding mirror doors, hanging rail and inner shelves.', 'أبواب منزلقة بمرآة، علاقة وأرفف داخلية.'), 1680, 'Sahara', 'armoires', 'v1', 3],
  ['CUI-TAB-001', 'table-carthage', l('Table à manger extensible Carthage', 'Carthage extendable dining table', 'طاولة طعام قرطاج قابلة للتمديد'), l('De 6 à 10 couverts grâce à ses rallonges intégrées.', 'Seats 6 to 10 with built-in extensions.', 'تتسع من 6 إلى 10 أشخاص بفضل الامتدادات المدمجة.'), 980, 'Atlas Bois', 'tables-manger', 'v1', 6],
  ['CUI-CHA-001', 'chaises-nordik', l('Lot de 4 chaises scandinaves', 'Set of 4 Scandinavian chairs', 'طقم 4 كراسي اسكندنافية'), l('Assise rembourrée, pieds en hêtre.', 'Padded seat, beech legs.', 'مقعد مبطن، أرجل من خشب الزان.'), 420, 'Nordika', 'chaises', 'v1', 15],
  ['DEC-LUM-001', 'lampadaire', l('Lampadaire arc doré', 'Golden arc floor lamp', 'مصباح أرضي مقوّس ذهبي'), l('Pied en marbre, abat-jour en lin, hauteur 2 m.', 'Marble base, linen shade, 2 m tall.', 'قاعدة رخامية، غطاء من الكتان، ارتفاع 2 م.'), 210, 'LumiDar', 'luminaires', 'v2', 25],
  ['DEC-TAP-001', 'tapis-kairouan', l('Tapis berbère Kairouan 200x300', 'Kairouan Berber rug 200x300', 'سجادة القيروان البربرية 200x300'), l('Tissé à la main en laine naturelle, motifs traditionnels.', 'Hand-woven in natural wool, traditional patterns.', 'منسوجة يدويًا من الصوف الطبيعي بنقوش تقليدية.'), 560, 'Tapis Kairouan', 'tapis', 'v2', 9],
  ['DEC-MIR-001', 'miroir-rotin', l('Miroir rond cadre rotin 80 cm', 'Round rattan-frame mirror 80 cm', 'مرآة دائرية بإطار من الروطان 80 سم'), l('Cadre en rotin tressé à la main.', 'Hand-braided rattan frame.', 'إطار من الروطان المجدول يدويًا.'), 145.5, 'Sahel Déco', 'miroirs', 'v2', 30],
  ['DEC-VAS-002', 'vase-dernier', l('Vase artisanal « dernière pièce »', 'Artisan vase "last piece"', 'مزهرية حرفية «القطعة الأخيرة»'), l('Pièce unique : sert à tester deux acheteurs sur le dernier article.', 'One-off piece: used to test two buyers on the last item.', 'قطعة فريدة لاختبار مشتريين على آخر قطعة.'), 89.9, 'Nabeul Art', 'decoration', 'v2', 1],
  ['EQU-RAN-001', 'etagere', l('Étagère murale modulable', 'Modular wall shelf', 'رف حائط قابل للتعديل'), l('Modules en bois à assembler selon vos besoins.', 'Wooden modules to assemble as needed.', 'وحدات خشبية للتركيب حسب الحاجة.'), 190, 'Sahel Déco', 'rangement', 'v2', 14, 'PENDING'],
  ['DEC-VAS-001', 'vase-nabeul', l('Vase en céramique de Nabeul', 'Nabeul ceramic vase', 'مزهرية خزف نابل'), l('Pièce artisanale peinte à la main.', 'Hand-painted artisan piece.', 'قطعة حرفية مرسومة يدويًا.'), 65, 'Nabeul Art', 'decoration', 'v2', 10, 'REJECTED', 'Photos de qualité insuffisante'],
];

/** Vide puis remplit la base déjà connectée (ne se connecte ni ne se déconnecte). */
export async function seedDemo() {
  console.log('Réinitialisation de la base de démonstration…');
  await mongoose.connection.dropDatabase();
  await Promise.all(mongoose.modelNames().map(n => mongoose.model(n).syncIndexes()));

  const U: Record<string, string> = {};
  for (const { key, ...u } of users) {
    const doc = await User.create(u);
    U[key] = doc.id;
    console.log('✔', u.role.padEnd(11), u.email);
  }

  const C: Record<string, string> = {};
  for (const [slug, name, parent] of categories) C[slug] = (await Category.create({ slug, name, parent: parent ? C[parent] : null })).id;

  const PR: Record<string, string> = {};
  for (const [sku, , title, description, price, brand, cat, vendor, stock, status = 'APPROVED', reason] of products) {
    PR[sku] = (await Product.create({ sku, title, description, priceMillimes: Math.round(price * 1000), vatRate: 19, brand, images: imgs(sku), stock, category: C[cat], vendor: U[vendor], status: status as 'APPROVED', rejectionReason: reason })).id;
  }
  console.log(`✔ ${categories.length} catégories, ${products.length} produits`);

  // Une commande COD complète et livrée (avec facture) pour Amina.
  const ship = { fullName: 'Amina Trabelsi', phone: '+216 97 560 432', street: '12 Rue de Marseille', city: 'Tunis', zip: '1000', zone: 'GRAND_TUNIS' as const };
  let { order } = await orders.placeOrder(U.c1, { items: [{ productId: PR['SAL-TAB-001'], quantity: 1 }, { productId: PR['CUI-CHA-001'], quantity: 1 }], shipping: ship, paymentMethod: 'CASH_ON_DELIVERY' }, 'seed-amina-1');
  order = (await orders.logCall(order, 'seed', 'CONFIRMED', 'Adresse confirmée')) as OrderDoc;
  order = await orders.ship(order, 'seed');
  await orders.deliver(order, 'seed', order.totalMillimes);
  await Product.updateOne({ _id: PR['SAL-TAB-001'] }, { $push: { reviews: { user: U.c1, userName: 'Amina Trabelsi', rating: 5, comment: 'Finition magnifique.' } } });
  // Une commande COD à confirmer pour Youssef.
  await orders.placeOrder(U.c2, { items: [{ productId: PR['CHB-LIT-001'], quantity: 1 }], shipping: { fullName: 'Youssef Mejri', phone: '+216 20 884 719', street: '7 Rue Ibn Khaldoun', city: 'Bizerte', zip: '7000', zone: 'NORD_SAHEL' }, paymentMethod: 'CASH_ON_DELIVERY' }, 'seed-youssef-1');
  console.log('✔ 2 commandes de démonstration (1 livrée avec facture, 1 à confirmer)');
}

// « npm run seed » : se connecte, remplit, se déconnecte. Rien ne s'exécute quand le fichier est importé.
if (require.main === module) {
  (async () => {
    await connectDb();
    await seedDemo();
    await mongoose.disconnect();
  })().catch(e => { console.error(e); process.exit(1); });
}
