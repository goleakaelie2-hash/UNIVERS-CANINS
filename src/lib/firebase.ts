import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

export const ADMIN_EMAIL = 'goleakaelie2@gmail.com';
export const ADMIN_ALLOWED_EMAILS = ['goleakaelie2@gmail.com', 'website20@gmail.com'] as const;
export const OFFICIAL_LOGO_URL = '/assets/aistudio/Embl_me_dor__Univers_Canin-removebg-preview_f0c6e84d.png';

export function isCreatorAdmin(
  userLike?: { email?: string | null } | null
): boolean {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified || !fbUser.email) {
    return false;
  }
  const normalizedAuthEmail = fbUser.email.trim().toLowerCase();
  if (!ADMIN_ALLOWED_EMAILS.includes(normalizedAuthEmail as (typeof ADMIN_ALLOWED_EMAILS)[number])) {
    return false;
  }
  if (
    userLike?.email &&
    !ADMIN_ALLOWED_EMAILS.includes(
      userLike.email.trim().toLowerCase() as (typeof ADMIN_ALLOWED_EMAILS)[number]
    )
  ) {
    return false;
  }
  return true;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();
