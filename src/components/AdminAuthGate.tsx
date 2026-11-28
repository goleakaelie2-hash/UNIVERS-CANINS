import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { auth, OFFICIAL_LOGO_URL } from '../lib/firebase';

interface AdminAuthGateProps {
  onAuthenticated: (token: string) => void;
  onCancel: () => void;
}

export const AdminAuthGate: React.FC<AdminAuthGateProps> = ({
  onAuthenticated,
  onCancel,
}) => {
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [portalEmail, setPortalEmail] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadStatus = async () => {
      setCheckingStatus(true);
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) {
          if (!cancelled) setError('Session Firebase requise.');
          return;
        }
        const resp = await fetch('/api/v1/admin/status', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await resp.json()) as {
          configured?: boolean;
          portalEmail?: string;
          error?: string;
        };
        if (!resp.ok) {
          if (!cancelled) setError(data.error || 'Accès refusé.');
          return;
        }
        if (!cancelled) {
          setConfigured(Boolean(data.configured));
          if (data.portalEmail) {
            setPortalEmail(data.portalEmail);
          }
        }
      } catch {
        if (!cancelled) {
          setError('Impossible de joindre le serveur d’administration.');
        }
      } finally {
        if (!cancelled) setCheckingStatus(false);
      }
    };
    loadStatus();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!configured && password !== confirmPassword) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setSubmitting(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        setError('Session expirée. Reconnectez-vous d’abord.');
        return;
      }

      const endpoint = configured ? '/api/v1/admin/login' : '/api/v1/admin/bootstrap';
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });
      const data = (await resp.json()) as {
        token?: string;
        error?: string;
      };

      if (!resp.ok || !data.token) {
        setError(data.error || 'Identifiants administrateur invalides.');
        return;
      }

      setPassword('');
      setConfirmPassword('');
      onAuthenticated(data.token);
    } catch {
      setError('Erreur réseau lors de la connexion administrateur.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#F6F7F9] dark:bg-[#0D0D0D] overflow-y-auto flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-3xl bg-gradient-to-b from-purple-50/70 via-white to-white dark:from-[#1E1428] dark:via-[#171717] dark:to-[#111111] border border-purple-200 dark:border-[#B100CD]/40 p-6 sm:p-7 shadow-2xl shadow-purple-900/10 dark:shadow-[#7600BC]/15 space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2E2E2E] text-xs font-semibold text-slate-700 dark:text-neutral-300 flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Fermer
          </button>
          <span className="px-2.5 py-1 rounded-lg bg-purple-100 dark:bg-[#7600BC]/25 border border-purple-200 dark:border-[#B100CD]/40 text-[11px] font-semibold text-purple-700 dark:text-[#E879F9] flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            Accès Créateur
          </span>
        </div>

        <div className="text-center space-y-2">
          <img
            src={OFFICIAL_LOGO_URL}
            alt="Univers Canin"
            className="w-16 h-16 mx-auto object-contain"
          />
          <h2 className="text-xl font-bold font-display text-slate-900 dark:text-white">
            {configured ? 'Connexion Administration' : 'Initialiser le mot de passe Admin'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-neutral-400">
            {configured
              ? 'Entrez votre adresse Gmail administrateur et votre mot de passe pour ouvrir le tableau de bord.'
              : `Première activation pour ${portalEmail || 'le compte administrateur'} : définissez votre mot de passe serveur (haché et protégé).`}
          </p>
        </div>

        {checkingStatus ? (
          <div className="py-8 flex flex-col items-center gap-2 text-xs text-slate-500 dark:text-neutral-400">
            <Loader2 className="w-6 h-6 animate-spin text-purple-600 dark:text-[#E879F9]" />
            <span>Vérification sécurisée en cours...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" autoComplete="off">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block">
                Adresse Gmail administrateur
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 dark:text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="exemple@gmail.com"
                  autoComplete="off"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 dark:bg-[#111111] border border-slate-200 dark:border-white/15 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-600 focus:outline-none focus:border-[#7600BC] dark:focus:border-[#B100CD]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block">
                {configured ? 'Mot de passe administrateur' : 'Définir le mot de passe administrateur'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 dark:text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={configured ? 1 : 8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  autoComplete="new-password"
                  className="w-full pl-10 pr-11 py-3 rounded-xl bg-slate-50 dark:bg-[#111111] border border-slate-200 dark:border-white/15 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-600 focus:outline-none focus:border-[#7600BC] dark:focus:border-[#B100CD]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-neutral-400 hover:text-slate-700 dark:hover:text-white p-1"
                  aria-label={showPassword ? 'Masquer' : 'Afficher'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {!configured && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block">
                  Confirmer le mot de passe
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 dark:text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••••••"
                    autoComplete="new-password"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 dark:bg-[#111111] border border-slate-200 dark:border-white/15 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-600 focus:outline-none focus:border-[#7600BC] dark:focus:border-[#B100CD]"
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/40 text-xs text-red-700 dark:text-red-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-[#7600BC] hover:bg-[#9300E8] disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Vérification...
                </>
              ) : configured ? (
                'Se connecter à l’administration'
              ) : (
                'Enregistrer & ouvrir l’administration'
              )}
            </button>
          </form>
        )}

        <p className="text-[11px] text-center text-slate-500 dark:text-neutral-500">
          À chaque fermeture ou sortie de cette page, la session administrateur est automatiquement
          déconnectée.
        </p>
      </div>
    </div>
  );
};
