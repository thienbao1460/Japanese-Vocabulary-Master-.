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

// Custom auth storage adapter: respects "Ghi nhớ phiên đăng nhập" (localStorage vs sessionStorage)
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
      if (getRememberMePreference()) {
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

export const supabase: SupabaseClient | null = supabaseEnabled
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
        storage: adaptiveAuthStorage,
      },
      realtime: {
        params: { eventsPerSecond: 5 },
      },
    })
  : null;

/**
 * Resolves the exact OAuth / password-reset redirect URL for:
 * - GitHub Pages (with base path /Japanese-Vocabulary-Master-/)
 * - AI Studio preview / Cloud Run
 * - Localhost dev server
 *
 * NOTE: `VITE_SITE_URL` is used strictly for the website address and auth redirects.
 */
export function getAuthRedirectUrl(): string {
  const defaultSiteUrl = 'https://thienbaodepzai.github.io/Japanese-Vocabulary-Master-/';
  if (typeof window === 'undefined') {
    const raw = (import.meta.env.VITE_SITE_URL || defaultSiteUrl).trim();
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === 'https:' || isLocalSupabaseUrl(parsed.origin)) {
        return parsed.toString();
      }
    } catch {
      // fall through to safe default
    }
    return defaultSiteUrl;
  }
  const { origin, pathname } = window.location;
  // Preserve GitHub Pages repository subpath cleanly while stripping hash/query
  const cleanPath = pathname.endsWith('/') ? pathname : `${pathname.replace(/\/[^/]*$/, '')}/`;
  return `${origin}${cleanPath}`;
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
  if (lower.includes('redirect_uri') || lower.includes('not allowed')) {
    return `URL chuyển hướng chưa được thêm vào Supabase Dashboard → Authentication → URL Configuration → Redirect URLs.`;
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Không thể kết nối tới máy chủ Supabase. Vui lòng kiểm tra Wi-Fi/4G và URL cấu hình.';
  }
  return raw || 'Thao tác xác thực không thành công. Vui lòng thử lại.';
}
