import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Flashlight,
  QrCode,
  RefreshCw,
  ShieldCheck,
  SwitchCamera,
  Upload,
  X,
} from 'lucide-react';
import {
  compressImageToDataUrl,
  detectQrFromCanvas,
  detectQrFromImageElement,
  parseBusinessIdentityQr,
  ParsedQrVerification,
} from '../utils/qrVerification';

export type CameraPermissionState = 'checking' | 'prompt' | 'granted' | 'denied' | 'unsupported';

interface QrCodeScannerProps {
  docKindLabel: string;
  onQrScanned: (result: { parsed: ParsedQrVerification; scanDataUrl: string }) => void;
  onImageFallback?: (scanDataUrl: string) => void;
  accentColor?: string;
}

export const QrCodeScanner: React.FC<QrCodeScannerProps> = ({
  docKindLabel,
  onQrScanned,
  onImageFallback,
  accentColor = '#D4AF37',
}) => {
  const [permissionState, setPermissionState] = useState<CameraPermissionState>('checking');
  const [cameraActive, setCameraActive] = useState(false);
  const [startingCamera, setStartingCamera] = useState(false);
  const [scannerStatus, setScannerStatus] = useState<string>(
    'Pointez la caméra vers le QR code de votre document.'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noQrUploadDataUrl, setNoQrUploadDataUrl] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scanLockRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setTorchSupported(false);
    setTorchOn(false);
    scanLockRef.current = false;
  }, []);

  const checkCameraPermission = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setPermissionState('unsupported');
      return;
    }
    if (!navigator.permissions?.query) {
      setPermissionState('prompt');
      return;
    }
    try {
      const status = await navigator.permissions.query({ name: 'camera' as PermissionName });
      const mapState = (s: PermissionState): CameraPermissionState =>
        s === 'granted' ? 'granted' : s === 'denied' ? 'denied' : 'prompt';
      setPermissionState(mapState(status.state));
      status.onchange = () => {
        setPermissionState(mapState(status.state));
      };
    } catch {
      setPermissionState('prompt');
    }
  }, []);

  useEffect(() => {
    checkCameraPermission();
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, [checkCameraPermission]);

  const startCameraStream = useCallback(
    async (explicitDeviceId?: string) => {
      setErrorMsg(null);
      setNoQrUploadDataUrl(null);

      if (!navigator.mediaDevices?.getUserMedia) {
        setPermissionState('unsupported');
        setErrorMsg(
          'La caméra directe n’est pas disponible dans ce navigateur. Importez une photo contenant le QR code.'
        );
        return;
      }

      stopCamera();
      setStartingCamera(true);

      try {
        const videoConstraints: MediaTrackConstraints = explicitDeviceId
          ? {
              deviceId: { exact: explicitDeviceId },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            }
          : {
              facingMode: { ideal: 'environment' },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            };

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: videoConstraints,
            audio: false,
          });
        } catch (firstErr) {
          const errName = (firstErr as { name?: string })?.name || '';
          if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
            throw firstErr;
          }
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        streamRef.current = stream;
        setPermissionState('granted');
        setCameraActive(true);
        setScannerStatus('Recherche du QR code en cours...');

        const [track] = stream.getVideoTracks();
        if (track) {
          const settings = track.getSettings?.();
          if (settings?.deviceId) {
            setSelectedDeviceId(settings.deviceId);
          }
          const caps = track.getCapabilities?.() as MediaTrackCapabilities & { torch?: boolean };
          setTorchSupported(Boolean(caps?.torch));
        }

        if (navigator.mediaDevices.enumerateDevices) {
          const allDevices = await navigator.mediaDevices.enumerateDevices();
          setDevices(allDevices.filter((d) => d.kind === 'videoinput'));
        }
      } catch (err) {
        const errName = (err as { name?: string })?.name || '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setPermissionState('denied');
          setErrorMsg(
            'Autorisation caméra refusée. Activez l’accès caméra dans les paramètres de votre navigateur ou importez une image.'
          );
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setErrorMsg(
            'Aucune caméra détectée sur cet appareil. Utilisez « Importer une image QR ».'
          );
        } else {
          setErrorMsg(
            'Impossible d’ouvrir la caméra pour le scanner QR. Vérifiez qu’aucune autre application ne l’utilise.'
          );
        }
      } finally {
        setStartingCamera(false);
      }
    },
    [stopCamera]
  );

  // Attach MediaStream to <video> element once active
  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {
        // Handled via autoPlay + muted + playsInline
      });
    }
  }, [cameraActive]);

  // Real-time QR scanning loop while camera stream is active
  useEffect(() => {
    if (!cameraActive) return;

    if (!scanCanvasRef.current) {
      scanCanvasRef.current = document.createElement('canvas');
    }

    const intervalId = window.setInterval(async () => {
      if (scanLockRef.current) return;
      const video = videoRef.current;
      const canvas = scanCanvasRef.current;
      if (!video || !canvas || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
        return;
      }

      scanLockRef.current = true;
      try {
        const maxScanWidth = 720;
        const scale = video.videoWidth > maxScanWidth ? maxScanWidth / video.videoWidth : 1;
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const rawQr = await detectQrFromCanvas(canvas);
        if (rawQr) {
          setScannerStatus('QR code détecté ! Vérification cryptographique...');
          const scanDataUrl = compressImageToDataUrl(video, video.videoWidth, video.videoHeight);
          const parsed = await parseBusinessIdentityQr(rawQr);
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(70);
          }
          stopCamera();
          onQrScanned({ parsed, scanDataUrl });
        }
      } catch {
        // Ignore transient frame read failures
      } finally {
        scanLockRef.current = false;
      }
    }, 180);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [cameraActive, onQrScanned, stopCamera]);

  const handleToggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const handleSwitchCamera = () => {
    if (devices.length < 2) return;
    const currentIdx = devices.findIndex((d) => d.deviceId === selectedDeviceId);
    const nextDevice = devices[(currentIdx + 1) % devices.length];
    if (nextDevice?.deviceId) {
      startCameraStream(nextDevice.deviceId);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    setNoQrUploadDataUrl(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Sélectionnez une image valide (JPEG, PNG ou WebP) contenant votre QR code.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        try {
          const scanDataUrl = compressImageToDataUrl(img, img.naturalWidth, img.naturalHeight);
          const rawQr = await detectQrFromImageElement(img);
          if (rawQr) {
            const parsed = await parseBusinessIdentityQr(rawQr);
            onQrScanned({ parsed, scanDataUrl });
          } else {
            setNoQrUploadDataUrl(scanDataUrl);
            setErrorMsg(
              'Aucun QR code n’a pu être décodé dans cette image. Essayez une capture plus nette ou utilisez l’image comme scan classique.'
            );
          }
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : 'Erreur de lecture du QR code.');
        }
      };
      img.onerror = () => setErrorMsg('Image corrompue ou illisible.');
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-3">
      {/* Camera Permission Status Header */}
      <div className="p-3 rounded-xl bg-white dark:bg-[#1B1B1B] border border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
            style={{ backgroundColor: `${accentColor}1E`, color: accentColor }}
          >
            <QrCode className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <span>Lecteur QR sécurisé ({docKindLabel})</span>
              <span className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                ·{' '}
                {permissionState === 'granted'
                  ? 'Caméra autorisée'
                  : permissionState === 'denied'
                    ? 'Accès caméra bloqué'
                    : permissionState === 'unsupported'
                      ? 'Caméra indisponible'
                      : 'Autorisation requise'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5 leading-relaxed">
              L’accès caméra sert uniquement à lire le QR code officiel de votre document et à en
              générer l’empreinte SHA-256.
            </p>
          </div>
        </div>

        {permissionState === 'denied' && (
          <button
            type="button"
            onClick={checkCameraPermission}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#262626] dark:hover:bg-[#323232] text-[11px] font-semibold text-slate-800 dark:text-neutral-200 flex items-center gap-1.5 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Revérifier
          </button>
        )}
      </div>

      {/* Permission Denied Guidance */}
      {permissionState === 'denied' && !cameraActive && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 space-y-2 text-[11px] text-amber-900 dark:text-amber-200">
          <div className="font-semibold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Autorisation caméra requise dans le navigateur
          </div>
          <p className="leading-relaxed">
            Cliquez sur l’icône de cadenas ou de paramètres à gauche de la barre d’adresse,
            autorisez l’accès à la <strong>Caméra</strong> pour ce site, puis cliquez sur « Réessayer »
            ou importez directement une image contenant le QR code.
          </p>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-[11px] text-red-700 dark:text-red-300 space-y-2">
          <div>{errorMsg}</div>
          {noQrUploadDataUrl && onImageFallback && (
            <button
              type="button"
              onClick={() => {
                onImageFallback(noQrUploadDataUrl);
                setNoQrUploadDataUrl(null);
                setErrorMsg(null);
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#232323] border border-red-200 dark:border-white/15 text-[11px] font-semibold text-slate-800 dark:text-white hover:bg-slate-50 dark:hover:bg-[#2C2C2C]"
            >
              Conserver quand même cette photo comme justificatif
            </button>
          )}
        </div>
      )}

      {/* Live QR Viewfinder */}
      {cameraActive ? (
        <div className="relative rounded-2xl overflow-hidden bg-black border border-[#D4AF37]/50">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="w-full h-64 sm:h-72 object-cover"
          />

          {/* QR Reticle Overlay */}
          <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-6">
            <div className="relative w-44 h-44 sm:w-48 sm:h-48">
              {/* 4 Corner Brackets */}
              <span className="absolute top-0 left-0 w-7 h-7 border-t-4 border-l-4 border-[#D4AF37] rounded-tl-xl" />
              <span className="absolute top-0 right-0 w-7 h-7 border-t-4 border-r-4 border-[#D4AF37] rounded-tr-xl" />
              <span className="absolute bottom-0 left-0 w-7 h-7 border-b-4 border-l-4 border-[#D4AF37] rounded-bl-xl" />
              <span className="absolute bottom-0 right-0 w-7 h-7 border-b-4 border-r-4 border-[#D4AF37] rounded-br-xl" />
              {/* Center scanning guide line */}
              <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-0.5 bg-[#D4AF37]/80 shadow-[0_0_10px_#D4AF37] motion-safe:animate-pulse" />
            </div>
            <span className="mt-3 px-3 py-1 rounded-lg bg-black/75 text-[11px] font-medium text-[#F5DC82] text-center">
              {scannerStatus}
            </span>
          </div>

          {/* Viewfinder Action Controls */}
          <div className="p-3 bg-white dark:bg-[#121212] border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={stopCamera}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2E2E2E] text-xs font-semibold text-slate-700 dark:text-neutral-200 flex items-center gap-1.5"
            >
              <X className="w-4 h-4" /> Fermer
            </button>

            <div className="flex items-center gap-2">
              {torchSupported && (
                <button
                  type="button"
                  onClick={handleToggleTorch}
                  className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors ${
                    torchOn
                      ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0D0D0D]'
                      : 'bg-slate-100 dark:bg-[#232323] border-slate-200 dark:border-white/10 text-slate-700 dark:text-neutral-200'
                  }`}
                >
                  <Flashlight className="w-4 h-4" />
                  Torche
                </button>
              )}

              {devices.length > 1 && (
                <button
                  type="button"
                  onClick={handleSwitchCamera}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2E2E2E] border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-neutral-200 flex items-center gap-1.5"
                >
                  <SwitchCamera className="w-4 h-4 text-[#9A6F09] dark:text-[#D4AF37]" />
                  Caméra
                </button>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2E2E2E] border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-neutral-200 flex items-center gap-1.5"
              >
                <Upload className="w-4 h-4 text-[#9A6F09] dark:text-[#D4AF37]" />
                Importer QR
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={startingCamera || permissionState === 'unsupported'}
            onClick={() => startCameraStream()}
            className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B8860B] hover:brightness-110 disabled:opacity-50 text-xs font-bold text-[#0D0D0D] flex items-center justify-center gap-2 transition-all shadow-sm"
          >
            <Camera className="w-4 h-4 shrink-0" />
            {startingCamera
              ? 'Ouverture caméra...'
              : permissionState === 'granted'
                ? 'Scanner le QR Code'
                : 'Autoriser caméra & scanner QR'}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-100 dark:bg-[#232323] dark:hover:bg-[#2C2C2C] border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-800 dark:text-white flex items-center justify-center gap-2 transition-colors"
          >
            <Upload className="w-4 h-4 text-[#9A6F09] dark:text-[#D4AF37] shrink-0" />
            Importer une image avec QR
          </button>
        </div>
      )}

      <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-neutral-400">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
        <span>
          Compatible CNI biométrique, Passeport, Extrait de naissance et Registre de Commerce (RCCM).
        </span>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileUpload}
        className="hidden"
      />
    </div>
  );
};
