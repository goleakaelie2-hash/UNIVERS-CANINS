import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  FileBadge,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { IdentityDocKind } from '../types';
import {
  compressImageToDataUrl,
  detectQrFromImageElement,
  parseBusinessIdentityQr,
  ParsedQrField,
  ParsedQrVerification,
} from '../utils/qrVerification';
import { QrCodeScanner } from './QrCodeScanner';

export interface ScannedIdentityPayload {
  docKind: IdentityDocKind;
  docReference: string;
  scanDataUrl: string;
  qrPayload?: string;
  qrHash?: string;
  qrScannedAt?: string;
  qrFields?: ParsedQrField[];
  qrExtractedReference?: string;
}

interface IdentityDocumentScannerProps {
  value: ScannedIdentityPayload;
  onChange: (next: ScannedIdentityPayload) => void;
  accentColor?: string;
}

const DOC_OPTIONS: { kind: IdentityDocKind; label: string; placeholder: string }[] = [
  {
    kind: 'CNI',
    label: "Pièce d'identité (CNI)",
    placeholder: 'Ex. CI-0123456789',
  },
  {
    kind: 'Passeport',
    label: 'Passeport',
    placeholder: 'Ex. 22AB12345',
  },
  {
    kind: 'Extrait de naissance',
    label: 'Extrait de naissance',
    placeholder: 'Ex. EXT-2026-0481',
  },
  {
    kind: 'RCCM',
    label: 'Registre Commerce (RCCM)',
    placeholder: 'Ex. CI-ABJ-03-2024-B12-00412',
  },
];

export const IdentityDocumentScanner: React.FC<IdentityDocumentScannerProps> = ({
  value,
  onChange,
  accentColor = '#D4AF37',
}) => {
  const [scanMode, setScanMode] = useState<'qr' | 'photo'>('qr');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {
        // Auto-play handled by muted + playsInline
      });
    }
  }, [cameraActive]);

  const handleStartClassicCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Caméra directe indisponible dans ce navigateur. Utilisez « Importer / Photo directe ».'
      );
      return;
    }
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      streamRef.current = stream;
      setCameraActive(true);
    } catch {
      setCameraError(
        'Accès à la caméra refusé ou indisponible. Vous pouvez importer une photo ou un scan depuis votre appareil.'
      );
    }
  };

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('Flux vidéo non prêt, réessayez dans un instant.');
      return;
    }
    try {
      const dataUrl = compressImageToDataUrl(video, video.videoWidth, video.videoHeight);
      onChange({ ...value, scanDataUrl: dataUrl });
      stopCamera();
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Erreur lors de la capture.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCameraError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setCameraError('Veuillez sélectionner une image nette (JPEG, PNG ou WebP) de votre pièce.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        try {
          const dataUrl = compressImageToDataUrl(img, img.naturalWidth, img.naturalHeight);
          const rawQr = await detectQrFromImageElement(img).catch(() => null);
          if (rawQr) {
            const parsed = await parseBusinessIdentityQr(rawQr);
            onChange({
              ...value,
              docKind: value.docKind,
              docReference:
                value.docReference.trim() || parsed.extractedReference || value.docReference,
              scanDataUrl: dataUrl,
              qrPayload: parsed.raw,
              qrHash: parsed.sha256,
              qrScannedAt: parsed.scannedAt,
              qrFields: parsed.fields,
              qrExtractedReference: parsed.extractedReference,
            });
          } else {
            onChange({ ...value, scanDataUrl: dataUrl });
          }
        } catch (err) {
          setCameraError(err instanceof Error ? err.message : 'Impossible de lire cette image.');
        }
      };
      img.onerror = () => setCameraError('Image corrompue ou illisible.');
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleQrVerified = ({
    parsed,
    scanDataUrl,
  }: {
    parsed: ParsedQrVerification;
    scanDataUrl: string;
  }) => {
    const nextKind = parsed.extractedDocKind || value.docKind;
    const nextRef =
      value.docReference.trim().length >= 4
        ? value.docReference
        : parsed.extractedReference || value.docReference;

    onChange({
      ...value,
      docKind: nextKind,
      docReference: nextRef,
      scanDataUrl,
      qrPayload: parsed.raw,
      qrHash: parsed.sha256,
      qrScannedAt: parsed.scannedAt,
      qrFields: parsed.fields,
      qrExtractedReference: parsed.extractedReference,
    });
  };

  const handleClearScan = () => {
    onChange({
      ...value,
      scanDataUrl: '',
      qrPayload: undefined,
      qrHash: undefined,
      qrScannedAt: undefined,
      qrFields: undefined,
      qrExtractedReference: undefined,
    });
  };

  const activeDocMeta = DOC_OPTIONS.find((d) => d.kind === value.docKind) || DOC_OPTIONS[0];

  return (
    <div
      className="p-4 rounded-2xl bg-slate-50 dark:bg-[#141414] border space-y-3.5"
      style={{ borderColor: `${accentColor}45` }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
            style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
          >
            <FileBadge className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              Vérification d’identité & document pro (QR Code ou Scan)
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5 leading-relaxed">
              Scannez le QR code ou la photo de votre CNI, passeport, extrait de naissance ou
              Registre de Commerce (RCCM) pour activer votre compte professionnel.
            </p>
          </div>
        </div>
        {value.scanDataUrl && (
          <span className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1 shrink-0">
            <CheckCircle2 className="w-3 h-3" />
            {value.qrHash ? 'QR vérifié' : 'Scanné'}
          </span>
        )}
      </div>

      {/* Document Kind Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {DOC_OPTIONS.map((opt) => {
          const active = value.docKind === opt.kind;
          return (
            <button
              key={opt.kind}
              type="button"
              onClick={() => onChange({ ...value, docKind: opt.kind })}
              className={`px-3 py-2.5 rounded-xl border text-left text-[11px] font-semibold transition-all min-h-[42px] ${
                active
                  ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-slate-900 dark:text-white'
                  : 'bg-white dark:bg-[#1E1E1E] border-slate-200 dark:border-white/10 text-slate-600 dark:text-neutral-300 hover:border-slate-300 dark:hover:border-white/25'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Document Reference / Number */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-1">
          <label className="block text-[11px] font-medium text-slate-700 dark:text-neutral-300">
            Numéro / Référence du document ({value.docKind}) *
          </label>
          {value.qrExtractedReference &&
            value.qrExtractedReference !== value.docReference.trim() && (
              <button
                type="button"
                onClick={() =>
                  onChange({ ...value, docReference: value.qrExtractedReference || value.docReference })
                }
                className="text-[10px] font-semibold text-[#9A6F09] dark:text-[#D4AF37] hover:underline flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" />
                Appliquer réf. QR ({value.qrExtractedReference})
              </button>
            )}
        </div>
        <input
          type="text"
          value={value.docReference}
          onChange={(e) => onChange({ ...value, docReference: e.target.value })}
          placeholder={activeDocMeta.placeholder}
          maxLength={80}
          className="w-full min-h-[42px] px-3.5 rounded-xl bg-white dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-xs text-slate-900 dark:text-white"
        />
      </div>

      {/* Mode Switcher when no scan captured yet */}
      {!value.scanDataUrl && (
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-200/70 dark:bg-[#1E1E1E] border border-slate-200 dark:border-white/10">
          <button
            type="button"
            onClick={() => {
              stopCamera();
              setCameraError(null);
              setScanMode('qr');
            }}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
              scanMode === 'qr'
                ? 'bg-white dark:bg-[#2B2B2B] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <QrCode className="w-3.5 h-3.5 text-[#9A6F09] dark:text-[#D4AF37]" />
            Scanner QR Code
          </button>
          <button
            type="button"
            onClick={() => {
              setCameraError(null);
              setScanMode('photo');
            }}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
              scanMode === 'photo'
                ? 'bg-white dark:bg-[#2B2B2B] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Camera className="w-3.5 h-3.5 text-[#9A6F09] dark:text-[#D4AF37]" />
            Photo / Scan classique
          </button>
        </div>
      )}

      {/* Scanned / QR Verified Result Card */}
      {value.scanDataUrl ? (
        <div className="rounded-2xl bg-white dark:bg-[#0D0D0D] border border-emerald-300 dark:border-emerald-500/30 p-3.5 space-y-3">
          {value.qrPayload && value.qrHash && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <QrCode className="w-4 h-4 shrink-0" />
                  QR Code vérifié cryptographiquement
                </span>
                <span className="text-[10px] font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                  SHA-256 : {value.qrHash.slice(0, 14)}…
                </span>
              </div>

              {value.qrFields && value.qrFields.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                  {value.qrFields.map((field) => (
                    <div
                      key={`${field.label}-${field.value}`}
                      className="px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-[#141414] border border-emerald-200/80 dark:border-white/10 text-[11px]"
                    >
                      <span className="text-slate-500 dark:text-neutral-400">{field.label} : </span>
                      <span className="font-semibold text-slate-900 dark:text-white break-all">
                        {field.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="text-[10px] font-mono text-slate-600 dark:text-neutral-400 break-all bg-white/70 dark:bg-black/40 px-2.5 py-1.5 rounded-lg border border-slate-200/80 dark:border-white/5">
                Données QR : {value.qrPayload.slice(0, 180)}
                {value.qrPayload.length > 180 ? '…' : ''}
              </div>
            </div>
          )}

          <div className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-white/10 bg-slate-900 dark:bg-black">
            <img
              src={value.scanDataUrl}
              alt={`Scan ${value.docKind}`}
              className="w-full max-h-48 object-contain mx-auto"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 font-medium">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              {value.docKind} prêt pour validation administrateur
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  handleClearScan();
                  setScanMode('qr');
                }}
                className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2F2F2F] text-slate-700 dark:text-neutral-200 flex items-center gap-1 font-medium"
              >
                <QrCode className="w-3.5 h-3.5 text-[#9A6F09] dark:text-[#D4AF37]" />
                Rescanner QR
              </button>
              <button
                type="button"
                onClick={handleClearScan}
                className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2F2F2F] text-slate-700 dark:text-neutral-200 flex items-center gap-1 font-medium"
              >
                <RefreshCw className="w-3 h-3 text-[#9A6F09] dark:text-[#D4AF37]" />
                Changer
              </button>
            </div>
          </div>
        </div>
      ) : scanMode === 'qr' ? (
        <QrCodeScanner
          docKindLabel={value.docKind}
          accentColor={accentColor}
          onQrScanned={handleQrVerified}
          onImageFallback={(dataUrl) => onChange({ ...value, scanDataUrl: dataUrl })}
        />
      ) : (
        <div className="space-y-3">
          {cameraError && (
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-[11px] text-amber-800 dark:text-amber-200">
              {cameraError}
            </div>
          )}

          {cameraActive ? (
            <div className="relative rounded-2xl overflow-hidden bg-black border border-[#D4AF37]/40">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="w-full max-h-64 object-cover"
              />
              <div className="absolute inset-4 border-2 border-dashed border-[#D4AF37]/80 rounded-xl pointer-events-none flex items-end justify-center pb-2">
                <span className="px-2.5 py-1 rounded-md bg-black/70 text-[10px] text-[#F5DC82] font-medium">
                  Alignez votre {value.docKind} dans le cadre
                </span>
              </div>
              <div className="p-3 bg-white dark:bg-[#121212] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={stopCamera}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#232323] text-xs font-medium text-slate-700 dark:text-neutral-300 flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" /> Annuler
                </button>
                <button
                  type="button"
                  onClick={handleCaptureFrame}
                  className="flex-1 min-h-[40px] py-2.5 rounded-xl bg-[#D4AF37] text-[#0D0D0D] text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Camera className="w-4 h-4" /> Capturer le scan
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleStartClassicCamera}
                className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/45 text-xs font-semibold text-[#785300] dark:text-[#F5DC82] flex items-center justify-center gap-2 transition-colors"
              >
                <Camera className="w-4 h-4 text-[#9A6F09] dark:text-[#D4AF37]" />
                Photographier la pièce
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-100 dark:bg-[#232323] dark:hover:bg-[#2C2C2C] border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-800 dark:text-white flex items-center justify-center gap-2 transition-colors"
              >
                <Upload className="w-4 h-4 text-[#9A6F09] dark:text-[#D4AF37]" />
                Importer / Photo directe
              </button>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      )}
    </div>
  );
};
