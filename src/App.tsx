import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  AlertTriangle,
  Award,
  Bell,
  Calendar,
  ChevronRight,
  Compass,
  Download,
  Heart,
  Home,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Moon,
  Navigation,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Star,
  Stethoscope,
  Sun,
  User as UserIcon,
  WifiOff,
  X,
} from 'lucide-react';
import { auth, isCreatorAdmin, OFFICIAL_LOGO_URL } from './lib/firebase';
import {
  ABIDJAN_COMMUNES,
  formatFcfa,
  GENERATED_IMAGES,
  haversineKm,
  SEED_PRODUCTS,
  SEED_PROFESSIONALS,
} from './data/abidjanSeed';
import {
  adminSeedAbidjanCatalog,
  buildSlotKey,
  ensureConversation,
  getUserAccount,
  markNotificationRead,
  registerProfessionalAtomic,
  registerUserAccount,
  subscribeBookingsForUser,
  subscribeBookingSlots,
  subscribeConversations,
  subscribeFavorites,
  subscribeNotifications,
  subscribeOrdersForUser,
  subscribePaymentsForClient,
  subscribeProducts,
  subscribeProfessionals,
  subscribeReviews,
  updateBookingStatus,
  updateUserAccount,
} from './lib/firestoreService';
import {
  AppNotification,
  Booking,
  Conversation,
  GeoLocationState,
  PaymentTransaction,
  ProCategory,
  ProfessionalProfile,
  Review,
  ShopOrder,
  ShopProduct,
  UserAccount,
  UserRole,
  VetSubType,
} from './types';
import {
  AuthScreen,
  OnboardingScreen,
  PendingRegistrationDraft,
  RoleSelectionScreen,
  SplashScreen,
} from './components/AuthOnboarding';
import { GoogleMapsView } from './components/GoogleMapsView';
import {
  AdvancedMapFilters,
  MapAdvancedFiltersState,
  STANDARD_TIME_SLOTS,
} from './components/AdvancedMapFilters';
import { PriceRangeSlider } from './components/PriceRangeSlider';
import { ProDetailModal } from './components/ProDetailModal';
import { BookingPaymentModal } from './components/BookingPaymentModal';
import { MessagingCenter } from './components/MessagingCenter';
import { TrainerSpace } from './components/TrainerSpace';
import { VetSpace } from './components/VetSpace';
import { ShopSpace } from './components/ShopSpace';
import { AdminSpace } from './components/AdminSpace';
import { AdminAuthGate } from './components/AdminAuthGate';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import { useTheme } from './hooks/useTheme';

type AppTab =
  | 'home'
  | 'map'
  | 'shop'
  | 'bookings'
  | 'messages'
  | 'favorites'
  | 'notifications'
  | 'settings'
  | 'profile'
  | 'pro-trainer'
  | 'pro-vet'
  | 'pro-shop'
  | 'admin';

export default function App() {
  const [bootPhase, setBootPhase] = useState<'splash' | 'onboarding' | 'ready'>('splash');
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [authBlockError, setAuthBlockError] = useState<string | null>(null);
  const [needsRoleSetup, setNeedsRoleSetup] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [adminSessionToken, setAdminSessionToken] = useState<string | null>(null);
  const registrationInProgressRef = useRef(false);
  const adminTokenRef = useRef<string | null>(null);
  adminTokenRef.current = adminSessionToken;

  // Maps & Quota state (Case A Demo Key)
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
  );
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  // Catalog & Real-time Firestore state
  const [firestorePros, setFirestorePros] = useState<ProfessionalProfile[]>([]);
  const [firestoreProducts, setFirestoreProducts] = useState<ShopProduct[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [clientBookings, setClientBookings] = useState<Booking[]>([]);
  const [proBookings, setProBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [clientConvs, setClientConvs] = useState<Conversation[]>([]);
  const [proConvs, setProConvs] = useState<Conversation[]>([]);
  const [clientOrders, setClientOrders] = useState<ShopOrder[]>([]);
  const [shopOrders, setShopOrders] = useState<ShopOrder[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  // Search, Filters & Geo state
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProCategory>('all');
  const [sortBy, setSortBy] = useState<'distance' | 'rating' | 'price'>('distance');
  const [advancedOpen, setAdvancedOpen] = useState(true);
  const [occupiedSlotKeys, setOccupiedSlotKeys] = useState<string[]>([]);
  const [mapFilters, setMapFilters] = useState<MapAdvancedFiltersState>(() => ({
    minPriceFcfa: 0,
    maxPriceFcfa: 50000,
    selectedSpecialties: [],
    availabilityMode: 'all',
    availabilityDate: new Date().toISOString().slice(0, 10),
    availabilityTimeSlot: '10:00',
  }));
  const [userLocation, setUserLocation] = useState<GeoLocationState>({
    lat: ABIDJAN_COMMUNES[0].lat,
    lng: ABIDJAN_COMMUNES[0].lng,
    label: 'Cocody, Abidjan',
    source: 'commune',
  });
  const [geoLoading, setGeoLoading] = useState(false);

  // Modals & Interactive Selections
  const [selectedMapPro, setSelectedMapPro] = useState<ProfessionalProfile | null>(null);
  const [routeTargetPro, setRouteTargetPro] = useState<ProfessionalProfile | null>(null);
  const [detailPro, setDetailPro] = useState<ProfessionalProfile | null>(null);
  const [bookingPro, setBookingPro] = useState<ProfessionalProfile | null>(null);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; body: string } | null>(null);

  // Theme, PWA & Online state
  const { theme, toggleTheme } = useTheme();
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const wsRef = useRef<WebSocket | null>(null);
  const autoSeededRef = useRef(false);

  // Fetch fallback runtime config for Maps API key
  useEffect(() => {
    fetch('/api/v1/config')
      .then((r) => r.json())
      .then((cfg) => {
        if (cfg?.googleMapsApiKey && !mapsApiKey) {
          setMapsApiKey(cfg.googleMapsApiKey);
        }
      })
      .catch(() => {
        // Offline or unreachable
      });
  }, []);

  // Google Maps Tier 1 Quota Listener
  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Auth listener & strict account check (never auto-register on login)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setAuthChecked(true);
        return;
      }

      if (!fbUser.emailVerified) {
        setUser(null);
        setAuthChecked(true);
        return;
      }

      try {
        const existing = await getUserAccount(fbUser.uid, fbUser.email || '');
        if (existing) {
          localStorage.removeItem(`uc_pending_reg_${fbUser.uid}`);
          setAuthBlockError(null);
          setUser(existing);
          setAuthChecked(true);
          return;
        }

        // Wait if AuthScreen is actively finalizing Google registration right now
        if (registrationInProgressRef.current) {
          setAuthChecked(true);
          return;
        }

        // Check for a completed email-registration draft awaiting email verification
        const rawDraft = localStorage.getItem(`uc_pending_reg_${fbUser.uid}`);
        if (rawDraft) {
          const draft = JSON.parse(rawDraft) as PendingRegistrationDraft;
          let created: UserAccount;
          if (draft.role === 'client') {
            created = await registerUserAccount({
              uid: fbUser.uid,
              email: fbUser.email || '',
              displayName: draft.displayName || fbUser.displayName || 'Utilisateur',
              commune: draft.commune,
              phone: draft.phone,
              avatarUrl: fbUser.photoURL || undefined,
            });
          } else {
            if (!draft.identityDocKind || !draft.identityDocReference || !draft.identityScanDataUrl) {
              await signOut(auth);
              setUser(null);
              setAuthBlockError(
                'Votre inscription professionnelle est incomplète : la pièce d’identité scannée est manquante.'
              );
              setAuthChecked(true);
              return;
            }
            const idToken = await fbUser.getIdToken();
            const commName = draft.commune || 'Cocody';
            const commObj = ABIDJAN_COMMUNES.find((c) => c.name === commName) || ABIDJAN_COMMUNES[0];
            const proCat = draft.role as ProCategory;
            const defaultCover =
              proCat === 'trainer'
                ? GENERATED_IMAGES.trainerHero
                : proCat === 'vet'
                  ? GENERATED_IMAGES.vetClinic
                  : GENERATED_IMAGES.shopKibble;

            created = await registerProfessionalAtomic({
              uid: fbUser.uid,
              email: fbUser.email || '',
              displayName: draft.displayName || fbUser.displayName || 'Professionnel',
              avatarUrl: fbUser.photoURL || undefined,
              idToken,
              role: proCat,
              vetType: draft.vetType || 'none',
              businessName: draft.businessName || draft.displayName,
              commune: commName,
              phone: draft.phone || '+225 07 00 00 00 00',
              basePriceFcfa: draft.basePriceFcfa || 15000,
              description: draft.description,
              lat: commObj.lat,
              lng: commObj.lng,
              coverImage: defaultCover,
              identityDocKind: draft.identityDocKind,
              identityDocReference: draft.identityDocReference,
              identityScanDataUrl: draft.identityScanDataUrl,
              qrPayload: draft.qrPayload,
              qrHash: draft.qrHash,
              qrScannedAt: draft.qrScannedAt,
            });
          }
          localStorage.removeItem(`uc_pending_reg_${fbUser.uid}`);
          setAuthBlockError(null);
          setUser(created);
          setAuthChecked(true);
          return;
        }

        // Strict block: user has never registered on Univers Canin
        await signOut(auth);
        setUser(null);
        setAuthBlockError(
          'Aucun compte inscrit trouvé pour cet identifiant. Il est impossible de se connecter sans inscription préalable. Créez d’abord un compte dans l’onglet « Créer un compte ».'
        );
      } catch (err) {
        await signOut(auth).catch(() => {});
        setUser(null);
        setAuthBlockError(
          err instanceof Error
            ? err.message
            : 'Connexion impossible sans inscription préalable valide.'
        );
      } finally {
        setAuthChecked(true);
      }
    });
    return () => unsub();
  }, []);

  // Public Catalog Subscriptions
  useEffect(() => {
    const u1 = subscribeProfessionals(setFirestorePros);
    const u2 = subscribeProducts(setFirestoreProducts);
    const u3 = subscribeReviews(setReviews);
    return () => {
      u1();
      u2();
      u3();
    };
  }, []);

  const revokeAdminSession = (token: string | null) => {
    if (!token) return;
    fetch('/api/v1/admin/logout', {
      method: 'POST',
      headers: { 'X-Admin-Session': token },
      keepalive: true,
    }).catch(() => {});
  };

  // Auto-disconnect Admin session immediately whenever leaving the admin page or signing out
  useEffect(() => {
    if (activeTab !== 'admin' && adminSessionToken) {
      revokeAdminSession(adminSessionToken);
      setAdminSessionToken(null);
    }
    if (activeTab === 'admin' && (!user || !user.isAdmin || !isCreatorAdmin(user))) {
      if (adminSessionToken) {
        revokeAdminSession(adminSessionToken);
        setAdminSessionToken(null);
      }
      setActiveTab('home');
    }
  }, [activeTab, user, adminSessionToken]);

  useEffect(() => {
    const handlePageHide = () => {
      if (adminTokenRef.current) {
        revokeAdminSession(adminTokenRef.current);
      }
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      if (adminTokenRef.current) {
        revokeAdminSession(adminTokenRef.current);
      }
    };
  }, []);

  // Auto-seed initial Abidjan catalog once when Admin signs in and Firestore is empty
  useEffect(() => {
    if (user?.isAdmin && isCreatorAdmin(user) && firestorePros.length === 0 && !autoSeededRef.current) {
      autoSeededRef.current = true;
      adminSeedAbidjanCatalog(SEED_PROFESSIONALS, SEED_PRODUCTS).catch(() => {
        autoSeededRef.current = false;
      });
    }
  }, [user?.isAdmin, user?.email, firestorePros.length]);

  // Authenticated User Data Subscriptions
  useEffect(() => {
    if (!user) return;
    const unsubs = [
      subscribeFavorites(user.uid, setFavorites),
      subscribeBookingsForUser(user.uid, 'clientId', setClientBookings),
      subscribeBookingsForUser(user.uid, 'proOwnerId', setProBookings),
      subscribeBookingSlots(setOccupiedSlotKeys),
      subscribePaymentsForClient(user.uid, setPayments),
      subscribeConversations(user.uid, 'clientId', setClientConvs),
      subscribeConversations(user.uid, 'proOwnerId', setProConvs),
      subscribeOrdersForUser(user.uid, 'clientId', setClientOrders),
      subscribeOrdersForUser(user.uid, 'shopOwnerId', setShopOrders),
      subscribeNotifications(user.uid, setNotifications),
    ];
    return () => unsubs.forEach((u) => u());
  }, [user?.uid]);

  // Real-time WebSocket connection for instant chat/notification relay
  useEffect(() => {
    if (!user) return;
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${protocol}://${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'auth:register', uid: user.uid }));
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg?.type === 'notify:user' || msg?.type === 'chat:message') {
          setToast({
            title: msg.title || `Message de ${msg.senderName || 'Univers Canin'}`,
            body: msg.body || msg.text || '',
          });
          setTimeout(() => setToast(null), 5000);
        }
      } catch {
        // Ignore
      }
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [user?.uid]);

  const sendWsNotify = (targetUid: string, title: string, body: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: 'notify:user', targetUid, title, body })
      );
    }
  };

  const sendWsChat = (targetUid: string, convId: string, text: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN && user) {
      wsRef.current.send(
        JSON.stringify({
          type: 'chat:message',
          targetUid,
          convId,
          senderId: user.uid,
          senderName: user.displayName,
          text,
        })
      );
    }
  };

  // Merge Firestore professionals with Abidjan seed fallback so display is always populated
  const professionals = useMemo(() => {
    const byId = new Map<string, ProfessionalProfile>();
    SEED_PROFESSIONALS.forEach((p) => byId.set(p.id, p));
    firestorePros.forEach((p) => byId.set(p.id, p));
    return Array.from(byId.values());
  }, [firestorePros]);

  const products = useMemo(() => {
    const byId = new Map<string, ShopProduct>();
    SEED_PRODUCTS.forEach((p) => byId.set(p.id, p));
    firestoreProducts.forEach((p) => byId.set(p.id, p));
    return Array.from(byId.values());
  }, [firestoreProducts]);

  const conversations = useMemo(() => {
    const map = new Map<string, Conversation>();
    [...clientConvs, ...proConvs].forEach((c) => map.set(c.id, c));
    return Array.from(map.values()).sort((a, b) =>
      (b.updatedAt || '').localeCompare(a.updatedAt || '')
    );
  }, [clientConvs, proConvs]);

  const myProProfile = useMemo(
    () => (user ? professionals.find((p) => p.ownerId === user.uid) || null : null),
    [professionals, user?.uid]
  );

  const occupiedSlotSet = useMemo(() => {
    const set = new Set<string>(occupiedSlotKeys);
    [...clientBookings, ...proBookings].forEach((b) => {
      if (b.status === 'pending' || b.status === 'accepted') {
        set.add(b.slotKey);
      }
    });
    return set;
  }, [occupiedSlotKeys, clientBookings, proBookings]);

  const getFreeSlotsForPro = (proId: string, dateStr: string): string[] => {
    return STANDARD_TIME_SLOTS.filter(
      (slot) => !occupiedSlotSet.has(buildSlotKey(proId, dateStr, slot))
    );
  };

  const resetAllMapFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setMapFilters({
      minPriceFcfa: 0,
      maxPriceFcfa: 50000,
      selectedSpecialties: [],
      availabilityMode: 'all',
      availabilityDate: new Date().toISOString().slice(0, 10),
      availabilityTimeSlot: '10:00',
    });
  };

  const activeAdvancedFilterCount = useMemo(() => {
    let count = 0;
    if (mapFilters.minPriceFcfa > 0 || mapFilters.maxPriceFcfa < 50000) count++;
    if (mapFilters.selectedSpecialties.length > 0) count += mapFilters.selectedSpecialties.length;
    if (mapFilters.availabilityMode !== 'all') count++;
    if (searchQuery.trim().length > 0) count++;
    return count;
  }, [mapFilters, searchQuery]);

  const filteredProfessionals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return professionals
      .filter((p) => {
        const catOk = categoryFilter === 'all' || p.category === categoryFilter;
        if (!catOk) return false;

        const qOk =
          !q ||
          p.businessName.toLowerCase().includes(q) ||
          p.commune.toLowerCase().includes(q) ||
          (p.tagline || '').toLowerCase().includes(q) ||
          p.specialties.some((s) => s.toLowerCase().includes(q)) ||
          p.services.some((s) => s.title.toLowerCase().includes(q));
        if (!qOk) return false;

        const priceMinOk = p.basePriceFcfa >= mapFilters.minPriceFcfa;
        const priceMaxOk =
          mapFilters.maxPriceFcfa >= 50000 || p.basePriceFcfa <= mapFilters.maxPriceFcfa;
        if (!priceMinOk || !priceMaxOk) return false;

        if (mapFilters.selectedSpecialties.length > 0) {
          const specsOk = mapFilters.selectedSpecialties.every(
            (sp) =>
              p.specialties.includes(sp) ||
              p.services.some((s) => s.title.toLowerCase().includes(sp.toLowerCase()))
          );
          if (!specsOk) return false;
        }

        if (mapFilters.availabilityMode === 'open_24h') {
          if (!p.isOpen24h) return false;
        } else if (mapFilters.availabilityMode === 'today_any') {
          const free = STANDARD_TIME_SLOTS.filter(
            (slot) => !occupiedSlotSet.has(buildSlotKey(p.id, mapFilters.availabilityDate, slot))
          );
          if (free.length === 0) return false;
        } else if (mapFilters.availabilityMode === 'specific_slot') {
          const key = buildSlotKey(
            p.id,
            mapFilters.availabilityDate,
            mapFilters.availabilityTimeSlot
          );
          if (occupiedSlotSet.has(key)) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'rating') return b.ratingAvg - a.ratingAvg;
        if (sortBy === 'price') return a.basePriceFcfa - b.basePriceFcfa;
        const dA = haversineKm(userLocation.lat, userLocation.lng, a.lat, a.lng);
        const dB = haversineKm(userLocation.lat, userLocation.lng, b.lat, b.lng);
        return dA - dB;
      });
  }, [
    professionals,
    categoryFilter,
    searchQuery,
    mapFilters,
    occupiedSlotSet,
    sortBy,
    userLocation,
  ]);

  const unreadNotifCount = notifications.filter((n) => !n.isRead).length;

  const handleRequestGPS = () => {
    if (!navigator.geolocation) return;
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: 'Ma position GPS actuelle',
          source: 'gps',
        });
        setGeoLoading(false);
      },
      () => {
        setGeoLoading(false);
        setToast({
          title: 'Géolocalisation indisponible',
          body: 'Sélectionnez votre commune à Abidjan pour calculer les distances.',
        });
        setTimeout(() => setToast(null), 4000);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleStartContact = async (pro: ProfessionalProfile) => {
    if (!user) return;
    try {
      const convId = await ensureConversation({
        clientId: user.uid,
        clientName: user.displayName,
        proId: pro.id,
        proOwnerId: pro.ownerId,
        proName: pro.businessName,
        proCategory: pro.category,
      });
      setActiveConvId(convId);
      setDetailPro(null);
      setActiveTab('messages');
    } catch {
      setToast({
        title: 'Messagerie',
        body: 'Impossible d’ouvrir la discussion avant l’initialisation du catalogue.',
      });
      setTimeout(() => setToast(null), 4000);
    }
  };

  const handleShowRoute = (pro: ProfessionalProfile) => {
    setDetailPro(null);
    setSelectedMapPro(pro);
    setRouteTargetPro(pro);
    setActiveTab('map');
  };

  // Boot Phases
  if (bootPhase === 'splash') {
    return (
      <SplashScreen
        onDone={() => {
          const seen = localStorage.getItem('uc_onboarding_seen');
          setBootPhase(seen ? 'ready' : 'onboarding');
        }}
      />
    );
  }

  if (bootPhase === 'onboarding') {
    return (
      <OnboardingScreen
        onFinish={() => {
          localStorage.setItem('uc_onboarding_seen', '1');
          setBootPhase('ready');
        }}
      />
    );
  }

  if (!authChecked) {
    return <SplashScreen onDone={() => {}} />;
  }

  if (!user) {
    return (
      <AuthScreen
        externalError={authBlockError}
        onClearExternalError={() => setAuthBlockError(null)}
        onBeginRegistration={() => {
          registrationInProgressRef.current = true;
        }}
        onEndRegistration={() => {
          registrationInProgressRef.current = false;
        }}
        onRegistrationSuccess={(account) => {
          registrationInProgressRef.current = false;
          setAuthBlockError(null);
          setUser(account);
          if (account.role === 'trainer') setActiveTab('pro-trainer');
          else if (account.role === 'vet') setActiveTab('pro-vet');
          else if (account.role === 'shop') setActiveTab('pro-shop');
          else setActiveTab('home');
        }}
      />
    );
  }

  if (user.status === 'banned' || user.status === 'suspended') {
    return (
      <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0D0D0D] text-slate-900 dark:text-white flex items-center justify-center p-6 transition-colors">
        <div className="max-w-md w-full rounded-3xl bg-white dark:bg-[#1A1A1A] border border-red-300 dark:border-red-500/30 shadow-xl dark:shadow-none p-7 text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-red-600 dark:text-red-400 mx-auto" />
          <h2 className="text-lg font-bold font-display text-slate-900 dark:text-white">
            Compte temporairement restreint
          </h2>
          <p className="text-xs text-slate-600 dark:text-neutral-300">
            Votre compte ({user.email}) a le statut : {user.status}. Contactez le support Univers Canin.
          </p>
          <button
            onClick={() => signOut(auth)}
            className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2E2E2E] text-xs font-semibold text-slate-800 dark:text-white transition-colors"
          >
            Se déconnecter
          </button>
        </div>
      </div>
    );
  }

  if (needsRoleSetup) {
    return (
      <RoleSelectionScreen
        user={user}
        onCancel={() => setNeedsRoleSetup(false)}
        onComplete={(role: UserRole, vetType: VetSubType) => {
          localStorage.setItem(`uc_role_done_${user.uid}`, '1');
          setUser((prev) => (prev ? { ...prev, role, vetType } : prev));
          setNeedsRoleSetup(false);
          if (role === 'trainer') setActiveTab('pro-trainer');
          else if (role === 'vet') setActiveTab('pro-vet');
          else if (role === 'shop') setActiveTab('pro-shop');
          else setActiveTab('home');
        }}
      />
    );
  }

  const trainers = professionals.filter((p) => p.category === 'trainer');
  const vets = professionals.filter((p) => p.category === 'vet');
  const shops = professionals.filter((p) => p.category === 'shop');

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0D0D0D] text-slate-900 dark:text-white flex flex-col md:flex-row transition-colors">
      {/* Google Maps Demo Key Quota Banner (Skill §8 Case A) */}
      {mapsQuotaExceeded && (
        <div className="fixed top-0 left-0 right-0 z-[70] bg-amber-500 text-[#0D0D0D] px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 shadow-lg">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            La limite d’utilisation de démonstration Google Maps a été atteinte. Passez à votre propre clé API Google Maps Platform ou essayez plus tard.
          </span>
        </div>
      )}

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed top-0 left-0 right-0 z-[65] bg-amber-50 dark:bg-[#232323] border-b border-amber-300 dark:border-amber-500/40 px-4 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-center gap-2">
          <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          <span>Mode hors-ligne actif — certaines actions nécessitent une connexion.</span>
        </div>
      )}

      {/* Real-time Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-[60] max-w-sm rounded-2xl bg-white dark:bg-[#1A1A1A] border border-amber-300 dark:border-[#D4AF37]/40 p-4 shadow-2xl">
          <div className="text-xs font-bold text-[#9A6F09] dark:text-[#D4AF37]">{toast.title}</div>
          <p className="text-xs text-slate-700 dark:text-neutral-200 mt-0.5">{toast.body}</p>
        </div>
      )}

      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 shrink-0 flex-col bg-white dark:bg-[#121212] border-r border-slate-200 dark:border-white/10 p-4 justify-between sticky top-0 h-screen overflow-y-auto shadow-sm dark:shadow-none transition-colors">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2 pt-1">
            <img src={OFFICIAL_LOGO_URL} alt="Univers Canin" className="w-11 h-11 object-contain" />
            <div>
              <div className="text-sm font-bold font-display text-slate-900 dark:text-white tracking-wide">
                UNIVERS CANIN
              </div>
              <div className="text-[11px] font-medium text-[#9A6F09] dark:text-[#D4AF37]">
                Le meilleur ami de votre chien
              </div>
            </div>
          </div>

          <nav className="space-y-1">
            {[
              { id: 'home', label: 'Accueil', icon: Home },
              { id: 'map', label: 'Autour de moi (Carte)', icon: Compass },
              { id: 'shop', label: 'Boutiques canines', icon: ShoppingBag },
              { id: 'bookings', label: 'Mes réservations', icon: Calendar },
              { id: 'favorites', label: 'Mes favoris', icon: Heart },
              { id: 'messages', label: 'Messages', icon: MessageSquare },
              {
                id: 'notifications',
                label: `Notifications${unreadNotifCount > 0 ? ` (${unreadNotifCount})` : ''}`,
                icon: Bell,
              },
              { id: 'settings', label: 'Paramètres', icon: Settings },
              { id: 'profile', label: 'Mon profil', icon: UserIcon },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as AppTab)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-3 transition-colors min-h-[42px] ${
                    active
                      ? 'bg-[#D4AF37] text-[#0D0D0D] shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-[#1E1E1E] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Professional & Admin Spaces */}
          <div className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-1.5">
            <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-neutral-500">
              Espaces Métiers
            </div>
            {user.role === 'trainer' && (
              <button
                onClick={() => setActiveTab('pro-trainer')}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-3 min-h-[42px] ${
                  activeTab === 'pro-trainer'
                    ? 'bg-[#4CAF50] text-[#08150B]'
                    : 'text-emerald-700 hover:bg-emerald-50 dark:text-[#81C784] dark:hover:bg-[#132217]'
                }`}
              >
                <Award className="w-4 h-4" /> Espace Dresseur
              </button>
            )}
            {user.role === 'vet' && (
              <button
                onClick={() => setActiveTab('pro-vet')}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-3 min-h-[42px] ${
                  activeTab === 'pro-vet'
                    ? 'bg-[#0099CC] text-white'
                    : 'text-sky-700 hover:bg-sky-50 dark:text-[#7DD3FC] dark:hover:bg-[#0D1E33]'
                }`}
              >
                <Stethoscope className="w-4 h-4" /> Espace Vétérinaire
              </button>
            )}
            {user.role === 'shop' && (
              <button
                onClick={() => setActiveTab('pro-shop')}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-3 min-h-[42px] ${
                  activeTab === 'pro-shop'
                    ? 'bg-[#EA580C] text-white'
                    : 'text-orange-700 hover:bg-orange-50 dark:text-[#FDBA74] dark:hover:bg-[#23100A]'
                }`}
              >
                <ShoppingBag className="w-4 h-4" /> Gérant Boutique
              </button>
            )}
            {user.isAdmin && isCreatorAdmin(user) && (
              <button
                onClick={() => setActiveTab('admin')}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-3 min-h-[42px] ${
                  activeTab === 'admin'
                    ? 'bg-[#7600BC] text-white'
                    : 'text-purple-700 hover:bg-purple-50 dark:text-[#E879F9] dark:hover:bg-[#1E1428]'
                }`}
              >
                <ShieldCheck className="w-4 h-4" /> Administration
              </button>
            )}
            <button
              onClick={() => setNeedsRoleSetup(true)}
              className="w-full px-3.5 py-2 rounded-xl text-[11px] font-medium text-slate-500 hover:text-[#9A6F09] dark:text-neutral-400 dark:hover:text-[#D4AF37] text-left transition-colors"
            >
              Changer de type de compte
            </button>
          </div>
        </div>

        <button
          onClick={() => signOut(auth)}
          className="mt-4 w-full px-3.5 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-[#1A1A1A] dark:hover:bg-red-500/15 text-xs font-semibold text-red-600 dark:text-red-400 flex items-center gap-2.5 min-h-[42px] transition-colors"
        >
          <LogOut className="w-4 h-4" /> Déconnexion
        </button>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-6">
        {/* Top Mobile / Tablet Header */}
        <header className="sticky top-0 z-30 bg-white/90 dark:bg-[#0D0D0D]/90 backdrop-blur-md border-b border-slate-200 dark:border-white/10 px-4 py-3 flex items-center justify-between gap-3 transition-colors">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setDrawerOpen(true)}
              className="md:hidden w-10 h-10 rounded-xl bg-slate-100 dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-800 dark:text-white"
              aria-label="Menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2.5 md:hidden">
              <img src={OFFICIAL_LOGO_URL} alt="Logo" className="w-8 h-8 object-contain" />
              <span className="text-sm font-bold font-display text-slate-900 dark:text-white">
                Univers Canin
              </span>
            </div>
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-600 dark:text-neutral-300">
              <MapPin className="w-4 h-4 text-[#9A6F09] dark:text-[#D4AF37]" />
              <span>{userLocation.label}</span>
              <button
                onClick={handleRequestGPS}
                className="ml-2 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#1A1A1A] dark:hover:bg-[#232323] border border-slate-200 dark:border-white/10 text-[11px] font-medium text-[#9A6F09] dark:text-[#D4AF37] flex items-center gap-1 transition-colors"
              >
                <Navigation className="w-3 h-3" />
                {geoLoading ? 'Localisation...' : 'GPS actuel'}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isInstallable && !isInstalled && (
              <button
                onClick={install}
                className="hidden sm:flex px-3 py-2 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-xs font-semibold text-[#9A6F09] dark:text-[#D4AF37] items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Installer l’app
              </button>
            )}
            <button
              onClick={() => setActiveTab('notifications')}
              className="relative w-10 h-10 rounded-xl bg-slate-100 dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-700 dark:text-neutral-200 hover:border-[#D4AF37]/60 transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4 text-[#9A6F09] dark:text-[#D4AF37]" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-[10px] font-bold text-white flex items-center justify-center tabular-nums">
                  {unreadNotifCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('profile')}
              className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-[#232323] border border-[#D4AF37]/40 flex items-center justify-center text-xs font-bold text-[#9A6F09] dark:text-[#D4AF37]"
              aria-label="Profil"
            >
              {user.displayName.slice(0, 2).toUpperCase()}
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {drawerOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm"
              onClick={() => setDrawerOpen(false)}
            />
            <div className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-[#141414] border-r border-slate-200 dark:border-[#D4AF37]/25 p-5 flex flex-col justify-between h-full overflow-y-auto shadow-2xl">
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <img src={OFFICIAL_LOGO_URL} alt="Logo" className="w-10 h-10 object-contain" />
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {user.displayName}
                      </div>
                      <button
                        onClick={() => {
                          setActiveTab('profile');
                          setDrawerOpen(false);
                        }}
                        className="text-xs font-medium text-[#9A6F09] dark:text-[#D4AF37]"
                      >
                        Voir mon profil
                      </button>
                    </div>
                  </div>
                  <button
                    onClick={() => setDrawerOpen(false)}
                    className="p-2 rounded-lg bg-slate-100 dark:bg-[#232323] text-slate-600 dark:text-neutral-300"
                    aria-label="Fermer le menu"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1">
                  {[
                    { id: 'home', label: 'Accueil', icon: Home },
                    { id: 'map', label: 'Carte & Résultats', icon: Compass },
                    { id: 'shop', label: 'Boutiques canines', icon: ShoppingBag },
                    { id: 'favorites', label: 'Favoris', icon: Heart },
                    { id: 'bookings', label: 'Réservations', icon: Calendar },
                    { id: 'messages', label: 'Messages', icon: MessageSquare },
                    { id: 'notifications', label: 'Notifications', icon: Bell },
                    { id: 'settings', label: 'Paramètres', icon: Settings },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          setActiveTab(item.id as AppTab);
                          setDrawerOpen(false);
                        }}
                        className="w-full px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-neutral-200 dark:hover:bg-[#232323] flex items-center gap-3 min-h-[42px]"
                      >
                        <Icon className="w-4 h-4 text-[#9A6F09] dark:text-[#D4AF37]" />
                        {item.label}
                      </button>
                    );
                  })}

                  {user.role === 'trainer' && (
                    <button
                      onClick={() => {
                        setActiveTab('pro-trainer');
                        setDrawerOpen(false);
                      }}
                      className="w-full px-3 py-2.5 rounded-xl text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-[#81C784] dark:hover:bg-[#132217] flex items-center gap-3 min-h-[42px]"
                    >
                      <Award className="w-4 h-4" /> Espace Dresseur
                    </button>
                  )}
                  {user.role === 'vet' && (
                    <button
                      onClick={() => {
                        setActiveTab('pro-vet');
                        setDrawerOpen(false);
                      }}
                      className="w-full px-3 py-2.5 rounded-xl text-xs font-semibold text-sky-700 hover:bg-sky-50 dark:text-[#7DD3FC] dark:hover:bg-[#0D1E33] flex items-center gap-3 min-h-[42px]"
                    >
                      <Stethoscope className="w-4 h-4" /> Espace Vétérinaire
                    </button>
                  )}
                  {user.role === 'shop' && (
                    <button
                      onClick={() => {
                        setActiveTab('pro-shop');
                        setDrawerOpen(false);
                      }}
                      className="w-full px-3 py-2.5 rounded-xl text-xs font-semibold text-orange-700 hover:bg-orange-50 dark:text-[#FDBA74] dark:hover:bg-[#23100A] flex items-center gap-3 min-h-[42px]"
                    >
                      <ShoppingBag className="w-4 h-4" /> Gérant Boutique
                    </button>
                  )}
                  {user.isAdmin && isCreatorAdmin(user) && (
                    <button
                      onClick={() => {
                        setActiveTab('admin');
                        setDrawerOpen(false);
                      }}
                      className="w-full px-3 py-2.5 rounded-xl text-xs font-semibold text-purple-700 hover:bg-purple-50 dark:text-[#E879F9] dark:hover:bg-[#1E1428] flex items-center gap-3 min-h-[42px]"
                    >
                      <ShieldCheck className="w-4 h-4" /> Administration
                    </button>
                  )}
                </div>
              </div>

              <button
                onClick={() => signOut(auth)}
                className="w-full px-3 py-2.5 rounded-xl bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400 text-xs font-semibold flex items-center gap-2 min-h-[42px]"
              >
                <LogOut className="w-4 h-4" /> Déconnexion
              </button>
            </div>
          </div>
        )}

        {/* Main Screen Router */}
        <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* CLIENT HOME */}
          {activeTab === 'home' && (
            <div className="space-y-7">
              {/* Welcome & Search Header */}
              <div className="rounded-3xl bg-gradient-to-br from-white via-[#FAF8F2] to-[#F3EFE2] dark:from-[#1A1A1A] dark:via-[#151515] dark:to-[#0D0D0D] border border-amber-200/80 dark:border-[#D4AF37]/25 p-5 md:p-7 shadow-sm dark:shadow-none">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <div>
                    <h1 className="text-2xl md:text-3xl font-bold font-display text-slate-900 dark:text-white">
                      Bonjour {user.displayName.split(' ')[0]}
                    </h1>
                    <p className="text-sm text-slate-600 dark:text-neutral-300 mt-1">
                      Que recherchez-vous pour votre chien aujourd’hui ?
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto">
                    <div className="relative flex-1 sm:w-72">
                      <Search className="w-4 h-4 text-slate-400 dark:text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') setActiveTab('map');
                        }}
                        placeholder="Rechercher un service, un lieu..."
                        className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-white dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-xs text-slate-900 dark:text-white placeholder:text-slate-400"
                      />
                    </div>
                    <button
                      onClick={() => setActiveTab('map')}
                      className="min-h-[46px] px-5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-[#0D0D0D] font-semibold text-xs hover:brightness-110 transition-all shadow-sm"
                    >
                      Explorer la carte
                    </button>
                  </div>
                </div>

                {/* 3 Category Tiles from Mockup */}
                <div className="grid grid-cols-3 gap-3 mt-6">
                  <button
                    onClick={() => {
                      setCategoryFilter('trainer');
                      setActiveTab('map');
                    }}
                    className="p-4 rounded-2xl bg-emerald-50/90 dark:bg-[#132217]/80 border border-emerald-200 dark:border-[#4CAF50]/30 hover:border-[#4CAF50] transition-all flex flex-col items-center text-center gap-2 min-h-[96px]"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#4CAF50]/15 dark:bg-[#4CAF50]/20 text-emerald-700 dark:text-[#4CAF50] flex items-center justify-center">
                      <Award className="w-5 h-5" />
                    </div>
                    <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                      Dresseurs
                    </span>
                  </button>

                  <button
                    onClick={() => {
                      setCategoryFilter('vet');
                      setActiveTab('map');
                    }}
                    className="p-4 rounded-2xl bg-sky-50/90 dark:bg-[#0D1E33]/80 border border-sky-200 dark:border-[#0099CC]/30 hover:border-[#0099CC] transition-all flex flex-col items-center text-center gap-2 min-h-[96px]"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#0099CC]/15 dark:bg-[#0099CC]/20 text-sky-700 dark:text-[#0099CC] flex items-center justify-center">
                      <Stethoscope className="w-5 h-5" />
                    </div>
                    <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                      Vétérinaires
                    </span>
                  </button>

                  <button
                    onClick={() => setActiveTab('shop')}
                    className="p-4 rounded-2xl bg-orange-50/90 dark:bg-[#23100A]/80 border border-orange-200 dark:border-[#EA580C]/30 hover:border-[#EA580C] transition-all flex flex-col items-center text-center gap-2 min-h-[96px]"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#EA580C]/15 dark:bg-[#EA580C]/20 text-orange-700 dark:text-[#FB923C] flex items-center justify-center">
                      <ShoppingBag className="w-5 h-5" />
                    </div>
                    <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                      Boutiques
                    </span>
                  </button>
                </div>
              </div>

              {/* Les meilleurs dresseurs */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold font-display text-slate-900 dark:text-white">
                    Les meilleurs dresseurs
                  </h2>
                  <button
                    onClick={() => {
                      setCategoryFilter('trainer');
                      setActiveTab('map');
                    }}
                    className="text-xs font-semibold text-[#9A6F09] dark:text-[#D4AF37] hover:underline flex items-center gap-1"
                  >
                    Voir tout <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {trainers.map((pro) => (
                    <ProCard
                      key={pro.id}
                      pro={pro}
                      userLocation={userLocation}
                      onOpen={() => setDetailPro(pro)}
                    />
                  ))}
                </div>
              </section>

              {/* Vétérinaires proches */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold font-display text-slate-900 dark:text-white">
                    Vétérinaires proches
                  </h2>
                  <button
                    onClick={() => {
                      setCategoryFilter('vet');
                      setActiveTab('map');
                    }}
                    className="text-xs font-semibold text-[#9A6F09] dark:text-[#D4AF37] hover:underline flex items-center gap-1"
                  >
                    Voir tout <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {vets.map((pro) => (
                    <ProCard
                      key={pro.id}
                      pro={pro}
                      userLocation={userLocation}
                      onOpen={() => setDetailPro(pro)}
                    />
                  ))}
                </div>
              </section>

              {/* Activités récentes & Commentaires */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="p-5 rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white">
                      Mes activités récentes
                    </h3>
                    <button
                      onClick={() => setActiveTab('bookings')}
                      className="text-xs font-semibold text-[#9A6F09] dark:text-[#D4AF37] hover:underline"
                    >
                      Tout voir
                    </button>
                  </div>
                  {clientBookings.length === 0 && clientOrders.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-neutral-400 py-3">
                      Aucune réservation ou commande récente. Sélectionnez un professionnel pour réserver votre première séance.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {clientBookings.slice(0, 3).map((b) => (
                        <div
                          key={b.id}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-white/10 flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {b.proName}
                            </div>
                            <div className="text-slate-500 dark:text-neutral-400 tabular-nums">
                              {b.serviceName} · {b.dateStr} {b.timeSlot}
                            </div>
                          </div>
                          <span className="text-[#9A6F09] dark:text-[#D4AF37] font-semibold capitalize">
                            {b.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none space-y-3">
                  <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white">
                    Commentaires & Avis récents
                  </h3>
                  {reviews.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-neutral-400 py-3">
                      Consultez la fiche d’un dresseur, vétérinaire ou boutique pour lire ou publier un avis.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {reviews.slice(0, 3).map((rev) => (
                        <div
                          key={rev.id}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-white/10 text-xs"
                        >
                          <div className="flex justify-between">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {rev.authorName} · {rev.proName}
                            </span>
                            <span className="text-[#9A6F09] dark:text-[#D4AF37] font-semibold tabular-nums">
                              {rev.rating}/5 ★
                            </span>
                          </div>
                          <p className="text-slate-600 dark:text-neutral-300 mt-1 line-clamp-2">
                            {rev.comment}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* MAP & SEARCH RESULTS */}
          {activeTab === 'map' && (
            <div className="space-y-5">
              {/* Search & Filter Bar */}
              <div className="p-4 rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none space-y-3.5">
                {/* Search Input + Price Range Slider Row */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                  <div className="lg:col-span-7 relative">
                    <Search className="w-4 h-4 text-[#9A6F09] dark:text-[#D4AF37] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Rechercher un professionnel, service, spécialité ou commune..."
                      aria-label="Rechercher sur la carte"
                      className="w-full min-h-[46px] pl-10 pr-10 rounded-xl bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-xs md:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 transition-colors"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Effacer la recherche"
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-200/60 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-white/10 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="lg:col-span-5 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-white/10 hover:border-[#D4AF37]/50 transition-colors">
                    <PriceRangeSlider
                      min={0}
                      max={50000}
                      step={1000}
                      minValue={mapFilters.minPriceFcfa}
                      maxValue={mapFilters.maxPriceFcfa}
                      onChange={(minPriceFcfa, maxPriceFcfa) =>
                        setMapFilters((prev) => ({
                          ...prev,
                          minPriceFcfa,
                          maxPriceFcfa,
                        }))
                      }
                      label="Tarif de base"
                      compact
                    />
                  </div>
                </div>

                {/* Categories, Advanced Panel Toggle & Sort/Location Controls */}
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-white/10">
                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      { id: 'all', label: 'Tous' },
                      { id: 'trainer', label: 'Dresseurs' },
                      { id: 'vet', label: 'Vétérinaires' },
                      { id: 'shop', label: 'Boutiques' },
                    ].map((c) => (
                      <button
                        key={c.id}
                        onClick={() => setCategoryFilter(c.id as 'all' | ProCategory)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold min-h-[38px] transition-colors ${
                          categoryFilter === c.id
                            ? 'bg-[#D4AF37] text-[#0D0D0D]'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-[#232323] dark:text-neutral-300 dark:hover:bg-[#2E2E2E]'
                        }`}
                      >
                        {c.label}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() => setAdvancedOpen((v) => !v)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold min-h-[38px] border flex items-center gap-1.5 transition-all ${
                        advancedOpen
                          ? 'bg-amber-50 dark:bg-[#D4AF37]/20 border-[#D4AF37] text-[#785300] dark:text-[#F5DC82]'
                          : 'bg-slate-100 dark:bg-[#232323] border-slate-200 dark:border-white/10 text-slate-700 dark:text-neutral-200 hover:border-[#D4AF37]/50'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[#9A6F09] dark:text-[#D4AF37]" />
                      Recherche avancée
                      {activeAdvancedFilterCount > 0 && (
                        <span className="ml-0.5 px-1.5 py-0.5 rounded-md bg-[#D4AF37] text-[#0D0D0D] text-[10px] font-bold tabular-nums">
                          {activeAdvancedFilterCount}
                        </span>
                      )}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-neutral-300">
                      <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                        className="min-h-[38px] px-3 rounded-xl bg-slate-100 dark:bg-[#232323] border border-slate-200 dark:border-white/10 text-xs text-slate-800 dark:text-white"
                      >
                        <option value="distance">Trier : Distance</option>
                        <option value="rating">Trier : Meilleure note</option>
                        <option value="price">Trier : Prix FCFA</option>
                      </select>
                    </div>

                    <select
                      value={userLocation.label}
                      onChange={(e) => {
                        const comm = ABIDJAN_COMMUNES.find((c) => `${c.name}, Abidjan` === e.target.value);
                        if (comm) {
                          setUserLocation({
                            lat: comm.lat,
                            lng: comm.lng,
                            label: `${comm.name}, Abidjan`,
                            source: 'commune',
                          });
                        }
                      }}
                      className="min-h-[38px] px-3 rounded-xl bg-slate-100 dark:bg-[#232323] border border-slate-200 dark:border-white/10 text-xs text-slate-800 dark:text-white"
                    >
                      {ABIDJAN_COMMUNES.map((c) => (
                        <option key={c.name} value={`${c.name}, Abidjan`}>
                          Zone : {c.name}
                        </option>
                      ))}
                    </select>

                    <button
                      onClick={handleRequestGPS}
                      className="min-h-[38px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2F2F2F] border border-[#D4AF37]/40 text-xs text-[#9A6F09] dark:text-[#D4AF37] font-semibold flex items-center gap-1.5 transition-colors"
                    >
                      <Navigation className="w-3.5 h-3.5" /> GPS
                    </button>
                  </div>
                </div>
              </div>

              {/* Advanced Search Side Panel + Live Interactive Map */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {advancedOpen && (
                  <div className="lg:col-span-4">
                    <AdvancedMapFilters
                      isOpen={advancedOpen}
                      onClose={() => setAdvancedOpen(false)}
                      searchQuery={searchQuery}
                      onSearchQueryChange={setSearchQuery}
                      categoryFilter={categoryFilter}
                      allProfessionals={professionals}
                      filters={mapFilters}
                      onChangeFilters={setMapFilters}
                      onResetAll={resetAllMapFilters}
                      matchedCount={filteredProfessionals.length}
                    />
                  </div>
                )}

                <div className={advancedOpen ? 'lg:col-span-8' : 'lg:col-span-12'}>
                  <GoogleMapsView
                    apiKey={mapsApiKey}
                    userLocation={userLocation}
                    professionals={filteredProfessionals}
                    selectedPro={selectedMapPro}
                    onSelectPro={(pro) => setSelectedMapPro(pro)}
                    onOpenProfile={(pro) => setDetailPro(pro)}
                    routeTarget={routeTargetPro}
                    onRequestRoute={(pro) => setRouteTargetPro(pro)}
                  />
                </div>
              </div>

              {/* Results List */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white">
                    Résultats ({filteredProfessionals.length})
                  </h3>
                  {activeAdvancedFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={resetAllMapFilters}
                      className="text-xs font-semibold text-[#9A6F09] dark:text-[#D4AF37] hover:underline"
                    >
                      Réinitialiser les filtres
                    </button>
                  )}
                </div>

                {filteredProfessionals.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 text-center space-y-3">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Aucun professionnel ne correspond à vos filtres actuels
                    </p>
                    <p className="text-xs text-slate-500 dark:text-neutral-400">
                      Élargissez la plage de tarifs, modifiez les spécialités ou choisissez une autre disponibilité.
                    </p>
                    <button
                      type="button"
                      onClick={resetAllMapFilters}
                      className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0D0D0D] text-xs font-semibold"
                    >
                      Réinitialiser la recherche
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredProfessionals.map((pro) => {
                      const freeSlots = getFreeSlotsForPro(pro.id, mapFilters.availabilityDate);
                      return (
                        <ProCard
                          key={pro.id}
                          pro={pro}
                          userLocation={userLocation}
                          freeSlotCount={freeSlots.length}
                          onOpen={() => setDetailPro(pro)}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* CLIENT SHOP MALL */}
          {activeTab === 'shop' && (
            <ShopSpace
              mode="client-mall"
              user={user}
              shops={shops}
              products={products}
              orders={clientOrders}
              myShopProfile={myProProfile}
              onContactShop={handleStartContact}
              onOpenShopProfile={(shop) => setDetailPro(shop)}
              onNotifyWs={sendWsNotify}
            />
          )}

          {/* CLIENT BOOKINGS & PAYMENTS */}
          {activeTab === 'bookings' && (
            <div className="space-y-6">
              <div className="space-y-3">
                <h2 className="text-lg font-bold font-display text-slate-900 dark:text-white">
                  Mes réservations
                </h2>
                {clientBookings.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 text-center text-xs text-slate-500 dark:text-neutral-400">
                    Vous n’avez pas encore de réservation.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {clientBookings.map((b) => (
                      <div
                        key={b.id}
                        className="p-4 rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-slate-900 dark:text-white">
                              {b.proName}
                            </div>
                            <div className="text-xs text-slate-600 dark:text-neutral-300">
                              {b.serviceName}
                            </div>
                          </div>
                          <span className="text-xs font-semibold text-[#9A6F09] dark:text-[#D4AF37] capitalize">
                            {b.status}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-neutral-400 flex items-center justify-between tabular-nums">
                          <span>
                            {b.dateStr} à {b.timeSlot}
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white">
                            {formatFcfa(b.priceFcfa)}
                          </span>
                        </div>
                        {b.proposedSlot && (
                          <div className="text-xs text-amber-700 dark:text-amber-300">
                            Nouveau créneau proposé : {b.proposedSlot}
                          </div>
                        )}
                        {(b.status === 'pending' || b.status === 'accepted') && (
                          <button
                            onClick={() => updateBookingStatus(b, 'cancelled')}
                            className="text-xs text-red-600 dark:text-red-400 hover:underline pt-1"
                          >
                            Annuler cette réservation
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {payments.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white">
                    Historique des paiements Sandbox
                  </h3>
                  <div className="rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 divide-y divide-slate-200 dark:divide-white/5 shadow-sm dark:shadow-none">
                    {payments.map((tx) => (
                      <div
                        key={tx.id}
                        className="p-4 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {tx.label}
                          </div>
                          <div className="text-slate-500 dark:text-neutral-400">
                            Réf :{' '}
                            <span className="font-mono text-[#9A6F09] dark:text-[#D4AF37]">
                              {tx.reference}
                            </span>{' '}
                            · {tx.maskedAccount}
                          </div>
                        </div>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {formatFcfa(tx.amountFcfa)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* FAVORITES */}
          {activeTab === 'favorites' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold font-display text-slate-900 dark:text-white">
                Mes favoris
              </h2>
              {favorites.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 text-center text-xs text-slate-500 dark:text-neutral-400">
                  Aucun favori enregistré. Appuyez sur le cœur sur la fiche d’un professionnel pour l’ajouter ici.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {professionals
                    .filter((p) => favorites.includes(p.id))
                    .map((pro) => (
                      <ProCard
                        key={pro.id}
                        pro={pro}
                        userLocation={userLocation}
                        onOpen={() => setDetailPro(pro)}
                      />
                    ))}
                </div>
              )}
            </div>
          )}

          {/* MESSAGES */}
          {activeTab === 'messages' && (
            <MessagingCenter
              user={user}
              conversations={conversations}
              activeConvId={activeConvId}
              onSelectConv={setActiveConvId}
              onSendWsChat={sendWsChat}
            />
          )}

          {/* NOTIFICATIONS */}
          {activeTab === 'notifications' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold font-display text-slate-900 dark:text-white">
                Notifications
              </h2>
              {notifications.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 text-center text-xs text-slate-500 dark:text-neutral-400">
                  Aucune notification pour le moment.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => {
                        if (!n.isRead) markNotificationRead(n.id);
                      }}
                      className={`p-4 rounded-2xl border cursor-pointer transition-colors ${
                        n.isRead
                          ? 'bg-white dark:bg-[#141414] border-slate-200 dark:border-white/10'
                          : 'bg-amber-50 dark:bg-[#1F1A10] border-amber-300 dark:border-[#D4AF37]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {n.title}
                        </span>
                        {!n.isRead && (
                          <span className="text-[10px] font-semibold text-[#9A6F09] dark:text-[#D4AF37]">
                            Nouveau
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-neutral-300 mt-1">{n.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SETTINGS */}
          {activeTab === 'settings' && (
            <div className="max-w-2xl space-y-5">
              <h2 className="text-lg font-bold font-display text-slate-900 dark:text-white">
                Paramètres
              </h2>
              <div className="rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 divide-y divide-slate-200 dark:divide-white/10 shadow-sm dark:shadow-none">
                {/* Manual Theme Toggle: Dark / Premium Light */}
                <div className="p-4 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-[#232323] border border-amber-200 dark:border-[#D4AF37]/30 flex items-center justify-center shrink-0">
                      {theme === 'light' ? (
                        <Sun className="w-5 h-5 text-[#9A6F09]" />
                      ) : (
                        <Moon className="w-5 h-5 text-[#D4AF37]" />
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        Apparence de l’application
                      </div>
                      <div className="text-xs text-slate-500 dark:text-neutral-400">
                        {theme === 'light'
                          ? 'Thème clair premium activé (Ivoire & Or)'
                          : 'Thème sombre activé (Noir & Or)'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="hidden sm:inline text-[11px] font-semibold text-slate-600 dark:text-neutral-300">
                      {theme === 'light' ? 'Clair' : 'Sombre'}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={theme === 'light'}
                      aria-label="Basculer entre le thème sombre et le thème clair premium"
                      onClick={toggleTheme}
                      className={`relative w-14 h-8 rounded-full transition-colors p-1 flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                        theme === 'light'
                          ? 'bg-gradient-to-r from-[#D4AF37] to-[#B8860B]'
                          : 'bg-[#2E2E2E]'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full bg-white shadow-sm flex items-center justify-center transition-transform ${
                          theme === 'light' ? 'translate-x-6' : 'translate-x-0'
                        }`}
                      >
                        {theme === 'light' ? (
                          <Sun className="w-3.5 h-3.5 text-[#9A6F09]" />
                        ) : (
                          <Moon className="w-3.5 h-3.5 text-slate-800" />
                        )}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      Localisation GPS
                    </div>
                    <div className="text-xs text-slate-500 dark:text-neutral-400">
                      Activer la détection automatique des professionnels proches
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={user.locationEnabled ?? true}
                    aria-label="Activer la localisation GPS"
                    onClick={async () => {
                      const next = !(user.locationEnabled ?? true);
                      await updateUserAccount(user.uid, { locationEnabled: next });
                      setUser((u) => (u ? { ...u, locationEnabled: next } : u));
                      if (next) handleRequestGPS();
                    }}
                    className={`w-12 h-7 rounded-full transition-colors p-1 ${
                      user.locationEnabled ?? true ? 'bg-[#D4AF37]' : 'bg-slate-300 dark:bg-[#2E2E2E]'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                        user.locationEnabled ?? true ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      Notifications
                    </div>
                    <div className="text-xs text-slate-500 dark:text-neutral-400">
                      Alertes de réservations, messages et paiements
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={user.notificationsEnabled ?? true}
                    aria-label="Activer les notifications"
                    onClick={async () => {
                      const next = !(user.notificationsEnabled ?? true);
                      await updateUserAccount(user.uid, { notificationsEnabled: next });
                      setUser((u) => (u ? { ...u, notificationsEnabled: next } : u));
                    }}
                    className={`w-12 h-7 rounded-full transition-colors p-1 ${
                      user.notificationsEnabled ?? true
                        ? 'bg-[#D4AF37]'
                        : 'bg-slate-300 dark:bg-[#2E2E2E]'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                        user.notificationsEnabled ?? true ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      Application installable (PWA)
                    </div>
                    <div className="text-xs text-slate-500 dark:text-neutral-400">
                      {isInstalled
                        ? 'Installée sur votre appareil'
                        : isIOS
                          ? 'Sur iOS : Partager → Sur l’écran d’accueil'
                          : 'Installez Univers Canin sur votre téléphone ou ordinateur'}
                    </div>
                  </div>
                  {isInstallable && !isInstalled && (
                    <button
                      onClick={install}
                      className="px-3.5 py-2 rounded-xl bg-[#D4AF37] text-[#0D0D0D] text-xs font-semibold"
                    >
                      Installer
                    </button>
                  )}
                </div>

                {user.isAdmin && isCreatorAdmin(user) && (
                  <div className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        Export Schéma MySQL / Laravel (33 tables)
                      </div>
                      <div className="text-xs text-slate-500 dark:text-neutral-400">
                        Réservé au créateur — accessible depuis la console d’administration
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('admin')}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2F2F2F] text-xs font-semibold text-[#9A6F09] dark:text-[#D4AF37] transition-colors"
                    >
                      Ouvrir Admin
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PROFILE */}
          {activeTab === 'profile' && (
            <div className="max-w-2xl space-y-5">
              <div className="p-6 rounded-3xl bg-white dark:bg-[#1A1A1A] border border-amber-200/80 dark:border-[#D4AF37]/25 shadow-sm dark:shadow-none flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-[#D4AF37]/20 border border-[#D4AF37] flex items-center justify-center text-xl font-bold text-[#9A6F09] dark:text-[#D4AF37]">
                    {user.displayName.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold font-display text-slate-900 dark:text-white">
                      {user.displayName}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-neutral-400">{user.email}</p>
                    <span className="inline-block mt-1 text-xs font-semibold text-[#9A6F09] dark:text-[#D4AF37] capitalize">
                      Compte {user.role === 'trainer' ? 'Dresseur' : user.role === 'vet' ? 'Vétérinaire' : user.role === 'shop' ? 'Boutique' : 'Client'}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setNeedsRoleSetup(true)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2E2E2E] text-xs font-semibold text-slate-800 dark:text-white transition-colors"
                >
                  Modifier mon rôle
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none text-center">
                  <div className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {clientBookings.length}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                    Réservations
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none text-center">
                  <div className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {favorites.length}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">Favoris</div>
                </div>
                <div className="p-4 rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none text-center">
                  <div className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {reviews.filter((r) => r.authorId === user.uid).length}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">Avis</div>
                </div>
              </div>
            </div>
          )}

          {/* PRO SPACES */}
          {activeTab === 'pro-trainer' && (
            <TrainerSpace
              user={user}
              myProfile={myProProfile}
              bookings={proBookings}
              onNotifyWs={sendWsNotify}
            />
          )}

          {activeTab === 'pro-vet' && (
            <VetSpace
              user={user}
              myProfile={myProProfile}
              bookings={proBookings}
              onNotifyWs={sendWsNotify}
            />
          )}

          {activeTab === 'pro-shop' && (
            <ShopSpace
              mode="shop-manager"
              user={user}
              shops={shops}
              products={products}
              orders={shopOrders}
              myShopProfile={myProProfile}
              onContactShop={handleStartContact}
              onOpenShopProfile={(shop) => setDetailPro(shop)}
              onNotifyWs={sendWsNotify}
            />
          )}

          {activeTab === 'admin' &&
            user.isAdmin &&
            isCreatorAdmin(user) &&
            (!adminSessionToken ? (
              <AdminAuthGate
                onAuthenticated={(token) => setAdminSessionToken(token)}
                onCancel={() => {
                  revokeAdminSession(adminSessionToken);
                  setAdminSessionToken(null);
                  setActiveTab('home');
                }}
              />
            ) : (
              <AdminSpace
                adminUser={user}
                adminSessionToken={adminSessionToken}
                onExitAdmin={() => {
                  revokeAdminSession(adminSessionToken);
                  setAdminSessionToken(null);
                  setActiveTab('home');
                }}
                professionals={professionals}
                reviews={reviews}
              />
            ))}
        </main>
      </div>

      {/* Mobile Bottom 5-Tab Bar matching Mockup */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#121212]/95 backdrop-blur-md border-t border-slate-200 dark:border-white/10 grid grid-cols-5 h-16 transition-colors">
        {[
          { id: 'home', label: 'Accueil', icon: Home },
          { id: 'favorites', label: 'Favoris', icon: Heart },
          { id: 'bookings', label: 'Réserv.', icon: Calendar },
          { id: 'messages', label: 'Messages', icon: MessageSquare },
          { id: 'profile', label: 'Profil', icon: UserIcon },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id as AppTab)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
                active
                  ? 'text-[#9A6F09] dark:text-[#D4AF37]'
                  : 'text-slate-500 dark:text-neutral-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      {detailPro && (
        <ProDetailModal
          pro={detailPro}
          user={user}
          userLocation={userLocation}
          isFavorite={favorites.includes(detailPro.id)}
          reviews={reviews}
          onClose={() => setDetailPro(null)}
          onBook={(pro) => {
            setDetailPro(null);
            setBookingPro(pro);
          }}
          onContact={handleStartContact}
          onShowRoute={handleShowRoute}
        />
      )}

      {bookingPro && (
        <BookingPaymentModal
          pro={bookingPro}
          user={user}
          existingBookings={[...clientBookings, ...proBookings]}
          onClose={() => setBookingPro(null)}
          onNotifyWs={sendWsNotify}
        />
      )}
    </div>
  );
}

function ProCard({
  pro,
  userLocation,
  freeSlotCount,
  onOpen,
}: {
  pro: ProfessionalProfile;
  userLocation: GeoLocationState;
  freeSlotCount?: number;
  onOpen: () => void;
}) {
  const distKm = haversineKm(userLocation.lat, userLocation.lng, pro.lat, pro.lng);
  const categoryBadgeClass =
    pro.category === 'trainer'
      ? 'text-emerald-700 dark:text-[#4CAF50]'
      : pro.category === 'vet'
        ? 'text-sky-700 dark:text-[#0099CC]'
        : 'text-orange-700 dark:text-[#EA580C]';

  return (
    <button
      onClick={onOpen}
      className="w-full text-left p-3.5 rounded-2xl bg-white hover:bg-slate-50 dark:bg-[#1A1A1A] dark:hover:bg-[#202020] border border-slate-200 dark:border-white/10 hover:border-[#D4AF37]/60 shadow-sm dark:shadow-none transition-all flex items-center gap-3.5"
    >
      <img
        src={pro.coverImage}
        alt={pro.businessName}
        className="w-20 h-20 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-white/10"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
            {pro.businessName}
          </h3>
          <span className="text-xs font-semibold text-[#9A6F09] dark:text-[#D4AF37] flex items-center gap-1 shrink-0 tabular-nums">
            <Star className="w-3.5 h-3.5 fill-[#D4AF37] text-[#D4AF37]" />
            {pro.ratingAvg.toFixed(1)}
          </span>
        </div>
        <p className="text-xs text-slate-500 dark:text-neutral-400 truncate mt-0.5">
          {pro.city}, {pro.commune} · <span className="tabular-nums">{distKm} km</span>
          {freeSlotCount !== undefined && (
            <span className="text-emerald-600 dark:text-emerald-400 font-medium tabular-nums">
              {' '}· {freeSlotCount} créneau{freeSlotCount > 1 ? 'x' : ''} libre{freeSlotCount > 1 ? 's' : ''}
            </span>
          )}
        </p>
        <div className="flex items-center justify-between gap-2 mt-2.5">
          <span className="text-xs font-semibold text-[#9A6F09] dark:text-[#D4AF37] tabular-nums">
            À partir de {formatFcfa(pro.basePriceFcfa)}
          </span>
          <span className={`text-[11px] font-semibold ${categoryBadgeClass}`}>
            {pro.isOpen24h
              ? 'Ouvert 24h/24'
              : pro.category === 'trainer'
                ? 'Dresseur'
                : pro.category === 'vet'
                  ? 'Vétérinaire'
                  : 'Boutique'}
          </span>
        </div>
      </div>
      <ChevronRight className="w-4 h-4 text-slate-400 dark:text-neutral-500 shrink-0" />
    </button>
  );
}
