import React, { useEffect, useState } from 'react';
import {
  Activity,
  BadgeCheck,
  Building2,
  Calendar,
  Check,
  FileText,
  Lock,
  Plus,
  Stethoscope,
  UserCheck,
  X,
} from 'lucide-react';
import {
  AnimalMedicalRecord,
  AnimalPatient,
  Booking,
  ProDocument,
  ProfessionalProfile,
  UserAccount,
} from '../types';
import { ABIDJAN_COMMUNES, formatFcfa, GENERATED_IMAGES } from '../data/abidjanSeed';
import {
  addMedicalRecord,
  createAnimalPatient,
  createNotification,
  submitProDocument,
  subscribeAnimalsForUser,
  subscribeMedicalRecords,
  subscribeProDocuments,
  updateBookingStatus,
  upsertProfessionalProfile,
} from '../lib/firestoreService';

interface VetSpaceProps {
  user: UserAccount;
  myProfile: ProfessionalProfile | null;
  bookings: Booking[];
  onNotifyWs?: (targetUid: string, title: string, body: string) => void;
}

export const VetSpace: React.FC<VetSpaceProps> = ({
  user,
  myProfile,
  bookings,
  onNotifyWs,
}) => {
  const [tab, setTab] = useState<'cabinet' | 'patients' | 'agenda' | 'profile'>('cabinet');
  const [patients, setPatients] = useState<AnimalPatient[]>([]);
  const [records, setRecords] = useState<AnimalMedicalRecord[]>([]);
  const [docsList, setDocsList] = useState<ProDocument[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<AnimalPatient | null>(null);

  // Add patient form
  const [showAddPatient, setShowAddPatient] = useState(false);
  const [petName, setPetName] = useState('');
  const [petBreed, setPetBreed] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [petWeight, setPetWeight] = useState('18');

  // Add medical record form
  const [medTitle, setMedTitle] = useState('');
  const [medDiagnosis, setMedDiagnosis] = useState('');
  const [medTreatment, setMedTreatment] = useState('');
  const [medDate, setMedDate] = useState(new Date().toISOString().slice(0, 10));

  // Profile editor
  const [businessName, setBusinessName] = useState(
    myProfile?.businessName || user.displayName || 'Cabinet Vétérinaire'
  );
  const [vetSubType, setVetSubType] = useState<'clinic' | 'independent'>(
    myProfile?.vetSubType === 'independent' ? 'independent' : 'clinic'
  );
  const [commune, setCommune] = useState(myProfile?.commune || user.commune || 'Marcory');
  const [basePrice, setBasePrice] = useState(String(myProfile?.basePriceFcfa || 15000));
  const [isOpen24h, setIsOpen24h] = useState(Boolean(myProfile?.isOpen24h));
  const [docTitle, setDocTitle] = useState('');
  const [docRef, setDocRef] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const u1 = subscribeAnimalsForUser(user.uid, 'vetId', setPatients);
    const u2 = subscribeMedicalRecords(user.uid, 'vetId', setRecords);
    const u3 = subscribeProDocuments(user.uid, setDocsList);
    return () => {
      u1();
      u2();
      u3();
    };
  }, [user.uid]);

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!petName.trim() || !petBreed.trim()) return;
    await createAnimalPatient({
      ownerId: user.uid,
      ownerName: ownerName.trim() || 'Client cabinet',
      vetId: user.uid,
      name: petName.trim(),
      breed: petBreed.trim(),
      species: 'Chien',
      weightKg: Number(petWeight) || 15,
      lastVisit: new Date().toISOString().slice(0, 10),
    });
    setPetName('');
    setPetBreed('');
    setOwnerName('');
    setShowAddPatient(false);
    setFeedback('Patient ajouté au registre vétérinaire.');
  };

  const handleCreateMedicalRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient || !medTitle.trim()) return;
    await addMedicalRecord({
      animalId: selectedPatient.id,
      vetId: user.uid,
      ownerId: selectedPatient.ownerId,
      title: medTitle.trim(),
      diagnosis: medDiagnosis.trim() || undefined,
      treatment: medTreatment.trim() || undefined,
      visitDate: medDate,
    });
    setMedTitle('');
    setMedDiagnosis('');
    setMedTreatment('');
    setFeedback('Consultation enregistrée dans le dossier médical confidentiel.');
  };

  const handleBookingAction = async (
    booking: Booking,
    status: 'accepted' | 'refused' | 'completed'
  ) => {
    await updateBookingStatus(booking, status);
    const title =
      status === 'accepted'
        ? 'Rendez-vous vétérinaire confirmé'
        : status === 'refused'
          ? 'Rendez-vous vétérinaire indisponible'
          : 'Consultation terminée';
    const body = `${businessName} : statut mis à jour pour ${booking.dateStr} à ${booking.timeSlot}.`;
    await createNotification({
      userId: booking.clientId,
      senderId: user.uid,
      type: 'booking',
      title,
      body,
    });
    onNotifyWs?.(booking.clientId, title, body);
  };

  const handleSaveVetProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const commObj = ABIDJAN_COMMUNES.find((c) => c.name === commune) || ABIDJAN_COMMUNES[0];
    await upsertProfessionalProfile(myProfile?.id || `pro_${user.uid}`, {
      ownerId: user.uid,
      category: 'vet',
      vetSubType,
      businessName: businessName.trim(),
      tagline:
        vetSubType === 'clinic'
          ? 'Clinique vétérinaire & urgences'
          : 'Vétérinaire indépendant & visites à domicile',
      description:
        myProfile?.description ||
        'Consultations générales, vaccinations, chirurgie et suivi médical animalier.',
      commune,
      city: 'Abidjan',
      address: `${commune}, Abidjan`,
      phone: user.phone || '+225 27 21 00 00 00',
      lat: commObj.lat,
      lng: commObj.lng,
      basePriceFcfa: Number(basePrice) || 15000,
      hoursText: isOpen24h ? 'Ouvert 24h/24' : '08:00 - 20:00',
      isOpen24h,
      coverImage: myProfile?.coverImage || GENERATED_IMAGES.vetClinic,
      specialties: ['Consultation générale', 'Vaccination', 'Chirurgie', 'Soins dentaires'],
      services: [
        { title: 'Consultation générale', priceFcfa: Number(basePrice) || 15000, durationMin: 30 },
        { title: 'Vaccination annuelle', priceFcfa: (Number(basePrice) || 15000) + 7000, durationMin: 30 },
      ],
    });
    setFeedback('Profil vétérinaire mis à jour.');
  };

  const handleSubmitDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim()) return;
    await submitProDocument({
      proOwnerId: user.uid,
      docType: 'Inscription Ordre Vétérinaire',
      docTitle: docTitle.trim(),
      docReference: docRef.trim() || undefined,
    });
    setDocTitle('');
    setDocRef('');
    setFeedback('Document transmis à l’administration pour validation.');
  };

  const selectedRecords = selectedPatient
    ? records.filter((r) => r.animalId === selectedPatient.id)
    : [];

  return (
    <div className="space-y-6">
      {/* Night Blue & Medical Blue Header */}
      <div className="rounded-3xl bg-gradient-to-br from-sky-50 via-white to-blue-50/50 dark:from-[#0A192F] dark:via-[#0F2744] dark:to-[#081322] border border-sky-200 dark:border-[#0099CC]/35 p-5 md:p-6 shadow-sm dark:shadow-none">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src={myProfile?.coverImage || GENERATED_IMAGES.vetClinic}
              alt={businessName}
              className="w-16 h-16 rounded-2xl object-cover border-2 border-[#0099CC]"
            />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold font-display text-slate-900 dark:text-white">
                  {businessName}
                </h2>
                {myProfile?.verificationStatus === 'verified' && (
                  <BadgeCheck className="w-5 h-5 text-[#0099CC]" />
                )}
              </div>
              <p className="text-xs text-sky-700 dark:text-[#7DD3FC] flex items-center gap-1.5 mt-0.5">
                {vetSubType === 'clinic' ? (
                  <>
                    <Building2 className="w-3.5 h-3.5" /> Clinique / Agence vétérinaire
                  </>
                ) : (
                  <>
                    <UserCheck className="w-3.5 h-3.5" /> Vétérinaire indépendant
                  </>
                )}{' '}
                · {commune}, Abidjan
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { id: 'cabinet', label: 'Mon cabinet' },
              { id: 'patients', label: `Mes patients (${patients.length})` },
              { id: 'agenda', label: `Agenda (${bookings.length})` },
              { id: 'profile', label: 'Profil & Ordre' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id as typeof tab)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all min-h-[40px] ${
                  tab === item.id
                    ? 'bg-[#0099CC] text-white'
                    : 'bg-white border border-sky-200 text-slate-700 hover:bg-sky-50 dark:border-transparent dark:bg-[#102945] dark:text-neutral-200 dark:hover:bg-[#16385E]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#071222]/85 border border-sky-200 dark:border-[#0099CC]/25">
            <div className="text-xs text-slate-500 dark:text-neutral-400">Patients suivis</div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
              {patients.length}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#071222]/85 border border-sky-200 dark:border-[#0099CC]/25">
            <div className="text-xs text-slate-500 dark:text-neutral-400">Rendez-vous</div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
              {bookings.length}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#071222]/85 border border-sky-200 dark:border-[#0099CC]/25">
            <div className="text-xs text-slate-500 dark:text-neutral-400">Actes médicaux</div>
            <div className="text-2xl font-bold text-sky-700 dark:text-[#38BDF8] tabular-nums mt-1">
              {records.length}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#071222]/85 border border-sky-200 dark:border-[#0099CC]/25">
            <div className="text-xs text-slate-500 dark:text-neutral-400">Note moyenne</div>
            <div className="text-2xl font-bold text-[#9A6F09] dark:text-[#D4AF37] tabular-nums mt-1">
              {(myProfile?.ratingAvg || 4.7).toFixed(1)}
            </div>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-sky-50 dark:bg-[#0099CC]/15 border border-sky-200 dark:border-[#0099CC]/35 text-xs text-sky-800 dark:text-[#7DD3FC]">
          {feedback}
        </div>
      )}

      {/* TAB: CABINET */}
      {tab === 'cabinet' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0D1E33] border border-sky-200 dark:border-[#0099CC]/25 shadow-sm dark:shadow-none space-y-3">
            <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-[#0099CC]" />
              Services médicaux proposés
            </h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {['Consultation générale', 'Vaccination', 'Chirurgie', 'Soins dentaires', 'Urgences 24h/24', 'Visite à domicile'].map(
                (srv) => (
                  <div
                    key={srv}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#071222] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-neutral-200 flex items-center gap-2"
                  >
                    <Activity className="w-3.5 h-3.5 text-[#0099CC] shrink-0" />
                    <span>{srv}</span>
                  </div>
                )
              )}
            </div>
            <button
              onClick={() => setTab('agenda')}
              className="w-full mt-2 min-h-[44px] rounded-xl bg-[#0099CC] hover:bg-[#0284C7] text-white text-xs font-semibold"
            >
              Voir mon agenda
            </button>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-[#0D1E33] border border-sky-200 dark:border-[#0099CC]/25 shadow-sm dark:shadow-none space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white">
                Patients récents
              </h3>
              <button
                onClick={() => setTab('patients')}
                className="text-xs font-semibold text-sky-700 dark:text-[#38BDF8] hover:underline"
              >
                Ouvrir le registre
              </button>
            </div>
            {patients.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-neutral-400 py-4">
                Ajoutez votre premier patient depuis l’onglet « Mes patients » pour suivre son carnet médical.
              </p>
            ) : (
              <div className="space-y-2">
                {patients.slice(0, 3).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setSelectedPatient(p);
                      setTab('patients');
                    }}
                    className="w-full text-left p-3 rounded-xl bg-slate-50 dark:bg-[#071222] border border-slate-200 dark:border-white/10 hover:border-[#0099CC]/50 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {p.name} ({p.breed})
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                        Propriétaire : {p.ownerName || 'Client'}
                      </div>
                    </div>
                    <span className="text-[11px] font-medium text-sky-700 dark:text-[#38BDF8] tabular-nums">
                      {p.lastVisit || 'Récent'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: PATIENTS & MEDICAL RECORDS */}
      {tab === 'patients' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white">
                Mes patients
              </h3>
              <button
                onClick={() => setShowAddPatient((v) => !v)}
                className="px-3.5 py-2 rounded-xl bg-[#0099CC] text-white text-xs font-semibold flex items-center gap-1.5 min-h-[38px]"
              >
                <Plus className="w-4 h-4" />
                Ajouter un patient
              </button>
            </div>

            {showAddPatient && (
              <form
                onSubmit={handleCreatePatient}
                className="p-4 rounded-2xl bg-white dark:bg-[#0D1E33] border border-sky-200 dark:border-[#0099CC]/35 shadow-sm dark:shadow-none space-y-2.5"
              >
                <input
                  type="text"
                  required
                  value={petName}
                  onChange={(e) => setPetName(e.target.value)}
                  placeholder="Nom de l’animal (Ex. Rocky)"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-[#071222] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  required
                  value={petBreed}
                  onChange={(e) => setPetBreed(e.target.value)}
                  placeholder="Race (Ex. Bouledogue Français)"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-[#071222] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Propriétaire"
                    className="min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-[#071222] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                  />
                  <input
                    type="number"
                    value={petWeight}
                    onChange={(e) => setPetWeight(e.target.value)}
                    placeholder="Poids (kg)"
                    className="min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-[#071222] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[40px] rounded-xl bg-[#0099CC] text-white text-xs font-semibold"
                >
                  Enregistrer le patient
                </button>
              </form>
            )}

            <div className="space-y-2">
              {patients.length === 0 ? (
                <div className="p-6 rounded-2xl bg-white dark:bg-[#0D1E33] border border-sky-200 dark:border-[#0099CC]/20 text-xs text-slate-500 dark:text-neutral-400 text-center">
                  Aucun animal enregistré.
                </div>
              ) : (
                patients.map((p) => {
                  const active = selectedPatient?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => setSelectedPatient(p)}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all ${
                        active
                          ? 'bg-sky-50 dark:bg-[#122D4D] border-[#0099CC] shadow-sm dark:shadow-none'
                          : 'bg-white dark:bg-[#0D1E33] border-slate-200 dark:border-white/10 hover:border-[#0099CC]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {p.name}
                        </span>
                        <span className="text-[11px] font-medium text-sky-700 dark:text-[#38BDF8] tabular-nums">
                          {p.weightKg ? `${p.weightKg} kg` : ''}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-neutral-300 mt-0.5">
                        {p.breed} · Propriétaire : {p.ownerName || 'Client'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-neutral-400 mt-1 tabular-nums">
                        Dernière visite : {p.lastVisit || '—'}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            {!selectedPatient ? (
              <div className="p-8 rounded-2xl bg-white dark:bg-[#0D1E33] border border-sky-200 dark:border-[#0099CC]/25 shadow-sm dark:shadow-none text-center space-y-2">
                <Lock className="w-8 h-8 text-[#0099CC] mx-auto" />
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  Dossier médical confidentiel
                </div>
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  Sélectionnez un patient à gauche pour consulter son historique médical et enregistrer une consultation.
                </p>
              </div>
            ) : (
              <div className="p-5 rounded-2xl bg-white dark:bg-[#0D1E33] border border-sky-200 dark:border-[#0099CC]/30 shadow-sm dark:shadow-none space-y-5">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-3">
                  <div>
                    <h4 className="text-base font-bold font-display text-slate-900 dark:text-white">
                      {selectedPatient.name} ({selectedPatient.breed})
                    </h4>
                    <p className="text-xs text-sky-700 dark:text-[#7DD3FC]">
                      Propriétaire : {selectedPatient.ownerName || 'Client'} · Accès strictement réservé au vétérinaire et au propriétaire
                    </p>
                  </div>
                </div>

                {/* New consultation form */}
                <form
                  onSubmit={handleCreateMedicalRecord}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-[#071222] border border-sky-200 dark:border-[#0099CC]/25 space-y-3"
                >
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    Enregistrer une consultation / acte médical
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      value={medTitle}
                      onChange={(e) => setMedTitle(e.target.value)}
                      placeholder="Acte (Ex. Vaccination annuelle)"
                      className="min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#0D1E33] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                    />
                    <input
                      type="date"
                      required
                      value={medDate}
                      onChange={(e) => setMedDate(e.target.value)}
                      className="min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#0D1E33] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white tabular-nums"
                    />
                  </div>
                  <input
                    type="text"
                    value={medDiagnosis}
                    onChange={(e) => setMedDiagnosis(e.target.value)}
                    placeholder="Diagnostic / observations cliniques"
                    className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#0D1E33] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    value={medTreatment}
                    onChange={(e) => setMedTreatment(e.target.value)}
                    placeholder="Traitement / ordonnance"
                    className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#0D1E33] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl bg-[#0099CC] hover:bg-[#0284C7] text-white text-xs font-semibold"
                  >
                    Enregistrer dans l’historique médical
                  </button>
                </form>

                {/* Medical Timeline */}
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
                    Historique médical
                  </div>
                  {selectedRecords.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-neutral-500">
                      Aucun acte enregistré pour ce patient.
                    </p>
                  ) : (
                    selectedRecords.map((rec) => (
                      <div
                        key={rec.id}
                        className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#071222] border border-slate-200 dark:border-white/10 space-y-1"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-900 dark:text-white">{rec.title}</span>
                          <span className="text-sky-700 dark:text-[#38BDF8] tabular-nums">
                            {rec.visitDate}
                          </span>
                        </div>
                        {rec.diagnosis && (
                          <p className="text-xs text-slate-600 dark:text-neutral-300">
                            Diagnostic : {rec.diagnosis}
                          </p>
                        )}
                        {rec.treatment && (
                          <p className="text-xs text-emerald-700 dark:text-emerald-300">
                            Traitement : {rec.treatment}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: AGENDA */}
      {tab === 'agenda' && (
        <div className="space-y-3">
          {bookings.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-[#0D1E33] border border-sky-200 dark:border-[#0099CC]/25 text-center text-xs text-slate-500 dark:text-neutral-400">
              Aucun rendez-vous programmé pour le moment.
            </div>
          ) : (
            bookings.map((b) => (
              <div
                key={b.id}
                className="p-4 rounded-2xl bg-white dark:bg-[#0D1E33] border border-sky-200 dark:border-[#0099CC]/25 shadow-sm dark:shadow-none flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {b.clientName || 'Client'} — {b.serviceName}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-neutral-300 mt-1 flex items-center gap-3 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#0099CC]" />
                      {b.dateStr} à {b.timeSlot}
                    </span>
                    <span className="text-[#9A6F09] dark:text-[#D4AF37] font-semibold">
                      {formatFcfa(b.priceFcfa)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {b.status === 'pending' && (
                    <>
                      <button
                        onClick={() => handleBookingAction(b, 'accepted')}
                        className="px-3 py-1.5 rounded-xl bg-[#0099CC] text-white text-xs font-semibold flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" /> Accepter
                      </button>
                      <button
                        onClick={() => handleBookingAction(b, 'refused')}
                        className="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-300 text-xs font-semibold flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" /> Refuser
                      </button>
                    </>
                  )}
                  {b.status === 'accepted' && (
                    <button
                      onClick={() => handleBookingAction(b, 'completed')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
                    >
                      Terminer
                    </button>
                  )}
                  <span className="text-xs font-semibold text-sky-700 dark:text-[#38BDF8] capitalize px-2">
                    {b.status}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: PROFILE & DOCS */}
      {tab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={handleSaveVetProfile}
            className="p-5 rounded-2xl bg-white dark:bg-[#0D1E33] border border-sky-200 dark:border-[#0099CC]/25 shadow-sm dark:shadow-none space-y-4"
          >
            <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white">
              Paramètres du cabinet
            </h3>
            <input
              type="text"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#071222] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setVetSubType('clinic')}
                className={`p-3 rounded-xl border text-xs font-semibold ${
                  vetSubType === 'clinic'
                    ? 'bg-sky-50 dark:bg-[#0099CC]/25 border-[#0099CC] text-sky-900 dark:text-white'
                    : 'bg-slate-50 dark:bg-[#071222] border-slate-200 dark:border-white/10 text-slate-700 dark:text-neutral-300'
                }`}
              >
                Clinique / Agence
              </button>
              <button
                type="button"
                onClick={() => setVetSubType('independent')}
                className={`p-3 rounded-xl border text-xs font-semibold ${
                  vetSubType === 'independent'
                    ? 'bg-sky-50 dark:bg-[#0099CC]/25 border-[#0099CC] text-sky-900 dark:text-white'
                    : 'bg-slate-50 dark:bg-[#071222] border-slate-200 dark:border-white/10 text-slate-700 dark:text-neutral-300'
                }`}
              >
                Indépendant
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={commune}
                onChange={(e) => setCommune(e.target.value)}
                className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#071222] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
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
                className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#071222] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white tabular-nums"
              />
            </div>
            <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-neutral-200">
              <input
                type="checkbox"
                checked={isOpen24h}
                onChange={(e) => setIsOpen24h(e.target.checked)}
                className="accent-[#0099CC]"
              />
              Service d’urgences ouvert 24h/24
            </label>
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#0099CC] text-white font-semibold text-xs"
            >
              Sauvegarder les modifications
            </button>
          </form>

          <div className="p-5 rounded-2xl bg-white dark:bg-[#0D1E33] border border-sky-200 dark:border-[#0099CC]/25 shadow-sm dark:shadow-none space-y-4">
            <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#0099CC]" />
              Justificatifs d’exercice vétérinaire
            </h3>
            <form onSubmit={handleSubmitDoc} className="space-y-3">
              <input
                type="text"
                required
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="Ex. Attestation Ordre National des Vétérinaires"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#071222] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={docRef}
                onChange={(e) => setDocRef(e.target.value)}
                placeholder="Numéro d’ordre"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#071222] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 dark:border-transparent dark:bg-[#12355B] text-sky-800 dark:text-[#7DD3FC] font-semibold text-xs"
              >
                Envoyer le justificatif
              </button>
            </form>
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-white/10">
              {docsList.map((d) => (
                <div
                  key={d.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#071222] border border-slate-200 dark:border-white/10 flex items-center justify-between text-xs"
                >
                  <span className="text-slate-800 dark:text-white">{d.docTitle}</span>
                  <span className="text-sky-700 dark:text-[#38BDF8] capitalize font-semibold">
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
