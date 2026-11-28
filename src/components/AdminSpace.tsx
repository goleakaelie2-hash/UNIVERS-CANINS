import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Database,
  Download,
  Eye,
  FileCheck,
  IdCard,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Maximize2,
  Phone,
  QrCode,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { ADMIN_EMAIL, auth, isCreatorAdmin } from '../lib/firebase';
import {
  AdminLog,
  Booking,
  ModerationReport,
  PaymentTransaction,
  ProDocument,
  ProfessionalProfile,
  Review,
  UserAccount,
} from '../types';
import { formatFcfa, SEED_PRODUCTS, SEED_PROFESSIONALS } from '../data/abidjanSeed';
import {
  adminResolveReport,
  adminReviewProfessionalApplication,
  adminSeedAbidjanCatalog,
  adminSetUserStatus,
  adminVerifyDocument,
  adminVerifyProfessional,
  createNotification,
  deleteReview,
  fetchAdminDashboardData,
} from '../lib/firestoreService';

interface AdminSpaceProps {
  adminUser: UserAccount;
  adminSessionToken: string;
  onExitAdmin: () => void;
  professionals: ProfessionalProfile[];
  reviews: Review[];
}

const IDENTITY_DOC_TYPES = ['CNI', 'Passeport', 'Extrait de naissance', 'RCCM'];

const categoryLabel = (category: ProfessionalProfile['category']) => {
  if (category === 'trainer') return 'Dresseur';
  if (category === 'vet') return 'Vétérinaire';
  return 'Boutique';
};

export const AdminSpace: React.FC<AdminSpaceProps> = ({
  adminUser,
  adminSessionToken,
  onExitAdmin,
  professionals,
  reviews,
}) => {
  const [tab, setTab] = useState<
    'overview' | 'verification' | 'users' | 'pros' | 'reports' | 'payments' | 'logs'
  >('overview');
  const [loading, setLoading] = useState(true);
  const [usersList, setUsersList] = useState<UserAccount[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [reports, setReports] = useState<ModerationReport[]>([]);
  const [proDocs, setProDocs] = useState<ProDocument[]>([]);
  const [logs, setLogs] = useState<AdminLog[]>([]);
  const [seeding, setSeeding] = useState(false);
  const [broadcastText, setBroadcastText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [scanPreview, setScanPreview] = useState<{ title: string; url: string } | null>(null);

  // 'Vérification de Profils' screen state
  const [verifFilter, setVerifFilter] = useState<'pending' | 'verified' | 'rejected' | 'all'>(
    'pending'
  );
  const [verifSearch, setVerifSearch] = useState('');
  const [selectedProId, setSelectedProId] = useState<string | null>(null);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [inlineScanUrl, setInlineScanUrl] = useState<string | null>(null);
  const [inlineScanLoading, setInlineScanLoading] = useState(false);
  const [inlineScanError, setInlineScanError] = useState<string | null>(null);
  const [decisionReason, setDecisionReason] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState<'verified' | 'rejected' | null>(null);

  const inlineBlobRef = useRef<string | null>(null);
  const modalBlobRef = useRef<string | null>(null);

  const handlePreviewScan = async (docItem: ProDocument) => {
    if (!docItem.docUrl || !auth.currentUser || !adminSessionToken) return;
    try {
      const token = await auth.currentUser.getIdToken();
      const resp = await fetch(docItem.docUrl, {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Admin-Session': adminSessionToken,
        },
      });
      if (!resp.ok) {
        setFeedback('Impossible de charger le scan de cette pièce.');
        return;
      }
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      if (modalBlobRef.current) {
        URL.revokeObjectURL(modalBlobRef.current);
      }
      modalBlobRef.current = objUrl;
      setScanPreview({
        title: `${docItem.docTitle}${docItem.docReference ? ` (${docItem.docReference})` : ''}`,
        url: objUrl,
      });
    } catch {
      setFeedback('Erreur lors du chargement sécurisé du document.');
    }
  };

  const hasCreatorAccess = Boolean(
    adminSessionToken && adminUser.isAdmin && isCreatorAdmin(adminUser)
  );

  const loadData = async () => {
    if (!isCreatorAdmin(adminUser)) return;
    setLoading(true);
    try {
      const data = await fetchAdminDashboardData();
      setUsersList(data.users);
      setBookings(data.bookings);
      setPayments(data.payments);
      setReports(data.reports);
      setProDocs(data.proDocs);
      setLogs(data.logs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hasCreatorAccess) {
      loadData();
    } else {
      setLoading(false);
    }
  }, [hasCreatorAccess]);

  useEffect(() => {
    return () => {
      if (inlineBlobRef.current) {
        URL.revokeObjectURL(inlineBlobRef.current);
        inlineBlobRef.current = null;
      }
      if (modalBlobRef.current) {
        URL.revokeObjectURL(modalBlobRef.current);
        modalBlobRef.current = null;
      }
    };
  }, []);

  const pendingProsCount = useMemo(
    () => professionals.filter((p) => p.verificationStatus === 'pending').length,
    [professionals]
  );
  const verifiedProsCount = useMemo(
    () => professionals.filter((p) => p.verificationStatus === 'verified').length,
    [professionals]
  );
  const rejectedProsCount = useMemo(
    () => professionals.filter((p) => p.verificationStatus === 'rejected').length,
    [professionals]
  );

  const filteredVerificationPros = useMemo(() => {
    const q = verifSearch.trim().toLowerCase();
    const list = professionals.filter((p) => {
      if (verifFilter !== 'all' && p.verificationStatus !== verifFilter) {
        return false;
      }
      if (!q) return true;
      const owner = usersList.find((u) => u.uid === p.ownerId);
      const ownerDocs = proDocs.filter((d) => d.proOwnerId === p.ownerId);
      const docMatch = ownerDocs.some(
        (d) =>
          d.docType.toLowerCase().includes(q) ||
          (d.docReference || '').toLowerCase().includes(q)
      );
      return (
        p.businessName.toLowerCase().includes(q) ||
        p.commune.toLowerCase().includes(q) ||
        (owner?.displayName || '').toLowerCase().includes(q) ||
        (owner?.email || '').toLowerCase().includes(q) ||
        (owner?.identityDocReference || '').toLowerCase().includes(q) ||
        docMatch
      );
    });
    const orderRank: Record<ProfessionalProfile['verificationStatus'], number> = {
      pending: 0,
      rejected: 1,
      verified: 2,
    };
    return [...list].sort(
      (a, b) => orderRank[a.verificationStatus] - orderRank[b.verificationStatus]
    );
  }, [professionals, usersList, proDocs, verifFilter, verifSearch]);

  useEffect(() => {
    if (tab !== 'verification') return;
    if (filteredVerificationPros.length === 0) {
      if (selectedProId !== null) setSelectedProId(null);
      return;
    }
    const exists = filteredVerificationPros.some((p) => p.id === selectedProId);
    if (!exists) {
      setSelectedProId(filteredVerificationPros[0].id);
    }
  }, [tab, filteredVerificationPros, selectedProId]);

  const selectedPro = useMemo(
    () => filteredVerificationPros.find((p) => p.id === selectedProId) || null,
    [filteredVerificationPros, selectedProId]
  );

  const selectedOwnerUser = useMemo(
    () => (selectedPro ? usersList.find((u) => u.uid === selectedPro.ownerId) || null : null),
    [selectedPro, usersList]
  );

  const selectedOwnerDocs = useMemo(() => {
    if (!selectedPro) return [];
    const docs = proDocs.filter((d) => d.proOwnerId === selectedPro.ownerId);
    return [...docs].sort((a, b) => {
      const aPrimary = a.id === selectedPro.ownerId || IDENTITY_DOC_TYPES.includes(a.docType) ? 0 : 1;
      const bPrimary = b.id === selectedPro.ownerId || IDENTITY_DOC_TYPES.includes(b.docType) ? 0 : 1;
      return aPrimary - bPrimary;
    });
  }, [selectedPro, proDocs]);

  useEffect(() => {
    if (selectedOwnerDocs.length === 0) {
      if (selectedDocId !== null) setSelectedDocId(null);
      return;
    }
    if (!selectedOwnerDocs.some((d) => d.id === selectedDocId)) {
      setSelectedDocId(selectedOwnerDocs[0].id);
    }
  }, [selectedOwnerDocs, selectedDocId]);

  const activeInspectionDoc = useMemo(
    () => selectedOwnerDocs.find((d) => d.id === selectedDocId) || selectedOwnerDocs[0] || null,
    [selectedOwnerDocs, selectedDocId]
  );

  useEffect(() => {
    let cancelled = false;

    const clearBlob = () => {
      if (inlineBlobRef.current) {
        URL.revokeObjectURL(inlineBlobRef.current);
        inlineBlobRef.current = null;
      }
    };

    if (tab !== 'verification' || !activeInspectionDoc?.docUrl || !auth.currentUser) {
      clearBlob();
      setInlineScanUrl(null);
      setInlineScanError(null);
      setInlineScanLoading(false);
      return;
    }

    const loadInlineScan = async () => {
      setInlineScanLoading(true);
      setInlineScanError(null);
      clearBlob();
      setInlineScanUrl(null);
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) {
          if (!cancelled) setInlineScanError('Session administrateur expirée.');
          return;
        }
        const resp = await fetch(activeInspectionDoc.docUrl!, {
          headers: {
            Authorization: `Bearer ${token}`,
            'X-Admin-Session': adminSessionToken,
          },
        });
        if (!resp.ok) {
          if (!cancelled) {
            setInlineScanError(
              resp.status === 404
                ? 'Fichier scan introuvable sur le serveur.'
                : 'Accès refusé lors du chargement sécurisé du scan.'
            );
          }
          return;
        }
        const blob = await resp.blob();
        const objUrl = URL.createObjectURL(blob);
        if (cancelled) {
          URL.revokeObjectURL(objUrl);
          return;
        }
        inlineBlobRef.current = objUrl;
        setInlineScanUrl(objUrl);
      } catch {
        if (!cancelled) {
          setInlineScanError('Erreur réseau lors du chargement du scan.');
        }
      } finally {
        if (!cancelled) {
          setInlineScanLoading(false);
        }
      }
    };

    loadInlineScan();

    return () => {
      cancelled = true;
    };
  }, [tab, activeInspectionDoc?.id, activeInspectionDoc?.docUrl]);

  const handleDecision = async (decision: 'verified' | 'rejected') => {
    if (!selectedPro || !isCreatorAdmin(adminUser)) return;
    setReviewSubmitting(decision);
    setFeedback(null);
    try {
      await adminReviewProfessionalApplication({
        proId: selectedPro.id,
        proOwnerId: selectedPro.ownerId,
        businessName: selectedPro.businessName,
        docIds: selectedOwnerDocs.map((d) => d.id),
        decision,
        reason: decisionReason,
      });
      setDecisionReason('');
      setFeedback(
        decision === 'verified'
          ? `Le profil « ${selectedPro.businessName} » et ses pièces d’identité ont été approuvés.`
          : `Le profil « ${selectedPro.businessName} » a été rejeté et le demandeur a été notifié.`
      );
      await loadData();
    } finally {
      setReviewSubmitting(null);
    }
  };

  if (!hasCreatorAccess) {
    return (
      <div className="p-8 rounded-3xl bg-white dark:bg-[#1A1A1A] border border-red-300 dark:border-red-500/30 shadow-sm dark:shadow-none text-center space-y-2">
        <ShieldAlert className="w-10 h-10 text-red-600 dark:text-red-400 mx-auto" />
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Accès réservé au créateur
        </h3>
        <p className="text-xs text-slate-500 dark:text-neutral-400">
          Le tableau de bord d’administration est strictement réservé au créateur de la plateforme.
          Aucun autre utilisateur ne peut y accéder.
        </p>
      </div>
    );
  }

  const totalVolumeFcfa = payments.reduce((sum, p) => sum + p.amountFcfa, 0);

  const handleSeedCatalog = async () => {
    if (!isCreatorAdmin(adminUser)) return;
    setSeeding(true);
    setFeedback(null);
    try {
      await adminSeedAbidjanCatalog(SEED_PROFESSIONALS, SEED_PRODUCTS);
      setFeedback('Catalogue initial Abidjan (5 professionnels + 4 produits) publié dans Firestore.');
      await loadData();
    } finally {
      setSeeding(false);
    }
  };

  const handleExportSql = async () => {
    if (!isCreatorAdmin(adminUser) || !auth.currentUser || !adminSessionToken) return;
    try {
      const token = await auth.currentUser.getIdToken();
      const resp = await fetch('/api/v1/export/mysql-schema', {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Admin-Session': adminSessionToken,
        },
      });
      if (!resp.ok) {
        setFeedback('Export SQL refusé : accès réservé exclusivement au créateur.');
        return;
      }
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objUrl;
      link.download = 'univers_canin_mysql_schema.sql';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objUrl);
    } catch {
      setFeedback('Impossible de télécharger le schéma SQL pour le moment.');
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastText.trim()) return;
    await Promise.all(
      usersList.slice(0, 20).map((u) =>
        createNotification({
          userId: u.uid,
          senderId: adminUser.uid,
          type: 'admin',
          title: 'Annonce Univers Canin',
          body: broadcastText.trim(),
        })
      )
    );
    setBroadcastText('');
    setFeedback('Notification envoyée aux utilisateurs inscrits.');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-3xl bg-gradient-to-br from-purple-50 via-white to-amber-50/40 dark:from-[#1E1428] dark:via-[#181818] dark:to-[#111111] border border-purple-200 dark:border-[#B100CD]/35 p-5 md:p-6 shadow-sm dark:shadow-none">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-purple-700 dark:text-[#E879F9]">
              Administration Univers Canin
            </span>
            <h2 className="text-xl font-bold font-display text-slate-900 dark:text-white mt-0.5">
              Console de pilotage & Modération
            </h2>
            <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
              Accès exclusif créateur · {ADMIN_EMAIL}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleSeedCatalog}
              disabled={seeding}
              className="px-4 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#B8860B] text-[#0D0D0D] text-xs font-semibold flex items-center gap-1.5 min-h-[42px] shadow-sm"
            >
              <Database className="w-4 h-4" />
              {seeding ? 'Initialisation...' : 'Initialiser le catalogue Abidjan'}
            </button>
            <button
              type="button"
              onClick={handleExportSql}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 dark:bg-[#232323] dark:hover:bg-[#2E2E2E] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-white text-xs font-semibold flex items-center gap-1.5 min-h-[42px]"
            >
              <Download className="w-4 h-4 text-[#9A6F09] dark:text-[#D4AF37]" />
              Export SQL MySQL (33 tables)
            </button>
            <button
              onClick={loadData}
              className="p-2.5 rounded-xl bg-white hover:bg-slate-50 dark:bg-[#232323] dark:hover:bg-[#2E2E2E] border border-slate-200 dark:border-transparent text-slate-700 dark:text-neutral-200 min-h-[42px]"
              aria-label="Actualiser"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onExitAdmin}
              className="px-3.5 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-500/20 dark:hover:bg-red-500/30 border border-red-200 dark:border-red-500/40 text-red-700 dark:text-red-200 text-xs font-semibold flex items-center gap-1.5 min-h-[42px]"
            >
              <LogOut className="w-4 h-4" />
              Quitter & déconnecter
            </button>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3 mt-5">
          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#111111]/85 border border-slate-200 dark:border-white/10">
            <div className="text-[11px] text-slate-500 dark:text-neutral-400">Utilisateurs</div>
            <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
              {usersList.length}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#111111]/85 border border-slate-200 dark:border-white/10">
            <div className="text-[11px] text-slate-500 dark:text-neutral-400">Professionnels</div>
            <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
              {professionals.length}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setVerifFilter('pending');
              setTab('verification');
            }}
            className="p-3.5 rounded-2xl bg-amber-50 dark:bg-[#111111]/85 border border-amber-300 dark:border-amber-500/35 hover:border-amber-500 dark:hover:border-amber-400/60 text-left transition-colors"
          >
            <div className="text-[11px] text-amber-800 dark:text-amber-300 flex items-center justify-between gap-1">
              <span>Profils à vérifier</span>
              <IdCard className="w-3.5 h-3.5" />
            </div>
            <div className="text-xl font-bold text-amber-700 dark:text-amber-400 tabular-nums mt-1">
              {pendingProsCount}
            </div>
          </button>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#111111]/85 border border-slate-200 dark:border-white/10">
            <div className="text-[11px] text-slate-500 dark:text-neutral-400">Réservations</div>
            <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
              {bookings.length}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#111111]/85 border border-slate-200 dark:border-white/10">
            <div className="text-[11px] text-slate-500 dark:text-neutral-400">Signalements</div>
            <div className="text-xl font-bold text-amber-700 dark:text-amber-400 tabular-nums mt-1">
              {reports.filter((r) => r.status === 'open').length}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#111111]/85 border border-slate-200 dark:border-white/10">
            <div className="text-[11px] text-slate-500 dark:text-neutral-400">Avis publiés</div>
            <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
              {reviews.length}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#111111]/85 border border-slate-200 dark:border-white/10">
            <div className="text-[11px] text-slate-500 dark:text-neutral-400">Volume Sandbox</div>
            <div className="text-base font-bold text-[#9A6F09] dark:text-[#D4AF37] tabular-nums mt-1 truncate">
              {formatFcfa(totalVolumeFcfa)}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 mt-5">
          {[
            { id: 'overview', label: 'Vue générale', badge: 0 },
            { id: 'verification', label: 'Vérification de Profils', badge: pendingProsCount },
            { id: 'users', label: 'Utilisateurs', badge: 0 },
            { id: 'pros', label: 'Pros & Documents', badge: 0 },
            { id: 'reports', label: 'Modération & Avis', badge: 0 },
            { id: 'payments', label: 'Réservations & Paiements', badge: 0 },
            { id: 'logs', label: 'Journal d’audit', badge: 0 },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold min-h-[38px] flex items-center gap-2 ${
                tab === t.id
                  ? 'bg-[#7600BC] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-transparent dark:bg-[#232323] dark:text-neutral-300 dark:hover:bg-[#2E2E2E]'
              }`}
            >
              <span>{t.label}</span>
              {t.badge > 0 && (
                <span className="px-1.5 py-0.5 rounded-md bg-amber-400 text-[#0D0D0D] text-[10px] font-bold tabular-nums leading-none">
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 text-xs text-emerald-800 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form
            onSubmit={handleBroadcast}
            className="p-5 rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none space-y-3"
          >
            <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
              <Send className="w-4 h-4 text-[#9A6F09] dark:text-[#D4AF37]" />
              Envoyer une notification plateforme
            </h3>
            <textarea
              rows={3}
              required
              value={broadcastText}
              onChange={(e) => setBroadcastText(e.target.value)}
              placeholder="Message officiel envoyé aux membres Univers Canin..."
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-[#232323] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[#7600BC] hover:bg-[#9300E8] text-white text-xs font-semibold"
            >
              Diffuser la notification
            </button>
          </form>

          <div className="p-5 rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none space-y-3">
            <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#9A6F09] dark:text-[#D4AF37]" />
              Répartition des comptes
            </h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {(['client', 'trainer', 'vet', 'shop'] as const).map((role) => (
                <div
                  key={role}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-white/10 flex items-center justify-between"
                >
                  <span className="capitalize text-slate-600 dark:text-neutral-300">
                    {role === 'trainer'
                      ? 'Dresseurs'
                      : role === 'vet'
                        ? 'Vétérinaires'
                        : role === 'shop'
                          ? 'Boutiques'
                          : 'Clients'}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                    {usersList.filter((u) => u.role === role).length}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none overflow-hidden">
          <div className="divide-y divide-slate-200 dark:divide-white/5">
            {usersList.map((u) => (
              <div
                key={u.uid}
                className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">{u.displayName}</div>
                  <div className="text-slate-500 dark:text-neutral-400">
                    {u.email} · Rôle :{' '}
                    <span className="text-[#9A6F09] dark:text-[#D4AF37] capitalize">{u.role}</span>{' '}
                    · Statut : <span className="capitalize">{u.status}</span>
                  </div>
                </div>
                {u.email !== adminUser.email && (
                  <div className="flex items-center gap-2">
                    {u.status !== 'active' && (
                      <button
                        onClick={async () => {
                          await adminSetUserStatus(u.uid, 'active');
                          await loadData();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 font-semibold"
                      >
                        Réactiver
                      </button>
                    )}
                    {u.status === 'active' && (
                      <button
                        onClick={async () => {
                          await adminSetUserStatus(u.uid, 'suspended');
                          await loadData();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 font-semibold"
                      >
                        Suspendre
                      </button>
                    )}
                    {u.status !== 'banned' && (
                      <button
                        onClick={async () => {
                          await adminSetUserStatus(u.uid, 'banned');
                          await loadData();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-red-50 text-red-700 dark:bg-red-500/20 dark:text-red-300 font-semibold flex items-center gap-1"
                      >
                        <Ban className="w-3 h-3" /> Bannir
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'verification' && (
        <div className="space-y-4">
          {/* Header & Filters */}
          <div className="rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#9A6F09] dark:text-[#D4AF37]" />
                Vérification de Profils professionnels
              </h3>
              <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                Contrôlez la pièce justificative (CNI, Passeport, Extrait de naissance ou RCCM) et
                son QR code avant d’approuver ou rejeter chaque compte professionnel.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'pending', label: `En attente (${pendingProsCount})` },
                { id: 'verified', label: `Approuvés (${verifiedProsCount})` },
                { id: 'rejected', label: `Rejetés (${rejectedProsCount})` },
                { id: 'all', label: `Tous (${professionals.length})` },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setVerifFilter(f.id as typeof verifFilter)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold tabular-nums transition-colors ${
                    verifFilter === f.id
                      ? 'bg-[#D4AF37] text-[#0D0D0D]'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-[#232323] dark:text-neutral-300 dark:hover:bg-[#2E2E2E]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Search bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 dark:text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={verifSearch}
              onChange={(e) => setVerifSearch(e.target.value)}
              placeholder="Filtrer par enseigne, commune, nom, e-mail ou numéro de pièce..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-[#D4AF37]/60"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left queue */}
            <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none p-3 space-y-2 max-h-[680px] overflow-y-auto">
              {filteredVerificationPros.length === 0 ? (
                <div className="py-12 px-4 text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 dark:text-emerald-400/70 mx-auto" />
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    {verifFilter === 'pending'
                      ? 'Aucun nouveau profil professionnel en attente'
                      : 'Aucun profil trouvé pour ce filtre'}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-neutral-500">
                    Les nouvelles inscriptions professionnelles avec scan d’identité apparaîtront ici
                    dès leur soumission.
                  </p>
                </div>
              ) : (
                filteredVerificationPros.map((pro) => {
                  const owner = usersList.find((u) => u.uid === pro.ownerId);
                  const ownerDocs = proDocs.filter((d) => d.proOwnerId === pro.ownerId);
                  const primaryDoc =
                    ownerDocs.find(
                      (d) => d.id === pro.ownerId || IDENTITY_DOC_TYPES.includes(d.docType)
                    ) || ownerDocs[0];
                  const isSelected = selectedPro?.id === pro.id;

                  return (
                    <button
                      key={pro.id}
                      type="button"
                      onClick={() => {
                        setSelectedProId(pro.id);
                        setDecisionReason('');
                      }}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all space-y-2 ${
                        isSelected
                          ? 'bg-purple-50 dark:bg-[#251A2E] border-purple-400 dark:border-[#B100CD]/60 shadow-sm dark:shadow-lg dark:shadow-[#7600BC]/10'
                          : 'bg-slate-50 dark:bg-[#141414] border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {pro.businessName}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-neutral-400 truncate mt-0.5">
                            {categoryLabel(pro.category)} · {pro.commune} ·{' '}
                            <span className="tabular-nums font-medium text-[#9A6F09] dark:text-[#D4AF37]">
                              {formatFcfa(pro.basePriceFcfa)}
                            </span>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-semibold flex items-center gap-1 ${
                            pro.verificationStatus === 'pending'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                              : pro.verificationStatus === 'verified'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                                : 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300'
                          }`}
                        >
                          {pro.verificationStatus === 'pending' ? (
                            <>
                              <Clock className="w-3 h-3" /> En attente
                            </>
                          ) : pro.verificationStatus === 'verified' ? (
                            <>
                              <Check className="w-3 h-3" /> Approuvé
                            </>
                          ) : (
                            <>
                              <X className="w-3 h-3" /> Rejeté
                            </>
                          )}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1 border-t border-slate-200 dark:border-white/5">
                        <span className="text-slate-600 dark:text-neutral-300 truncate">
                          {owner?.displayName || 'Titulaire non renseigné'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-medium ${
                            primaryDoc?.docUrl
                              ? 'bg-amber-100 text-[#785300] dark:bg-[#D4AF37]/15 dark:text-[#D4AF37]'
                              : 'bg-slate-200 text-slate-600 dark:bg-white/5 dark:text-neutral-400'
                          }`}
                        >
                          {primaryDoc?.docType || owner?.identityDocKind || 'Sans pièce'}
                          {primaryDoc?.docUrl ? ' · Scan joint' : ' · Aucun scan'}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Right inspection pane */}
            <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none p-5 space-y-5">
              {!selectedPro ? (
                <div className="py-16 text-center space-y-2">
                  <IdCard className="w-10 h-10 text-slate-400 dark:text-neutral-600 mx-auto" />
                  <p className="text-xs text-slate-500 dark:text-neutral-400">
                    Sélectionnez un dossier dans la liste pour inspecter la pièce d’identité
                    soumise et prendre une décision.
                  </p>
                </div>
              ) : (
                <>
                  {/* Pro + Owner Summary */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-white/10">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-base font-bold font-display text-slate-900 dark:text-white">
                          {selectedPro.businessName}
                        </h4>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-[11px] font-semibold text-slate-700 dark:text-neutral-200">
                          {categoryLabel(selectedPro.category)}
                        </span>
                      </div>
                      {selectedPro.tagline && (
                        <p className="text-xs text-slate-600 dark:text-neutral-300">
                          {selectedPro.tagline}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-neutral-400 pt-1">
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#9A6F09] dark:text-[#D4AF37]" />
                          {selectedPro.commune}, {selectedPro.city}
                        </span>
                        {(selectedPro.phone || selectedOwnerUser?.phone) && (
                          <span className="flex items-center gap-1 tabular-nums">
                            <Phone className="w-3.5 h-3.5 text-[#9A6F09] dark:text-[#D4AF37]" />
                            {selectedPro.phone || selectedOwnerUser?.phone}
                          </span>
                        )}
                        {selectedOwnerUser?.email && (
                          <span className="flex items-center gap-1">
                            <Mail className="w-3.5 h-3.5 text-[#9A6F09] dark:text-[#D4AF37]" />
                            {selectedOwnerUser.email}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-left sm:text-right shrink-0">
                      <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                        Tarif de base
                      </div>
                      <div className="text-sm font-bold text-[#9A6F09] dark:text-[#D4AF37] tabular-nums">
                        {formatFcfa(selectedPro.basePriceFcfa)}
                      </div>
                    </div>
                  </div>

                  {/* Applicant Description & Identity Reference */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-white/10 space-y-1">
                      <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                        Titulaire du compte
                      </div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {selectedOwnerUser?.displayName || selectedPro.ownerId}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                        Statut utilisateur :{' '}
                        <span className="text-slate-800 dark:text-neutral-200 capitalize">
                          {selectedOwnerUser?.status || 'active'}
                        </span>
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-white/10 space-y-1">
                      <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                        Pièce déclarée
                      </div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {activeInspectionDoc?.docType ||
                          selectedOwnerUser?.identityDocKind ||
                          'Non précisée'}
                      </div>
                      <div className="text-[11px] text-[#9A6F09] dark:text-[#D4AF37] font-mono">
                        Réf :{' '}
                        {activeInspectionDoc?.docReference ||
                          selectedOwnerUser?.identityDocReference ||
                          '—'}
                      </div>
                    </div>
                  </div>

                  {selectedPro.description && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-white/10 text-xs text-slate-700 dark:text-neutral-300 leading-relaxed">
                      {selectedPro.description}
                    </div>
                  )}

                  {/* Submitted Scans Viewer */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <IdCard className="w-4 h-4 text-[#9A6F09] dark:text-[#D4AF37]" />
                        Scan de la pièce d’identité soumise ({selectedOwnerDocs.length})
                      </div>
                      {activeInspectionDoc?.docUrl && inlineScanUrl && (
                        <button
                          type="button"
                          onClick={() => handlePreviewScan(activeInspectionDoc)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2E2E2E] text-xs font-semibold text-[#9A6F09] dark:text-[#D4AF37] flex items-center gap-1.5"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                          Agrandir
                        </button>
                      )}
                    </div>

                    {selectedOwnerDocs.length > 1 && (
                      <div className="flex flex-wrap gap-2">
                        {selectedOwnerDocs.map((docItem) => (
                          <button
                            key={docItem.id}
                            type="button"
                            onClick={() => setSelectedDocId(docItem.id)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${
                              activeInspectionDoc?.id === docItem.id
                                ? 'bg-amber-50 dark:bg-[#D4AF37]/20 border-[#D4AF37] text-[#785300] dark:text-[#D4AF37]'
                                : 'bg-slate-50 dark:bg-[#141414] border-slate-200 dark:border-white/10 text-slate-700 dark:text-neutral-300 hover:border-slate-300 dark:hover:border-white/25'
                            }`}
                          >
                            {docItem.docType}
                            {docItem.docReference ? ` · ${docItem.docReference}` : ''}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="rounded-2xl bg-slate-100 dark:bg-[#0D0D0D] border border-slate-200 dark:border-white/10 overflow-hidden min-h-[240px] flex items-center justify-center p-3">
                      {!activeInspectionDoc ? (
                        <div className="text-center space-y-1.5 py-8">
                          <ShieldAlert className="w-8 h-8 text-amber-500 dark:text-amber-400/70 mx-auto" />
                          <div className="text-xs font-semibold text-slate-800 dark:text-neutral-200">
                            Aucune pièce d’identité rattachée à ce profil
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-neutral-500">
                            Ce profil a probablement été créé avant l’obligation de scan ou via le
                            catalogue initial.
                          </p>
                        </div>
                      ) : !activeInspectionDoc.docUrl ? (
                        <div className="text-center space-y-1.5 py-8">
                          <FileCheck className="w-8 h-8 text-slate-400 dark:text-neutral-500 mx-auto" />
                          <div className="text-xs font-semibold text-slate-800 dark:text-neutral-200">
                            {activeInspectionDoc.docTitle}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-neutral-500">
                            Référence enregistrée sans image de scan associée.
                          </p>
                        </div>
                      ) : inlineScanLoading ? (
                        <div className="flex flex-col items-center gap-2 py-10 text-slate-500 dark:text-neutral-400">
                          <Loader2 className="w-6 h-6 animate-spin text-[#9A6F09] dark:text-[#D4AF37]" />
                          <span className="text-xs">Déchiffrement & chargement du scan...</span>
                        </div>
                      ) : inlineScanError ? (
                        <div className="text-center space-y-1.5 py-8">
                          <AlertTriangle className="w-7 h-7 text-red-500 dark:text-red-400 mx-auto" />
                          <div className="text-xs font-semibold text-red-700 dark:text-red-300">
                            {inlineScanError}
                          </div>
                        </div>
                      ) : inlineScanUrl ? (
                        <img
                          src={inlineScanUrl}
                          alt={activeInspectionDoc.docTitle}
                          className="w-full max-h-[360px] object-contain rounded-xl bg-white dark:bg-black"
                        />
                      ) : null}
                    </div>

                    {activeInspectionDoc && (activeInspectionDoc.qrPayload || activeInspectionDoc.qrHash) && (
                      <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 space-y-2 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                            <QrCode className="w-4 h-4 shrink-0" />
                            Vérification QR Code jointe
                          </span>
                          {activeInspectionDoc.qrHash && (
                            <span className="font-mono text-[10px] tabular-nums text-emerald-700 dark:text-emerald-300">
                              SHA-256 : {activeInspectionDoc.qrHash.slice(0, 20)}…
                            </span>
                          )}
                        </div>
                        {activeInspectionDoc.qrPayload && (
                          <div className="font-mono text-[11px] text-slate-800 dark:text-neutral-200 bg-white dark:bg-black/40 p-2.5 rounded-lg border border-emerald-200/80 dark:border-white/10 break-all">
                            {activeInspectionDoc.qrPayload}
                          </div>
                        )}
                        {activeInspectionDoc.qrScannedAt && (
                          <div className="text-[11px] text-slate-600 dark:text-neutral-400 tabular-nums">
                            Scanné le{' '}
                            {new Date(activeInspectionDoc.qrScannedAt).toLocaleString('fr-FR')}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Manual Approval / Rejection Controls */}
                  <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-3">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-semibold text-slate-700 dark:text-neutral-300 block">
                        Observation / Motif de décision (transmis dans la notification en cas de
                        rejet)
                      </label>
                      <input
                        type="text"
                        value={decisionReason}
                        onChange={(e) => setDecisionReason(e.target.value)}
                        placeholder="Ex : Document flou, numéro CNI illisible, ou pièce conforme..."
                        maxLength={220}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-[#D4AF37]/60"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={reviewSubmitting !== null}
                        onClick={() => handleDecision('verified')}
                        className="flex-1 min-w-[180px] py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#0D0D0D] text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                      >
                        {reviewSubmitting === 'verified' ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4" />
                        )}
                        Approuver ce profil
                      </button>

                      <button
                        type="button"
                        disabled={reviewSubmitting !== null}
                        onClick={() => handleDecision('rejected')}
                        className="flex-1 min-w-[180px] py-3 px-4 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-500/20 dark:hover:bg-red-500/30 border border-red-200 dark:border-red-500/40 disabled:opacity-50 text-red-700 dark:text-red-200 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                      >
                        {reviewSubmitting === 'rejected' ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <XCircle className="w-4 h-4" />
                        )}
                        Rejeter ce profil
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'pros' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Vérification des professionnels
            </h3>
            {professionals.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">{p.businessName}</div>
                  <div className="text-slate-500 dark:text-neutral-400">
                    {p.category} · {p.commune} · Statut : {p.verificationStatus}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={async () => {
                      await adminVerifyProfessional(p.id, 'verified');
                      await loadData();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 font-semibold flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Valider
                  </button>
                  <button
                    onClick={async () => {
                      await adminVerifyProfessional(p.id, 'rejected');
                      await loadData();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 dark:bg-red-500/20 dark:text-red-300 font-semibold flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" /> Refuser
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-[#9A6F09] dark:text-[#D4AF37]" />
              Justificatifs déposés ({proDocs.length})
            </h3>
            {proDocs.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-neutral-500">Aucun document déposé.</p>
            ) : (
              proDocs.map((d) => (
                <div
                  key={d.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">{d.docTitle}</div>
                    <div className="text-slate-500 dark:text-neutral-400">
                      {d.docType}
                      {d.docReference ? ` · Réf: ${d.docReference}` : ''} · {d.status}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {d.docUrl && (
                      <button
                        type="button"
                        onClick={() => handlePreviewScan(d)}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-50 text-[#785300] dark:bg-[#D4AF37]/15 dark:text-[#D4AF37] flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" /> Scan
                      </button>
                    )}
                    <button
                      onClick={async () => {
                        await adminVerifyDocument(d.id, 'approved');
                        await loadData();
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                    >
                      Approuver
                    </button>
                    <button
                      onClick={async () => {
                        await adminVerifyDocument(d.id, 'rejected');
                        await loadData();
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 dark:bg-red-500/20 dark:text-red-300"
                    >
                      Rejeter
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {scanPreview && (
        <div className="fixed inset-0 z-[80] bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#1A1A1A] border border-amber-200 dark:border-[#D4AF37]/30 p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {scanPreview.title}
              </div>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(scanPreview.url);
                  modalBlobRef.current = null;
                  setScanPreview(null);
                }}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] text-slate-700 dark:text-neutral-300 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={scanPreview.url}
              alt={scanPreview.title}
              className="w-full max-h-[75vh] object-contain rounded-xl bg-slate-50 dark:bg-black border border-slate-200 dark:border-white/10"
            />
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              Signalements ({reports.length})
            </h3>
            {reports.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-neutral-500">Aucun signalement ouvert.</p>
            ) : (
              reports.map((r) => (
                <div
                  key={r.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-white/10 space-y-2 text-xs"
                >
                  <div className="flex justify-between">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      Cible : {r.targetId}
                    </span>
                    <span className="capitalize text-amber-700 dark:text-amber-400">{r.status}</span>
                  </div>
                  <p className="text-slate-600 dark:text-neutral-300">{r.reason}</p>
                  {r.status === 'open' && (
                    <div className="flex gap-2">
                      <button
                        onClick={async () => {
                          await adminResolveReport(r.id, 'resolved');
                          await loadData();
                        }}
                        className="px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                      >
                        Résoudre
                      </button>
                      <button
                        onClick={async () => {
                          await adminResolveReport(r.id, 'dismissed');
                          await loadData();
                        }}
                        className="px-3 py-1 rounded-lg bg-slate-200 text-slate-700 dark:bg-[#232323] dark:text-neutral-300"
                      >
                        Classer sans suite
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Modération des avis ({reviews.length})
            </h3>
            {reviews.slice(0, 15).map((rev) => (
              <div
                key={rev.id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-white/10 flex items-start justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {rev.authorName} → {rev.proName} ({rev.rating}/5)
                  </div>
                  <p className="text-slate-500 dark:text-neutral-400 mt-0.5">{rev.comment}</p>
                </div>
                <button
                  onClick={() => deleteReview(rev.id)}
                  className="p-1.5 rounded-lg bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300"
                  title="Supprimer cet avis"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'payments' && (
        <div className="rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Transactions Sandbox récentes ({payments.length})
          </h3>
          {payments.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-neutral-500">
              Aucune transaction enregistrée.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-white/5">
              {payments.map((tx) => (
                <div key={tx.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{tx.label}</div>
                    <div className="text-slate-500 dark:text-neutral-400">
                      Réf : <span className="font-mono">{tx.reference}</span> · {tx.method} ·{' '}
                      {tx.maskedAccount}
                    </div>
                  </div>
                  <div className="font-bold text-[#9A6F09] dark:text-[#D4AF37] tabular-nums">
                    {formatFcfa(tx.amountFcfa)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'logs' && (
        <div className="rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none p-4 space-y-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Journal d’audit administrateur
          </h3>
          {logs.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-neutral-500">
              Aucune action journalisée pour l’instant.
            </p>
          ) : (
            logs.map((l) => (
              <div
                key={l.id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-white/10 flex flex-wrap justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-mono text-purple-700 dark:text-[#E879F9]">{l.action}</span>{' '}
                  — <span className="text-slate-700 dark:text-neutral-200">{l.details}</span>
                </div>
                <span className="text-slate-500 dark:text-neutral-500 tabular-nums">
                  {l.createdAt || ''}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
