export type UserRole = 'client' | 'trainer' | 'vet' | 'shop';
export type VetSubType = 'none' | 'clinic' | 'independent';
export type ProCategory = 'trainer' | 'vet' | 'shop';
export type PaymentMethodId = 'orange_money' | 'mtn_money' | 'moov_money' | 'card';
export type BookingStatus = 'pending' | 'accepted' | 'refused' | 'cancelled' | 'completed';

export type IdentityDocKind = 'CNI' | 'Passeport' | 'Extrait de naissance' | 'RCCM';

export interface UserAccount {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  role: UserRole;
  vetType?: VetSubType;
  commune?: string;
  city?: string;
  address?: string;
  avatarUrl?: string;
  identityDocKind?: IdentityDocKind;
  identityDocReference?: string;
  status: 'active' | 'suspended' | 'banned';
  locationEnabled?: boolean;
  notificationsEnabled?: boolean;
  language?: string;
  isAdmin?: boolean;
}

export interface ProService {
  title: string;
  priceFcfa: number;
  durationMin: number;
}

export interface ProfessionalProfile {
  id: string;
  ownerId: string;
  category: ProCategory;
  vetSubType?: VetSubType;
  businessName: string;
  tagline?: string;
  description?: string;
  commune: string;
  city: string;
  address?: string;
  phone?: string;
  lat: number;
  lng: number;
  ratingAvg: number;
  reviewCount: number;
  basePriceFcfa: number;
  hoursText?: string;
  isOpen24h?: boolean;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  coverImage?: string;
  specialties: string[];
  services: ProService[];
  isSeed?: boolean;
}

export interface TrainerConductRecord {
  id: string;
  trainerId: string;
  clientId: string;
  clientName: string;
  dogName: string;
  dogBreed?: string;
  positiveCount: number;
  negativeCount: number;
  notes?: string;
  lastSessionDate?: string;
}

export interface AnimalPatient {
  id: string;
  ownerId: string;
  ownerName?: string;
  vetId: string;
  name: string;
  breed: string;
  species: string;
  ageMonths?: number;
  weightKg?: number;
  lastVisit?: string;
}

export interface AnimalMedicalRecord {
  id: string;
  animalId: string;
  vetId: string;
  ownerId: string;
  title: string;
  diagnosis?: string;
  treatment?: string;
  visitDate: string;
  notes?: string;
}

export interface ShopProduct {
  id: string;
  shopId: string;
  ownerId: string;
  shopName?: string;
  category: 'Alimentation' | 'Accessoires' | 'Jouets' | 'Hygiene';
  name: string;
  description?: string;
  priceFcfa: number;
  stock: number;
  imageUrl?: string;
  ratingAvg?: number;
  isSeed?: boolean;
}

export interface ShopOrder {
  id: string;
  clientId: string;
  shopId: string;
  shopOwnerId: string;
  productId: string;
  productName?: string;
  quantity: number;
  totalFcfa: number;
  paymentMethod?: PaymentMethodId;
  paymentRef?: string;
  status: 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled';
  createdAt?: string;
}

export interface Booking {
  id: string;
  clientId: string;
  clientName?: string;
  proId: string;
  proOwnerId: string;
  proName: string;
  proCategory?: ProCategory;
  serviceName: string;
  priceFcfa: number;
  dateStr: string;
  timeSlot: string;
  slotKey: string;
  description?: string;
  status: BookingStatus;
  proposedSlot?: string;
  paymentStatus: 'unpaid' | 'sandbox_paid';
  createdAt?: string;
}

export interface PaymentTransaction {
  id: string;
  clientId: string;
  proOwnerId: string;
  bookingId?: string;
  orderId?: string;
  label: string;
  amountFcfa: number;
  method: PaymentMethodId;
  maskedAccount?: string;
  reference: string;
  environment: 'sandbox';
  status: 'pending' | 'confirmed' | 'failed';
  createdAt?: string;
}

export interface Conversation {
  id: string;
  clientId: string;
  clientName?: string;
  proId: string;
  proOwnerId: string;
  proName: string;
  proCategory?: ProCategory;
  lastMessage?: string;
  lastSenderId?: string;
  updatedAt?: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  isRead: boolean;
  createdAt?: string;
}

export interface Review {
  id: string;
  authorId: string;
  authorName: string;
  proId: string;
  proName?: string;
  rating: number;
  comment: string;
  createdAt?: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  senderId: string;
  type: 'booking' | 'message' | 'payment' | 'review' | 'admin';
  title: string;
  body: string;
  isRead: boolean;
  createdAt?: string;
}

export interface ProDocument {
  id: string;
  proOwnerId: string;
  docType: string;
  docTitle: string;
  docReference?: string;
  docUrl?: string;
  qrPayload?: string;
  qrHash?: string;
  qrScannedAt?: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface ModerationReport {
  id: string;
  reporterId: string;
  targetType: 'professional' | 'review' | 'user';
  targetId: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt?: string;
}

export interface AdminLog {
  id: string;
  adminId: string;
  adminEmail: string;
  action: string;
  targetId: string;
  details: string;
  createdAt?: string;
}

export interface GeoLocationState {
  lat: number;
  lng: number;
  label: string;
  source: 'gps' | 'commune';
}
