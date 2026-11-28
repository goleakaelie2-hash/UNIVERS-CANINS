import React, { useEffect, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Calendar,
  Check,
  Clock,
  FileCheck,
  Plus,
  ThumbsDown,
  ThumbsUp,
  UserPlus,
  X,
} from 'lucide-react';
import {
  Booking,
  ProDocument,
  ProfessionalProfile,
  TrainerConductRecord,
  UserAccount,
} from '../types';
import { ABIDJAN_COMMUNES, formatFcfa, GENERATED_IMAGES } from '../data/abidjanSeed';
import {
  createNotification,
  saveTrainerConduct,
  submitProDocument,
  subscribeProDocuments,
  subscribeTrainerConduct,
  updateBookingStatus,
  upsertProfessionalProfile,
} from '../lib/firestoreService';

interface TrainerSpaceProps {
  user: UserAccount;
  myProfile: ProfessionalProfile | null;
  bookings: Booking[];
  onNotifyWs?: (targetUid: string, title: string, body: string) => void;
}

export const TrainerSpace: React.FC<TrainerSpaceProps> = ({
  user,
  myProfile,
  bookings,
  onNotifyWs,
}) => {
  const [tab, setTab] = useState<'dashboard' | 'conduct' | 'bookings' | 'profile'>('dashboard');
  const [conducts, setConducts] = useState<TrainerConductRecord[]>([]);
  const [docsList, setDocsList] = useState<ProDocument[]>([]);
  const [showAddConduct, setShowAddConduct] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newDogName, setNewDogName] = useState('');
  const [newDogBreed, setNewDogBreed] = useState('');
  const [newNotes, setNewNotes] = useState('');

  const [proposeTargetId, setProposeTargetId] = useState<string | null>(null);
  const [proposedSlotText, setProposedSlotText] = useState('');

  // Profile editor state
  const [businessName, setBusinessName] = useState(
    myProfile?.businessName || user.displayName || 'Dresseur Univers Canin'
  );
  const [commune, setCommune] = useState(myProfile?.commune || user.commune || 'Cocody');
  const [basePrice, setBasePrice] = useState(String(myProfile?.basePriceFcfa || 10000));
  const [description, setDescription] = useState(myProfile?.description || '');
  const [docTitle, setDocTitle] = useState('');
  const [docRef, setDocRef] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const u1 = subscribeTrainerConduct(user.uid, setConducts);
    const u2 = subscribeProDocuments(user.uid, setDocsList);
    return () => {
      u1();
      u2();
    };
  }, [user.uid]);

  const totalPos = conducts.reduce((acc, c) => acc + c.positiveCount, 0);
  const totalNeg = conducts.reduce((acc, c) => acc + c.negativeCount, 0);

  const handleAdjustConduct = async (record: TrainerConductRecord, deltaPos: number, deltaNeg: number) => {
    await saveTrainerConduct({
      id: record.id,
      trainerId: user.uid,
      clientId: record.clientId,
      clientName: record.clientName,
      dogName: record.dogName,
      dogBreed: record.dogBreed,
      positiveCount: Math.max(0, record.positiveCount + deltaPos),
      negativeCount: Math.max(0, record.negativeCount + deltaNeg),
      notes: record.notes,
      lastSessionDate: new Date().toISOString().slice(0, 10),
    });
  };

  const handleCreateConduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClientName.trim() || !newDogName.trim()) return;
    await saveTrainerConduct({
      trainerId: user.uid,
      clientId: user.uid,
      clientName: newClientName.trim(),
      dogName: newDogName.trim(),
      dogBreed: newDogBreed.trim() || 'Chien de compagnie',
      positiveCount: 1,
      negativeCount: 0,
      notes: newNotes.trim() || 'Première évaluation comportementale positive.',
      lastSessionDate: new Date().toISOString().slice(0, 10),
    });
    setNewClientName('');
    setNewDogName('');
    setNewDogBreed('');
    setNewNotes('');
    setShowAddConduct(false);
  };

  const handleBookingAction = async (
    booking: Booking,
    status: 'accepted' | 'refused' | 'completed',
    proposedSlot?: string
  ) => {
    await updateBookingStatus(booking, status, proposedSlot);
    const title =
      status === 'accepted'
        ? 'Séance de dressage confirmée'
        : status === 'refused'
          ? 'Séance de dressage refusée'
          : 'Séance terminée';
    const body = proposedSlot
      ? `${businessName} propose un autre créneau : ${proposedSlot}.`
      : `Statut de votre réservation (${booking.dateStr} ${booking.timeSlot}) : ${title}.`;
    await createNotification({
      userId: booking.clientId,
      senderId: user.uid,
      type: 'booking',
      title,
      body,
    });
    onNotifyWs?.(booking.clientId, title, body);
    setProposeTargetId(null);
    setProposedSlotText('');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const commObj = ABIDJAN_COMMUNES.find((c) => c.name === commune) || ABIDJAN_COMMUNES[0];
    await upsertProfessionalProfile(myProfile?.id || `pro_${user.uid}`, {
      ownerId: user.uid,
      category: 'trainer',
      vetSubType: 'none',
      businessName: businessName.trim(),
      tagline: 'Dresseur professionnel & comportementaliste',
      description:
        description.trim() ||
        'Éducation positive, socialisation et rééducation comportementale sur Abidjan.',
      commune,
      city: 'Abidjan',
      address: `${commune}, Abidjan`,
      phone: user.phone || '+225 07 00 00 00 00',
      lat: commObj.lat,
      lng: commObj.lng,
      basePriceFcfa: Number(basePrice) || 10000,
      hoursText: '08:00 - 19:00',
      isOpen24h: false,
      coverImage: myProfile?.coverImage || GENERATED_IMAGES.trainerHero,
      specialties: myProfile?.specialties || ['Éducation de base', 'Dressage avancé', 'Comportement'],
      services: myProfile?.services || [
        { title: 'Éducation de base', priceFcfa: Number(basePrice) || 10000, durationMin: 60 },
        { title: 'Dressage avancé', priceFcfa: (Number(basePrice) || 10000) + 5000, durationMin: 90 },
      ],
    });
    setFeedback('Profil dresseur mis à jour.');
  };

  const handleSubmitDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim()) return;
    await submitProDocument({
      proOwnerId: user.uid,
      docType: 'Certificat Éducateur Canin',
      docTitle: docTitle.trim(),
      docReference: docRef.trim() || undefined,
    });
    setDocTitle('');
    setDocRef('');
    setFeedback('Justificatif envoyé pour vérification.');
  };

  return (
    <div className="space-y-6">
      {/* Emerald & Luminous Green Header */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-50 via-white to-green-50/50 dark:from-[#0F2415] dark:via-[#132C1A] dark:to-[#0D1A11] border border-emerald-200 dark:border-[#4CAF50]/35 p-5 md:p-6 shadow-sm dark:shadow-none">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src={myProfile?.coverImage || GENERATED_IMAGES.trainerHero}
              alt={businessName}
              className="w-16 h-16 rounded-2xl object-cover border-2 border-[#4CAF50]"
            />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold font-display text-slate-900 dark:text-white">
                  {businessName}
                </h2>
                {myProfile?.verificationStatus === 'verified' && (
                  <BadgeCheck className="w-5 h-5 text-emerald-600 dark:text-[#4CAF50]" />
                )}
              </div>
              <p className="text-xs text-emerald-700 dark:text-[#81C784]">
                Espace Dresseur Professionnel · {commune}, Abidjan
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { id: 'dashboard', label: 'Tableau de bord' },
              { id: 'conduct', label: 'Ma conduite' },
              { id: 'bookings', label: `Demandes (${bookings.length})` },
              { id: 'profile', label: 'Profil & Docs' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id as typeof tab)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all min-h-[40px] ${
                  tab === item.id
                    ? 'bg-[#4CAF50] text-[#08150B]'
                    : 'bg-white border border-emerald-200 text-slate-700 hover:bg-emerald-50 dark:border-transparent dark:bg-[#17331E] dark:text-neutral-200 dark:hover:bg-[#1E4227]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* KPI Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#0B1A0F]/85 border border-emerald-200 dark:border-[#4CAF50]/20">
            <div className="text-xs text-slate-500 dark:text-neutral-400">Clients suivis</div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
              {conducts.length}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#0B1A0F]/85 border border-emerald-200 dark:border-[#4CAF50]/20">
            <div className="text-xs text-slate-500 dark:text-neutral-400">Séances réservées</div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
              {bookings.length}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#0B1A0F]/85 border border-emerald-200 dark:border-[#4CAF50]/20">
            <div className="text-xs text-slate-500 dark:text-neutral-400">Comportements +</div>
            <div className="text-2xl font-bold text-emerald-700 dark:text-[#4CAF50] tabular-nums mt-1">
              {totalPos}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#0B1A0F]/85 border border-emerald-200 dark:border-[#4CAF50]/20">
            <div className="text-xs text-slate-500 dark:text-neutral-400">Note moyenne</div>
            <div className="text-2xl font-bold text-[#9A6F09] dark:text-[#D4AF37] tabular-nums mt-1">
              {(myProfile?.ratingAvg || 4.8).toFixed(1)}
            </div>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-[#4CAF50]/15 border border-emerald-200 dark:border-[#4CAF50]/35 text-xs text-emerald-800 dark:text-[#A5D6A7]">
          {feedback}
        </div>
      )}

      {/* TAB: DASHBOARD */}
      {tab === 'dashboard' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-5 rounded-2xl bg-white dark:bg-[#132217] border border-emerald-200 dark:border-[#4CAF50]/25 shadow-sm dark:shadow-none space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white">
                Conduite générale
              </h3>
              <button
                onClick={() => setTab('conduct')}
                className="text-xs text-emerald-700 dark:text-[#4CAF50] font-semibold hover:underline"
              >
                Gérer la conduite
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-[#0B1A0F] border border-emerald-200 dark:border-[#4CAF50]/20 flex items-center gap-3">
                <ThumbsUp className="w-6 h-6 text-emerald-600 dark:text-[#4CAF50]" />
                <div>
                  <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {totalPos}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                    Comportements positifs
                  </div>
                </div>
              </div>
              <div className="p-4 rounded-xl bg-red-50/70 dark:bg-[#0B1A0F] border border-red-200 dark:border-red-500/20 flex items-center gap-3">
                <ThumbsDown className="w-6 h-6 text-red-600 dark:text-red-400" />
                <div>
                  <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {totalNeg}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                    Comportements négatifs
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-[#132217] border border-emerald-200 dark:border-[#4CAF50]/25 shadow-sm dark:shadow-none space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white">
                Prochaines séances
              </h3>
              <button
                onClick={() => setTab('bookings')}
                className="text-xs text-emerald-700 dark:text-[#4CAF50] font-semibold hover:underline"
              >
                Voir tout
              </button>
            </div>
            {bookings.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-neutral-400 py-4">
                Aucune demande de séance reçue pour l’instant.
              </p>
            ) : (
              <div className="space-y-2.5">
                {bookings.slice(0, 3).map((b) => (
                  <div
                    key={b.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B1A0F] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        {b.clientName || 'Client'} · {b.serviceName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-neutral-400 tabular-nums">
                        {b.dateStr} à {b.timeSlot} · {formatFcfa(b.priceFcfa)}
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-[#4CAF50] capitalize">
                      {b.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: MA CONDUITE */}
      {tab === 'conduct' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold font-display text-slate-900 dark:text-white">
              Suivi de conduite des chiens
            </h3>
            <button
              onClick={() => setShowAddConduct((v) => !v)}
              className="px-4 py-2 rounded-xl bg-[#4CAF50] hover:bg-[#43A047] text-[#08150B] font-semibold text-xs flex items-center gap-1.5 min-h-[40px]"
            >
              <UserPlus className="w-4 h-4" />
              Ajouter un élève
            </button>
          </div>

          {showAddConduct && (
            <form
              onSubmit={handleCreateConduct}
              className="p-4 rounded-2xl bg-white dark:bg-[#132217] border border-emerald-200 dark:border-[#4CAF50]/35 shadow-sm dark:shadow-none grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              <input
                type="text"
                required
                value={newClientName}
                onChange={(e) => setNewClientName(e.target.value)}
                placeholder="Nom du propriétaire (Ex. Marc Kouassi)"
                className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B1A0F] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="text"
                required
                value={newDogName}
                onChange={(e) => setNewDogName(e.target.value)}
                placeholder="Nom du chien (Ex. Max)"
                className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B1A0F] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={newDogBreed}
                onChange={(e) => setNewDogBreed(e.target.value)}
                placeholder="Race (Ex. Berger Allemand)"
                className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B1A0F] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Note de séance..."
                className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B1A0F] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
              />
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddConduct(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] text-xs text-slate-700 dark:text-neutral-300"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#4CAF50] text-[#08150B] font-semibold text-xs"
                >
                  Enregistrer la fiche
                </button>
              </div>
            </form>
          )}

          {conducts.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-[#132217] border border-emerald-200 dark:border-[#4CAF50]/20 text-center text-xs text-slate-500 dark:text-neutral-300">
              Aucun suivi enregistré. Cliquez sur « Ajouter un élève » pour noter les progrès positifs et points d’amélioration.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {conducts.map((rec) => (
                <div
                  key={rec.id}
                  className="p-4 rounded-2xl bg-white dark:bg-[#132217] border border-emerald-200 dark:border-[#4CAF50]/25 shadow-sm dark:shadow-none space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {rec.dogName}{' '}
                        <span className="text-xs font-normal text-slate-500 dark:text-neutral-400">
                          ({rec.dogBreed || 'Chien'})
                        </span>
                      </div>
                      <div className="text-xs text-emerald-700 dark:text-[#81C784]">
                        Maître : {rec.clientName}
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-neutral-400 tabular-nums">
                      {rec.lastSessionDate || 'Aujourd’hui'}
                    </span>
                  </div>

                  {rec.notes && (
                    <p className="text-xs text-slate-600 dark:text-neutral-300">{rec.notes}</p>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-white/10">
                    <div className="flex items-center gap-4 text-xs tabular-nums">
                      <span className="text-emerald-700 dark:text-[#4CAF50] font-semibold flex items-center gap-1">
                        <ThumbsUp className="w-3.5 h-3.5" />
                        {rec.positiveCount}
                      </span>
                      <span className="text-red-600 dark:text-red-400 font-semibold flex items-center gap-1">
                        <ThumbsDown className="w-3.5 h-3.5" />
                        {rec.negativeCount}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleAdjustConduct(rec, 1, 0)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-[#4CAF50]/20 dark:hover:bg-[#4CAF50]/35 text-emerald-700 dark:text-[#81C784] text-xs font-semibold flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" /> Positif
                      </button>
                      <button
                        onClick={() => handleAdjustConduct(rec, 0, 1)}
                        className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-500/15 dark:hover:bg-red-500/30 text-red-700 dark:text-red-300 text-xs font-semibold flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" /> Négatif
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: BOOKINGS */}
      {tab === 'bookings' && (
        <div className="space-y-3">
          {bookings.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-[#132217] border border-emerald-200 dark:border-[#4CAF50]/20 text-center text-xs text-slate-500 dark:text-neutral-300">
              Aucune demande de réservation pour votre profil dresseur.
            </div>
          ) : (
            bookings.map((b) => (
              <div
                key={b.id}
                className="p-4 rounded-2xl bg-white dark:bg-[#132217] border border-emerald-200 dark:border-[#4CAF50]/25 shadow-sm dark:shadow-none space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {b.clientName || 'Client'} — {b.serviceName}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-neutral-300 flex items-center gap-3 mt-1 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-[#4CAF50]" />
                        {b.dateStr}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-[#4CAF50]" />
                        {b.timeSlot}
                      </span>
                      <span className="text-[#9A6F09] dark:text-[#D4AF37] font-semibold">
                        {formatFcfa(b.priceFcfa)}
                      </span>
                    </div>
                    {b.description && (
                      <p className="text-xs text-slate-500 dark:text-neutral-400 mt-1.5">
                        Note : {b.description}
                      </p>
                    )}
                  </div>

                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-[#0B1A0F] border border-emerald-200 dark:border-[#4CAF50]/30 text-xs font-semibold text-emerald-700 dark:text-[#81C784] capitalize">
                    {b.status}
                  </span>
                </div>

                {b.status === 'pending' && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-white/10">
                    <button
                      onClick={() => handleBookingAction(b, 'accepted')}
                      className="px-3.5 py-2 rounded-xl bg-[#4CAF50] text-[#08150B] font-semibold text-xs flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" /> Accepter
                    </button>
                    <button
                      onClick={() => setProposeTargetId(proposeTargetId === b.id ? null : b.id)}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] text-slate-800 dark:text-white text-xs font-medium"
                    >
                      Proposer autre créneau
                    </button>
                    <button
                      onClick={() => handleBookingAction(b, 'refused')}
                      className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-300 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <X className="w-3.5 h-3.5" /> Refuser
                    </button>
                  </div>
                )}

                {b.status === 'accepted' && (
                  <div className="pt-2 border-t border-slate-200 dark:border-white/10">
                    <button
                      onClick={() => handleBookingAction(b, 'completed')}
                      className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-[#4CAF50]/20 border border-emerald-300 dark:border-[#4CAF50]/40 text-emerald-700 dark:text-[#81C784] text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Award className="w-3.5 h-3.5" /> Marquer la séance comme terminée
                    </button>
                  </div>
                )}

                {proposeTargetId === b.id && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={proposedSlotText}
                      onChange={(e) => setProposedSlotText(e.target.value)}
                      placeholder="Ex. Demain à 16:00"
                      className="flex-1 min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B1A0F] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                    />
                    <button
                      onClick={() => handleBookingAction(b, 'accepted', proposedSlotText)}
                      className="px-3.5 py-2 rounded-xl bg-[#4CAF50] text-[#08150B] text-xs font-semibold"
                    >
                      Confirmer
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: PROFILE & DOCS */}
      {tab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={handleSaveProfile}
            className="p-5 rounded-2xl bg-white dark:bg-[#132217] border border-emerald-200 dark:border-[#4CAF50]/25 shadow-sm dark:shadow-none space-y-4"
          >
            <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white">
              Modifier mon profil dresseur
            </h3>
            <input
              type="text"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Nom professionnel"
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1A0F] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={commune}
                onChange={(e) => setCommune(e.target.value)}
                className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B1A0F] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
              >
                {ABIDJAN_COMMUNES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={basePrice}
                onChange={(e) => setBasePrice(e.target.value)}
                placeholder="Tarif FCFA"
                className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B1A0F] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white tabular-nums"
              />
            </div>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Présentation et expérience..."
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-[#0B1A0F] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#4CAF50] text-[#08150B] font-semibold text-xs"
            >
              Enregistrer le profil
            </button>
          </form>

          <div className="p-5 rounded-2xl bg-white dark:bg-[#132217] border border-emerald-200 dark:border-[#4CAF50]/25 shadow-sm dark:shadow-none space-y-4">
            <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-emerald-600 dark:text-[#4CAF50]" />
              Vérification d’identité & Certifications
            </h3>
            <form onSubmit={handleSubmitDocument} className="space-y-3">
              <input
                type="text"
                required
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="Intitulé (Ex. Diplôme Éducateur Canin)"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1A0F] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={docRef}
                onChange={(e) => setDocRef(e.target.value)}
                placeholder="Référence / Numéro d’agrément"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1A0F] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 dark:border-transparent dark:bg-[#1E4227] dark:hover:bg-[#265432] text-emerald-800 dark:text-[#A5D6A7] font-semibold text-xs"
              >
                Soumettre pour vérification
              </button>
            </form>

            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-white/10">
              {docsList.map((d) => (
                <div
                  key={d.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B1A0F] border border-slate-200 dark:border-white/10 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{d.docTitle}</div>
                    {d.docReference && (
                      <div className="text-slate-500 dark:text-neutral-400">{d.docReference}</div>
                    )}
                  </div>
                  <span className="capitalize text-emerald-700 dark:text-[#4CAF50] font-semibold">
                    {d.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
