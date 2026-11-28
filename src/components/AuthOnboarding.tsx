import React, { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Compass,
  Dog,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Stethoscope,
  User as UserIcon,
  UserCheck,
} from 'lucide-react';
import { auth, googleAuthProvider, OFFICIAL_LOGO_URL } from '../lib/firebase';
import { ABIDJAN_COMMUNES, GENERATED_IMAGES } from '../data/abidjanSeed';
import { IdentityDocKind, ProCategory, UserAccount, UserRole, VetSubType } from '../types';
import {
  getUserAccount,
  registerProfessionalAtomic,
  registerUserAccount,
  updateUserAccount,
} from '../lib/firestoreService';
import { IdentityDocumentScanner, ScannedIdentityPayload } from './IdentityDocumentScanner';

export const SplashScreen: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const [progress, setProgress] = useState(12);

  useEffect(() => {
    const t1 = setTimeout(() => setProgress(58), 250);
    const t2 = setTimeout(() => setProgress(100), 750);
    const t3 = setTimeout(onDone, 1250);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [onDone]);

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0D0D0D] text-slate-900 dark:text-white flex flex-col items-center justify-center p-6 relative overflow-hidden transition-colors">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(212,175,55,0.16),transparent_60%)] dark:bg-[radial-gradient(circle_at_center,rgba(118,0,188,0.16),transparent_60%)] pointer-events-none" />
      <div className="relative z-10 flex flex-col items-center text-center max-w-sm w-full">
        <img
          src={OFFICIAL_LOGO_URL}
          alt="Univers Canin"
          className="w-52 h-52 object-contain drop-shadow-[0_12px_24px_rgba(184,134,11,0.22)] dark:drop-shadow-[0_0_28px_rgba(212,175,55,0.35)] transition-transform duration-700 scale-100"
        />
        <h1 className="mt-4 text-3xl font-bold tracking-tight font-display bg-gradient-to-r from-[#785300] via-[#B8860B] to-[#9A6F09] dark:from-white dark:via-[#D4AF37] dark:to-[#B8860B] bg-clip-text text-transparent">
          UNIVERS CANIN
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-neutral-300 font-medium">
          Le meilleur ami de votre chien
        </p>

        <div className="w-full max-w-[240px] mt-10">
          <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-[#232323] overflow-hidden border border-amber-200 dark:border-[#D4AF37]/20">
            <div
              className="h-full bg-gradient-to-r from-[#B8860B] via-[#D4AF37] to-[#B100CD] transition-all duration-500 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-3 text-xs text-[#9A6F09] dark:text-[#D4AF37] font-medium tracking-wide">
            Chargement de votre espace canin...
          </p>
        </div>
      </div>
    </div>
  );
};

const ONBOARDING_SLIDES = [
  {
    title: 'Bienvenue chez Univers Canin',
    subtitle:
      'Trouvez facilement un dresseur professionnel, un vétérinaire qualifié ou une boutique canine près de chez vous à Abidjan.',
    image: GENERATED_IMAGES.onboardingDog,
    accent: '#D4AF37',
    tag: 'Plateforme Canine Premium',
  },
  {
    title: 'Trouver un dresseur professionnel',
    subtitle:
      'Éducation de base, dressage avancé et suivi comportemental positif avec prise de rendez-vous instantanée.',
    image: GENERATED_IMAGES.trainerHero,
    accent: '#4CAF50',
    tag: 'Éducation & Dressage',
  },
  {
    title: 'Trouver un vétérinaire fiable',
    subtitle:
      'Cliniques ouvertes 24h/24 ou vétérinaires indépendants à domicile, avec carnet médical sécurisé.',
    image: GENERATED_IMAGES.vetClinic,
    accent: '#0099CC',
    tag: 'Santé & Soins Vétérinaires',
  },
  {
    title: 'Découvrir les boutiques canines',
    subtitle:
      'Croquettes premium, sellerie en cuir, jouets et produits d’hygiène payables via Mobile Money (Sandbox).',
    image: GENERATED_IMAGES.shopKibble,
    accent: '#EA580C',
    tag: 'Boutiques & Accessoires',
  },
];

export const OnboardingScreen: React.FC<{ onFinish: () => void }> = ({ onFinish }) => {
  const [step, setStep] = useState(0);
  const current = ONBOARDING_SLIDES[step];

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0D0D0D] text-slate-900 dark:text-white flex items-center justify-center p-4 md:p-8 transition-colors">
      <div className="w-full max-w-4xl grid md:grid-cols-2 rounded-3xl overflow-hidden bg-white dark:bg-[#1A1A1A] border border-amber-200/80 dark:border-[#D4AF37]/25 shadow-2xl">
        <div className="relative h-72 md:h-auto min-h-[320px] bg-slate-100 dark:bg-[#141414]">
          <img
            src={current.image}
            alt={current.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent dark:from-[#1A1A1A] dark:via-[#1A1A1A]/20 dark:to-transparent" />
          <div className="absolute top-4 left-4 flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white/90 dark:bg-[#0D0D0D]/80 backdrop-blur-md border border-amber-200 dark:border-[#D4AF37]/30 shadow-sm">
            <img src={OFFICIAL_LOGO_URL} alt="Logo" className="w-7 h-7 object-contain" />
            <span className="text-xs font-semibold text-[#9A6F09] dark:text-[#D4AF37]">
              Univers Canin
            </span>
          </div>
        </div>

        <div className="p-6 md:p-10 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: current.accent }}
              >
                {current.tag}
              </span>
              <button
                onClick={onFinish}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white transition-colors min-h-[36px] px-2"
              >
                Passer
              </button>
            </div>

            <h2 className="mt-5 text-2xl md:text-3xl font-bold font-display leading-tight text-slate-900 dark:text-white">
              {current.title}
            </h2>
            <p className="mt-4 text-sm md:text-base text-slate-600 dark:text-neutral-300 leading-relaxed">
              {current.subtitle}
            </p>
          </div>

          <div className="mt-10 space-y-6">
            <div className="flex items-center gap-2">
              {ONBOARDING_SLIDES.map((s, idx) => (
                <button
                  key={s.title}
                  onClick={() => setStep(idx)}
                  aria-label={`Étape ${idx + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    idx === step
                      ? 'w-8 bg-[#D4AF37]'
                      : 'w-2.5 bg-slate-300 hover:bg-slate-400 dark:bg-[#2A2A2A] dark:hover:bg-neutral-600'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-3">
              {step > 0 && (
                <button
                  onClick={() => setStep((s) => s - 1)}
                  className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2C2C2C] text-sm font-medium text-slate-800 dark:text-neutral-200 flex items-center gap-2 transition-colors min-h-[46px]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Précédent
                </button>
              )}
              {step < ONBOARDING_SLIDES.length - 1 ? (
                <button
                  onClick={() => setStep((s) => s + 1)}
                  className="flex-1 px-5 py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B8860B] hover:brightness-110 text-[#0D0D0D] text-sm font-semibold flex items-center justify-center gap-2 transition-all min-h-[46px] shadow-sm"
                >
                  Suivant
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={onFinish}
                  className="flex-1 px-5 py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B8860B] hover:brightness-110 text-[#0D0D0D] text-sm font-semibold flex items-center justify-center gap-2 transition-all min-h-[46px] shadow-sm"
                >
                  Commencer
                  <CheckCircle2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export interface PendingRegistrationDraft {
  displayName: string;
  role: UserRole;
  vetType: VetSubType;
  businessName?: string;
  commune?: string;
  phone?: string;
  basePriceFcfa?: number;
  description?: string;
  identityDocKind?: IdentityDocKind;
  identityDocReference?: string;
  identityScanDataUrl?: string;
  qrPayload?: string;
  qrHash?: string;
  qrScannedAt?: string;
}

interface AuthScreenProps {
  externalError?: string | null;
  onClearExternalError?: () => void;
  onBeginRegistration: () => void;
  onEndRegistration: () => void;
  onRegistrationSuccess: (account: UserAccount) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  externalError,
  onClearExternalError,
  onBeginRegistration,
  onEndRegistration,
  onRegistrationSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Registration-only fields
  const [regRole, setRegRole] = useState<UserRole>('client');
  const [regVetType, setRegVetType] = useState<VetSubType>('clinic');
  const [businessName, setBusinessName] = useState('');
  const [commune, setCommune] = useState('Cocody');
  const [phone, setPhone] = useState('+225 07 00 00 00 00');
  const [basePrice, setBasePrice] = useState('15000');
  const [description, setDescription] = useState('');
  const [identityScan, setIdentityScan] = useState<ScannedIdentityPayload>({
    docKind: 'CNI',
    docReference: '',
    scanDataUrl: '',
  });

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const activeError = errorMsg || externalError || null;

  const isProRole = regRole === 'trainer' || regRole === 'vet' || regRole === 'shop';

  const validateProfessionalRegistration = (): string | null => {
    if (!isProRole) return null;
    if (businessName.trim().length < 2) {
      return 'Veuillez saisir le nom commercial de votre cabinet, centre ou boutique.';
    }
    if (phone.trim().length < 6) {
      return 'Veuillez saisir un numéro de téléphone professionnel valide.';
    }
    if (identityScan.docReference.trim().length < 4) {
      return `Veuillez saisir le numéro de votre ${identityScan.docKind}.`;
    }
    if (!identityScan.scanDataUrl) {
      return 'Pièce justificative requise : scannez le QR code ou la photo de votre CNI, passeport, extrait de naissance ou RCCM pour créer un compte professionnel.';
    }
    return null;
  };

  const handleGoogleAuth = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    onClearExternalError?.();

    if (mode === 'register') {
      const proErr = validateProfessionalRegistration();
      if (proErr) {
        setErrorMsg(proErr);
        return;
      }
    }

    setLoading(true);
    if (mode === 'register') {
      onBeginRegistration();
    }

    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const fbUser = cred.user;
      const existingAccount = await getUserAccount(fbUser.uid, fbUser.email || '');

      if (mode === 'login') {
        if (!existingAccount) {
          await signOut(auth);
          setErrorMsg(
            'Aucun compte inscrit trouvé pour ce compte Google. Il est impossible de se connecter sans inscription préalable. Veuillez d’abord créer votre compte dans l’onglet « Inscription ».'
          );
          return;
        }
        onRegistrationSuccess(existingAccount);
        return;
      }

      // Register mode
      if (existingAccount) {
        onRegistrationSuccess(existingAccount);
        return;
      }

      const finalDisplayName =
        displayName.trim() || fbUser.displayName || fbUser.email?.split('@')[0] || 'Utilisateur';

      if (regRole === 'client') {
        const created = await registerUserAccount({
          uid: fbUser.uid,
          email: fbUser.email || '',
          displayName: finalDisplayName,
          commune,
          phone: phone.trim() || undefined,
          avatarUrl: fbUser.photoURL || undefined,
        });
        onRegistrationSuccess(created);
      } else {
        const idToken = await fbUser.getIdToken();
        const commObj = ABIDJAN_COMMUNES.find((c) => c.name === commune) || ABIDJAN_COMMUNES[0];
        const proCat = regRole as ProCategory;
        const defaultCover =
          proCat === 'trainer'
            ? GENERATED_IMAGES.trainerHero
            : proCat === 'vet'
              ? GENERATED_IMAGES.vetClinic
              : GENERATED_IMAGES.shopKibble;

        const created = await registerProfessionalAtomic({
          uid: fbUser.uid,
          email: fbUser.email || '',
          displayName: finalDisplayName,
          avatarUrl: fbUser.photoURL || undefined,
          idToken,
          role: proCat,
          vetType: proCat === 'vet' ? regVetType : 'none',
          businessName: businessName.trim() || finalDisplayName,
          commune,
          phone: phone.trim(),
          basePriceFcfa: Number(basePrice) || 15000,
          description: description.trim(),
          lat: commObj.lat,
          lng: commObj.lng,
          coverImage: defaultCover,
          identityDocKind: identityScan.docKind,
          identityDocReference: identityScan.docReference.trim(),
          identityScanDataUrl: identityScan.scanDataUrl,
          qrPayload: identityScan.qrPayload,
          qrHash: identityScan.qrHash,
          qrScannedAt: identityScan.qrScannedAt,
        });
        onRegistrationSuccess(created);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('Fenêtre Google fermée avant la validation.');
      } else if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Authentification Google impossible. Vérifiez les fenêtres pop-up autorisées.');
      }
      if (auth.currentUser && mode === 'register') {
        const check = await getUserAccount(auth.currentUser.uid).catch(() => null);
        if (!check) {
          await signOut(auth).catch(() => {});
        }
      }
    } finally {
      if (mode === 'register') {
        onEndRegistration();
      }
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    onClearExternalError?.();

    if (mode === 'register') {
      if (!displayName.trim()) {
        setErrorMsg('Veuillez saisir votre nom complet.');
        return;
      }
      const proErr = validateProfessionalRegistration();
      if (proErr) {
        setErrorMsg(proErr);
        return;
      }
    }

    setLoading(true);
    if (mode === 'register') {
      onBeginRegistration();
    }

    try {
      if (mode === 'forgot') {
        await sendPasswordResetEmail(auth, email.trim());
        setInfoMsg('Un lien de réinitialisation a été envoyé à votre adresse e-mail.');
        return;
      }

      if (mode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const draft: PendingRegistrationDraft = {
          displayName: displayName.trim(),
          role: regRole,
          vetType: regRole === 'vet' ? regVetType : 'none',
          businessName: isProRole ? businessName.trim() : undefined,
          commune,
          phone: phone.trim(),
          basePriceFcfa: isProRole ? Number(basePrice) || 15000 : undefined,
          description: isProRole ? description.trim() : undefined,
          identityDocKind: isProRole ? identityScan.docKind : undefined,
          identityDocReference: isProRole ? identityScan.docReference.trim() : undefined,
          identityScanDataUrl: isProRole ? identityScan.scanDataUrl : undefined,
          qrPayload: isProRole ? identityScan.qrPayload : undefined,
          qrHash: isProRole ? identityScan.qrHash : undefined,
          qrScannedAt: isProRole ? identityScan.qrScannedAt : undefined,
        };
        localStorage.setItem(`uc_pending_reg_${cred.user.uid}`, JSON.stringify(draft));
        await sendEmailVerification(cred.user);
        await signOut(auth);
        setMode('login');
        setInfoMsg(
          isProRole
            ? 'Inscription professionnelle enregistrée avec votre pièce d’identité ! Validez le lien reçu par e-mail puis connectez-vous.'
            : 'Compte créé ! Validez le lien de vérification reçu par e-mail, puis connectez-vous ici.'
        );
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        if (!cred.user.emailVerified) {
          await sendEmailVerification(cred.user);
          await signOut(auth);
          setErrorMsg(
            'Votre adresse e-mail n’est pas encore vérifiée. Un nouveau lien vient de vous être envoyé.'
          );
          return;
        }
        const existingAccount = await getUserAccount(cred.user.uid, cred.user.email || '');
        const pendingDraft = localStorage.getItem(`uc_pending_reg_${cred.user.uid}`);
        if (!existingAccount && !pendingDraft) {
          await signOut(auth);
          setErrorMsg(
            'Aucun compte inscrit trouvé. Impossible de se connecter sans inscription préalable.'
          );
          return;
        }
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'La connexion par e-mail/mot de passe n’est pas activée sur ce projet Firebase. Utilisez Google ci-dessus.'
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setErrorMsg(
          'Identifiants introuvables ou incorrects. Vérifiez vos saisies ou inscrivez-vous d’abord.'
        );
      } else if (code === 'auth/email-already-in-use') {
        setErrorMsg('Cet e-mail est déjà inscrit. Passez à l’onglet « Connexion ».');
      } else if (code === 'auth/weak-password') {
        setErrorMsg('Le mot de passe doit contenir au moins 6 caractères.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de l’authentification.');
      }
    } finally {
      if (mode === 'register') {
        onEndRegistration();
      }
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0D0D0D] text-slate-900 dark:text-white flex items-center justify-center p-4 md:p-8 transition-colors">
      <div
        className={`w-full rounded-3xl bg-white dark:bg-[#1A1A1A] border border-amber-200/80 dark:border-[#D4AF37]/25 p-6 md:p-8 shadow-2xl transition-all ${
          mode === 'register' && isProRole ? 'max-w-2xl' : 'max-w-md'
        }`}
      >
        <div className="flex flex-col items-center text-center">
          <img src={OFFICIAL_LOGO_URL} alt="Univers Canin" className="w-20 h-20 object-contain" />
          <h1 className="mt-3 text-2xl font-bold font-display text-slate-900 dark:text-white">
            {mode === 'login'
              ? 'Connexion'
              : mode === 'register'
                ? 'Inscription Univers Canin'
                : 'Mot de passe oublié'}
          </h1>
          <p className="mt-1 text-xs md:text-sm text-slate-500 dark:text-neutral-400">
            {mode === 'login'
              ? 'Connectez-vous uniquement avec un compte déjà inscrit.'
              : mode === 'register'
                ? 'Créez votre compte Client ou Professionnel vérifié'
                : 'Recevez un lien de réinitialisation sécurisé'}
          </p>
        </div>

        {/* Mode Switcher Tabs */}
        {mode !== 'forgot' && (
          <div className="mt-5 grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100 dark:bg-[#111111] border border-slate-200 dark:border-white/10">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
                onClearExternalError?.();
              }}
              className={`min-h-[42px] rounded-xl text-xs font-semibold transition-all ${
                mode === 'login'
                  ? 'bg-[#D4AF37] text-[#0D0D0D] shadow'
                  : 'text-slate-600 hover:text-slate-900 dark:text-neutral-300 dark:hover:text-white'
              }`}
            >
              Connexion (déjà inscrit)
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg(null);
                onClearExternalError?.();
              }}
              className={`min-h-[42px] rounded-xl text-xs font-semibold transition-all ${
                mode === 'register'
                  ? 'bg-[#D4AF37] text-[#0D0D0D] shadow'
                  : 'text-slate-600 hover:text-slate-900 dark:text-neutral-300 dark:hover:text-white'
              }`}
            >
              Créer un compte
            </button>
          </div>
        )}

        {activeError && (
          <div className="mt-4 p-3.5 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/35 text-xs text-red-700 dark:text-red-300 leading-relaxed">
            {activeError}
          </div>
        )}
        {infoMsg && (
          <div className="mt-4 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/35 text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed">
            {infoMsg}
          </div>
        )}

        {/* Registration Account Type & Pro ID Scan Section */}
        {mode === 'register' && (
          <div className="mt-5 space-y-4">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-300">
                1. Type de compte souhaité
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { role: 'client' as UserRole, label: 'Client', accent: '#B8860B' },
                  { role: 'trainer' as UserRole, label: 'Dresseur', accent: '#4CAF50' },
                  { role: 'vet' as UserRole, label: 'Vétérinaire', accent: '#0099CC' },
                  { role: 'shop' as UserRole, label: 'Boutique', accent: '#EA580C' },
                ].map((opt) => {
                  const active = regRole === opt.role;
                  return (
                    <button
                      key={opt.role}
                      type="button"
                      onClick={() => setRegRole(opt.role)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${
                        active
                          ? 'bg-slate-100 dark:bg-[#232323] shadow-sm'
                          : 'bg-slate-50 dark:bg-[#141414] border-slate-200 dark:border-white/10 text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                      style={active ? { borderColor: opt.accent, color: opt.accent } : undefined}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {regRole === 'vet' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRegVetType('clinic')}
                  className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                    regVetType === 'clinic'
                      ? 'bg-sky-50 dark:bg-[#0099CC]/20 border-[#0099CC] text-sky-900 dark:text-white font-semibold'
                      : 'bg-slate-50 dark:bg-[#141414] border-slate-200 dark:border-white/10 text-slate-600 dark:text-neutral-300'
                  }`}
                >
                  <Building2 className="w-4 h-4 text-[#0099CC] shrink-0" />
                  <span>Clinique / Agence</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRegVetType('independent')}
                  className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                    regVetType === 'independent'
                      ? 'bg-sky-50 dark:bg-[#0099CC]/20 border-[#0099CC] text-sky-900 dark:text-white font-semibold'
                      : 'bg-slate-50 dark:bg-[#141414] border-slate-200 dark:border-white/10 text-slate-600 dark:text-neutral-300'
                  }`}
                >
                  <UserCheck className="w-4 h-4 text-[#0099CC] shrink-0" />
                  <span>Indépendant</span>
                </button>
              </div>
            )}

            {isProRole && (
              <div className="space-y-3.5 p-4 rounded-2xl bg-slate-50 dark:bg-[#121212] border border-slate-200 dark:border-white/10">
                <div className="text-xs font-semibold text-[#9A6F09] dark:text-[#D4AF37]">
                  2. Informations professionnelles & vérification QR / scan obligatoire
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-neutral-400 mb-1">
                      Nom commercial / Cabinet / Boutique *
                    </label>
                    <input
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="Ex. Élite K9 / Clinique Vet Care"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-white dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-neutral-400 mb-1">
                      Téléphone professionnel *
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-white dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-neutral-400 mb-1">
                      Commune (Abidjan)
                    </label>
                    <select
                      value={commune}
                      onChange={(e) => setCommune(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-xs text-slate-900 dark:text-white"
                    >
                      {ABIDJAN_COMMUNES.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-neutral-400 mb-1">
                      Tarif de base (FCFA)
                    </label>
                    <input
                      type="number"
                      min={1000}
                      step={500}
                      value={basePrice}
                      onChange={(e) => setBasePrice(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-white dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-xs text-slate-900 dark:text-white tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-neutral-400 mb-1">
                    Présentation courte de votre activité
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Expérience, spécialités ou services proposés..."
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-white dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-xs text-slate-900 dark:text-white"
                  />
                </div>

                <IdentityDocumentScanner
                  value={identityScan}
                  onChange={setIdentityScan}
                />
              </div>
            )}
          </div>
        )}

        <div className="mt-5">
          {mode !== 'forgot' && (
            <>
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleAuth}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-white dark:hover:bg-neutral-100 border border-slate-200 dark:border-transparent text-[#0D0D0D] font-semibold text-sm flex items-center justify-center gap-3 transition-colors shadow-sm dark:shadow-lg disabled:opacity-60"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                {mode === 'login' ? 'Se connecter avec Google' : 'S’inscrire avec Google'}
              </button>

              <div className="my-4 flex items-center gap-3 text-xs text-slate-400 dark:text-neutral-500">
                <div className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
                <span>ou par e-mail</span>
                <div className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
              </div>
            </>
          )}

          <form onSubmit={handleEmailSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-neutral-400 mb-1.5">
                  Nom complet *
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 dark:text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ex. Kouadio Marc"
                    className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-neutral-400 mb-1.5">
                Adresse e-mail
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 dark:text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="vous@exemple.com"
                  className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {mode !== 'forgot' && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-neutral-400 mb-1.5">
                  Mot de passe
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 dark:text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[46px] pl-10 pr-11 rounded-xl bg-slate-50 dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-sm text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-800 dark:text-neutral-400 dark:hover:text-white p-1"
                    aria-label="Afficher le mot de passe"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'login' && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setMode('forgot')}
                  className="text-xs font-medium text-[#9A6F09] dark:text-[#D4AF37] hover:underline"
                >
                  Mot de passe oublié ?
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B8860B] hover:brightness-110 text-[#0D0D0D] font-semibold text-sm transition-all disabled:opacity-60 shadow-sm"
            >
              {loading
                ? 'Traitement...'
                : mode === 'login'
                  ? 'Se connecter'
                  : mode === 'register'
                    ? isProRole
                      ? 'Confirmer avec pièce scannée'
                      : 'Créer mon compte Client'
                    : 'Envoyer le lien'}
            </button>
          </form>
        </div>

        <div className="mt-5 text-center text-xs text-slate-500 dark:text-neutral-400">
          {mode === 'forgot' ? (
            <button
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
              }}
              className="text-[#9A6F09] dark:text-[#D4AF37] font-semibold hover:underline"
            >
              Retour à la connexion
            </button>
          ) : mode === 'login' ? (
            <>
              Pas encore inscrit ?{' '}
              <button
                onClick={() => {
                  setMode('register');
                  setErrorMsg(null);
                  onClearExternalError?.();
                }}
                className="text-[#9A6F09] dark:text-[#D4AF37] font-semibold hover:underline"
              >
                Créer un compte
              </button>
            </>
          ) : (
            <>
              Déjà inscrit ?{' '}
              <button
                onClick={() => {
                  setMode('login');
                  setErrorMsg(null);
                  onClearExternalError?.();
                }}
                className="text-[#9A6F09] dark:text-[#D4AF37] font-semibold hover:underline"
              >
                Se connecter
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface RoleSelectionScreenProps {
  user: UserAccount;
  onComplete: (updatedRole: UserRole, vetType: VetSubType) => void;
  onCancel?: () => void;
}

const ROLE_CARDS: {
  role: UserRole;
  title: string;
  desc: string;
  accent: string;
  icon: React.ReactNode;
}[] = [
  {
    role: 'client',
    title: 'Je suis un Client',
    desc: 'Je cherche un dresseur, un vétérinaire ou une boutique canine.',
    accent: '#D4AF37',
    icon: <Dog className="w-6 h-6" />,
  },
  {
    role: 'trainer',
    title: 'Je suis un Dresseur',
    desc: 'Je propose des séances d’éducation, d’agilité et de comportement.',
    accent: '#4CAF50',
    icon: <Compass className="w-6 h-6" />,
  },
  {
    role: 'vet',
    title: 'Je suis un Vétérinaire',
    desc: 'Clinique vétérinaire / agence ou vétérinaire indépendant.',
    accent: '#0099CC',
    icon: <Stethoscope className="w-6 h-6" />,
  },
  {
    role: 'shop',
    title: 'Je gère une Boutique',
    desc: 'Je vends alimentation, sellerie, jouets et produits d’hygiène.',
    accent: '#EA580C',
    icon: <ShoppingBag className="w-6 h-6" />,
  },
];

export const RoleSelectionScreen: React.FC<RoleSelectionScreenProps> = ({
  user,
  onComplete,
  onCancel,
}) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>(user.role || 'client');
  const [vetType, setVetType] = useState<VetSubType>(
    user.vetType && user.vetType !== 'none' ? user.vetType : 'clinic'
  );
  const [step, setStep] = useState<'role' | 'pro-setup'>('role');
  const [businessName, setBusinessName] = useState(user.displayName || '');
  const [commune, setCommune] = useState(user.commune || 'Cocody');
  const [phone, setPhone] = useState(user.phone || '+225 07 00 00 00 00');
  const [basePrice, setBasePrice] = useState('15000');
  const [description, setDescription] = useState('');
  const [identityScan, setIdentityScan] = useState<ScannedIdentityPayload>({
    docKind: user.identityDocKind || 'CNI',
    docReference: user.identityDocReference || '',
    scanDataUrl: '',
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleConfirmRole = async () => {
    setErrorMsg(null);
    if (selectedRole === 'client') {
      setSaving(true);
      await updateUserAccount(user.uid, { role: 'client', vetType: 'none' });
      setSaving(false);
      onComplete('client', 'none');
      return;
    }
    setStep('pro-setup');
  };

  const handleSaveProOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (identityScan.docReference.trim().length < 4 || !identityScan.scanDataUrl) {
      setErrorMsg(
        'Vous devez obligatoirement scanner le QR code ou la photo de votre pièce (CNI, passeport, extrait de naissance ou RCCM) et renseigner son numéro pour activer un compte professionnel.'
      );
      return;
    }

    const fbUser = auth.currentUser;
    if (!fbUser) {
      setErrorMsg('Session expirée. Veuillez vous reconnecter.');
      return;
    }

    setSaving(true);
    try {
      const idToken = await fbUser.getIdToken();
      const chosenVet: VetSubType = selectedRole === 'vet' ? vetType : 'none';
      const commObj = ABIDJAN_COMMUNES.find((c) => c.name === commune) || ABIDJAN_COMMUNES[0];
      const proCat = selectedRole as ProCategory;
      const defaultCover =
        proCat === 'trainer'
          ? GENERATED_IMAGES.trainerHero
          : proCat === 'vet'
            ? GENERATED_IMAGES.vetClinic
            : GENERATED_IMAGES.shopKibble;

      await registerProfessionalAtomic({
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        idToken,
        role: proCat,
        vetType: chosenVet,
        businessName: businessName.trim() || user.displayName,
        commune,
        phone,
        basePriceFcfa: Number(basePrice) || 15000,
        description,
        lat: commObj.lat,
        lng: commObj.lng,
        coverImage: defaultCover,
        identityDocKind: identityScan.docKind,
        identityDocReference: identityScan.docReference.trim(),
        identityScanDataUrl: identityScan.scanDataUrl,
        qrPayload: identityScan.qrPayload,
        qrHash: identityScan.qrHash,
        qrScannedAt: identityScan.qrScannedAt,
      });
      onComplete(selectedRole, chosenVet);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erreur lors de la création du profil professionnel.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0D0D0D] text-slate-900 dark:text-white flex items-center justify-center p-4 md:p-8 transition-colors">
      <div className="w-full max-w-2xl rounded-3xl bg-white dark:bg-[#1A1A1A] border border-amber-200/80 dark:border-[#D4AF37]/25 p-6 md:p-8 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src={OFFICIAL_LOGO_URL} alt="Univers Canin" className="w-12 h-12 object-contain" />
            <div>
              <h1 className="text-xl font-bold font-display text-slate-900 dark:text-white">
                {step === 'role'
                  ? 'Choisissez votre type de compte'
                  : 'Configuration de votre espace professionnel'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-neutral-400">
                {step === 'role'
                  ? 'Sélectionnez le profil qui correspond à votre activité'
                  : 'Scannez votre pièce d’identité pour confirmer votre profil professionnel'}
              </p>
            </div>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] text-xs text-slate-700 dark:text-neutral-300 dark:hover:text-white"
            >
              Annuler
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="mt-4 p-3.5 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/35 text-xs text-red-700 dark:text-red-300 leading-relaxed">
            {errorMsg}
          </div>
        )}

        {step === 'role' ? (
          <div className="mt-6 space-y-3">
            {ROLE_CARDS.map((card) => {
              const active = selectedRole === card.role;
              return (
                <button
                  key={card.role}
                  type="button"
                  onClick={() => setSelectedRole(card.role)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center gap-4 min-h-[76px] ${
                    active
                      ? 'bg-amber-50/70 dark:bg-[#232323] border-[#D4AF37] shadow-[0_0_20px_rgba(212,175,55,0.12)]'
                      : 'bg-slate-50 dark:bg-[#141414] border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/25'
                  }`}
                >
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${card.accent}20`, color: card.accent }}
                  >
                    {card.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm text-slate-900 dark:text-white">
                      {card.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                      {card.desc}
                    </div>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      active ? 'border-[#D4AF37]' : 'border-slate-300 dark:border-neutral-600'
                    }`}
                  >
                    {active && <div className="w-2.5 h-2.5 rounded-full bg-[#D4AF37]" />}
                  </div>
                </button>
              );
            })}

            {selectedRole === 'vet' && (
              <div className="p-4 rounded-2xl bg-sky-50 dark:bg-[#0099CC]/10 border border-sky-200 dark:border-[#0099CC]/30 space-y-2.5">
                <p className="text-xs font-semibold text-sky-700 dark:text-[#5CD4FF]">
                  Précisez votre structure vétérinaire :
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setVetType('clinic')}
                    className={`p-3 rounded-xl border text-left text-xs flex items-center gap-2.5 min-h-[48px] ${
                      vetType === 'clinic'
                        ? 'bg-sky-100 dark:bg-[#0099CC]/25 border-[#0099CC] text-sky-900 dark:text-white font-semibold'
                        : 'bg-white dark:bg-[#141414] border-slate-200 dark:border-white/10 text-slate-700 dark:text-neutral-300'
                    }`}
                  >
                    <Building2 className="w-4 h-4 text-[#0099CC] shrink-0" />
                    <span>Clinique ou agence vétérinaire</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVetType('independent')}
                    className={`p-3 rounded-xl border text-left text-xs flex items-center gap-2.5 min-h-[48px] ${
                      vetType === 'independent'
                        ? 'bg-sky-100 dark:bg-[#0099CC]/25 border-[#0099CC] text-sky-900 dark:text-white font-semibold'
                        : 'bg-white dark:bg-[#141414] border-slate-200 dark:border-white/10 text-slate-700 dark:text-neutral-300'
                    }`}
                  >
                    <UserCheck className="w-4 h-4 text-[#0099CC] shrink-0" />
                    <span>Vétérinaire indépendant</span>
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={saving}
              onClick={handleConfirmRole}
              className="w-full mt-4 min-h-[48px] rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B8860B] hover:brightness-110 text-[#0D0D0D] font-semibold text-sm transition-all shadow-sm"
            >
              {saving ? 'Enregistrement...' : 'Suivant'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSaveProOnboarding} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-neutral-400 mb-1.5">
                Nom commercial / Cabinet / Boutique *
              </label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Ex. Clinique Saint-Hubert"
                className="w-full min-h-[46px] px-4 rounded-xl bg-slate-50 dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-neutral-400 mb-1.5">
                  Commune (Abidjan)
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 dark:text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <select
                    value={commune}
                    onChange={(e) => setCommune(e.target.value)}
                    className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-sm text-slate-900 dark:text-white"
                  >
                    {ABIDJAN_COMMUNES.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-neutral-400 mb-1.5">
                  Tarif de base (FCFA)
                </label>
                <input
                  type="number"
                  min={1000}
                  step={500}
                  required
                  value={basePrice}
                  onChange={(e) => setBasePrice(e.target.value)}
                  className="w-full min-h-[46px] px-4 rounded-xl bg-slate-50 dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-sm text-slate-900 dark:text-white tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-neutral-400 mb-1.5">
                Téléphone professionnel *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full min-h-[46px] px-4 rounded-xl bg-slate-50 dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-neutral-400 mb-1.5">
                Présentation de vos services
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Décrivez votre expérience, vos certifications et vos spécialités..."
                className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-sm text-slate-900 dark:text-white"
              />
            </div>

            <IdentityDocumentScanner
              value={identityScan}
              onChange={setIdentityScan}
            />

            <div className="p-3 rounded-xl bg-amber-50 dark:bg-[#D4AF37]/10 border border-amber-200 dark:border-[#D4AF37]/25 text-xs text-slate-700 dark:text-neutral-200 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#9A6F09] dark:text-[#D4AF37] shrink-0 mt-0.5" />
              <span>
                Votre pièce d’identité scannée est transmise de manière sécurisée pour valider l’ouverture de votre espace professionnel.
              </span>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep('role')}
                className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2C2C2C] text-sm font-medium text-slate-700 dark:text-neutral-200 min-h-[46px]"
              >
                Retour
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 min-h-[46px] rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-[#0D0D0D] font-semibold text-sm hover:brightness-110 transition-all disabled:opacity-60 shadow-sm"
              >
                {saving ? 'Validation du scan...' : 'Confirmer et créer mon espace'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

