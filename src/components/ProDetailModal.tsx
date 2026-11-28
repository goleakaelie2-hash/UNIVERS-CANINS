import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  CalendarPlus,
  Clock,
  Flag,
  Heart,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  GeoLocationState,
  ProfessionalProfile,
  Review,
  UserAccount,
} from '../types';
import { formatFcfa, haversineKm } from '../data/abidjanSeed';
import {
  deleteReview,
  submitReport,
  submitReview,
  toggleFavorite,
} from '../lib/firestoreService';

interface ProDetailModalProps {
  pro: ProfessionalProfile;
  user: UserAccount;
  userLocation: GeoLocationState;
  isFavorite: boolean;
  reviews: Review[];
  onClose: () => void;
  onBook: (pro: ProfessionalProfile) => void;
  onContact: (pro: ProfessionalProfile) => void;
  onShowRoute: (pro: ProfessionalProfile) => void;
}

export const ProDetailModal: React.FC<ProDetailModalProps> = ({
  pro,
  user,
  userLocation,
  isFavorite,
  reviews,
  onClose,
  onBook,
  onContact,
  onShowRoute,
}) => {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const distKm = useMemo(
    () => haversineKm(userLocation.lat, userLocation.lng, pro.lat, pro.lng),
    [userLocation.lat, userLocation.lng, pro.lat, pro.lng]
  );

  const proReviews = useMemo(
    () => reviews.filter((r) => r.proId === pro.id),
    [reviews, pro.id]
  );

  const themeAccent =
    pro.category === 'trainer'
      ? '#4CAF50'
      : pro.category === 'vet'
        ? '#0099CC'
        : '#EA580C';

  const handleToggleFav = async () => {
    setFeedback(null);
    try {
      await toggleFavorite(user.uid, pro.id, isFavorite);
    } catch {
      setFeedback('Impossible de modifier les favoris (vérifiez que le catalogue est publié).');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (comment.trim().length < 3) return;
    setSubmittingReview(true);
    setFeedback(null);
    try {
      await submitReview({
        authorId: user.uid,
        authorName: user.displayName,
        proId: pro.id,
        proName: pro.businessName,
        rating,
        comment: comment.trim(),
      });
      setComment('');
      setRating(5);
      setFeedback('Votre avis a bien été publié.');
    } catch {
      setFeedback('Publication impossible pour le moment.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reportReason.trim().length < 5) return;
    try {
      await submitReport({
        reporterId: user.uid,
        targetType: 'professional',
        targetId: pro.id,
        reason: reportReason.trim(),
      });
      setReportOpen(false);
      setReportReason('');
      setFeedback('Signalement transmis à l’équipe de modération Univers Canin.');
    } catch {
      setFeedback('Erreur lors de l’envoi du signalement.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 md:p-6 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-3xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/15 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Cover */}
        <div className="relative h-52 sm:h-60 shrink-0 bg-slate-200 dark:bg-[#111]">
          <img
            src={pro.coverImage}
            alt={pro.businessName}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent dark:from-[#1A1A1A] dark:via-[#1A1A1A]/30 dark:to-transparent" />
          <button
            onClick={onClose}
            className="absolute top-3 right-3 w-10 h-10 rounded-xl bg-black/65 backdrop-blur-md text-white hover:bg-black/85 flex items-center justify-center border border-white/15"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="absolute top-3 left-3 flex items-center gap-2">
            <button
              onClick={handleToggleFav}
              className={`w-10 h-10 rounded-xl backdrop-blur-md flex items-center justify-center border transition-colors ${
                isFavorite
                  ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0D0D0D]'
                  : 'bg-black/65 border-white/15 text-white hover:bg-black/85'
              }`}
              aria-label="Ajouter aux favoris"
            >
              <Heart className={`w-4 h-4 ${isFavorite ? 'fill-[#0D0D0D]' : ''}`} />
            </button>
            <button
              onClick={() => setReportOpen((v) => !v)}
              className="w-10 h-10 rounded-xl bg-black/65 backdrop-blur-md text-neutral-300 hover:text-white flex items-center justify-center border border-white/15"
              title="Signaler ce profil"
              aria-label="Signaler ce profil"
            >
              <Flag className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 md:p-6 overflow-y-auto space-y-6">
          {feedback && (
            <div className="p-3 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-xs text-[#785300] dark:text-[#F5DC82]">
              {feedback}
            </div>
          )}

          {reportOpen && (
            <form
              onSubmit={handleReport}
              className="p-4 rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 space-y-3"
            >
              <div className="text-xs font-semibold text-red-700 dark:text-red-300">
                Signaler ce professionnel à l’administration
              </div>
              <textarea
                rows={2}
                required
                minLength={5}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Motif précis du signalement..."
                className="w-full p-2.5 rounded-xl bg-white dark:bg-[#141414] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-[#232323] text-xs text-slate-700 dark:text-neutral-300"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-red-600 text-xs font-semibold text-white"
                >
                  Envoyer
                </button>
              </div>
            </form>
          )}

          {/* Header Info */}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-bold font-display text-slate-900 dark:text-white">
                {pro.businessName}
              </h2>
              {pro.verificationStatus === 'verified' && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <BadgeCheck className="w-4 h-4" />
                  Vérifié
                </span>
              )}
            </div>
            <p className="text-sm text-slate-600 dark:text-neutral-300 mt-0.5">
              {pro.tagline ||
                (pro.category === 'trainer'
                  ? 'Dresseur professionnel'
                  : pro.category === 'vet'
                    ? pro.vetSubType === 'clinic'
                      ? 'Clinique vétérinaire'
                      : 'Vétérinaire indépendant'
                    : 'Boutique canine')}
            </p>

            {/* Unboxed metadata row */}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-neutral-300">
              <span className="inline-flex items-center gap-1 font-semibold text-[#9A6F09] dark:text-[#D4AF37] tabular-nums">
                <Star className="w-3.5 h-3.5 fill-[#D4AF37] text-[#D4AF37]" />
                {pro.ratingAvg.toFixed(1)} ({pro.reviewCount + proReviews.length} avis)
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400 dark:text-neutral-400" />
                {pro.commune}, {pro.city} · <span className="tabular-nums">{distKm} km</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-neutral-400" />
                {pro.hoursText || (pro.isOpen24h ? 'Ouvert 24h/24' : '08:00 - 19:00')}
              </span>
            </div>

            {/* Clean Specialties */}
            {pro.specialties.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {pro.specialties.map((sp) => (
                  <span
                    key={sp}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-100 dark:bg-[#232323] text-slate-700 dark:text-neutral-200 border border-slate-200 dark:border-white/10"
                  >
                    {sp}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Primary Action Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              onClick={() => onContact(pro)}
              className="min-h-[44px] px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2E2E2E] border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-900 dark:text-white flex items-center justify-center gap-1.5 transition-colors"
            >
              <MessageSquare className="w-4 h-4 text-[#9A6F09] dark:text-[#D4AF37]" />
              Contacter
            </button>
            <button
              onClick={() => onShowRoute(pro)}
              className="min-h-[44px] px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2E2E2E] border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-900 dark:text-white flex items-center justify-center gap-1.5 transition-colors"
            >
              <Navigation className="w-4 h-4 text-[#9A6F09] dark:text-[#D4AF37]" />
              Itinéraire
            </button>
            {pro.phone && (
              <a
                href={`tel:${pro.phone}`}
                className="min-h-[44px] px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2E2E2E] border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-900 dark:text-white flex items-center justify-center gap-1.5 transition-colors"
              >
                <Phone className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Appeler
              </a>
            )}
            <button
              onClick={() => onBook(pro)}
              style={{ backgroundColor: themeAccent }}
              className="min-h-[44px] px-3 py-2.5 rounded-xl text-white font-semibold text-xs flex items-center justify-center gap-1.5 hover:brightness-110 transition-all col-span-2 sm:col-span-1"
            >
              <CalendarPlus className="w-4 h-4" />
              Réserver
            </button>
          </div>

          {/* About */}
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">À propos</h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-300 leading-relaxed">
              {pro.description}
            </p>
            {pro.address && (
              <p className="text-xs text-slate-500 dark:text-neutral-400 pt-1">
                Adresse : {pro.address}
              </p>
            )}
          </div>

          {/* Services & Tarifs */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Tarifs & Prestations
            </h3>
            <div className="rounded-2xl bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-white/10 divide-y divide-slate-200/80 dark:divide-white/5">
              {pro.services.map((srv) => (
                <div
                  key={srv.title}
                  className="px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm"
                >
                  <div>
                    <div className="font-medium text-slate-900 dark:text-neutral-100">
                      {srv.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-neutral-400 tabular-nums">
                      Durée estimée : {srv.durationMin} min
                    </div>
                  </div>
                  <div className="font-bold text-[#9A6F09] dark:text-[#D4AF37] tabular-nums shrink-0">
                    {formatFcfa(srv.priceFcfa)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Reviews */}
          <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-white/10">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Avis & Commentaires ({proReviews.length})
            </h3>

            <form
              onSubmit={handleSubmitReview}
              className="p-4 rounded-2xl bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-white/10 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700 dark:text-neutral-300">
                  Publier un commentaire
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-1"
                      aria-label={`${star} étoiles`}
                    >
                      <Star
                        className={`w-4 h-4 ${
                          star <= rating
                            ? 'fill-[#D4AF37] text-[#D4AF37]'
                            : 'text-slate-300 dark:text-neutral-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={2}
                required
                minLength={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Partagez votre expérience avec ce professionnel..."
                className="w-full p-3 rounded-xl bg-white dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-xs text-slate-900 dark:text-white"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#B8860B] text-[#0D0D0D] text-xs font-semibold min-h-[38px]"
                >
                  {submittingReview ? 'Publication...' : 'Publier le commentaire'}
                </button>
              </div>
            </form>

            {proReviews.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-neutral-500">
                Aucun commentaire récent pour l’instant. Soyez le premier à donner votre avis !
              </p>
            ) : (
              <div className="space-y-2.5">
                {proReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-white/10 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        {rev.authorName}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-[#9A6F09] dark:text-[#D4AF37] flex items-center gap-1 tabular-nums">
                          <Star className="w-3 h-3 fill-[#D4AF37] text-[#D4AF37]" />
                          {rev.rating}/5
                        </span>
                        {rev.authorId === user.uid && (
                          <button
                            onClick={() => deleteReview(rev.id)}
                            className="text-slate-400 dark:text-neutral-500 hover:text-red-500 dark:hover:text-red-400 p-1"
                            title="Supprimer mon avis"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
                      {rev.comment}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
