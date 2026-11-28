import jsQR from 'jsqr';
import { IdentityDocKind } from '../types';

export interface ParsedQrField {
  label: string;
  value: string;
}

export interface ParsedQrVerification {
  raw: string;
  formatType: 'json' | 'url' | 'structured' | 'reference';
  extractedReference?: string;
  extractedBusinessName?: string;
  extractedDocKind?: IdentityDocKind;
  issuerDomain?: string;
  fields: ParsedQrField[];
  sha256: string;
  scannedAt: string;
}

interface BarcodeDetectorLike {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue?: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: {
      new (options?: { formats?: string[] }): BarcodeDetectorLike;
    };
  }
}

export function compressImageToDataUrl(
  source: CanvasImageSource,
  width: number,
  height: number
): string {
  const maxWidth = 960;
  const scale = width > maxWidth ? maxWidth / width : 1;
  const targetW = Math.max(1, Math.round(width * scale));
  const targetH = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Impossible de traiter l’image scannée.');
  }
  ctx.drawImage(source, 0, 0, targetW, targetH);
  return canvas.toDataURL('image/jpeg', 0.78);
}

export async function detectQrFromCanvas(canvas: HTMLCanvasElement): Promise<string | null> {
  if (!canvas.width || !canvas.height) return null;

  if (typeof window !== 'undefined' && typeof window.BarcodeDetector === 'function') {
    try {
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      const results = await detector.detect(canvas);
      const hit = results.find((r) => typeof r.rawValue === 'string' && r.rawValue.trim().length > 0);
      if (hit?.rawValue) {
        return hit.rawValue.trim();
      }
    } catch {
      // Fallback transparently to jsQR below
    }
  }

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth',
  });
  return decoded?.data ? decoded.data.trim() : null;
}

export async function detectQrFromImageElement(img: HTMLImageElement): Promise<string | null> {
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  if (!width || !height) return null;

  const maxSide = 1280;
  const scale = Math.max(width, height) > maxSide ? maxSide / Math.max(width, height) : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return detectQrFromCanvas(canvas);
}

export async function computeSha256Hex(text: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(text);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let fallback = 0;
  for (let i = 0; i < text.length; i++) {
    fallback = (fallback * 31 + text.charCodeAt(i)) >>> 0;
  }
  return fallback.toString(16).padStart(8, '0');
}

function inferDocKindFromText(text: string): IdentityDocKind | undefined {
  const upper = text.toUpperCase();
  if (upper.includes('RCCM') || upper.includes('REGISTRE') || upper.includes('PATENTE')) {
    return 'RCCM';
  }
  if (upper.includes('PASSEPORT') || upper.includes('PASSPORT')) {
    return 'Passeport';
  }
  if (upper.includes('NAISSANCE') || upper.includes('EXTRAIT')) {
    return 'Extrait de naissance';
  }
  if (upper.includes('CNI') || upper.includes('ONECI') || upper.includes('IDENTITE')) {
    return 'CNI';
  }
  return undefined;
}

export async function parseBusinessIdentityQr(rawInput: string): Promise<ParsedQrVerification> {
  const raw = rawInput.trim().slice(0, 1000);
  const sha256 = await computeSha256Hex(raw);
  const scannedAt = new Date().toISOString();
  const fields: ParsedQrField[] = [];

  // 1. JSON payload
  if (raw.startsWith('{') && raw.endsWith('}')) {
    try {
      const obj = JSON.parse(raw) as Record<string, unknown>;
      const refCandidate =
        obj.rccm ||
        obj.reference ||
        obj.ref ||
        obj.numero ||
        obj.number ||
        obj.docNumber ||
        obj.id ||
        obj.nni;
      const nameCandidate =
        obj.businessName || obj.company || obj.entreprise || obj.raisonSociale || obj.nom || obj.name;
      const docCandidate = String(obj.docType || obj.type || obj.document || '');

      for (const [k, v] of Object.entries(obj)) {
        if (v !== null && v !== undefined && String(v).trim() && fields.length < 6) {
          fields.push({ label: k, value: String(v).slice(0, 80) });
        }
      }

      return {
        raw,
        formatType: 'json',
        extractedReference: refCandidate ? String(refCandidate).trim().slice(0, 80) : undefined,
        extractedBusinessName: nameCandidate ? String(nameCandidate).trim().slice(0, 120) : undefined,
        extractedDocKind: inferDocKindFromText(`${docCandidate} ${raw}`),
        fields,
        sha256,
        scannedAt,
      };
    } catch {
      // Fall through to other formats
    }
  }

  // 2. Verification URL payload
  if (/^https?:\/\//i.test(raw)) {
    try {
      const url = new URL(raw);
      const paramKeys = ['rccm', 'ref', 'reference', 'id', 'num', 'numero', 'doc', 'token', 'code'];
      let extractedReference: string | undefined;
      for (const key of paramKeys) {
        const val = url.searchParams.get(key);
        if (val && val.trim().length >= 3) {
          extractedReference = val.trim().slice(0, 80);
          break;
        }
      }
      if (!extractedReference) {
        const segments = url.pathname.split('/').filter(Boolean);
        const lastSeg = segments[segments.length - 1];
        if (lastSeg && lastSeg.length >= 4 && !/^(verify|check|doc|qr)$/i.test(lastSeg)) {
          extractedReference = lastSeg.slice(0, 80);
        }
      }
      fields.push({ label: 'Domaine émetteur', value: url.hostname });
      if (extractedReference) {
        fields.push({ label: 'Référence extraite', value: extractedReference });
      }
      return {
        raw,
        formatType: 'url',
        extractedReference,
        extractedDocKind: inferDocKindFromText(raw),
        issuerDomain: url.hostname,
        fields,
        sha256,
        scannedAt,
      };
    } catch {
      // Fall through
    }
  }

  // 3. Key-value / delimited structured string (e.g. "RCCM:CI-ABJ-2024-B-102;NOM:Clinique K9")
  if (raw.includes(':') || raw.includes('|') || raw.includes(';')) {
    const parts = raw.split(/[;\n|]+/).map((p) => p.trim()).filter(Boolean);
    let extractedReference: string | undefined;
    let extractedBusinessName: string | undefined;

    for (const part of parts) {
      const sepIdx = part.indexOf(':');
      if (sepIdx > 0) {
        const key = part.slice(0, sepIdx).trim();
        const val = part.slice(sepIdx + 1).trim();
        if (key && val) {
          if (fields.length < 6) {
            fields.push({ label: key, value: val.slice(0, 80) });
          }
          if (
            !extractedReference &&
            /^(rccm|ref|réf|reference|num|numero|numéro|id|cni|nni|passport|passeport)$/i.test(key)
          ) {
            extractedReference = val.slice(0, 80);
          }
          if (!extractedBusinessName && /^(nom|name|entreprise|company|raison|titulaire)$/i.test(key)) {
            extractedBusinessName = val.slice(0, 120);
          }
        }
      }
    }

    if (!extractedReference) {
      const codeMatch = raw.match(/\b([A-Z]{2,4}[-/][A-Z0-9-]{4,30}|[A-Z0-9]{6,24})\b/);
      if (codeMatch) {
        extractedReference = codeMatch[1].slice(0, 80);
      }
    }

    if (fields.length > 0 || parts.length > 1) {
      return {
        raw,
        formatType: 'structured',
        extractedReference,
        extractedBusinessName,
        extractedDocKind: inferDocKindFromText(raw),
        fields: fields.length > 0 ? fields : [{ label: 'Contenu QR', value: raw.slice(0, 80) }],
        sha256,
        scannedAt,
      };
    }
  }

  // 4. Plain reference string
  const extractedReference = raw.length >= 4 && raw.length <= 80 ? raw : raw.slice(0, 80);
  fields.push({ label: 'Identifiant scanné', value: extractedReference });
  return {
    raw,
    formatType: 'reference',
    extractedReference,
    extractedDocKind: inferDocKindFromText(raw),
    fields,
    sha256,
    scannedAt,
  };
}
