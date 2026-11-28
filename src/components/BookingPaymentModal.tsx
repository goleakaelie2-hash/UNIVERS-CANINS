import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  CreditCard,
  Lock,
  Printer,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { Booking, PaymentMethodId, PaymentTransaction, ProfessionalProfile, UserAccount } from '../types';
import { formatFcfa } from '../data/abidjanSeed';
import {
  buildSlotKey,
  createAtomicBooking,
  createNotification,
  markBookingPaidSandbox,
  recordSandboxPayment,
} from '../lib/firestoreService';

interface BookingPaymentModalProps {
  pro: ProfessionalProfile;
  user: UserAccount;
  existingBookings: Booking[];
  onClose: () => void;
  onNotifyWs?: (targetUid: string, title: string, body: string) => void;
}

const TIME_SLOTS = ['08:00', '10:00', '14:00', '16:00', '18:00'];

const PAYMENT_METHODS: {
  id: PaymentMethodId;
  label: string;
  subtitle: string;
  color: string;
}[] = [
  {
    id: 'orange_money',
    label: 'Orange Money',
    subtitle: 'Côte d’Ivoire — Test Sandbox',
    color: '#FF7900',
  },
  {
    id: 'mtn_money',
    label: 'MTN MoMo',
    subtitle: 'Côte d’Ivoire — Test Sandbox',
    color: '#FFCC00',
  },
  {
    id: 'moov_money',
    label: 'Moov Money',
    subtitle: 'Côte d’Ivoire — Test Sandbox',
    color: '#0066B3',
  },
  {
    id: 'card',
    label: 'Carte bancaire',
    subtitle: 'Visa / Mastercard — Test Sandbox',
    color: '#D4AF37',
  },
];

function getNext7Days(): { dateStr: string; dayLabel: string; dayNum: string; fullLabel: string }[] {
  const days = [];
  const formatterDay = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' });
  const formatterFull = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    days.push({
      dateStr: iso,
      dayLabel: formatterDay.format(d).replace('.', ''),
      dayNum: String(d.getDate()).padStart(2, '0'),
      fullLabel: formatterFull.format(d),
    });
  }
  return days;
}

export const BookingPaymentModal: React.FC<BookingPaymentModalProps> = ({
  pro,
  user,
  existingBookings,
  onClose,
  onNotifyWs,
}) => {
  const days = useMemo(() => getNext7Days(), []);
  const services =
    pro.services && pro.services.length > 0
      ? pro.services
      : [{ title: 'Prestation standard', priceFcfa: pro.basePriceFcfa, durationMin: 60 }];

  const [step, setStep] = useState<'booking' | 'payment' | 'receipt'>('booking');
  const [selectedDate, setSelectedDate] = useState(days[0].dateStr);
  const [selectedTime, setSelectedTime] = useState('10:00');
  const [selectedServiceTitle, setSelectedServiceTitle] = useState(services[0].title);
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>('orange_money');
  const [accountHint, setAccountHint] = useState('07 48 12 90 11');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedTx, setConfirmedTx] = useState<PaymentTransaction | null>(null);

  const selectedService =
    services.find((s) => s.title === selectedServiceTitle) || services[0];

  const takenSlotKeys = useMemo(() => {
    const set = new Set<string>();
    existingBookings.forEach((b) => {
      if (b.proId === pro.id && (b.status === 'pending' || b.status === 'accepted')) {
        set.add(b.slotKey);
      }
    });
    return set;
  }, [existingBookings, pro.id]);

  const selectedDayObj = days.find((d) => d.dateStr === selectedDate) || days[0];

  const handleProceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const slotKey = buildSlotKey(pro.id, selectedDate, selectedTime);
    if (takenSlotKeys.has(slotKey)) {
      setErrorMsg('Ce créneau est déjà réservé. Choisissez une autre heure.');
      return;
    }
    setStep('payment');
  };

  const handleConfirmSandboxPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      // 1. Server-side Sandbox Verification (never sends or stores PINs / full PAN)
      const resp = await fetch('/api/v1/payments/sandbox/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method: paymentMethod,
          amountFcfa: selectedService.priceFcfa,
          label: `${pro.businessName} — ${selectedService.title}`,
          accountHint: accountHint.slice(-4),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.verified) {
        throw new Error(data.error || 'Échec de la vérification Sandbox.');
      }

      // 2. Atomic Firestore Booking + Double-booking Lock
      const createdBooking = await createAtomicBooking({
        clientId: user.uid,
        clientName: user.displayName,
        proId: pro.id,
        proOwnerId: pro.ownerId,
        proName: pro.businessName,
        proCategory: pro.category,
        serviceName: selectedService.title,
        priceFcfa: selectedService.priceFcfa,
        dateStr: selectedDate,
        timeSlot: selectedTime,
        description,
      });

      // 3. Record Sandbox Payment & Mark Booking Paid
      const tx = await recordSandboxPayment({
        clientId: user.uid,
        proOwnerId: pro.ownerId,
        bookingId: createdBooking.id,
        label: `${pro.businessName} — ${selectedService.title}`,
        amountFcfa: selectedService.priceFcfa,
        method: paymentMethod,
        maskedAccount: data.maskedAccount,
        reference: data.reference,
      });

      await markBookingPaidSandbox(createdBooking.id);

      // 4. Notify Professional & Client
      await createNotification({
        userId: pro.ownerId,
        senderId: user.uid,
        type: 'booking',
        title: 'Nouvelle demande de réservation',
        body: `${user.displayName} a réservé « ${selectedService.title} » le ${selectedDate} à ${selectedTime}.`,
      });

      await createNotification({
        userId: user.uid,
        senderId: user.uid,
        type: 'payment',
        title: 'Paiement Sandbox confirmé',
        body: `Votre paiement de ${formatFcfa(selectedService.priceFcfa)} pour ${pro.businessName} est validé (${data.reference}).`,
      });

      if (onNotifyWs) {
        onNotifyWs(
          pro.ownerId,
          'Nouvelle réservation',
          `${user.displayName} a réservé ${selectedService.title} (${selectedDate} ${selectedTime})`
        );
      }

      setConfirmedTx(tx);
      setStep('receipt');
    } catch (err: unknown) {
      let msg = err instanceof Error ? err.message : 'Impossible de finaliser la réservation.';
      try {
        const parsed = JSON.parse(msg);
        if (parsed?.error) {
          msg =
            'Action refusée par les règles de sécurité ou catalogue non initialisé dans Firestore.';
        }
      } catch {
        // ignore
      }
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 md:p-6 overflow-y-auto">
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-[#D4AF37]/30 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-50 dark:bg-[#141414] border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold font-display text-slate-900 dark:text-white">
              {step === 'booking'
                ? 'Réserver'
                : step === 'payment'
                  ? 'Paiement'
                  : 'Reçu officiel'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              {pro.businessName} · {pro.commune}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-slate-200/80 hover:bg-slate-300/80 dark:bg-[#232323] dark:hover:bg-[#2E2E2E] flex items-center justify-center text-slate-600 dark:text-neutral-300"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 md:p-6">
          {errorMsg && (
            <div className="mb-4 p-3.5 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {step === 'booking' && (
            <form onSubmit={handleProceedToPayment} className="space-y-5">
              {/* Date scroller */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#9A6F09] dark:text-[#D4AF37]" />
                    Sélectionnez une date
                  </label>
                  <span className="text-xs text-[#9A6F09] dark:text-[#D4AF37] font-medium capitalize">
                    {selectedDayObj.fullLabel}
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {days.map((d) => {
                    const active = d.dateStr === selectedDate;
                    return (
                      <button
                        key={d.dateStr}
                        type="button"
                        onClick={() => setSelectedDate(d.dateStr)}
                        className={`py-2.5 rounded-xl border text-center transition-all min-h-[58px] ${
                          active
                            ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0D0D0D] font-bold'
                            : 'bg-slate-50 dark:bg-[#232323] border-slate-200 dark:border-white/10 text-slate-700 dark:text-neutral-300 hover:border-slate-300 dark:hover:border-white/25'
                        }`}
                      >
                        <div className="text-[10px] uppercase">{d.dayLabel}</div>
                        <div className="text-sm font-bold tabular-nums mt-0.5">{d.dayNum}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Time slots */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-2">
                  Sélectionnez une heure
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {TIME_SLOTS.map((slot) => {
                    const key = buildSlotKey(pro.id, selectedDate, slot);
                    const taken = takenSlotKeys.has(key);
                    const active = selectedTime === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={taken}
                        onClick={() => setSelectedTime(slot)}
                        className={`py-2.5 rounded-xl text-xs font-semibold tabular-nums border transition-all min-h-[44px] ${
                          taken
                            ? 'bg-slate-100 dark:bg-[#141414] border-slate-200 dark:border-white/5 text-slate-400 dark:text-neutral-600 line-through cursor-not-allowed'
                            : active
                              ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#785300] dark:text-[#D4AF37]'
                              : 'bg-slate-50 dark:bg-[#232323] border-slate-200 dark:border-white/10 text-slate-700 dark:text-neutral-200 hover:border-slate-300 dark:hover:border-white/30'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Service */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1.5">
                  Service
                </label>
                <select
                  value={selectedServiceTitle}
                  onChange={(e) => setSelectedServiceTitle(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-sm text-slate-900 dark:text-white"
                >
                  {services.map((srv) => (
                    <option key={srv.title} value={srv.title}>
                      {srv.title} — {formatFcfa(srv.priceFcfa)} ({srv.durationMin} min)
                    </option>
                  ))}
                </select>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-1.5">
                  Description (optionnel)
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Race du chien, âge, besoin particulier..."
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="pt-2 flex items-center justify-between gap-4 border-t border-slate-200 dark:border-white/10">
                <div>
                  <span className="text-xs text-slate-500 dark:text-neutral-400">Total à régler</span>
                  <div className="text-lg font-bold text-[#9A6F09] dark:text-[#D4AF37] tabular-nums">
                    {formatFcfa(selectedService.priceFcfa)}
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-[#0D0D0D] font-semibold text-sm hover:brightness-110 transition-all min-h-[46px]"
                >
                  Continuer
                </button>
              </div>
            </form>
          )}

          {step === 'payment' && (
            <form onSubmit={handleConfirmSandboxPayment} className="space-y-5">
              {/* Résumé */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-white/10 space-y-2 text-xs">
                <div className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
                  Résumé
                </div>
                <div className="flex justify-between text-slate-600 dark:text-neutral-300">
                  <span>Service</span>
                  <span className="font-medium text-slate-900 dark:text-white">
                    {selectedService.title}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-neutral-300">
                  <span>Date</span>
                  <span className="font-medium text-slate-900 dark:text-white capitalize">
                    {selectedDayObj.fullLabel}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-neutral-300">
                  <span>Heure</span>
                  <span className="font-medium text-slate-900 dark:text-white tabular-nums">
                    {selectedTime}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-neutral-300">
                  <span>Professionnel</span>
                  <span className="font-medium text-slate-900 dark:text-white">
                    {pro.businessName}
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-white/10 flex justify-between items-center">
                  <span className="font-semibold text-slate-900 dark:text-white">Total</span>
                  <span className="text-base font-bold text-[#9A6F09] dark:text-[#D4AF37] tabular-nums">
                    {formatFcfa(selectedService.priceFcfa)}
                  </span>
                </div>
              </div>

              {/* Sandbox banner */}
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>
                  Environnement Sandbox — Vérification serveur sécurisée. Aucun code PIN Mobile Money ni numéro complet de carte n’est demandé ou stocké.
                </span>
              </div>

              {/* Payment method selection */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-300">
                  Méthode de paiement
                </label>
                {PAYMENT_METHODS.map((m) => {
                  const active = paymentMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={`w-full p-3.5 rounded-xl border flex items-center justify-between gap-3 transition-all min-h-[54px] ${
                        active
                          ? 'bg-[#D4AF37]/10 dark:bg-[#232323] border-[#D4AF37]'
                          : 'bg-slate-50 dark:bg-[#141414] border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center gap-3 text-left">
                        <div
                          className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${m.color}22`, color: m.color }}
                        >
                          {m.id === 'card' ? (
                            <CreditCard className="w-4 h-4" />
                          ) : (
                            <Smartphone className="w-4 h-4" />
                          )}
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-slate-900 dark:text-white">
                            {m.label}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                            {m.subtitle}
                          </div>
                        </div>
                      </div>
                      <div
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                          active ? 'border-[#D4AF37]' : 'border-slate-300 dark:border-neutral-600'
                        }`}
                      >
                        {active && <div className="w-2 h-2 rounded-full bg-[#D4AF37]" />}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-neutral-400 mb-1.5">
                  {paymentMethod === 'card'
                    ? '4 derniers chiffres de la carte (test)'
                    : 'Numéro Mobile Money (4 derniers chiffres conservés)'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 dark:text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    maxLength={20}
                    value={accountHint}
                    onChange={(e) => setAccountHint(e.target.value)}
                    placeholder={paymentMethod === 'card' ? 'Ex. 4242' : 'Ex. 07 48 12 90 11'}
                    className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-sm text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStep('booking')}
                  className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2C2C2C] text-sm font-medium text-slate-700 dark:text-neutral-200 min-h-[48px]"
                >
                  Retour
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 min-h-[48px] rounded-xl bg-[#4CAF50] hover:bg-[#43A047] text-white font-semibold text-sm transition-colors disabled:opacity-60 tabular-nums"
                >
                  {submitting
                    ? 'Vérification Sandbox...'
                    : `Payer ${formatFcfa(selectedService.priceFcfa)}`}
                </button>
              </div>
            </form>
          )}

          {step === 'receipt' && confirmedTx && (
            <div className="space-y-5 text-center">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h4 className="text-lg font-bold font-display text-slate-900 dark:text-white">
                  Réservation & Paiement confirmés
                </h4>
                <p className="text-xs text-slate-500 dark:text-neutral-400 mt-1">
                  Votre rendez-vous avec {pro.businessName} est enregistré.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#141414] border border-[#D4AF37]/30 text-left space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-neutral-400">Référence Sandbox</span>
                  <span className="font-mono font-semibold text-[#9A6F09] dark:text-[#D4AF37]">
                    {confirmedTx.reference}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-neutral-400">Montant</span>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatFcfa(confirmedTx.amountFcfa)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-neutral-400">Compte masqué</span>
                  <span className="text-slate-700 dark:text-neutral-200 tabular-nums">
                    {confirmedTx.maskedAccount}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-neutral-400">Créneau</span>
                  <span className="text-slate-700 dark:text-neutral-200 tabular-nums">
                    {selectedDate} · {selectedTime}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2C2C2C] text-xs font-medium text-slate-700 dark:text-neutral-200 flex items-center gap-2 min-h-[44px]"
                >
                  <Printer className="w-4 h-4" />
                  Imprimer le reçu
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#B8860B] text-[#0D0D0D] text-sm font-semibold min-h-[44px]"
                >
                  Terminer
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
