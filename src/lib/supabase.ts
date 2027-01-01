import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AppUser } from '../types';

export const ADMIN_EMAIL = (
  import.meta.env.VITE_ADMIN_EMAIL || 'tnthienbao230715@gmail.com'
).toLowerCase();

export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim();
export const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

/**
 * Safety guard: refuses to initialize Supabase in the browser if a secret/service-role
 * key (`sb_secret_*` or a JWT whose payload has `role: "service_role"` / `"supabase_admin"`)
 * was ever accidentally placed into `VITE_SUPABASE_ANON_KEY`.
 */
export function isSecretSupabaseKey(key: string): boolean {
  const trimmed = key.trim();
  if (!trimmed) return false;
  if (/^sb_secret_/i.test(trimmed)) return true;
  const parts = trimmed.split('.');
  if (parts.length === 3) {
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      const payload = JSON.parse(atob(padded)) as { role?: unknown };
      if (typeof payload.role === 'string') {
        const r = payload.role.toLowerCase();
        if (r === 'service_role' || r === 'supabase_admin') return true;
      }
    } catch {
      // Not a decodable JWT (e.g. publishable key `sb_publishable_*`); safe to continue
    }
  }
  return false;
}

const isLocalSupabaseUrl = (url: string): boolean =>
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url);

const detectedSecretKeyInBrowser = isSecretSupabaseKey(SUPABASE_ANON_KEY);
if (detectedSecretKeyInBrowser && typeof console !== 'undefined') {
  console.error(
    '[Security] Blocked Supabase initialization: VITE_SUPABASE_ANON_KEY appears to be a privileged secret/service_role key. Only use the public anon/publishable key in frontend code.'
  );
}

export const supabaseEnabled = Boolean(
  SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    !detectedSecretKeyInBrowser &&
    (/^https:\/\//i.test(SUPABASE_URL) || isLocalSupabaseUrl(SUPABASE_URL)) &&
    !SUPABASE_URL.includes('YOUR_PROJECT') &&
    !SUPABASE_ANON_KEY.includes('YOUR_ANON_KEY')
);

const REMEMBER_ME_KEY = 'jvm_supabase_remember_v1';

export function getRememberMePreference(): boolean {
  try {
    const raw = localStorage.getItem(REMEMBER_ME_KEY);
    if (raw === null) return true;
    return raw !== 'false';
  } catch {
    return true;
  }
}

export function setRememberMePreference(remember: boolean): void {
  try {
    localStorage.setItem(REMEMBER_ME_KEY, remember ? 'true' : 'false');
  } catch {
    // ignore storage quota errors
  }
}

// Custom auth storage adapter: respects "Ghi nhớ phiên đăng nhập" (localStorage vs sessionStorage),
// while always keeping PKCE code verifiers in localStorage so email/OAuth links opened in a new tab work.
const adaptiveAuthStorage = {
  getItem: (key: string): string | null => {
    try {
      return localStorage.getItem(key) ?? sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    try {
      if (getRememberMePreference() || key.includes('code-verifier')) {
        localStorage.setItem(key, value);
        sessionStorage.removeItem(key);
      } else {
        sessionStorage.setItem(key, value);
        localStorage.removeItem(key);
      }
    } catch {
      // ignore storage quota errors
    }
  },
  removeItem: (key: string): void => {
    try {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    } catch {
      // ignore
    }
  },
};

export interface InitialAuthCallback {
  code: string | null;
  tokenHash: string | null;
  type: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  errorCode: string | null;
  errorDescription: string | null;
}

function captureInitialAuthCallback(): InitialAuthCallback {
  if (typeof window === 'undefined') {
    return {
      code: null,
      tokenHash: null,
      type: null,
      accessToken: null,
      refreshToken: null,
      errorCode: null,
      errorDescription: null,
    };
  }
  const searchParams = new URLSearchParams(window.location.search);
  const hashRaw = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hashParams = new URLSearchParams(hashRaw);
  return {
    code: searchParams.get('code'),
    tokenHash: searchParams.get('token_hash'),
    type: searchParams.get('type') || hashParams.get('type'),
    accessToken: hashParams.get('access_token'),
    refreshToken: hashParams.get('refresh_token'),
    errorCode: searchParams.get('error_code') || hashParams.get('error_code'),
    errorDescription: searchParams.get('error_description') || hashParams.get('error_description'),
  };
}

export const INITIAL_AUTH_CALLBACK: InitialAuthCallback = captureInitialAuthCallback();

export const supabase: SupabaseClient | null = supabaseEnabled
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // Handled explicitly in App.tsx using INITIAL_AUTH_CALLBACK to prevent mount race conditions
        // and guarantee password recovery links always open the dedicated Reset Password screen.
        detectSessionInUrl: false,
        flowType: 'pkce',
        storage: adaptiveAuthStorage,
      },
      realtime: {
        params: { eventsPerSecond: 5 },
      },
    })
  : null;

export const DEFAULT_SITE_URL = 'https://thienbao1460.github.io/Japanese-Vocabulary-Master-./';

export function getConfiguredSiteUrl(): string {
  const raw = (import.meta.env.VITE_SITE_URL || DEFAULT_SITE_URL).trim();
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || isLocalSupabaseUrl(parsed.origin)) {
      const normalizedPath = parsed.pathname.endsWith('/')
        ? parsed.pathname
        : `${parsed.pathname}/`;
      return `${parsed.origin}${normalizedPath}`;
    }
  } catch {
    // fall through to safe default
  }
  return DEFAULT_SITE_URL;
}

/**
 * Resolves the exact OAuth / password-reset redirect URL for:
 * - GitHub Pages (preserving base path /Japanese-Vocabulary-Master-./)
 * - AI Studio preview / Cloud Run
 * - Localhost dev server
 *
 * For password recovery emails, always prefer the public HTTPS site URL when triggered
 * from localhost or an ephemeral preview host so Gmail links never redirect to localhost:3000.
 */
export function getAuthRedirectUrl(purpose: 'oauth' | 'recovery' = 'oauth'): string {
  const configuredSiteUrl = getConfiguredSiteUrl();
  if (typeof window === 'undefined') {
    return configuredSiteUrl;
  }
  const { origin, hostname, pathname } = window.location;
  const isLocalHost = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
  const isPreviewHost = /\.(run\.app|webcontainer\.io|googleusercontent\.com)$/i.test(hostname);
  // Preserve repository subpath cleanly (only strip trailing .html filename, never strip repo names ending in ".")
  const cleanPath = pathname.endsWith('/')
    ? pathname
    : /\.html?$/i.test(pathname)
      ? pathname.replace(/\/[^/]*$/, '/')
      : `${pathname}/`;
  const currentUrl = `${origin}${cleanPath}`;

  if (purpose === 'recovery') {
    if ((isLocalHost || isPreviewHost) && configuredSiteUrl.startsWith('https://')) {
      return configuredSiteUrl;
    }
    return currentUrl;
  }
  return currentUrl;
}

export function isAdminUser(user: AppUser | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return Boolean(
    user.emailVerified &&
      user.email &&
      user.email.toLowerCase() === ADMIN_EMAIL
  );
}

export const USERNAME_AUTH_DOMAIN = (
  import.meta.env.VITE_USERNAME_AUTH_DOMAIN || 'accounts.thcsbinhthang.vn'
)
  .trim()
  .toLowerCase();

export function isValidUsername(username: string): boolean {
  return /^[a-z0-9._-]{3,30}$/.test(username.trim().toLowerCase());
}

/**
 * Maps a validated username to a deterministic internal address used strictly
 * inside Supabase Auth so students can register & sign in with ONLY username + password
 * while Supabase Auth securely hashes and verifies passwords.
 */
export function usernameToInternalEmail(username: string): string {
  return `${username.trim().toLowerCase()}@${USERNAME_AUTH_DOMAIN}`;
}

export function isSyntheticUsernameEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.toLowerCase().endsWith(`@${USERNAME_AUTH_DOMAIN}`);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  colorClass: string;
  checks: {
    length: boolean;
    upper: boolean;
    lower: boolean;
    digit: boolean;
    symbol: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  const checks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    digit: /[0-9]/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };
  let pts = 0;
  if (checks.length) pts += 1;
  if (checks.upper && checks.lower) pts += 1;
  if (checks.digit) pts += 1;
  if (checks.symbol) pts += 1;
  if (password.length >= 12) pts = Math.min(4, pts + 1);

  const score = Math.min(4, pts) as 0 | 1 | 2 | 3 | 4;
  if (!password) {
    return { score: 0, label: '', colorClass: 'bg-slate-200 dark:bg-slate-700', checks };
  }
  if (score <= 1) {
    return { score: 1, label: 'Yếu — cần thêm chữ hoa, số hoặc ký tự đặc biệt', colorClass: 'bg-rose-500', checks };
  }
  if (score === 2) {
    return { score: 2, label: 'Trung bình — nên thêm ký tự đặc biệt', colorClass: 'bg-amber-500', checks };
  }
  if (score === 3) {
    return { score: 3, label: 'Khá mạnh', colorClass: 'bg-sky-500', checks };
  }
  return { score: 4, label: 'Rất mạnh', colorClass: 'bg-emerald-500', checks };
}

export function isPasswordAcceptable(password: string): boolean {
  const s = evaluatePasswordStrength(password);
  return s.checks.length && s.checks.lower && (s.checks.upper || s.checks.digit || s.checks.symbol);
}

export function formatSupabaseAuthError(err: unknown): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message: unknown }).message)
        : String(err ?? '');
  const lower = raw.toLowerCase();

  if (!supabaseEnabled) {
    return 'Supabase chưa được cấu hình (thiếu VITE_SUPABASE_URL hoặc VITE_SUPABASE_ANON_KEY).';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Tên tài khoản/email hoặc mật khẩu không đúng.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email chưa được xác nhận. Vui lòng mở hộp thư đến (hoặc Spam) để bấm liên kết xác nhận.';
  }
  if (lower.includes('user already registered') || lower.includes('already exists')) {
    return 'Email này đã được đăng ký tài khoản. Vui lòng đăng nhập hoặc dùng chức năng Quên mật khẩu.';
  }
  if (lower.includes('password should be at least')) {
    return 'Mật khẩu quá ngắn. Vui lòng nhập ít nhất 8 ký tự.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Bạn đã thao tác quá nhanh. Vui lòng chờ ít phút rồi thử lại.';
  }
  if (lower.includes('provider is not enabled')) {
    return 'Nhà cung cấp Google OAuth chưa được bật trong Supabase Dashboard → Authentication → Providers → Google.';
  }
  if (lower.includes('new password should be different')) {
    return 'Mật khẩu mới phải khác với mật khẩu cũ.';
  }
  if (lower.includes('otp_expired') || lower.includes('expired')) {
    return 'Liên kết đặt lại mật khẩu đã hết hạn hoặc đã được sử dụng. Vui lòng yêu cầu gửi lại liên kết mới.';
  }
  if (lower.includes('code verifier') || lower.includes('invalid flow state')) {
    return 'Liên kết đặt lại mật khẩu được mở ở trình duyệt/thiết bị khác. Vui lòng yêu cầu gửi lại liên kết ngay trên trình duyệt này.';
  }
  if (lower.includes('auth session missing')) {
    return 'Phiên đặt lại mật khẩu chưa được kích hoạt hoặc đã hết hạn. Vui lòng bấm lại liên kết trong email mới nhất.';
  }
  if (lower.includes('redirect_uri') || lower.includes('not allowed')) {
    return `URL chuyển hướng chưa được thêm vào Supabase Dashboard → Authentication → URL Configuration → Redirect URLs.`;
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Không thể kết nối tới máy chủ Supabase. Vui lòng kiểm tra Wi-Fi/4G và URL cấu hình.';
  }
  return raw || 'Thao tác xác thực không thành công. Vui lòng thử lại.';
}
