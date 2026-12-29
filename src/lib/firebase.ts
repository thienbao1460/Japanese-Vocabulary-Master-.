import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const ADMIN_EMAIL = 'tnthienbao230715@gmail.com';
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_DOMAIN = firebaseConfig.authDomain;
export const GITHUB_PAGES_DOMAIN = 'thienbaodepzai.github.io';

export function isAdminUser(user: User | null | undefined): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  return user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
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

const isConfigValid = Boolean(
  firebaseConfig &&
    firebaseConfig.projectId &&
    firebaseConfig.projectId !== 'remixed-project-id' &&
    firebaseConfig.apiKey
);

export const firebaseEnabled = isConfigValid;

const app = isConfigValid ? initializeApp(firebaseConfig) : null;
export const db = app
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : null;
export const auth = app ? getAuth(app) : null;
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Ensure auth session persists across browser restarts on desktop, tablet, and mobile
let persistenceInitPromise: Promise<void> | null = null;
export function ensureAuthPersistence(): Promise<void> {
  if (!auth) return Promise.resolve();
  if (!persistenceInitPromise) {
    persistenceInitPromise = setPersistence(auth, indexedDBLocalPersistence)
      .catch(() => setPersistence(auth!, browserLocalPersistence))
      .catch((err) => {
        console.warn('Auth persistence fallback warning:', err);
      });
  }
  return persistenceInitPromise;
}

if (auth) {
  void ensureAuthPersistence();
}

export function isInsideIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export function isMobileOrTabletDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isMobileUa = /Android|iPhone|iPad|iPod|IEMobile|Opera Mini|Mobile/i.test(ua);
  const isIpadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return isMobileUa || isIpadOs;
}

export function isLikelyInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /FBAN|FBAV|Instagram|Line|Zalo|TikTok|WebView|; wv\)/i.test(ua);
}

export type GoogleSignInOutcome = 'signed_in' | 'redirecting';

/**
 * Smart cross-device Google Sign-In:
 * - On desktop or inside iframes (like AI Studio preview), prefers signInWithPopup.
 * - On standalone mobile/tablet browsers (like GitHub Pages on iOS/Android), uses signInWithRedirect.
 * - If popup is blocked on a standalone browser, automatically falls back to signInWithRedirect.
 */
export async function signInWithGoogleSmart(
  preferredMethod: 'auto' | 'popup' | 'redirect' = 'auto'
): Promise<GoogleSignInOutcome> {
  if (!auth) throw new Error('Firebase Authentication chưa được khởi tạo.');
  await ensureAuthPersistence();

  const inIframe = isInsideIframe();
  const useRedirect =
    preferredMethod === 'redirect' ||
    (preferredMethod === 'auto' && isMobileOrTabletDevice() && !inIframe);

  if (useRedirect && !inIframe) {
    await signInWithRedirect(auth, googleProvider);
    return 'redirecting';
  }

  try {
    await signInWithPopup(auth, googleProvider);
    return 'signed_in';
  } catch (err) {
    const code = (err as { code?: string })?.code ?? '';
    const canFallbackToRedirect =
      !inIframe &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment' ||
        code === 'auth/cancelled-popup-request');

    if (canFallbackToRedirect) {
      await signInWithRedirect(auth, googleProvider);
      return 'redirecting';
    }
    throw err;
  }
}

export async function consumeGoogleRedirectResult(): Promise<{
  user: User | null;
  error: unknown;
}> {
  if (!auth) return { user: null, error: null };
  await ensureAuthPersistence();
  try {
    const result = await getRedirectResult(auth);
    return { user: result?.user ?? null, error: null };
  } catch (error) {
    return { user: null, error };
  }
}

export function formatFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  const host = typeof window !== 'undefined' ? window.location.hostname : GITHUB_PAGES_DOMAIN;

  if (code === 'auth/unauthorized-domain') {
    return `Tên miền "${host}" chưa được cấp quyền trong Firebase Authentication (Authorized domains). Hãy mở Firebase Console → dự án "${FIREBASE_PROJECT_ID}" → Authentication → Settings → Authorized domains → Add domain → nhập "${host}".`;
  }
  if (code === 'auth/popup-blocked') {
    return 'Trình duyệt đã chặn cửa sổ đăng nhập Google. Hãy cho phép popup hoặc bấm nút "Đăng nhập bằng chuyển hướng" bên dưới.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Cửa sổ đăng nhập Google đã được đóng trước khi hoàn tất.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Không thể kết nối mạng tới máy chủ Google. Vui lòng kiểm tra Wi-Fi/4G và thử lại.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Nhà cung cấp Google chưa được bật trong Firebase Console → Authentication → Sign-in method.';
  }
  if (code === 'auth/user-token-expired' || code === 'auth/requires-recent-login') {
    return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại bằng Google để tiếp tục đồng bộ.';
  }
  if (code === 'auth/web-storage-unsupported' || code === 'auth/third-party-cookie-blocked') {
    return 'Trình duyệt đang chặn bộ nhớ lưu trữ / cookie bên thứ ba (thường gặp trong chế độ ẩn danh hoặc Safari). Hãy tắt chặn theo dõi hoặc mở bằng Chrome.';
  }
  if (code === 'auth/disallowed-useragent') {
    return 'Google không cho phép đăng nhập trong trình duyệt nhúng (Zalo/Facebook/TikTok). Hãy bấm menu ⋯ → Mở bằng Chrome hoặc Safari.';
  }
  if (err instanceof Error && err.message) {
    return `${err.message}${code ? ` (${code})` : ''}`;
  }
  return 'Đăng nhập Google không thành công. Vui lòng thử lại.';
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testConnection(): Promise<boolean> {
  if (!db || connectionTested) return Boolean(db);
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied on nonexistent test doc still proves connectivity
    return true;
  }
}
