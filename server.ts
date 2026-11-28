import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { WebSocketServer, WebSocket } from 'ws';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MYSQL_SCHEMA_EXPORT = `-- ============================================================================
-- UNIVERS CANIN — SCHEMA RELATIONNEL MYSQL 8.0+ (COMPATIBLE LARAVEL 11)
-- Slogan : "Le meilleur ami de votre chien"
-- Devise : FCFA (Côte d'Ivoire)
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE roles (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(32) NOT NULL UNIQUE,
  label VARCHAR(80) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE permissions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(80) NOT NULL UNIQUE,
  description VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  firebase_uid VARCHAR(128) NULL UNIQUE,
  role_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  phone VARCHAR(32) NULL,
  password VARCHAR(255) NULL,
  status ENUM('active','suspended','banned') NOT NULL DEFAULT 'active',
  email_verified_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL,
  INDEX idx_users_role_status (role_id, status),
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id)
);

CREATE TABLE locations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  city VARCHAR(80) NOT NULL DEFAULT 'Abidjan',
  commune VARCHAR(80) NOT NULL,
  address VARCHAR(200) NULL,
  latitude DECIMAL(10,7) NOT NULL,
  longitude DECIMAL(10,7) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_locations_geo (latitude, longitude),
  INDEX idx_locations_commune (commune)
);

CREATE TABLE client_profiles (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL UNIQUE,
  location_id BIGINT UNSIGNED NULL,
  avatar_url VARCHAR(500) NULL,
  preferred_language VARCHAR(16) NOT NULL DEFAULT 'fr',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_client_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_client_loc FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE SET NULL
);

CREATE TABLE trainer_profiles (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL UNIQUE,
  location_id BIGINT UNSIGNED NOT NULL,
  business_name VARCHAR(120) NOT NULL,
  bio TEXT NULL,
  years_experience SMALLINT UNSIGNED DEFAULT 1,
  specialties JSON NULL,
  base_price_fcfa INT UNSIGNED NOT NULL DEFAULT 10000,
  rating_avg DECIMAL(3,2) NOT NULL DEFAULT 0.00,
  review_count INT UNSIGNED NOT NULL DEFAULT 0,
  verification_status ENUM('pending','verified','rejected') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_trainer_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_trainer_loc FOREIGN KEY (location_id) REFERENCES locations(id)
);

CREATE TABLE clinic_profiles (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(140) NOT NULL,
  location_id BIGINT UNSIGNED NOT NULL,
  is_open_24h TINYINT(1) NOT NULL DEFAULT 0,
  phone VARCHAR(32) NULL,
  verification_status ENUM('pending','verified','rejected') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_clinic_loc FOREIGN KEY (location_id) REFERENCES locations(id)
);

CREATE TABLE veterinarian_profiles (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL UNIQUE,
  clinic_id BIGINT UNSIGNED NULL,
  location_id BIGINT UNSIGNED NOT NULL,
  activity_type ENUM('clinic','independent') NOT NULL,
  order_number VARCHAR(80) NULL,
  bio TEXT NULL,
  base_price_fcfa INT UNSIGNED NOT NULL DEFAULT 15000,
  rating_avg DECIMAL(3,2) NOT NULL DEFAULT 0.00,
  review_count INT UNSIGNED NOT NULL DEFAULT 0,
  verification_status ENUM('pending','verified','rejected') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_vet_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_vet_clinic FOREIGN KEY (clinic_id) REFERENCES clinic_profiles(id) ON DELETE SET NULL,
  CONSTRAINT fk_vet_loc FOREIGN KEY (location_id) REFERENCES locations(id)
);

CREATE TABLE shop_profiles (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL UNIQUE,
  location_id BIGINT UNSIGNED NOT NULL,
  shop_name VARCHAR(120) NOT NULL,
  description TEXT NULL,
  opening_hours VARCHAR(80) NULL,
  rating_avg DECIMAL(3,2) NOT NULL DEFAULT 0.00,
  verification_status ENUM('pending','verified','rejected') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_shop_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_shop_loc FOREIGN KEY (location_id) REFERENCES locations(id)
);

CREATE TABLE animals (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id BIGINT UNSIGNED NOT NULL,
  vet_id BIGINT UNSIGNED NULL,
  name VARCHAR(80) NOT NULL,
  species VARCHAR(40) NOT NULL DEFAULT 'Chien',
  breed VARCHAR(80) NOT NULL,
  age_months SMALLINT UNSIGNED NULL,
  weight_kg DECIMAL(5,2) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL,
  CONSTRAINT fk_animal_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_animal_vet FOREIGN KEY (vet_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE animal_medical_records (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  animal_id BIGINT UNSIGNED NOT NULL,
  vet_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(120) NOT NULL,
  diagnosis TEXT NULL,
  treatment TEXT NULL,
  visit_date DATE NOT NULL,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_med_animal FOREIGN KEY (animal_id) REFERENCES animals(id) ON DELETE CASCADE,
  CONSTRAINT fk_med_vet FOREIGN KEY (vet_id) REFERENCES users(id)
);

CREATE TABLE service_categories (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL
);

CREATE TABLE services (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provider_user_id BIGINT UNSIGNED NOT NULL,
  category_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(120) NOT NULL,
  duration_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 60,
  price_fcfa INT UNSIGNED NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_srv_user FOREIGN KEY (provider_user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_srv_cat FOREIGN KEY (category_id) REFERENCES service_categories(id)
);

CREATE TABLE product_categories (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL
);

CREATE TABLE products (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  shop_id BIGINT UNSIGNED NOT NULL,
  category_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(140) NOT NULL,
  description TEXT NULL,
  price_fcfa INT UNSIGNED NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL,
  CONSTRAINT fk_prod_shop FOREIGN KEY (shop_id) REFERENCES shop_profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_prod_cat FOREIGN KEY (category_id) REFERENCES product_categories(id)
);

CREATE TABLE product_images (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product_id BIGINT UNSIGNED NOT NULL,
  image_url VARCHAR(500) NOT NULL,
  sort_order SMALLINT UNSIGNED DEFAULT 0,
  CONSTRAINT fk_pimg_prod FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE inventory (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product_id BIGINT UNSIGNED NOT NULL UNIQUE,
  quantity INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_inv_prod FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE availability (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provider_user_id BIGINT UNSIGNED NOT NULL,
  day_of_week TINYINT UNSIGNED NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT fk_avail_user FOREIGN KEY (provider_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE booking_statuses (
  id TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  label VARCHAR(60) NOT NULL
);

CREATE TABLE bookings (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_id BIGINT UNSIGNED NOT NULL,
  provider_user_id BIGINT UNSIGNED NOT NULL,
  service_id BIGINT UNSIGNED NOT NULL,
  status_id TINYINT UNSIGNED NOT NULL,
  booking_date DATE NOT NULL,
  booking_time TIME NOT NULL,
  amount_fcfa INT UNSIGNED NOT NULL,
  notes TEXT NULL,
  proposed_slot VARCHAR(80) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_no_double_booking (provider_user_id, booking_date, booking_time),
  CONSTRAINT fk_bk_client FOREIGN KEY (client_id) REFERENCES users(id),
  CONSTRAINT fk_bk_pro FOREIGN KEY (provider_user_id) REFERENCES users(id),
  CONSTRAINT fk_bk_srv FOREIGN KEY (service_id) REFERENCES services(id),
  CONSTRAINT fk_bk_status FOREIGN KEY (status_id) REFERENCES booking_statuses(id)
);

CREATE TABLE payment_methods (
  id TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  label VARCHAR(60) NOT NULL
);

CREATE TABLE payments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  booking_id BIGINT UNSIGNED NULL,
  payment_method_id TINYINT UNSIGNED NOT NULL,
  amount_fcfa INT UNSIGNED NOT NULL,
  currency CHAR(4) NOT NULL DEFAULT 'XOF',
  environment ENUM('sandbox','production') NOT NULL DEFAULT 'sandbox',
  status ENUM('pending','confirmed','failed','refunded') NOT NULL DEFAULT 'pending',
  reference VARCHAR(80) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pay_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_pay_bk FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_pay_method FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id)
);

CREATE TABLE transactions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  payment_id BIGINT UNSIGNED NOT NULL,
  provider_tx_id VARCHAR(120) NULL,
  raw_status VARCHAR(40) NOT NULL,
  verified_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tx_pay FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE
);

CREATE TABLE conversations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_id BIGINT UNSIGNED NOT NULL,
  provider_user_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_conv_pair (client_id, provider_user_id),
  CONSTRAINT fk_conv_client FOREIGN KEY (client_id) REFERENCES users(id),
  CONSTRAINT fk_conv_pro FOREIGN KEY (provider_user_id) REFERENCES users(id)
);

CREATE TABLE messages (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  conversation_id BIGINT UNSIGNED NOT NULL,
  sender_id BIGINT UNSIGNED NOT NULL,
  body TEXT NOT NULL,
  read_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_msg_conv FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  CONSTRAINT fk_msg_sender FOREIGN KEY (sender_id) REFERENCES users(id)
);

CREATE TABLE favorites (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  provider_user_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_fav (user_id, provider_user_id),
  CONSTRAINT fk_fav_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_fav_pro FOREIGN KEY (provider_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE reviews (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  author_id BIGINT UNSIGNED NOT NULL,
  provider_user_id BIGINT UNSIGNED NOT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  comment TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_rev_author FOREIGN KEY (author_id) REFERENCES users(id),
  CONSTRAINT fk_rev_pro FOREIGN KEY (provider_user_id) REFERENCES users(id)
);

CREATE TABLE notifications (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  type VARCHAR(32) NOT NULL,
  title VARCHAR(120) NOT NULL,
  body VARCHAR(400) NOT NULL,
  read_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE reports (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reporter_id BIGINT UNSIGNED NOT NULL,
  target_type VARCHAR(40) NOT NULL,
  target_id BIGINT UNSIGNED NOT NULL,
  reason TEXT NOT NULL,
  status ENUM('open','resolved','dismissed') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rep_user FOREIGN KEY (reporter_id) REFERENCES users(id)
);

CREATE TABLE professional_documents (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  doc_type VARCHAR(80) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_doc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE visitors (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_hash VARCHAR(64) NOT NULL,
  user_agent VARCHAR(255) NULL,
  visited_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE admin_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  admin_id BIGINT UNSIGNED NOT NULL,
  action VARCHAR(80) NOT NULL,
  target_id VARCHAR(128) NOT NULL,
  details TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_alog_admin FOREIGN KEY (admin_id) REFERENCES users(id)
);

CREATE TABLE app_settings (
  setting_key VARCHAR(80) PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

SET FOREIGN_KEY_CHECKS = 1;
`;

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '1mb' }));

  // API v1 routes
  app.get('/api/v1/health', (_req, res) => {
    res.json({ status: 'ok', service: 'univers-canin-api', version: 'v1' });
  });

  app.get('/api/v1/config', (_req, res) => {
    const mapsKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
    res.json({
      mapsConfigured: Boolean(mapsKey),
      googleMapsApiKey: mapsKey,
      paymentMode: 'sandbox',
      currency: 'FCFA',
    });
  });

  // Server-side Sandbox Payment Verification (Côte d'Ivoire: Orange, MTN, Moov, Card)
  // Strictly never accepts or stores secret PINs or full card numbers.
  app.post('/api/v1/payments/sandbox/initiate', (req, res) => {
    const { method, amountFcfa, label, accountHint } = req.body ?? {};
    const validMethods = ['orange_money', 'mtn_money', 'moov_money', 'card'];

    if (!validMethods.includes(method)) {
      return res.status(400).json({ error: 'Méthode de paiement non supportée.' });
    }
    const numericAmount = Number(amountFcfa);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 50000000) {
      return res.status(400).json({ error: 'Montant FCFA invalide.' });
    }
    if (typeof label !== 'string' || label.trim().length < 2) {
      return res.status(400).json({ error: 'Libellé de transaction requis.' });
    }

    const sanitizedDigits = String(accountHint || '').replace(/\D/g, '');
    const last4 = sanitizedDigits.slice(-4) || '0000';
    const maskedAccount = method === 'card' ? `**** ${last4}` : `+225 •• •• ${last4}`;

    const refToken = crypto.randomBytes(4).toString('hex').toUpperCase();
    const reference = `UC-SBX-${Date.now().toString().slice(-6)}-${refToken}`;

    return res.json({
      verified: true,
      environment: 'sandbox',
      status: 'confirmed',
      reference,
      maskedAccount,
      amountFcfa: Math.round(numericAmount),
      currency: 'FCFA',
      method,
      verifiedAt: new Date().toISOString(),
    });
  });

  // Firebase ID Token verification via Google SecureToken JWKS (zero external SDK dependencies)
  const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const firebaseProjectId = fs.existsSync(firebaseConfigPath)
    ? (JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')).projectId as string)
    : '';
  const CREATOR_EMAILS = new Set(['goleakaelie2@gmail.com', 'website20@gmail.com']);
  const ADMIN_PORTAL_EMAIL = (process.env.ADMIN_PORTAL_EMAIL || 'website20@gmail.com')
    .trim()
    .toLowerCase();
  const ENV_ADMIN_PORTAL_PASSWORD = (process.env.ADMIN_PORTAL_PASSWORD || '').trim();
  const ADMIN_SESSION_SECRET =
    process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

  const uploadsRoot = path.resolve(__dirname, 'uploads');
  const scansDir = path.resolve(uploadsRoot, 'identity_scans');
  const adminClaimFile = path.resolve(uploadsRoot, '.admin_portal_claim.json');
  fs.mkdirSync(scansDir, { recursive: true });

  const adminSessions = new Map<
    string,
    { uid: string; email: string; expiresAt: number }
  >();
  const adminLoginAttempts = new Map<string, { count: number; resetAt: number }>();

  function isCreatorFirebaseCaller(caller: { email: string; emailVerified: boolean }): boolean {
    return (
      caller.emailVerified && CREATOR_EMAILS.has(caller.email.trim().toLowerCase())
    );
  }

  function safeDigestEqual(a: string, b: string): boolean {
    const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
    const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
    return crypto.timingSafeEqual(hashA, hashB);
  }

  interface ClaimedAdminRecord {
    email: string;
    salt: string;
    hash: string;
    claimedAt: string;
  }

  function readClaimedAdmin(): ClaimedAdminRecord | null {
    if (!adminClaimFile.startsWith(uploadsRoot + path.sep) || !fs.existsSync(adminClaimFile)) {
      return null;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(adminClaimFile, 'utf-8')) as ClaimedAdminRecord;
      if (parsed?.salt && parsed?.hash && parsed?.email) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  }

  function issueAdminSession(uid: string, email: string): { token: string; expiresAt: number } {
    const rawId = crypto.randomBytes(24).toString('hex');
    const sig = crypto
      .createHmac('sha256', ADMIN_SESSION_SECRET)
      .update(`${uid}:${rawId}`)
      .digest('hex');
    const token = `${rawId}.${sig}`;
    const expiresAt = Date.now() + 30 * 60_000;
    adminSessions.set(token, { uid, email, expiresAt });
    return { token, expiresAt };
  }

  function verifyAdminSessionHeader(
    headerValue: string | string[] | undefined,
    expectedUid: string
  ): boolean {
    const token = Array.isArray(headerValue) ? headerValue[0] : headerValue;
    if (!token || typeof token !== 'string') return false;
    const session = adminSessions.get(token);
    if (!session) return false;
    if (session.expiresAt <= Date.now() || session.uid !== expectedUid) {
      adminSessions.delete(token);
      return false;
    }
    const [rawId, sig] = token.split('.');
    if (!rawId || !sig) return false;
    const expectedSig = crypto
      .createHmac('sha256', ADMIN_SESSION_SECRET)
      .update(`${expectedUid}:${rawId}`)
      .digest('hex');
    if (!safeDigestEqual(sig, expectedSig)) return false;
    return true;
  }

  let cachedJwks: { keys: Array<Record<string, unknown>>; fetchedAt: number } | null = null;
  async function getSecureTokenJwks(): Promise<Array<Record<string, unknown>>> {
    const now = Date.now();
    if (cachedJwks && now - cachedJwks.fetchedAt < 3600_000) {
      return cachedJwks.keys;
    }
    const resp = await fetch(
      'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
    );
    if (!resp.ok) {
      throw new Error('Impossible de récupérer les clés de vérification Firebase.');
    }
    const data = (await resp.json()) as { keys?: Array<Record<string, unknown>> };
    const keys = Array.isArray(data.keys) ? data.keys : [];
    cachedJwks = { keys, fetchedAt: now };
    return keys;
  }

  async function verifyFirebaseBearerToken(
    authHeader: string | undefined
  ): Promise<{ uid: string; email: string; emailVerified: boolean }> {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new Error('Jeton d’authentification manquant.');
    }
    const token = authHeader.slice(7).trim();
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new Error('Jeton JWT invalide.');
    }
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf-8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      email?: string;
      email_verified?: boolean;
    };

    if (header.alg !== 'RS256' || !header.kid) {
      throw new Error('Algorithme de jeton non autorisé.');
    }
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.sub || !payload.exp || payload.exp <= nowSec) {
      throw new Error('Session expirée.');
    }
    if (
      firebaseProjectId &&
      (payload.aud !== firebaseProjectId ||
        payload.iss !== `https://securetoken.google.com/${firebaseProjectId}`)
    ) {
      throw new Error('Projet Firebase non concordant.');
    }

    const keys = await getSecureTokenJwks();
    const matchingKey = keys.find((k) => k.kid === header.kid);
    if (!matchingKey) {
      throw new Error('Clé publique Firebase introuvable.');
    }
    const publicKey = crypto.createPublicKey({ key: matchingKey as crypto.JsonWebKey, format: 'jwk' });
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    const signatureValid = verifier.verify(publicKey, Buffer.from(sigB64, 'base64url'));
    if (!signatureValid) {
      throw new Error('Signature de jeton invalide.');
    }

    return {
      uid: payload.sub,
      email: String(payload.email || ''),
      emailVerified: Boolean(payload.email_verified),
    };
  }

  // Creator-only Admin Portal authentication endpoints
  app.get('/api/v1/admin/status', async (req, res) => {
    try {
      const caller = await verifyFirebaseBearerToken(req.headers.authorization);
      if (!isCreatorFirebaseCaller(caller)) {
        return res.status(403).json({ error: 'Accès réservé au créateur.' });
      }
      const configured = Boolean(ENV_ADMIN_PORTAL_PASSWORD || readClaimedAdmin());
      return res.json({ configured, portalEmail: ADMIN_PORTAL_EMAIL });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Accès refusé.';
      return res.status(401).json({ error: message });
    }
  });

  app.post('/api/v1/admin/bootstrap', async (req, res) => {
    try {
      const caller = await verifyFirebaseBearerToken(req.headers.authorization);
      if (!isCreatorFirebaseCaller(caller)) {
        return res.status(403).json({ error: 'Accès réservé au créateur.' });
      }
      if (ENV_ADMIN_PORTAL_PASSWORD || readClaimedAdmin()) {
        return res.status(409).json({
          error: 'Le mot de passe administrateur est déjà configuré. Utilisez le formulaire de connexion.',
        });
      }

      const { email, password } = req.body ?? {};
      if (typeof email !== 'string' || email.trim().toLowerCase() !== ADMIN_PORTAL_EMAIL) {
        return res.status(400).json({
          error: `L’adresse Gmail administrateur doit être ${ADMIN_PORTAL_EMAIL}.`,
        });
      }
      if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
        return res.status(400).json({
          error: 'Le mot de passe doit contenir entre 8 et 128 caractères.',
        });
      }

      const salt = crypto.randomBytes(16).toString('hex');
      const derivedHash = crypto.scryptSync(password, salt, 64).toString('hex');
      if (!adminClaimFile.startsWith(uploadsRoot + path.sep)) {
        return res.status(400).json({ error: 'Chemin de configuration refusé.' });
      }
      fs.writeFileSync(
        adminClaimFile,
        JSON.stringify({
          email: ADMIN_PORTAL_EMAIL,
          salt,
          hash: derivedHash,
          claimedAt: new Date().toISOString(),
        }),
        { flag: 'wx', mode: 0o600 }
      );

      const session = issueAdminSession(caller.uid, ADMIN_PORTAL_EMAIL);
      return res.json({
        ok: true,
        configured: true,
        token: session.token,
        expiresAt: session.expiresAt,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Configuration impossible.';
      return res.status(400).json({ error: message });
    }
  });

  app.post('/api/v1/admin/login', async (req, res) => {
    try {
      const caller = await verifyFirebaseBearerToken(req.headers.authorization);
      if (!isCreatorFirebaseCaller(caller)) {
        return res.status(403).json({ error: 'Accès réservé au créateur.' });
      }

      const now = Date.now();
      const attempt = adminLoginAttempts.get(caller.uid);
      if (attempt && attempt.resetAt > now && attempt.count >= 8) {
        return res.status(429).json({
          error: 'Trop de tentatives échouées. Patientez quelques minutes avant de réessayer.',
        });
      }

      const { email, password } = req.body ?? {};
      if (typeof email !== 'string' || typeof password !== 'string') {
        return res.status(400).json({ error: 'Adresse Gmail et mot de passe requis.' });
      }

      const emailOk = safeDigestEqual(email.trim().toLowerCase(), ADMIN_PORTAL_EMAIL);
      let passwordOk = false;

      if (ENV_ADMIN_PORTAL_PASSWORD) {
        passwordOk = safeDigestEqual(password, ENV_ADMIN_PORTAL_PASSWORD);
      } else {
        const claimed = readClaimedAdmin();
        if (!claimed) {
          return res.status(409).json({
            error: 'Aucun mot de passe administrateur configuré pour le moment.',
          });
        }
        const computed = crypto.scryptSync(password, claimed.salt, 64);
        const stored = Buffer.from(claimed.hash, 'hex');
        passwordOk =
          computed.length === stored.length && crypto.timingSafeEqual(computed, stored);
      }

      if (!emailOk || !passwordOk) {
        const nextCount = attempt && attempt.resetAt > now ? attempt.count + 1 : 1;
        adminLoginAttempts.set(caller.uid, {
          count: nextCount,
          resetAt: attempt && attempt.resetAt > now ? attempt.resetAt : now + 10 * 60_000,
        });
        return res.status(401).json({
          error: 'Adresse Gmail ou mot de passe administrateur incorrect.',
        });
      }

      adminLoginAttempts.delete(caller.uid);
      const session = issueAdminSession(caller.uid, ADMIN_PORTAL_EMAIL);
      return res.json({
        ok: true,
        token: session.token,
        expiresAt: session.expiresAt,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Authentification refusée.';
      return res.status(401).json({ error: message });
    }
  });

  app.post('/api/v1/admin/logout', (req, res) => {
    const headerToken = req.headers['x-admin-session'];
    const token =
      (Array.isArray(headerToken) ? headerToken[0] : headerToken) ||
      (typeof req.body?.token === 'string' ? req.body.token : '');
    if (token) {
      adminSessions.delete(token);
    }
    return res.json({ ok: true });
  });

  // Protected Identity Document Scan Upload (CNI, Passeport, Extrait de naissance, RCCM + optional QR verification)
  app.post(
    '/api/v1/uploads/identity-scan',
    express.json({ limit: '2mb' }),
    async (req, res) => {
      try {
        const caller = await verifyFirebaseBearerToken(req.headers.authorization);
        if (!caller.emailVerified) {
          return res.status(403).json({ error: 'Adresse e-mail non vérifiée.' });
        }

        const { docKind, docReference, imageDataUrl, qrPayload, qrScannedAt } = req.body ?? {};
        const validKinds = ['CNI', 'Passeport', 'Extrait de naissance', 'RCCM'];
        if (!validKinds.includes(docKind)) {
          return res.status(400).json({ error: 'Type de pièce d’identité non reconnu.' });
        }
        if (typeof docReference !== 'string' || docReference.trim().length < 4 || docReference.trim().length > 80) {
          return res.status(400).json({ error: 'Numéro ou référence de la pièce invalide.' });
        }
        if (typeof imageDataUrl !== 'string') {
          return res.status(400).json({ error: 'Scan de la pièce requis.' });
        }

        let cleanQrPayload: string | undefined;
        let serverQrHash: string | undefined;
        let cleanQrScannedAt: string | undefined;
        if (qrPayload !== undefined && qrPayload !== null && qrPayload !== '') {
          if (typeof qrPayload !== 'string' || qrPayload.trim().length > 1000) {
            return res.status(400).json({ error: 'Contenu QR code invalide ou trop volumineux.' });
          }
          cleanQrPayload = qrPayload.trim();
          serverQrHash = crypto.createHash('sha256').update(cleanQrPayload, 'utf8').digest('hex');
          cleanQrScannedAt =
            typeof qrScannedAt === 'string' && qrScannedAt.trim().length <= 40
              ? qrScannedAt.trim()
              : new Date().toISOString();
        }

        const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(imageDataUrl);
        if (!match) {
          return res.status(400).json({ error: 'Format d’image scannée non supporté.' });
        }

        const buffer = Buffer.from(match[2], 'base64');
        if (buffer.length < 100 || buffer.length > 1_200_000) {
          return res.status(400).json({ error: 'Taille du scan invalide (max 1,2 Mo).' });
        }

        const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
        const isPng =
          buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
        const isWebp =
          buffer.slice(0, 4).toString('ascii') === 'RIFF' &&
          buffer.slice(8, 12).toString('ascii') === 'WEBP';
        if (!isJpeg && !isPng && !isWebp) {
          return res.status(400).json({ error: 'Signature binaire de l’image invalide.' });
        }

        const ext = isPng ? 'png' : isWebp ? 'webp' : 'jpg';
        const fileId = crypto.randomBytes(16).toString('hex');
        const filename = `${fileId}.${ext}`;
        const resolvedImg = path.resolve(scansDir, filename);
        const resolvedMeta = path.resolve(scansDir, `${fileId}.meta.json`);
        if (
          !resolvedImg.startsWith(scansDir + path.sep) ||
          !resolvedMeta.startsWith(scansDir + path.sep)
        ) {
          return res.status(400).json({ error: 'Chemin de fichier refusé.' });
        }

        fs.writeFileSync(resolvedImg, buffer);
        fs.writeFileSync(
          resolvedMeta,
          JSON.stringify({
            ownerUid: caller.uid,
            docKind,
            docReference: docReference.trim(),
            mimeType: isPng ? 'image/png' : isWebp ? 'image/webp' : 'image/jpeg',
            qrPayload: cleanQrPayload,
            qrHash: serverQrHash,
            qrScannedAt: cleanQrScannedAt,
            uploadedAt: new Date().toISOString(),
          })
        );

        return res.json({
          ok: true,
          docUrl: `/api/v1/uploads/identity-scan/${filename}`,
          docKind,
          docReference: docReference.trim(),
          qrHash: serverQrHash,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Accès refusé.';
        return res.status(401).json({ error: message });
      }
    }
  );

  // Protected Identity Scan Retrieval (strictly owner or Admin with active Admin session)
  app.get('/api/v1/uploads/identity-scan/:filename', async (req, res) => {
    try {
      const caller = await verifyFirebaseBearerToken(req.headers.authorization);
      if (!caller.emailVerified) {
        return res.status(403).json({ error: 'Adresse e-mail non vérifiée.' });
      }

      const rawName = String(req.params.filename || '');
      const match = /^([a-f0-9]{32})\.(jpg|png|webp)$/.exec(rawName);
      if (!match) {
        return res.status(400).json({ error: 'Nom de fichier invalide.' });
      }

      const fileId = match[1];
      const resolvedImg = path.resolve(scansDir, rawName);
      const resolvedMeta = path.resolve(scansDir, `${fileId}.meta.json`);
      if (
        !resolvedImg.startsWith(scansDir + path.sep) ||
        !resolvedMeta.startsWith(scansDir + path.sep) ||
        !fs.existsSync(resolvedImg) ||
        !fs.existsSync(resolvedMeta)
      ) {
        return res.status(404).json({ error: 'Document introuvable.' });
      }

      const meta = JSON.parse(fs.readFileSync(resolvedMeta, 'utf-8')) as {
        ownerUid: string;
        mimeType?: string;
      };
      const isOwnerCaller = meta.ownerUid === caller.uid;
      const isAuthorizedAdminSession =
        isCreatorFirebaseCaller(caller) &&
        verifyAdminSessionHeader(req.headers['x-admin-session'], caller.uid);
      if (!isOwnerCaller && !isAuthorizedAdminSession) {
        return res.status(403).json({ error: 'Accès non autorisé à ce justificatif.' });
      }

      res.setHeader('Content-Type', meta.mimeType || 'image/jpeg');
      res.setHeader('Cache-Control', 'private, max-age=300');
      return res.sendFile(resolvedImg);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Accès refusé.';
      return res.status(401).json({ error: message });
    }
  });

  app.get('/api/v1/export/mysql-schema', async (req, res) => {
    try {
      const caller = await verifyFirebaseBearerToken(req.headers.authorization);
      if (
        !isCreatorFirebaseCaller(caller) ||
        !verifyAdminSessionHeader(req.headers['x-admin-session'], caller.uid)
      ) {
        return res.status(403).json({
          error: 'Export réservé exclusivement au créateur connecté à l’administration.',
        });
      }
      res.setHeader('Content-Type', 'application/sql; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="univers_canin_mysql_schema.sql"');
      return res.send(MYSQL_SCHEMA_EXPORT);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Accès refusé.';
      return res.status(401).json({ error: message });
    }
  });

  const server = http.createServer(app);

  // Real-time WebSocket server for instant chat & notifications (routed strictly on /ws)
  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (req, socket, head) => {
    try {
      const parsed = new URL(req.url || '/', 'http://localhost');
      if (parsed.pathname === '/ws') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
      }
    } catch {
      socket.destroy();
    }
  });
  const clientsByUid = new Map<string, Set<WebSocket>>();

  wss.on('connection', (ws) => {
    let registeredUid: string | null = null;

    ws.on('message', (raw) => {
      try {
        const payload = JSON.parse(raw.toString());
        if (payload?.type === 'auth:register' && typeof payload.uid === 'string') {
          const uid = payload.uid;
          registeredUid = uid;
          if (!clientsByUid.has(uid)) {
            clientsByUid.set(uid, new Set());
          }
          clientsByUid.get(uid)!.add(ws);
          ws.send(JSON.stringify({ type: 'auth:ack', uid }));
          return;
        }

        if (payload?.type === 'chat:message' && typeof payload.targetUid === 'string') {
          const targets = clientsByUid.get(payload.targetUid);
          if (targets) {
            const outbound = JSON.stringify({
              type: 'chat:message',
              convId: payload.convId,
              senderId: payload.senderId,
              senderName: payload.senderName,
              text: payload.text,
              createdAt: new Date().toISOString(),
            });
            targets.forEach((client) => {
              if (client.readyState === WebSocket.OPEN) {
                client.send(outbound);
              }
            });
          }
        }

        if (payload?.type === 'notify:user' && typeof payload.targetUid === 'string') {
          const targets = clientsByUid.get(payload.targetUid);
          if (targets) {
            const outbound = JSON.stringify({
              type: 'notify:user',
              notifType: payload.notifType,
              title: payload.title,
              body: payload.body,
              createdAt: new Date().toISOString(),
            });
            targets.forEach((client) => {
              if (client.readyState === WebSocket.OPEN) {
                client.send(outbound);
              }
            });
          }
        }
      } catch {
        // Ignore malformed payloads safely
      }
    });

    ws.on('close', () => {
      if (registeredUid && clientsByUid.has(registeredUid)) {
        clientsByUid.get(registeredUid)!.delete(ws);
        if (clientsByUid.get(registeredUid)!.size === 0) {
          clientsByUid.delete(registeredUid);
        }
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server },
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Univers Canin server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
