// server/seed-data.js — catalogue transcribed from the original static MTR site
// (pages/Plain.html, lalasalama.html, sweetdream.html, prestige.html, fivestar.html,
//  orthomedic.html, imyenda.html, pillows.html, products.html)

export const CATEGORIES = [
  { slug: 'mattress', name: 'Mattresses', name_rw: 'Matera', kind: 'group', parent_slug: null, image: 'media/mattress/F1.webp', sort_order: 1 },
  { slug: 'covers', name: 'Mattress Covers', name_rw: 'Imyenda ya matera', kind: 'group', parent_slug: null, image: 'media/imyendayamatera/Slide-1.avif', sort_order: 2 },
  { slug: 'pillows', name: 'Pillows', name_rw: 'Imisego', kind: 'group', parent_slug: null, image: 'media/pillows/pillow1.jpg', sort_order: 3 },
  { slug: 'accessories', name: 'Toppers & Accessories', name_rw: 'Ibindi bikoresho', kind: 'group', parent_slug: null, image: 'media/mattress/The_Sleepshaper_5cm_Topper.webp', sort_order: 4 },

  // mattress types (children of the mattress group) — these are the site's own product-type pages
  { slug: 'plain-foam', name: 'Plain Foam', name_rw: 'Plain Mattress', kind: 'type', parent_slug: 'mattress', image: 'media/mattress/F1.webp', sort_order: 1 },
  { slug: 'lala-salama', name: 'Lala Salama', name_rw: 'Lala Salama', kind: 'type', parent_slug: 'mattress', image: 'media/mattress/F2.webp', sort_order: 2 },
  { slug: 'sweet-dreams', name: 'Sweet Dreams', name_rw: 'Sweet Dreams (SD)', kind: 'type', parent_slug: 'mattress', image: 'media/mattress/F2.webp', sort_order: 3 },
  { slug: 'prestige-quilted', name: 'Prestige Quilted', name_rw: 'Prestige Quilted (PQ)', kind: 'type', parent_slug: 'mattress', image: 'media/mattress/F1.webp', sort_order: 4 },
  { slug: 'five-star-spring', name: 'Five Star Spring', name_rw: 'Five Star Spring', kind: 'type', parent_slug: 'mattress', image: 'media/mattress/F3.webp', sort_order: 5 },
  { slug: 'ortho-medic', name: 'Ortho-Medic', name_rw: 'Ortho-Medic (OM)', kind: 'type', parent_slug: 'mattress', image: 'media/mattress/F3.webp', sort_order: 6 },
];

/** Size bands: single source of truth for dimensions shown on the old pages. */
const SIZE_META = {
  'Single (Regular)': {
    size: 'single', dims: [
      '190 x 90 x 8', '190 x 90 x 10', '190 x 90 x 13', '190 x 90 x 15',
      '190 x 90 x 20', '190 x 90 x 25', '190 x 90 x 30',
    ],
  },
  'Double (Regular)': {
    size: 'double', dims: [
      '190 x 120 x 10', '190 x 120 x 13', '190 x 120 x 15',
      '190 x 120 x 20', '190 x 120 x 25', '190 x 120 x 30',
    ],
  },
  'Double (Large)': {
    size: 'double', dims: [
      '190 x 140 x 10', '190 x 140 x 13', '190 x 140 x 15',
      '190 x 140 x 20', '190 x 140 x 25', '190 x 140 x 30',
    ],
  },
  'Queen (Large)': {
    size: 'queen', dims: [
      '190 x 160 x 13', '190 x 160 x 15', '190 x 160 x 20',
      '190 x 160 x 25', '190 x 160 x 30',
    ],
  },
  'Queen (Super)': {
    size: 'queen', dims: [
      '190 x 180 x 15', '190 x 180 x 20', '190 x 180 x 25', '190 x 180 x 30',
    ],
  },
  'King (Regular)': {
    size: 'king', dims: [
      '200 x 180 x 15', '200 x 180 x 20', '200 x 180 x 25', '200 x 180 x 30',
    ],
  },
  'King (Super)': {
    size: 'king', dims: [
      '200 x 200 x 15', '200 x 200 x 20', '200 x 200 x 25', '200 x 200 x 30',
    ],
  },
};

/**
 * Price ladder per mattress family, exactly as published on the site.
 * A single number = one flat price for every thickness; the shop stores the
 * thickness multipliers so each variant still gets its own SKU + stock row.
 */
export const MATTRESS_FAMILIES = [
  {
    slug: 'plain-foam',
    sku: 'PF',
    name: 'Plain Mattress',
    name_rw: 'Plain Mattress (PF)',
    badge: 'Budget Friendly',
    features: ['High Density Foam', 'Without Cover', 'Multiple Sizes Available', 'Best for Guest Rooms'],
    firmness: 'Firm', comfort: 'Firm', material: 'High-density foam',
    image: 'media/mattress/F1.webp',
    featured: 0,
    short_desc: 'The no-frills, high-density foam mattress that MTR has been selling for years — unbeatable price per square metre.',
    description:
      'Our Plain Foam mattress is the workhorse of the range: a single block of high-density foam with a fully taped edge and no removable cover. It is the mattress most Rwandan households buy for guest rooms, rentals and student hostels because it keeps its shape for years and costs the least per size.',
    sizes: {
      'Single (Regular)': 34000,
      'Double (Regular)': 57000,
      'Double (Large)': 51000,
      'Queen (Large)': 88000,
      'Queen (Super)': 102000,
      'King (Regular)': 106000,
      'King (Super)': 123000,
    },
  },
  {
    slug: 'lala-salama',
    sku: 'LS',
    name: 'Lala Salama',
    name_rw: 'Lala Salama (LS)',
    badge: 'Popular',
    features: ['High Density Foam', 'Removable Cover', 'Multiple Sizes', 'Best for Everyday Use'],
    firmness: 'Medium-Firm', comfort: 'Medium', material: 'High-density foam + removable cover',
    image: 'media/mattress/F2.webp',
    featured: 1,
    short_desc: '“Sleep peacefully” — the every-day mattress with a removable, washable cover.',
    description:
      'Lala Salama adds a removable zip cover over the same high-density foam core used in the Plain range. Easy to keep clean, easy to air out, and available in every size band we stock. This is the best seller for families who sleep on the mattress every night.',
    sizes: {
      'Single (Regular)': 30000,
      'Double (Regular)': 61000,
      'Double (Large)': 83000,
      'Queen (Large)': 95000,
      'Queen (Super)': 142500,
      'King (Regular)': 168000,
      'King (Super)': 189000,
    },
  },
  {
    slug: 'sweet-dreams',
    sku: 'SD',
    name: 'Sweet Dreams',
    name_rw: 'Sweet Dreams (SD)',
    badge: 'Orthopaedic',
    features: ['Medium-Firm Feel', 'Orthopaedic Support', '1000 Springs System', 'Best for Back Pain'],
    firmness: 'Medium-Firm', comfort: 'Medium-Firm', material: 'Pocketed spring + foam',
    image: 'media/mattress/F2.webp',
    featured: 1,
    short_desc: 'A 1000-spring orthopaedic mattress for people who wake up with a sore back.',
    description:
      'Sweet Dreams pairs a 1000-pocket spring unit with a dense foam comfort layer. The springs move independently so your shoulders and hips sink while your lower back stays supported — the classic recipe for back-pain relief.',
    sizes: {
      'Single (Regular)': 55000,
      'Double (Regular)': 64500,
      'Double (Large)': 86000,
      'Queen (Large)': 97500,
      'Queen (Super)': 151000,
      'King (Regular)': 158500,
      'King (Super)': 177500,
    },
  },
  {
    slug: 'prestige-quilted',
    sku: 'PQ',
    name: 'Prestige Quilted',
    name_rw: 'Prestige Quilted (PQ)',
    badge: 'Premium',
    features: ['Firm / Medium Options', 'Coolmax Fabric', 'Removable Cover', 'Best for Luxury'],
    firmness: 'Firm / Medium', comfort: 'Plush', material: 'Quilted jacquard + Coolmax fabric',
    image: 'media/mattress/F1.webp',
    featured: 1,
    short_desc: 'Quilted jacquard top, Coolmax fabric, machine-taped edges — our luxury finish.',
    description:
      'Prestige Quilted is finished the way hotel mattresses are finished: a quilted jacquard cover, machine-taped edges and a Coolmax fabric layer that pulls heat away from the body. Choose firm or medium when ordering.',
    sizes: {
      'Single (Regular)': 60000,
      'Double (Regular)': 71000,
      'Double (Large)': 94500,
      'Queen (Large)': 106500,
      'Queen (Super)': 166000,
      'King (Regular)': 174500,
      'King (Super)': 195000,
    },
  },
  {
    slug: 'five-star-spring',
    sku: 'FS',
    name: 'Five Star Spring',
    name_rw: 'Five Star Spring',
    badge: 'Luxury',
    features: ['Pocket Spring Technology', 'Motion Isolation', 'Luxury Comfort', 'Best for Couples'],
    firmness: 'Medium', comfort: 'Plush', material: 'Pocket springs + memory foam',
    image: 'media/mattress/F3.webp',
    featured: 1,
    short_desc: 'Pocket springs with motion isolation: you will not feel your partner roll over.',
    description:
      'The Five Star Spring is the most advanced mattress in the MTR line-up. Individually pocketed springs isolate movement, and a memory-foam layer moulds to the body. Designed for couples and for anyone who wants a plush, quiet night.',
    sizes: {
      'Single (Regular)': 34000,
      'Double (Regular)': 57000,
      'Double (Large)': 51000,
      'Queen (Large)': 88000,
      'Queen (Super)': 102000,
      'King (Regular)': 106000,
      'King (Super)': 123000,
    },
  },
  {
    slug: 'ortho-medic',
    sku: 'OM',
    name: 'Ortho-Medic',
    name_rw: 'Ortho-Medic (OM)',
    badge: 'Medical Grade',
    features: ['Extra Firm Support', 'Spinal Alignment', 'Medical Grade Foam', 'Best for Back Issues'],
    firmness: 'Extra Firm', comfort: 'Firm', material: 'Rebonded medical-grade foam',
    image: 'media/mattress/F4.webp',
    featured: 0,
    short_desc: 'Extra-firm rebonded foam engineered for spinal alignment and medical use.',
    description:
      'Ortho-Medic uses a rebonded, medical-grade foam block that barely gives under weight. Physiotherapists recommend this level of firmness for customers recovering from back surgery or living with chronic lower-back pain.',
    sizes: {
      'Single (Regular)': 34000,
      'Double (Regular)': 57000,
      'Double (Large)': 51000,
      'Queen (Large)': 88000,
      'Queen (Super)': 102000,
      'King (Regular)': 106000,
      'King (Super)': 123000,
    },
  },
];

/** Mattress covers — every thickness the shop carries is priced the same per size band. */
export const COVER_BANDS = [
  { band: 'Single (Regular)', dims: ['190 x 90 x 8', '190 x 90 x 10', '190 x 90 x 13', '190 x 90 x 15', '190 x 90 x 20', '190 x 90 x 25', '190 x 90 x 30'], price: 5000 },
  { band: 'Double (Regular)', dims: ['190 x 120 x 13', '190 x 120 x 15', '190 x 120 x 20'], price: 6000 },
  { band: 'Double (Large)', dims: ['190 x 140 x 15', '190 x 140 x 20'], price: 6000 },
  { band: 'Queen (Large)', dims: ['190 x 160 x 15', '190 x 160 x 20'], price: 6000 },
  { band: 'Queen (Super)', dims: ['190 x 180 x 20'], price: 6000 },
  { band: 'King (Regular)', dims: ['200 x 180 x 15', '200 x 180 x 20', '200 x 180 x 25', '200 x 180 x 30'], price: 6000 },
  { band: 'King (Super)', dims: ['200 x 200 x 15', '200 x 200 x 20', '200 x 200 x 25', '200 x 200 x 30'], price: 6000 },
];

export const COVER_IMAGE = {
  'Single (Regular)': 'media/imyendayamatera/Slide-1.avif',
  'Double (Regular)': 'media/imyendayamatera/slide2.avif',
  'Double (Large)': 'media/imyendayamatera/slide3.jpg',
  'Queen (Large)': 'media/imyendayamatera/slide4.webp',
  'Queen (Super)': 'media/imyendayamatera/Slide5.avif',
  'King (Regular)': 'media/imyendayamatera/slide6.webp',
  'King (Super)': 'media/imyendayamatera/slide7.webp',
};

/** Pillows (pages/pillows.html) — the 17 products and their published prices. */
export const PILLOWS = [
  { name: 'Standard Pillow', price: 12000, image: 'media/pillows/pillow1.jpg', specs: ['40 x 60 cm', 'Medium Firmness', 'Breathable Cotton Cover', 'Removable & Washable', 'Hypoallergenic Filling'] },
  { name: 'Orthopedic Pillow', price: 25000, image: 'media/pillows/pillow2.jpg', specs: ['Contoured Shape', 'Firm Support', 'Memory Foam', 'Neck Pain Relief', 'Breathable Cover'] },
  { name: 'Memory Foam Pillow', price: 35000, image: 'media/pillows/pillow3.jpg', specs: ['50 x 70 cm', 'Soft to Medium', 'Temperature Regulating', 'Pressure Relief', 'Machine Washable Cover'] },
  { name: 'Kids Pillow', price: 8000, image: 'media/pillows/pillow4.jpg', specs: ['30 x 50 cm', 'Soft Firmness', 'Anti-Allergy', 'Safe Materials', 'Fun Colors Available'] },
  { name: 'Travel Pillow', price: 15000, image: 'media/pillows/pillow5.avif', specs: ['Compact Size', 'Memory Foam', 'Carry Bag Included', 'Neck Support', 'Lightweight'] },
  { name: 'Body Pillow', price: 45000, image: 'media/pillows/pillow6.jpg', specs: ['150 x 50 cm', 'Full Body Support', 'Side Sleeper Design', 'Removable Cover', 'Soft Filling'] },
  { name: 'Luxury Pillow', price: 55000, image: 'media/pillows/pillow7.jpg', specs: ['50 x 90 cm', 'Premium Down Alternative', '5-Star Hotel Quality', 'Luxury Cover', 'Made in Rwanda'] },
  { name: 'Maternity Pillow', price: 65000, image: 'media/pillows/pillow8.jpg', specs: ['Full Body Support', 'Pregnancy Comfort', 'Adjustable Shape', 'Breathable Fabric', 'Washable Cover'] },
  { name: 'King Size Pillow', price: 48000, image: 'media/pillows/pillow9.jpg', specs: ['50 x 90 cm', 'Plush Comfort', 'Premium Filling', 'Breathable Cover', 'Matching Cases Available'] },
  { name: 'Cooling Gel Pillow', price: 40000, image: 'media/pillows/pillow10.jpg', specs: ['Cooling Gel Technology', 'Temperature Regulating', 'Memory Foam', 'Breathable Cover', 'Hot Sleepers Best Choice'] },
  { name: 'Bamboo Pillow', price: 30000, image: 'media/pillows/pillow11.jpg', specs: ['Eco-Friendly Bamboo', 'Naturally Hypoallergenic', 'Moisture Wicking', 'Adjustable Loft', 'Machine Washable'] },
  { name: 'Neck Support Pillow', price: 28000, image: 'media/pillows/pillow12.jpg', specs: ['Ergonomic Design', 'Cervical Support', 'Memory Foam', 'Breathable Cover', 'Washable'] },
  { name: 'Wedge Pillow', price: 50000, image: 'media/pillows/pillow13.jpg', specs: ['Elevated Design', 'Acid Reflux Relief', 'Reading Support', 'Firm Foam', 'Removable Cover'] },
  { name: 'Latex Pillow', price: 42000, image: 'media/pillows/pillow14.jpg', specs: ['Natural Latex', 'Bouncy Support', 'Dust Mite Resistant', 'Breathable', 'Durable'] },
  { name: 'Microfiber Pillow', price: 10000, image: 'media/pillows/pillow15.jpg', specs: ['50 x 70 cm', 'Soft Support', 'Easy Care', 'Lightweight', 'Budget Friendly'] },
  { name: 'Double Layer Pillow', price: 38000, image: 'media/pillows/pillow16.jpg', specs: ['Two Layer Design', 'Adjustable Firmness', 'Memory Foam Core', 'Soft Outer Layer', 'Breathable Cover'] },
  { name: 'Premium Hotel Pillow', price: 70000, image: 'media/pillows/pillow17.jpeg', specs: ['5-Star Hotel Quality', 'Luxury Filling', 'Silky Cover', 'Hypoallergenic', 'Made in Rwanda'] },
];

/** Toppers & other accessories (index.html + products.html). */
export const ACCESSORIES = [
  {
    name: 'Memory Foam Topper', price: 45000, image: 'media/mattress/The_Sleepshaper_5cm_Topper.webp',
    specs: ['5cm Memory Foam', 'Adds Softness', 'Extends Mattress Life', 'Removable Cover'],
    desc: 'A 5 cm memory-foam topper that turns a too-firm mattress into a plush one and stretches its working life by years.',
  },
  {
    name: 'Mattress Cover — Waterproof', price: 12000, image: 'media/mattress/MFW-Classicpedic-Mattress-Cover-2.webp',
    specs: ['Waterproof Layer', 'Elasticated Corners', 'Machine Washable', 'Fits all sizes'],
    desc: 'Waterproof, breathable protector that keeps spills, sweat and stains out of the mattress itself.',
  },
  {
    name: 'Complete Bed Set', price: 320000, image: 'media/mattress/bedset.jpg',
    specs: ['Mattress + Base + Headboard', 'Matching Fabric', 'Any Size', 'Free Assembly'],
    desc: 'The complete bedroom: mattress, upholstered base and headboard in matching fabric. Delivered and assembled free inside Kigali.',
  },
  {
    name: 'Sonlevo 700 XL Mattress', price: 275000, image: 'media/mattress/Sonlevo_700_XL_Mattress.webp',
    specs: ['XL Format', '7-zone Support', 'Cooling Fabric', 'Clearance Item'],
    desc: 'Clearance stock — a 7-zone Sonlevo 700 XL at a fraction of retail. Limited units.',
  },
];

export const SETTINGS_DEFAULTS = {
  store: {
    name: 'MTR Trading Ltd',
    tagline: 'The money-saving mattress store',
    phone: '+250 790 702 734',
    whatsapp: '250790702734',
    email: 'sanganojeancluade16@gmail.com',
    address: 'Nyabugogo, Mugikari Cy’ Amashyirahamwe, Kigali, Rwanda',
    hours: 'Mon–Fri 8:00–18:00 · Sat 9:00–17:00 · Sun closed',
    currency: 'RWF',
    trustpilotReviews: 2408,
  },
  commerce: {
    depositAmount: 5000,
    freeDeliveryOver: 100000,
    deliveryFeeKigali: 10000,
    deliveryFeeUpcountry: 25000,
    lowStockThreshold: 5,
    taxRate: 0, // MTR prices are tax-inclusive
  },
  roles: {
    // Stage names straight from the sales workflow requested by the shop
    orderStatuses: ['pending', 'confirmed', 'processing', 'out_for_delivery', 'delivered', 'cancelled', 'returned'],
    paymentStatuses: ['unpaid', 'deposit', 'partial', 'paid', 'refunded'],
  },
};
