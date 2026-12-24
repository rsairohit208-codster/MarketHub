import type { MarketplaceCategory } from '../types/marketplace';

export const HERO_BANNER_IMAGE = '/src/assets/images/hero_markethub_india_1798124639488.jpg';

export interface SeedSeller {
  id: string;
  businessName: string;
  tagline: string;
  city: string;
  state: string;
  pincode: string;
  category: MarketplaceCategory;
  commissionRate: number;
  rating: number;
}

export interface SeedProduct {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerState: string;
  title: string;
  description: string;
  category: MarketplaceCategory;
  priceInr: number;
  mrpInr: number;
  gstRate: number;
  hsnCode: string;
  stock: number;
  sku: string;
  imageUrl: string;
  accentTone: string;
  rating: number;
  reviewCount: number;
}

export const INITIAL_SEED_SELLERS: SeedSeller[] = [
  {
    id: 'seller_kora_jaipur',
    businessName: 'Kora Loom House',
    tagline: 'Handwoven indigo cottons and breathable everyday silhouettes from Rajasthan.',
    city: 'Jaipur',
    state: 'Rajasthan',
    pincode: '302001',
    category: 'Apparel & Handloom',
    commissionRate: 10,
    rating: 4.9,
  },
  {
    id: 'seller_dhokra_atelier',
    businessName: 'Moradabad Brass Atelier',
    tagline: 'Architectural brass lamps and stoneware tableware crafted in small batches.',
    city: 'Moradabad',
    state: 'Uttar Pradesh',
    pincode: '244001',
    category: 'Home & Living',
    commissionRate: 10,
    rating: 4.8,
  },
  {
    id: 'seller_soundcraft_blr',
    businessName: 'Deccan Sound & Carry',
    tagline: 'Precision personal audio hardware and full-grain vegetable-tanned leather.',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560038',
    category: 'Electronics & Audio',
    commissionRate: 10,
    rating: 4.8,
  },
];

export const INITIAL_SEED_PRODUCTS: SeedProduct[] = [
  {
    id: 'prod_indigo_kurta',
    sellerId: 'seller_kora_jaipur',
    sellerName: 'Kora Loom House',
    sellerState: 'Rajasthan',
    title: 'Kutch Indigo Handloom Shirt Kurta',
    description:
      'Breathable 120-count hand-spun cotton shirt kurta dyed with natural indigo in small vats. Tailored with a Mandarin collar, corozo nut buttons, and French seams built for year-round Indian climates.',
    category: 'Apparel & Handloom',
    priceInr: 2490,
    mrpInr: 3200,
    gstRate: 12,
    hsnCode: '620520',
    stock: 28,
    sku: 'KLH-IND-01',
    imageUrl: '/src/assets/images/prod_handloom_kurta_1798124642667.jpg',
    accentTone: 'indigo',
    rating: 4.9,
    reviewCount: 42,
  },
  {
    id: 'prod_brass_diya_lamp',
    sellerId: 'seller_dhokra_atelier',
    sellerName: 'Moradabad Brass Atelier',
    sellerState: 'Uttar Pradesh',
    title: 'Geometric Brushed Brass Tabletop Diya',
    description:
      'Solid sand-cast brass oil lamp with an architectural angled handle and hand-brushed satin finish. Weighted base resists tipping and develops a warm patina over decades of use.',
    category: 'Home & Living',
    priceInr: 1850,
    mrpInr: 2400,
    gstRate: 12,
    hsnCode: '830629',
    stock: 19,
    sku: 'MBA-BRS-04',
    imageUrl: '/src/assets/images/prod_brass_lamp_1798124642587.jpg',
    accentTone: 'amber',
    rating: 4.8,
    reviewCount: 31,
  },
  {
    id: 'prod_stoneware_teaset',
    sellerId: 'seller_dhokra_atelier',
    sellerName: 'Moradabad Brass Atelier',
    sellerState: 'Uttar Pradesh',
    title: 'Speckled Cobalt Stoneware Tea Set (3-Piece)',
    description:
      'High-fired stoneware teapot (650 ml) with steam-bent walnut handle wrapped in natural twine, paired with two handleless kulhad cups. Lead-free matte chalk glaze with subtle cobalt flecks.',
    category: 'Home & Living',
    priceInr: 2950,
    mrpInr: 3600,
    gstRate: 12,
    hsnCode: '691200',
    stock: 14,
    sku: 'MBA-CER-09',
    imageUrl: '/src/assets/images/prod_ceramic_teaset_1798124643891.jpg',
    accentTone: 'sky',
    rating: 4.9,
    reviewCount: 27,
  },
  {
    id: 'prod_studio_headphones',
    sellerId: 'seller_soundcraft_blr',
    sellerName: 'Deccan Sound & Carry',
    sellerState: 'Karnataka',
    title: 'Kaveri Wireless ANC Studio Headphones',
    description:
      'Reference-tuned 40mm beryllium drivers housed in anodized aluminum yokes with memory-foam vegan leather cushions. Delivers 42-hour battery playback, USB-C fast charge, and multipoint Bluetooth 5.4.',
    category: 'Electronics & Audio',
    priceInr: 8990,
    mrpInr: 12490,
    gstRate: 18,
    hsnCode: '851830',
    stock: 16,
    sku: 'DSC-AUD-12',
    imageUrl: '/src/assets/images/prod_wireless_audio_1798124643951.jpg',
    accentTone: 'slate',
    rating: 4.8,
    reviewCount: 64,
  },
  {
    id: 'prod_leather_messenger',
    sellerId: 'seller_soundcraft_blr',
    sellerName: 'Deccan Sound & Carry',
    sellerState: 'Karnataka',
    title: 'Espresso Full-Grain Leather Laptop Satchel',
    description:
      'Vegetable-tanned buffalo hide crafted in Kanpur with padded 16-inch laptop compartment, solid antique brass tuck clasps, and reinforced canvas lining. Built to endure daily commutes.',
    category: 'Leather & Carry',
    priceInr: 5490,
    mrpInr: 7200,
    gstRate: 18,
    hsnCode: '420211',
    stock: 11,
    sku: 'DSC-LTH-07',
    imageUrl: '/src/assets/images/prod_leather_bag_1798124642306.jpg',
    accentTone: 'stone',
    rating: 4.9,
    reviewCount: 38,
  },
  {
    id: 'prod_darjeeling_tea',
    sellerId: 'seller_kora_jaipur',
    sellerName: 'Kora Loom House',
    sellerState: 'Rajasthan',
    title: 'Single-Estate Darjeeling First Flush (150g Tin)',
    description:
      'Spring-harvested whole-leaf orthodox black tea sourced directly from high-altitude gardens at 1,800m. Delicate floral aroma with crisp muscatel finish sealed in an airtight steel caddy.',
    category: 'Gourmet & Pantry',
    priceInr: 920,
    mrpInr: 1150,
    gstRate: 5,
    hsnCode: '090230',
    stock: 46,
    sku: 'KLH-TEA-03',
    imageUrl: '',
    accentTone: 'emerald',
    rating: 4.7,
    reviewCount: 19,
  },
];
