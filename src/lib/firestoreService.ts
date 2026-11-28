import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  writeBatch,
  orderBy,
  limit,
  Timestamp,
} from 'firebase/firestore';
import {
  db,
  auth,
  ADMIN_EMAIL,
  isCreatorAdmin,
  OperationType,
  handleFirestoreError,
} from './firebase';
import {
  AdminLog,
  AnimalMedicalRecord,
  AnimalPatient,
  AppNotification,
  Booking,
  BookingStatus,
  ChatMessage,
  Conversation,
  IdentityDocKind,
  ModerationReport,
  PaymentMethodId,
  PaymentTransaction,
  ProCategory,
  ProDocument,
  ProfessionalProfile,
  Review,
  ShopOrder,
  ShopProduct,
  TrainerConductRecord,
  UserAccount,
  UserRole,
  VetSubType,
} from '../types';

function cleanUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

function toIso(val: unknown): string | undefined {
  if (!val) return undefined;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return undefined;
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

/**
 * Strict lookup: returns the existing registered UserAccount, or null if the user
 * has never completed registration. Never auto-creates an account on login.
 */
export async function getUserAccount(uid: string, email?: string): Promise<UserAccount | null> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return null;
    }
    const data = snap.data();
    return {
      uid: data.uid,
      displayName: data.displayName,
      email: data.email,
      phone: data.phone,
      role: data.role,
      vetType: data.vetType || 'none',
      commune: data.commune,
      city: data.city,
      address: data.address,
      avatarUrl: data.avatarUrl,
      identityDocKind: data.identityDocKind,
      identityDocReference: data.identityDocReference,
      status: data.status,
      locationEnabled: data.locationEnabled ?? true,
      notificationsEnabled: data.notificationsEnabled ?? true,
      language: data.language || 'fr',
      isAdmin: isCreatorAdmin({ email: email || data.email }),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function registerUserAccount(params: {
  uid: string;
  email: string;
  displayName: string;
  commune?: string;
  phone?: string;
  avatarUrl?: string;
}): Promise<UserAccount> {
  const path = `users/${params.uid}`;
  const ref = doc(db, 'users', params.uid);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const found = await getUserAccount(params.uid, params.email);
      if (found) return found;
    }

    const payload = cleanUndefined({
      uid: params.uid,
      displayName: (params.displayName || 'Utilisateur').slice(0, 100),
      email: params.email.slice(0, 160),
      role: 'client' as UserRole,
      vetType: 'none' as VetSubType,
      commune: (params.commune || 'Cocody').slice(0, 80),
      city: 'Abidjan',
      phone: params.phone ? params.phone.slice(0, 32) : undefined,
      avatarUrl: params.avatarUrl ? params.avatarUrl.slice(0, 500) : undefined,
      status: 'active',
      locationEnabled: true,
      notificationsEnabled: true,
      language: 'fr',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(ref, payload);

    return {
      uid: params.uid,
      displayName: String(payload.displayName),
      email: String(payload.email),
      role: 'client',
      vetType: 'none',
      commune: String(payload.commune || 'Cocody'),
      city: 'Abidjan',
      phone: params.phone,
      avatarUrl: params.avatarUrl,
      status: 'active',
      locationEnabled: true,
      notificationsEnabled: true,
      language: 'fr',
      isAdmin: isCreatorAdmin({ email: params.email }),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function uploadIdentityScan(params: {
  idToken: string;
  docKind: IdentityDocKind;
  docReference: string;
  scanDataUrl: string;
  qrPayload?: string;
  qrScannedAt?: string;
}): Promise<{ docUrl: string; qrHash?: string }> {
  const resp = await fetch('/api/v1/uploads/identity-scan', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.idToken}`,
    },
    body: JSON.stringify({
      docKind: params.docKind,
      docReference: params.docReference.trim(),
      imageDataUrl: params.scanDataUrl,
      qrPayload: params.qrPayload?.slice(0, 1000),
      qrScannedAt: params.qrScannedAt?.slice(0, 40),
    }),
  });
  const data = (await resp.json()) as { docUrl?: string; qrHash?: string; error?: string };
  if (!resp.ok || !data.docUrl) {
    throw new Error(
      data.error || 'Échec de l’envoi du scan de votre pièce d’identité.'
    );
  }
  return { docUrl: data.docUrl, qrHash: data.qrHash };
}

export async function registerProfessionalAtomic(params: {
  uid: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  idToken: string;
  role: ProCategory;
  vetType: VetSubType;
  businessName: string;
  commune: string;
  phone: string;
  basePriceFcfa: number;
  description?: string;
  lat: number;
  lng: number;
  coverImage: string;
  identityDocKind: IdentityDocKind;
  identityDocReference: string;
  identityScanDataUrl: string;
  qrPayload?: string;
  qrHash?: string;
  qrScannedAt?: string;
}): Promise<UserAccount> {
  if (!params.identityScanDataUrl || params.identityDocReference.trim().length < 4) {
    throw new Error(
      'Le scan d’une pièce d’identité valide (CNI, passeport, extrait de naissance ou RCCM) et son numéro sont obligatoires.'
    );
  }

  const uploaded = await uploadIdentityScan({
    idToken: params.idToken,
    docKind: params.identityDocKind,
    docReference: params.identityDocReference,
    scanDataUrl: params.identityScanDataUrl,
    qrPayload: params.qrPayload,
    qrScannedAt: params.qrScannedAt,
  });
  const docUrl = uploaded.docUrl;
  const resolvedQrHash = uploaded.qrHash || params.qrHash;

  const chosenVet: VetSubType = params.role === 'vet' ? params.vetType : 'none';
  const proId = `pro_${params.uid}`;
  const userRef = doc(db, 'users', params.uid);
  const proRef = doc(db, 'professionals', proId);
  const primaryIdDocRef = doc(db, 'pro_documents', params.uid);

  const [existingUserSnap, existingProSnap, existingIdDocSnap] = await Promise.all([
    getDoc(userRef),
    getDoc(proRef),
    getDoc(primaryIdDocRef),
  ]);

  const batch = writeBatch(db);

  const idDocTargetRef = existingIdDocSnap.exists()
    ? doc(db, 'pro_documents', makeSafeId('id'))
    : primaryIdDocRef;

  batch.set(
    idDocTargetRef,
    cleanUndefined({
      proOwnerId: params.uid,
      docType: params.identityDocKind,
      docTitle: `Pièce d’identité (${params.identityDocKind})`,
      docReference: params.identityDocReference.trim().slice(0, 80),
      docUrl: docUrl.slice(0, 500),
      qrPayload: params.qrPayload ? params.qrPayload.slice(0, 1000) : undefined,
      qrHash: resolvedQrHash ? resolvedQrHash.slice(0, 128) : undefined,
      qrScannedAt: params.qrScannedAt ? params.qrScannedAt.slice(0, 40) : undefined,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  if (existingUserSnap.exists()) {
    batch.update(
      userRef,
      cleanUndefined({
        role: params.role,
        vetType: chosenVet,
        commune: params.commune.slice(0, 80),
        city: 'Abidjan',
        phone: params.phone.slice(0, 32),
        identityDocKind: params.identityDocKind,
        identityDocReference: params.identityDocReference.trim().slice(0, 80),
        updatedAt: serverTimestamp(),
      })
    );
  } else {
    batch.set(
      userRef,
      cleanUndefined({
        uid: params.uid,
        displayName: (params.displayName || params.businessName || 'Professionnel').slice(0, 100),
        email: params.email.slice(0, 160),
        phone: params.phone.slice(0, 32),
        role: params.role,
        vetType: chosenVet,
        commune: params.commune.slice(0, 80),
        city: 'Abidjan',
        avatarUrl: params.avatarUrl ? params.avatarUrl.slice(0, 500) : undefined,
        identityDocKind: params.identityDocKind,
        identityDocReference: params.identityDocReference.trim().slice(0, 80),
        status: 'active',
        locationEnabled: true,
        notificationsEnabled: true,
        language: 'fr',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  }

  const proPayload = cleanUndefined({
    ownerId: params.uid,
    category: params.role,
    vetSubType: chosenVet,
    businessName: (params.businessName.trim() || params.displayName).slice(0, 120),
    tagline:
      params.role === 'trainer'
        ? 'Éducateur canin certifié'
        : params.role === 'vet'
          ? chosenVet === 'clinic'
            ? 'Clinique vétérinaire agréée'
            : 'Vétérinaire indépendant'
          : 'Boutique canine spécialisée',
    description: (
      params.description?.trim() ||
      'Professionnel inscrit sur Univers Canin à Abidjan pour accompagner le bien-être de votre chien.'
    ).slice(0, 2000),
    commune: params.commune.slice(0, 80),
    city: 'Abidjan',
    address: `${params.commune}, Abidjan`.slice(0, 200),
    phone: params.phone.slice(0, 32),
    lat: params.lat,
    lng: params.lng,
    basePriceFcfa: Math.round(params.basePriceFcfa || 15000),
    hoursText: params.role === 'vet' && chosenVet === 'clinic' ? 'Ouvert 24h/24' : '08:00 - 19:00',
    isOpen24h: params.role === 'vet' && chosenVet === 'clinic',
    coverImage: params.coverImage.slice(0, 500),
    specialties:
      params.role === 'trainer'
        ? ['Éducation de base', 'Obéissance']
        : params.role === 'vet'
          ? ['Consultation générale', 'Vaccination']
          : ['Alimentation', 'Accessoires'],
    services: [
      {
        title:
          params.role === 'trainer'
            ? 'Séance d’éducation canine'
            : params.role === 'vet'
              ? 'Consultation vétérinaire'
              : 'Conseil & Préparation commande',
        priceFcfa: Math.round(params.basePriceFcfa || 15000),
        durationMin: 45,
      },
    ],
    updatedAt: serverTimestamp(),
  });

  if (existingProSnap.exists()) {
    batch.update(proRef, proPayload);
  } else {
    batch.set(proRef, {
      ...proPayload,
      ratingAvg: 5,
      reviewCount: 0,
      verificationStatus: 'pending',
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return {
      uid: params.uid,
      displayName: (params.displayName || params.businessName || 'Professionnel').slice(0, 100),
      email: params.email,
      phone: params.phone,
      role: params.role,
      vetType: chosenVet,
      commune: params.commune,
      city: 'Abidjan',
      avatarUrl: params.avatarUrl,
      identityDocKind: params.identityDocKind,
      identityDocReference: params.identityDocReference.trim(),
      status: 'active',
      locationEnabled: true,
      notificationsEnabled: true,
      language: 'fr',
      isAdmin: isCreatorAdmin({ email: params.email }),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${params.uid}`);
  }
}

export async function updateUserAccount(
  uid: string,
  updates: Partial<
    Pick<
      UserAccount,
      | 'displayName'
      | 'phone'
      | 'role'
      | 'vetType'
      | 'commune'
      | 'city'
      | 'address'
      | 'locationEnabled'
      | 'notificationsEnabled'
      | 'language'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(
      doc(db, 'users', uid),
      cleanUndefined({
        ...updates,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function upsertProfessionalProfile(
  proId: string,
  data: Omit<ProfessionalProfile, 'id' | 'ratingAvg' | 'reviewCount' | 'verificationStatus'> & {
    verificationStatus?: 'pending' | 'verified' | 'rejected';
  }
): Promise<void> {
  const path = `professionals/${proId}`;
  const ref = doc(db, 'professionals', proId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(
        ref,
        cleanUndefined({
          businessName: data.businessName.slice(0, 120),
          tagline: data.tagline?.slice(0, 160),
          description: data.description?.slice(0, 2000),
          commune: data.commune.slice(0, 80),
          city: data.city.slice(0, 80),
          address: data.address?.slice(0, 200),
          phone: data.phone?.slice(0, 32),
          lat: data.lat,
          lng: data.lng,
          basePriceFcfa: Math.round(data.basePriceFcfa),
          hoursText: data.hoursText?.slice(0, 80),
          isOpen24h: Boolean(data.isOpen24h),
          coverImage: data.coverImage?.slice(0, 500),
          specialties: data.specialties.slice(0, 10),
          services: data.services.slice(0, 15),
          vetSubType: data.vetSubType || 'none',
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      await setDoc(
        ref,
        cleanUndefined({
          ownerId: data.ownerId,
          category: data.category,
          vetSubType: data.vetSubType || 'none',
          businessName: data.businessName.slice(0, 120),
          tagline: data.tagline?.slice(0, 160),
          description: data.description?.slice(0, 2000),
          commune: data.commune.slice(0, 80),
          city: data.city.slice(0, 80),
          address: data.address?.slice(0, 200),
          phone: data.phone?.slice(0, 32),
          lat: data.lat,
          lng: data.lng,
          ratingAvg: 5,
          reviewCount: 0,
          basePriceFcfa: Math.round(data.basePriceFcfa),
          hoursText: data.hoursText?.slice(0, 80),
          isOpen24h: Boolean(data.isOpen24h),
          verificationStatus: data.verificationStatus || 'pending',
          coverImage: data.coverImage?.slice(0, 500),
          specialties: data.specialties.slice(0, 10),
          services: data.services.slice(0, 15),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeProfessionals(
  cb: (items: ProfessionalProfile[]) => void
): () => void {
  const path = 'professionals';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const list: ProfessionalProfile[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          category: data.category,
          vetSubType: data.vetSubType || 'none',
          businessName: data.businessName,
          tagline: data.tagline,
          description: data.description,
          commune: data.commune,
          city: data.city,
          address: data.address,
          phone: data.phone,
          lat: Number(data.lat),
          lng: Number(data.lng),
          ratingAvg: Number(data.ratingAvg ?? 4.8),
          reviewCount: Number(data.reviewCount ?? 0),
          basePriceFcfa: Number(data.basePriceFcfa ?? 10000),
          hoursText: data.hoursText,
          isOpen24h: Boolean(data.isOpen24h),
          verificationStatus: data.verificationStatus || 'pending',
          coverImage: data.coverImage,
          specialties: Array.isArray(data.specialties) ? data.specialties : [],
          services: Array.isArray(data.services) ? data.services : [],
        };
      });
      cb(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeProducts(cb: (items: ShopProduct[]) => void): () => void {
  const path = 'products';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const list: ShopProduct[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          shopId: data.shopId,
          ownerId: data.ownerId,
          shopName: data.shopName,
          category: data.category,
          name: data.name,
          description: data.description,
          priceFcfa: Number(data.priceFcfa),
          stock: Number(data.stock),
          imageUrl: data.imageUrl,
          ratingAvg: Number(data.ratingAvg ?? 4.7),
        };
      });
      cb(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function createShopProduct(product: Omit<ShopProduct, 'id'>): Promise<string> {
  const productId = makeSafeId('prod');
  const path = `products/${productId}`;
  try {
    await setDoc(
      doc(db, 'products', productId),
      cleanUndefined({
        shopId: product.shopId,
        ownerId: product.ownerId,
        shopName: product.shopName?.slice(0, 120),
        category: product.category,
        name: product.name.slice(0, 120),
        description: product.description?.slice(0, 1500),
        priceFcfa: Math.round(product.priceFcfa),
        stock: Math.round(product.stock),
        imageUrl: product.imageUrl?.slice(0, 500),
        ratingAvg: product.ratingAvg ?? 4.8,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return productId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateShopProduct(
  productId: string,
  updates: Partial<Pick<ShopProduct, 'name' | 'category' | 'description' | 'priceFcfa' | 'stock' | 'imageUrl'>>
): Promise<void> {
  const path = `products/${productId}`;
  try {
    await updateDoc(
      doc(db, 'products', productId),
      cleanUndefined({
        ...updates,
        priceFcfa: updates.priceFcfa !== undefined ? Math.round(updates.priceFcfa) : undefined,
        stock: updates.stock !== undefined ? Math.round(updates.stock) : undefined,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteShopProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeFavorites(userId: string, cb: (proIds: string[]) => void): () => void {
  const path = 'favorites';
  const q = query(collection(db, path), where('userId', '==', userId));
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => String(d.data().proId)));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function toggleFavorite(userId: string, proId: string, isCurrentlyFav: boolean): Promise<void> {
  const favId = `${userId}_${proId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `favorites/${favId}`;
  try {
    if (isCurrentlyFav) {
      await deleteDoc(doc(db, 'favorites', favId));
    } else {
      await setDoc(doc(db, 'favorites', favId), {
        userId,
        proId,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeReviews(cb: (reviews: Review[]) => void): () => void {
  const path = 'reviews';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      cb(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            authorId: data.authorId,
            authorName: data.authorName,
            proId: data.proId,
            proName: data.proName,
            rating: Number(data.rating),
            comment: data.comment,
            createdAt: toIso(data.createdAt),
          };
        })
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function submitReview(input: {
  authorId: string;
  authorName: string;
  proId: string;
  proName: string;
  rating: number;
  comment: string;
}): Promise<string> {
  const reviewId = makeSafeId('rev');
  const path = `reviews/${reviewId}`;
  try {
    await setDoc(doc(db, 'reviews', reviewId), {
      authorId: input.authorId,
      authorName: input.authorName.slice(0, 100),
      proId: input.proId,
      proName: input.proName.slice(0, 120),
      rating: Math.min(5, Math.max(1, Math.round(input.rating))),
      comment: input.comment.slice(0, 1000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return reviewId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteReview(reviewId: string): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function buildSlotKey(proId: string, dateStr: string, timeSlot: string): string {
  return `${proId}_${dateStr}_${timeSlot.replace(/[^0-9]/g, '')}`
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
}

export function subscribeBookingSlots(cb: (slotKeys: string[]) => void): () => void {
  const path = 'booking_slots';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      cb(snap.docs.map((d) => d.id));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function createAtomicBooking(input: {
  clientId: string;
  clientName: string;
  proId: string;
  proOwnerId: string;
  proName: string;
  proCategory: ProCategory;
  serviceName: string;
  priceFcfa: number;
  dateStr: string;
  timeSlot: string;
  description?: string;
}): Promise<Booking> {
  const slotKey = buildSlotKey(input.proId, input.dateStr, input.timeSlot);
  const slotRef = doc(db, 'booking_slots', slotKey);
  const existingSlot = await getDoc(slotRef);
  if (existingSlot.exists()) {
    throw new Error('Ce créneau est déjà réservé pour ce professionnel. Veuillez choisir une autre heure.');
  }

  const bookingId = makeSafeId('bk');
  const bookingRef = doc(db, 'bookings', bookingId);
  const batch = writeBatch(db);

  batch.set(slotRef, {
    bookingId,
    proId: input.proId,
    proOwnerId: input.proOwnerId,
    clientId: input.clientId,
    createdAt: serverTimestamp(),
  });

  const bookingDoc = cleanUndefined({
    clientId: input.clientId,
    clientName: input.clientName.slice(0, 100),
    proId: input.proId,
    proOwnerId: input.proOwnerId,
    proName: input.proName.slice(0, 120),
    proCategory: input.proCategory,
    serviceName: input.serviceName.slice(0, 120),
    priceFcfa: Math.round(input.priceFcfa),
    dateStr: input.dateStr,
    timeSlot: input.timeSlot,
    slotKey,
    description: input.description?.trim() ? input.description.trim().slice(0, 600) : undefined,
    status: 'pending',
    paymentStatus: 'unpaid',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(bookingRef, bookingDoc);

  try {
    await batch.commit();
    return {
      id: bookingId,
      clientId: input.clientId,
      clientName: input.clientName,
      proId: input.proId,
      proOwnerId: input.proOwnerId,
      proName: input.proName,
      proCategory: input.proCategory,
      serviceName: input.serviceName,
      priceFcfa: Math.round(input.priceFcfa),
      dateStr: input.dateStr,
      timeSlot: input.timeSlot,
      slotKey,
      description: input.description,
      status: 'pending',
      paymentStatus: 'unpaid',
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `bookings/${bookingId}`);
  }
}

export async function updateBookingStatus(
  booking: Booking,
  nextStatus: BookingStatus,
  proposedSlot?: string
): Promise<void> {
  const path = `bookings/${booking.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(
      doc(db, 'bookings', booking.id),
      cleanUndefined({
        status: nextStatus,
        proposedSlot: proposedSlot?.slice(0, 60),
        updatedAt: serverTimestamp(),
      })
    );
    if (nextStatus === 'refused' || nextStatus === 'cancelled') {
      batch.delete(doc(db, 'booking_slots', booking.slotKey));
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markBookingPaidSandbox(bookingId: string): Promise<void> {
  const path = `bookings/${bookingId}`;
  try {
    await updateDoc(doc(db, 'bookings', bookingId), {
      paymentStatus: 'sandbox_paid',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeBookingsForUser(
  uid: string,
  field: 'clientId' | 'proOwnerId',
  cb: (bookings: Booking[]) => void
): () => void {
  const path = 'bookings';
  const q = query(collection(db, path), where(field, '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            clientId: data.clientId,
            clientName: data.clientName,
            proId: data.proId,
            proOwnerId: data.proOwnerId,
            proName: data.proName,
            proCategory: data.proCategory,
            serviceName: data.serviceName,
            priceFcfa: Number(data.priceFcfa),
            dateStr: data.dateStr,
            timeSlot: data.timeSlot,
            slotKey: data.slotKey,
            description: data.description,
            status: data.status as BookingStatus,
            proposedSlot: data.proposedSlot,
            paymentStatus: data.paymentStatus,
            createdAt: toIso(data.createdAt),
          };
        })
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      cb(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function recordSandboxPayment(input: {
  clientId: string;
  proOwnerId: string;
  bookingId?: string;
  orderId?: string;
  label: string;
  amountFcfa: number;
  method: PaymentMethodId;
  maskedAccount: string;
  reference: string;
}): Promise<PaymentTransaction> {
  const paymentId = makeSafeId('pay');
  const path = `payments/${paymentId}`;
  try {
    await setDoc(
      doc(db, 'payments', paymentId),
      cleanUndefined({
        clientId: input.clientId,
        proOwnerId: input.proOwnerId,
        bookingId: input.bookingId,
        orderId: input.orderId,
        label: input.label.slice(0, 140),
        amountFcfa: Math.round(input.amountFcfa),
        method: input.method,
        maskedAccount: input.maskedAccount.slice(0, 32),
        reference: input.reference.slice(0, 80),
        environment: 'sandbox',
        status: 'confirmed',
        createdAt: serverTimestamp(),
      })
    );
    return {
      id: paymentId,
      clientId: input.clientId,
      proOwnerId: input.proOwnerId,
      bookingId: input.bookingId,
      orderId: input.orderId,
      label: input.label,
      amountFcfa: Math.round(input.amountFcfa),
      method: input.method,
      maskedAccount: input.maskedAccount,
      reference: input.reference,
      environment: 'sandbox',
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribePaymentsForClient(
  uid: string,
  cb: (txs: PaymentTransaction[]) => void
): () => void {
  const path = 'payments';
  const q = query(collection(db, path), where('clientId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      cb(
        snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              clientId: data.clientId,
              proOwnerId: data.proOwnerId,
              bookingId: data.bookingId,
              orderId: data.orderId,
              label: data.label,
              amountFcfa: Number(data.amountFcfa),
              method: data.method,
              maskedAccount: data.maskedAccount,
              reference: data.reference,
              environment: 'sandbox' as const,
              status: data.status,
              createdAt: toIso(data.createdAt),
            };
          })
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function createShopOrder(input: {
  clientId: string;
  shopId: string;
  shopOwnerId: string;
  productId: string;
  productName: string;
  quantity: number;
  totalFcfa: number;
  paymentMethod: PaymentMethodId;
  paymentRef: string;
}): Promise<string> {
  const orderId = makeSafeId('ord');
  const path = `orders/${orderId}`;
  try {
    await setDoc(doc(db, 'orders', orderId), {
      clientId: input.clientId,
      shopId: input.shopId,
      shopOwnerId: input.shopOwnerId,
      productId: input.productId,
      productName: input.productName.slice(0, 120),
      quantity: Math.round(input.quantity),
      totalFcfa: Math.round(input.totalFcfa),
      paymentMethod: input.paymentMethod,
      paymentRef: input.paymentRef.slice(0, 80),
      status: 'paid',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return orderId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeOrdersForUser(
  uid: string,
  field: 'clientId' | 'shopOwnerId',
  cb: (orders: ShopOrder[]) => void
): () => void {
  const path = 'orders';
  const q = query(collection(db, path), where(field, '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      cb(
        snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              clientId: data.clientId,
              shopId: data.shopId,
              shopOwnerId: data.shopOwnerId,
              productId: data.productId,
              productName: data.productName,
              quantity: Number(data.quantity),
              totalFcfa: Number(data.totalFcfa),
              paymentMethod: data.paymentMethod,
              paymentRef: data.paymentRef,
              status: data.status,
              createdAt: toIso(data.createdAt),
            };
          })
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function updateOrderStatus(
  orderId: string,
  status: 'shipped' | 'delivered'
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function ensureConversation(input: {
  clientId: string;
  clientName: string;
  proId: string;
  proOwnerId: string;
  proName: string;
  proCategory: ProCategory;
}): Promise<string> {
  const convId = `${input.clientId}_${input.proId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `conversations/${convId}`;
  const ref = doc(db, 'conversations', convId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        clientId: input.clientId,
        clientName: input.clientName.slice(0, 100),
        proId: input.proId,
        proOwnerId: input.proOwnerId,
        proName: input.proName.slice(0, 120),
        proCategory: input.proCategory,
        lastMessage: 'Conversation démarrée',
        lastSenderId: input.clientId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return convId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeConversations(
  uid: string,
  field: 'clientId' | 'proOwnerId',
  cb: (convs: Conversation[]) => void
): () => void {
  const path = 'conversations';
  const q = query(collection(db, path), where(field, '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      cb(
        snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              clientId: data.clientId,
              clientName: data.clientName,
              proId: data.proId,
              proOwnerId: data.proOwnerId,
              proName: data.proName,
              proCategory: data.proCategory,
              lastMessage: data.lastMessage,
              lastSenderId: data.lastSenderId,
              updatedAt: toIso(data.updatedAt),
            };
          })
          .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeMessages(convId: string, cb: (msgs: ChatMessage[]) => void): () => void {
  const path = `conversations/${convId}/messages`;
  const q = query(collection(db, 'conversations', convId, 'messages'), orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    (snap) => {
      cb(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            senderId: data.senderId,
            senderName: data.senderName,
            text: data.text,
            isRead: Boolean(data.isRead),
            createdAt: toIso(data.createdAt),
          };
        })
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function sendChatMessage(input: {
  convId: string;
  senderId: string;
  senderName: string;
  text: string;
}): Promise<void> {
  const msgId = makeSafeId('msg');
  const path = `conversations/${input.convId}/messages/${msgId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'conversations', input.convId, 'messages', msgId), {
      senderId: input.senderId,
      senderName: input.senderName.slice(0, 100),
      text: input.text.slice(0, 2000),
      isRead: false,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'conversations', input.convId), {
      lastMessage: input.text.slice(0, 500),
      lastSenderId: input.senderId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createNotification(input: {
  userId: string;
  senderId: string;
  type: 'booking' | 'message' | 'payment' | 'review' | 'admin';
  title: string;
  body: string;
}): Promise<void> {
  const notifId = makeSafeId('notif');
  const path = `notifications/${notifId}`;
  try {
    await setDoc(doc(db, 'notifications', notifId), {
      userId: input.userId,
      senderId: input.senderId,
      type: input.type,
      title: input.title.slice(0, 120),
      body: input.body.slice(0, 400),
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeNotifications(
  uid: string,
  cb: (items: AppNotification[]) => void
): () => void {
  const path = 'notifications';
  const q = query(collection(db, path), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      cb(
        snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              userId: data.userId,
              senderId: data.senderId,
              type: data.type,
              title: data.title,
              body: data.body,
              isRead: Boolean(data.isRead),
              createdAt: toIso(data.createdAt),
            };
          })
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function markNotificationRead(notifId: string): Promise<void> {
  const path = `notifications/${notifId}`;
  try {
    await updateDoc(doc(db, 'notifications', notifId), { isRead: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// Trainer Conduct Records
export function subscribeTrainerConduct(
  trainerId: string,
  cb: (records: TrainerConductRecord[]) => void
): () => void {
  const path = 'trainer_conduct';
  const q = query(collection(db, path), where('trainerId', '==', trainerId));
  return onSnapshot(
    q,
    (snap) => {
      cb(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            trainerId: data.trainerId,
            clientId: data.clientId,
            clientName: data.clientName,
            dogName: data.dogName,
            dogBreed: data.dogBreed,
            positiveCount: Number(data.positiveCount),
            negativeCount: Number(data.negativeCount),
            notes: data.notes,
            lastSessionDate: data.lastSessionDate,
          };
        })
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function saveTrainerConduct(input: Omit<TrainerConductRecord, 'id'> & { id?: string }): Promise<void> {
  const id = input.id || makeSafeId('cond');
  const path = `trainer_conduct/${id}`;
  try {
    if (input.id) {
      await updateDoc(
        doc(db, 'trainer_conduct', id),
        cleanUndefined({
          dogName: input.dogName.slice(0, 80),
          dogBreed: input.dogBreed?.slice(0, 80),
          positiveCount: Math.max(0, Math.round(input.positiveCount)),
          negativeCount: Math.max(0, Math.round(input.negativeCount)),
          notes: input.notes?.slice(0, 1000),
          lastSessionDate: input.lastSessionDate?.slice(0, 40),
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      await setDoc(
        doc(db, 'trainer_conduct', id),
        cleanUndefined({
          trainerId: input.trainerId,
          clientId: input.clientId,
          clientName: input.clientName.slice(0, 100),
          dogName: input.dogName.slice(0, 80),
          dogBreed: input.dogBreed?.slice(0, 80),
          positiveCount: Math.max(0, Math.round(input.positiveCount)),
          negativeCount: Math.max(0, Math.round(input.negativeCount)),
          notes: input.notes?.slice(0, 1000),
          lastSessionDate: input.lastSessionDate?.slice(0, 40),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// Vet Animals & Medical Records
export function subscribeAnimalsForUser(
  uid: string,
  field: 'vetId' | 'ownerId',
  cb: (animals: AnimalPatient[]) => void
): () => void {
  const path = 'animals';
  const q = query(collection(db, path), where(field, '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      cb(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: data.ownerId,
            ownerName: data.ownerName,
            vetId: data.vetId,
            name: data.name,
            breed: data.breed,
            species: data.species,
            ageMonths: data.ageMonths !== undefined ? Number(data.ageMonths) : undefined,
            weightKg: data.weightKg !== undefined ? Number(data.weightKg) : undefined,
            lastVisit: data.lastVisit,
          };
        })
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function createAnimalPatient(input: Omit<AnimalPatient, 'id'>): Promise<string> {
  const animalId = makeSafeId('pet');
  const path = `animals/${animalId}`;
  try {
    await setDoc(
      doc(db, 'animals', animalId),
      cleanUndefined({
        ownerId: input.ownerId,
        ownerName: input.ownerName?.slice(0, 100),
        vetId: input.vetId,
        name: input.name.slice(0, 80),
        breed: input.breed.slice(0, 80),
        species: input.species.slice(0, 40),
        ageMonths: input.ageMonths !== undefined ? Math.round(input.ageMonths) : undefined,
        weightKg: input.weightKg !== undefined ? Number(input.weightKg) : undefined,
        lastVisit: input.lastVisit?.slice(0, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return animalId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeMedicalRecords(
  uid: string,
  field: 'vetId' | 'ownerId',
  cb: (records: AnimalMedicalRecord[]) => void
): () => void {
  const path = 'animal_medical_records';
  const q = query(collection(db, path), where(field, '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      cb(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            animalId: data.animalId,
            vetId: data.vetId,
            ownerId: data.ownerId,
            title: data.title,
            diagnosis: data.diagnosis,
            treatment: data.treatment,
            visitDate: data.visitDate,
            notes: data.notes,
          };
        })
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function addMedicalRecord(input: Omit<AnimalMedicalRecord, 'id'>): Promise<string> {
  const recordId = makeSafeId('med');
  const path = `animal_medical_records/${recordId}`;
  try {
    await setDoc(
      doc(db, 'animal_medical_records', recordId),
      cleanUndefined({
        animalId: input.animalId,
        vetId: input.vetId,
        ownerId: input.ownerId,
        title: input.title.slice(0, 120),
        diagnosis: input.diagnosis?.slice(0, 500),
        treatment: input.treatment?.slice(0, 500),
        visitDate: input.visitDate.slice(0, 40),
        notes: input.notes?.slice(0, 1000),
        createdAt: serverTimestamp(),
      })
    );
    await updateDoc(doc(db, 'animals', input.animalId), {
      lastVisit: input.visitDate.slice(0, 40),
      updatedAt: serverTimestamp(),
    });
    return recordId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeProDocuments(
  proOwnerId: string,
  cb: (docsList: ProDocument[]) => void
): () => void {
  const path = 'pro_documents';
  const q = query(collection(db, path), where('proOwnerId', '==', proOwnerId));
  return onSnapshot(
    q,
    (snap) => {
      cb(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            proOwnerId: data.proOwnerId,
            docType: data.docType,
            docTitle: data.docTitle,
            docReference: data.docReference,
            docUrl: data.docUrl,
            qrPayload: data.qrPayload,
            qrHash: data.qrHash,
            qrScannedAt: data.qrScannedAt,
            status: data.status,
          };
        })
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function submitProDocument(input: Omit<ProDocument, 'id' | 'status'>): Promise<void> {
  const docId = makeSafeId('doc');
  const path = `pro_documents/${docId}`;
  try {
    await setDoc(
      doc(db, 'pro_documents', docId),
      cleanUndefined({
        proOwnerId: input.proOwnerId,
        docType: input.docType.slice(0, 80),
        docTitle: input.docTitle.slice(0, 120),
        docReference: input.docReference?.slice(0, 80),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function submitReport(input: {
  reporterId: string;
  targetType: 'professional' | 'review' | 'user';
  targetId: string;
  reason: string;
}): Promise<void> {
  const reportId = makeSafeId('rep');
  const path = `reports/${reportId}`;
  try {
    await setDoc(doc(db, 'reports', reportId), {
      reporterId: input.reporterId,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason.slice(0, 600),
      status: 'open',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// Admin Operations (strictly protected by Firestore Rules + Creator-only guard)
export async function fetchAdminDashboardData(): Promise<{
  users: UserAccount[];
  bookings: Booking[];
  payments: PaymentTransaction[];
  reports: ModerationReport[];
  proDocs: ProDocument[];
  logs: AdminLog[];
}> {
  if (!isCreatorAdmin()) {
    throw new Error('Accès au tableau de bord réservé exclusivement au créateur.');
  }
  try {
    const [uSnap, bSnap, pSnap, rSnap, dSnap, lSnap] = await Promise.all([
      getDocs(collection(db, 'users')),
      getDocs(collection(db, 'bookings')),
      getDocs(collection(db, 'payments')),
      getDocs(collection(db, 'reports')),
      getDocs(collection(db, 'pro_documents')),
      getDocs(query(collection(db, 'admin_logs'), orderBy('createdAt', 'desc'), limit(50))),
    ]);

    return {
      users: uSnap.docs.map((d) => d.data() as UserAccount),
      bookings: bSnap.docs.map((d) => ({ ...(d.data() as Booking), id: d.id })),
      payments: pSnap.docs.map((d) => ({ ...(d.data() as PaymentTransaction), id: d.id })),
      reports: rSnap.docs.map((d) => ({
        ...(d.data() as ModerationReport),
        id: d.id,
        createdAt: toIso(d.data().createdAt),
      })),
      proDocs: dSnap.docs.map((d) => ({ ...(d.data() as ProDocument), id: d.id })),
      logs: lSnap.docs.map((d) => ({
        ...(d.data() as AdminLog),
        id: d.id,
        createdAt: toIso(d.data().createdAt),
      })),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin_dashboard');
  }
}

export async function adminSetUserStatus(
  uid: string,
  status: 'active' | 'suspended' | 'banned'
): Promise<void> {
  const admin = auth.currentUser;
  if (!admin || !isCreatorAdmin()) return;
  try {
    await updateDoc(doc(db, 'users', uid), {
      status,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'admin_logs', makeSafeId('alog')), {
      adminId: admin.uid,
      adminEmail: admin.email || ADMIN_EMAIL,
      action: `USER_${status.toUpperCase()}`,
      targetId: uid,
      details: `Statut utilisateur modifié vers ${status}`,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminVerifyProfessional(
  proId: string,
  verificationStatus: 'verified' | 'rejected'
): Promise<void> {
  const admin = auth.currentUser;
  if (!admin || !isCreatorAdmin()) return;
  try {
    await updateDoc(doc(db, 'professionals', proId), {
      verificationStatus,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'admin_logs', makeSafeId('alog')), {
      adminId: admin.uid,
      adminEmail: admin.email || ADMIN_EMAIL,
      action: `PRO_${verificationStatus.toUpperCase()}`,
      targetId: proId,
      details: `Vérification professionnel : ${verificationStatus}`,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `professionals/${proId}`);
  }
}

export async function adminResolveReport(
  reportId: string,
  status: 'resolved' | 'dismissed'
): Promise<void> {
  const admin = auth.currentUser;
  if (!admin || !isCreatorAdmin()) return;
  try {
    await updateDoc(doc(db, 'reports', reportId), { status });
    await setDoc(doc(db, 'admin_logs', makeSafeId('alog')), {
      adminId: admin.uid,
      adminEmail: admin.email || ADMIN_EMAIL,
      action: `REPORT_${status.toUpperCase()}`,
      targetId: reportId,
      details: `Signalement traité (${status})`,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function adminVerifyDocument(
  docId: string,
  status: 'approved' | 'rejected'
): Promise<void> {
  const admin = auth.currentUser;
  if (!admin || !isCreatorAdmin()) return;
  try {
    await updateDoc(doc(db, 'pro_documents', docId), {
      status,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'admin_logs', makeSafeId('alog')), {
      adminId: admin.uid,
      adminEmail: admin.email || ADMIN_EMAIL,
      action: `DOC_${status.toUpperCase()}`,
      targetId: docId,
      details: `Document professionnel ${status}`,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `pro_documents/${docId}`);
  }
}

export async function adminReviewProfessionalApplication(input: {
  proId: string;
  proOwnerId: string;
  businessName: string;
  docIds: string[];
  decision: 'verified' | 'rejected';
  reason?: string;
}): Promise<void> {
  const admin = auth.currentUser;
  if (!admin || !isCreatorAdmin()) return;
  const cleanReason = input.reason?.trim().slice(0, 220) || '';
  const docStatus: 'approved' | 'rejected' =
    input.decision === 'verified' ? 'approved' : 'rejected';

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'professionals', input.proId), {
      verificationStatus: input.decision,
      updatedAt: serverTimestamp(),
    });

    for (const docId of input.docIds) {
      if (docId) {
        batch.update(doc(db, 'pro_documents', docId), {
          status: docStatus,
          updatedAt: serverTimestamp(),
        });
      }
    }

    const logDetails =
      input.decision === 'verified'
        ? `Profil approuvé (${input.businessName.slice(0, 80)})${cleanReason ? ` — ${cleanReason}` : ''}`
        : `Profil rejeté (${input.businessName.slice(0, 80)})${cleanReason ? ` — Motif : ${cleanReason}` : ''}`;

    batch.set(doc(db, 'admin_logs', makeSafeId('alog')), {
      adminId: admin.uid,
      adminEmail: (admin.email || ADMIN_EMAIL).slice(0, 160),
      action: input.decision === 'verified' ? 'PRO_VERIFIED' : 'PRO_REJECTED',
      targetId: input.proId,
      details: logDetails.slice(0, 400),
      createdAt: serverTimestamp(),
    });

    if (input.proOwnerId && /^[a-zA-Z0-9_\-]+$/.test(input.proOwnerId)) {
      const notifTitle =
        input.decision === 'verified'
          ? 'Compte professionnel approuvé'
          : 'Vérification de profil refusée';
      const notifBody =
        input.decision === 'verified'
          ? `Votre profil professionnel « ${input.businessName.slice(0, 80)} » et votre pièce d’identité ont été validés par l’administration Univers Canin.`
          : `Votre demande de compte professionnel « ${input.businessName.slice(0, 80)} » a été rejetée.${cleanReason ? ` Motif : ${cleanReason}` : ' Merci de vérifier votre pièce d’identité.'}`;

      batch.set(doc(db, 'notifications', makeSafeId('notif')), {
        userId: input.proOwnerId,
        senderId: admin.uid,
        type: 'admin',
        title: notifTitle.slice(0, 120),
        body: notifBody.slice(0, 400),
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `professionals/${input.proId}`);
  }
}

export async function adminSeedAbidjanCatalog(
  seedPros: ProfessionalProfile[],
  seedProds: ShopProduct[]
): Promise<void> {
  const admin = auth.currentUser;
  if (!admin || !isCreatorAdmin()) return;
  try {
    const batch = writeBatch(db);
    for (const pro of seedPros) {
      batch.set(
        doc(db, 'professionals', pro.id),
        cleanUndefined({
          ownerId: pro.ownerId,
          category: pro.category,
          vetSubType: pro.vetSubType || 'none',
          businessName: pro.businessName,
          tagline: pro.tagline,
          description: pro.description,
          commune: pro.commune,
          city: pro.city,
          address: pro.address,
          phone: pro.phone,
          lat: pro.lat,
          lng: pro.lng,
          ratingAvg: pro.ratingAvg,
          reviewCount: pro.reviewCount,
          basePriceFcfa: pro.basePriceFcfa,
          hoursText: pro.hoursText,
          isOpen24h: Boolean(pro.isOpen24h),
          verificationStatus: 'verified',
          coverImage: pro.coverImage,
          specialties: pro.specialties,
          services: pro.services,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
    for (const prod of seedProds) {
      batch.set(
        doc(db, 'products', prod.id),
        cleanUndefined({
          shopId: prod.shopId,
          ownerId: prod.ownerId,
          shopName: prod.shopName,
          category: prod.category,
          name: prod.name,
          description: prod.description,
          priceFcfa: prod.priceFcfa,
          stock: prod.stock,
          imageUrl: prod.imageUrl,
          ratingAvg: prod.ratingAvg ?? 4.8,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seed_catalog');
  }
}
