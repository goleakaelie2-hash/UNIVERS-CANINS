import { ProfessionalProfile, ShopProduct } from '../types';

export const ABIDJAN_COMMUNES: { name: string; lat: number; lng: number }[] = [
  { name: 'Cocody', lat: 5.3601, lng: -3.9875 },
  { name: 'Marcory', lat: 5.3025, lng: -3.9792 },
  { name: 'Plateau', lat: 5.3236, lng: -4.0205 },
  { name: 'Riviera Palmeraie', lat: 5.3712, lng: -3.9522 },
  { name: 'Yopougon', lat: 5.3448, lng: -4.0725 },
  { name: 'Treichville', lat: 5.2974, lng: -4.0021 },
  { name: 'Bingerville', lat: 5.3551, lng: -3.8902 },
];

export const GENERATED_IMAGES = {
  onboardingDog: '/src/assets/images/onboarding_golden_retriever_1795819824825.jpg',
  trainerHero: '/src/assets/images/trainer_portrait_hero_1795819825250.jpg',
  vetClinic: '/src/assets/images/vet_clinic_modern_1795819826487.jpg',
  shopKibble: '/src/assets/images/shop_dog_kibble_1795819825796.jpg',
  shopCollar: '/src/assets/images/shop_dog_collar_1795819826733.jpg',
  trainerMalinois: '/src/assets/images/trainer_malinois_action_1795819827834.jpg',
};

export const SEED_PROFESSIONALS: ProfessionalProfile[] = [
  {
    id: 'pro_john_trainer',
    ownerId: 'seed_trainer_john',
    category: 'trainer',
    vetSubType: 'none',
    businessName: 'John Dog Trainer',
    tagline: 'Dresseur professionnel & comportementaliste',
    description:
      "10 ans d'expérience dans le dressage de chiens à Abidjan. Spécialisé dans l'éducation de base, le dressage avancé et la rééducation comportementale positive.",
    commune: 'Cocody',
    city: 'Abidjan',
    address: 'Rue des Jardins, II Plateaux, Cocody',
    phone: '+225 07 48 12 90 11',
    lat: 5.3624,
    lng: -3.9918,
    ratingAvg: 4.8,
    reviewCount: 120,
    basePriceFcfa: 10000,
    hoursText: '07:30 - 19:00',
    isOpen24h: false,
    verificationStatus: 'verified',
    coverImage: GENERATED_IMAGES.trainerHero,
    specialties: ['Éducation de base', 'Dressage avancé', 'Comportement'],
    services: [
      { title: 'Éducation de base', priceFcfa: 10000, durationMin: 60 },
      { title: 'Dressage avancé', priceFcfa: 15000, durationMin: 90 },
      { title: 'Rééducation comportementale', priceFcfa: 20000, durationMin: 90 },
    ],
    isSeed: true,
  },
  {
    id: 'pro_elite_k9',
    ownerId: 'seed_trainer_elite',
    category: 'trainer',
    vetSubType: 'none',
    businessName: 'Élite K9 Abidjan',
    tagline: 'Obéissance sportive, agilité et garde maîtrisée',
    description:
      "Centre d'entraînement canin en plein air à la Riviera Palmeraie. Parcours d'agilité complet, socialisation chiots et accompagnement maître-chien.",
    commune: 'Riviera Palmeraie',
    city: 'Abidjan',
    address: 'Boulevard Mitterrand, Riviera 3',
    phone: '+225 05 64 21 30 44',
    lat: 5.3741,
    lng: -3.9562,
    ratingAvg: 4.9,
    reviewCount: 150,
    basePriceFcfa: 15000,
    hoursText: '08:00 - 18:30',
    isOpen24h: false,
    verificationStatus: 'verified',
    coverImage: GENERATED_IMAGES.trainerMalinois,
    specialties: ['Agilité K9', 'Socialisation chiot', 'Obéissance'],
    services: [
      { title: 'Séance Agilité & Obéissance', priceFcfa: 15000, durationMin: 60 },
      { title: 'Programme Chiot (4 séances)', priceFcfa: 50000, durationMin: 60 },
    ],
    isSeed: true,
  },
  {
    id: 'pro_clinique_vet_care',
    ownerId: 'seed_vet_care',
    category: 'vet',
    vetSubType: 'clinic',
    businessName: 'Clinique Vet Care',
    tagline: 'Clinique vétérinaire & urgences 24h/24',
    description:
      'Clinique vétérinaire équipée de radiologie numérique, laboratoire complet, bloc chirurgical et service de garde permanente pour vos compagnons.',
    commune: 'Marcory',
    city: 'Abidjan',
    address: 'Boulevard VGE, Zone 4C, Marcory',
    phone: '+225 27 21 35 88 00',
    lat: 5.2952,
    lng: -3.9765,
    ratingAvg: 4.7,
    reviewCount: 91,
    basePriceFcfa: 15000,
    hoursText: 'Ouvert 24h/24',
    isOpen24h: true,
    verificationStatus: 'verified',
    coverImage: GENERATED_IMAGES.vetClinic,
    specialties: ['Consultation générale', 'Vaccination', 'Chirurgie', 'Urgences 24h/24'],
    services: [
      { title: 'Consultation générale', priceFcfa: 15000, durationMin: 30 },
      { title: 'Vaccination annuelle', priceFcfa: 22000, durationMin: 30 },
      { title: 'Soins dentaires & détartrage', priceFcfa: 35000, durationMin: 60 },
      { title: 'Urgence vétérinaire', priceFcfa: 25000, durationMin: 45 },
    ],
    isSeed: true,
  },
  {
    id: 'pro_happy_paws_vet',
    ownerId: 'seed_vet_happy',
    category: 'vet',
    vetSubType: 'independent',
    businessName: 'Dr. Kouamé — Happy Paws Vet',
    tagline: 'Vétérinaire indépendant & visites à domicile',
    description:
      'Docteur vétérinaire diplômé proposant consultations au cabinet au Plateau et interventions à domicile sur tout le Grand Abidjan.',
    commune: 'Plateau',
    city: 'Abidjan',
    address: 'Avenue Chardy, Plateau',
    phone: '+225 01 42 77 19 80',
    lat: 5.3248,
    lng: -4.0189,
    ratingAvg: 4.8,
    reviewCount: 64,
    basePriceFcfa: 12000,
    hoursText: '08:00 - 20:00',
    isOpen24h: false,
    verificationStatus: 'verified',
    coverImage: GENERATED_IMAGES.vetClinic,
    specialties: ['Visite à domicile', 'Suivi chiot', 'Identification'],
    services: [
      { title: 'Consultation cabinet', priceFcfa: 12000, durationMin: 30 },
      { title: 'Consultation à domicile', priceFcfa: 20000, durationMin: 45 },
    ],
    isSeed: true,
  },
  {
    id: 'pro_dog_paradise_shop',
    ownerId: 'seed_shop_paradise',
    category: 'shop',
    vetSubType: 'none',
    businessName: 'Dog Paradise Shop',
    tagline: 'Nutrition premium, sellerie & accessoires canins',
    description:
      'Boutique spécialisée dans les croquettes haute digestibilité, colliers en cuir véritable, jouets robustes et soins d’hygiène à Cocody.',
    commune: 'Cocody',
    city: 'Abidjan',
    address: 'Centre Commercial Ambassade, Cocody',
    phone: '+225 07 89 45 20 33',
    lat: 5.3519,
    lng: -3.9964,
    ratingAvg: 4.6,
    reviewCount: 89,
    basePriceFcfa: 8000,
    hoursText: '08:30 - 20:00',
    isOpen24h: false,
    verificationStatus: 'verified',
    coverImage: GENERATED_IMAGES.shopKibble,
    specialties: ['Alimentation', 'Sellerie Cuir', 'Jouets Kong', 'Hygiène'],
    services: [
      { title: 'Conseil nutritionnel personnalisé', priceFcfa: 5000, durationMin: 30 },
      { title: 'Toilettage complet & coupe', priceFcfa: 15000, durationMin: 90 },
    ],
    isSeed: true,
  },
];

export const SEED_PRODUCTS: ShopProduct[] = [
  {
    id: 'prod_kibble_adult',
    shopId: 'pro_dog_paradise_shop',
    ownerId: 'seed_shop_paradise',
    shopName: 'Dog Paradise Shop',
    category: 'Alimentation',
    name: 'Croquettes Premium Adulte — Canard & Patate Douce (5 kg)',
    description:
      'Formule sans céréales riche en protéines animales et acides gras oméga-3 pour un pelage brillant et une vitalité optimale.',
    priceFcfa: 25000,
    stock: 28,
    imageUrl: GENERATED_IMAGES.shopKibble,
    ratingAvg: 4.9,
    isSeed: true,
  },
  {
    id: 'prod_collar_leather',
    shopId: 'pro_dog_paradise_shop',
    ownerId: 'seed_shop_paradise',
    shopName: 'Dog Paradise Shop',
    category: 'Accessoires',
    name: 'Collier Cuir Véritable & Laisse Tressée Laiton',
    description:
      'Ensemble collier et laisse en cuir pleine fleur cousu main avec bouclerie en laiton massif anti-corrosion.',
    priceFcfa: 15500,
    stock: 14,
    imageUrl: GENERATED_IMAGES.shopCollar,
    ratingAvg: 4.8,
    isSeed: true,
  },
  {
    id: 'prod_toy_agility',
    shopId: 'pro_dog_paradise_shop',
    ownerId: 'seed_shop_paradise',
    shopName: 'Dog Paradise Shop',
    category: 'Jouets',
    name: 'Kit Jouet Corde & Anneau Caoutchouc Renforcé',
    description:
      'Conçu pour les mâchoires puissantes et les séances de jeu interactif en extérieur.',
    priceFcfa: 8000,
    stock: 42,
    imageUrl: GENERATED_IMAGES.trainerMalinois,
    ratingAvg: 4.7,
    isSeed: true,
  },
  {
    id: 'prod_hygiene_kit',
    shopId: 'pro_dog_paradise_shop',
    ownerId: 'seed_shop_paradise',
    shopName: 'Dog Paradise Shop',
    category: 'Hygiene',
    name: 'Shampooing Doux Avoine & Lotion Anti-Parasitaire',
    description:
      'Soin apaisant pH neutre spécialement formulé pour la peau sensible des chiens sous climat tropical.',
    priceFcfa: 11500,
    stock: 19,
    imageUrl: GENERATED_IMAGES.vetClinic,
    ratingAvg: 4.6,
    isSeed: true,
  },
];

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function formatFcfa(amount: number): string {
  return `${Math.round(amount).toLocaleString('fr-FR')} FCFA`;
}
