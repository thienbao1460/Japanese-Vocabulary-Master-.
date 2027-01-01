import { Session, User as SupabaseUser } from '@supabase/supabase-js';
import { AppUser, ThcsGrade } from '../types';
import {
  ADMIN_EMAIL,
  formatSupabaseAuthError,
  getAuthRedirectUrl,
  isSyntheticUsernameEmail,
  isValidEmail,
  isValidUsername,
  setRememberMePreference,
  supabase,
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
  usernameToInternalEmail,
} from './supabase';
import { isPlaceholderDisplayName } from './syncEngine';

function parseThcsGrade(raw: unknown): ThcsGrade | null {
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN;
  return n === 6 || n === 7 || n === 8 || n === 9 ? n : null;
}

export function mapSupabaseUserToAppUser(
  u: SupabaseUser | null,
  profileRow?: {
    full_name?: string | null;
    username?: string | null;
    avatar_url?: string | null;
    grade?: number | null;
    role?: string | null;
  } | null
): AppUser | null {
  if (!u) return null;
  const rawEmail = u.email ?? null;
  const syntheticEmail = isSyntheticUsernameEmail(rawEmail);
  const email = syntheticEmail ? null : rawEmail;
  const emailVerified = !syntheticEmail && Boolean(u.email_confirmed_at);
  const role: 'student' | 'admin' =
    profileRow?.role === 'admin' ||
    (emailVerified && email && email.toLowerCase() === ADMIN_EMAIL)
      ? 'admin'
      : 'student';

  const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
  const username =
    (typeof profileRow?.username === 'string' && profileRow.username.trim()) ||
    (typeof meta.username === 'string' && meta.username.trim()) ||
    (syntheticEmail && rawEmail ? rawEmail.split('@')[0] : null);

  const isPlaceholderName = (v: unknown): boolean =>
    typeof v !== 'string' || isPlaceholderDisplayName(v);

  const displayName =
    (!isPlaceholderName(profileRow?.full_name) ? String(profileRow?.full_name).trim() : '') ||
    (!isPlaceholderName(meta.full_name) ? String(meta.full_name).trim() : '') ||
    (!isPlaceholderName(meta.name) ? String(meta.name).trim() : '') ||
    username ||
    (email ? email.split('@')[0] : 'Học viên THCS Bình Thắng');

  const photoURL =
    (typeof profileRow?.avatar_url === 'string' && profileRow.avatar_url.trim()) ||
    (typeof meta.avatar_url === 'string' && meta.avatar_url.trim()) ||
    (typeof meta.picture === 'string' && meta.picture.trim()) ||
    null;

  const grade = parseThcsGrade(profileRow?.grade) ?? parseThcsGrade(meta.grade);

  return {
    uid: u.id,
    email,
    displayName,
    photoURL,
    username,
    grade,
    role,
    emailVerified,
    provider: u.app_metadata?.provider ?? 'username',
  };
}

export async function fetchAppUserWithProfile(sessionUser: SupabaseUser | null): Promise<AppUser | null> {
  if (!sessionUser || !supabase) return mapSupabaseUserToAppUser(sessionUser);
  try {
    const { data } = await supabase
      .from('profiles')
      .select('full_name, username, avatar_url, grade, role')
      .eq('id', sessionUser.id)
      .maybeSingle();
    return mapSupabaseUserToAppUser(sessionUser, data);
  } catch {
    return mapSupabaseUserToAppUser(sessionUser);
  }
}

export async function checkUsernameAvailable(
  username: string
): Promise<{ available: boolean; reason?: string }> {
  const clean = username.trim().toLowerCase();
  if (!isValidUsername(clean)) {
    return {
      available: false,
      reason: 'Tên tài khoản gồm 3–30 ký tự: chữ thường không dấu, số, dấu . _ -',
    };
  }
  if (!supabase || !SUPABASE_URL) {
    return { available: false, reason: 'Chưa cấu hình Supabase.' };
  }
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/check-username`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({ username: clean }),
    });
    if (res.status === 429) {
      return { available: false, reason: 'Bạn kiểm tra quá nhanh, vui lòng thử lại sau ít phút.' };
    }
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      return {
        available: true, // fallback gracefully to server-side unique constraint on signup
        reason: typeof errBody?.reason === 'string' ? errBody.reason : undefined,
      };
    }
    const data = await res.json();
    return {
      available: Boolean(data?.available),
      reason: data?.available ? undefined : 'Tên tài khoản này đã được sử dụng.',
    };
  } catch {
    // If Edge Function is not yet deployed, do not block UI — signup constraint handles it
    return { available: true };
  }
}

export interface RegisterPayload {
  username: string;
  password: string;
  grade: ThcsGrade;
}

export async function registerWithSupabase(
  payload: RegisterPayload,
  onAuthenticated?: (instantUser: AppUser) => void
): Promise<{
  user: AppUser | null;
  needsEmailConfirmation: boolean;
}> {
  if (!supabase) {
    throw new Error('Supabase chưa được cấu hình (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).');
  }
  const cleanUsername = payload.username.trim().toLowerCase();
  const safeGrade = parseThcsGrade(payload.grade);

  if (!isValidUsername(cleanUsername)) {
    throw new Error('Tên đăng nhập gồm 3–30 ký tự: chữ thường không dấu, số, dấu . _ -');
  }
  if (!payload.password || payload.password.length < 6) {
    throw new Error('Mật khẩu cần ít nhất 6 ký tự.');
  }
  if (!safeGrade) {
    throw new Error('Vui lòng chọn lớp học (Lớp 6, 7, 8 hoặc 9).');
  }

  // Server-side uniqueness check via Edge Function if deployed (no PII exposed)
  const check = await checkUsernameAvailable(cleanUsername);
  if (!check.available && check.reason) {
    throw new Error(check.reason);
  }

  const internalEmail = usernameToInternalEmail(cleanUsername);
  setRememberMePreference(true);
  const { data, error } = await supabase.auth.signUp({
    email: internalEmail,
    password: payload.password,
    options: {
      data: {
        full_name: cleanUsername,
        username: cleanUsername,
        grade: safeGrade,
      },
    },
  });

  if (error) {
    const lower = error.message.toLowerCase();
    if (
      lower.includes('user already registered') ||
      lower.includes('already exists') ||
      lower.includes('database error saving new user')
    ) {
      throw new Error('Tên đăng nhập này đã được sử dụng. Vui lòng chọn tên đăng nhập khác.');
    }
    throw new Error(formatSupabaseAuthError(error));
  }

  // Switch UI immediately using auth session metadata before any profiles DB roundtrip
  if (data.session && data.user) {
    const instantUser = mapSupabaseUserToAppUser(data.user, {
      full_name: cleanUsername,
      username: cleanUsername,
      grade: safeGrade,
    });
    if (instantUser) {
      onAuthenticated?.({ ...instantUser, username: instantUser.username || cleanUsername, grade: safeGrade });
    }
  }

  // Best-effort ensure public.profiles.grade is persisted immediately when session is active
  if (data.session && data.user) {
    await supabase
      .from('profiles')
      .update({ grade: safeGrade, full_name: cleanUsername })
      .eq('id', data.user.id)
      .then(() => undefined, () => undefined);
  }

  const needsEmailConfirmation = !data.session;
  const appUser = data.user ? await fetchAppUserWithProfile(data.user) : null;
  return { user: appUser ? { ...appUser, grade: appUser.grade ?? safeGrade } : null, needsEmailConfirmation };
}

/**
 * Signs in with EITHER username OR email + password:
 * - Email goes directly to Supabase Auth `signInWithPassword`.
 * - Username tries direct Supabase Auth (`username@accounts.thcsbinhthang.vn`) first so
 *   newly registered 2-field accounts work immediately without requiring Edge Functions,
 *   then falls back to the `username-login` Edge Function for older real-email accounts.
 */
export async function signInWithIdentifierPassword(
  identifier: string,
  password: string,
  rememberMe = true,
  onAuthenticated?: (instantUser: AppUser) => void
): Promise<AppUser> {
  if (!supabase) {
    throw new Error('Supabase chưa được cấu hình (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).');
  }
  const cleanId = identifier.trim();
  if (!cleanId || !password) {
    throw new Error('Vui lòng nhập tên đăng nhập/email và mật khẩu.');
  }

  setRememberMePreference(rememberMe);

  // Case 1: Email + password
  if (cleanId.includes('@')) {
    if (!isValidEmail(cleanId)) {
      throw new Error('Địa chỉ email không hợp lệ.');
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanId.toLowerCase(),
      password,
    });
    if (error || !data.user) {
      throw new Error(formatSupabaseAuthError(error));
    }
    const instantUser = mapSupabaseUserToAppUser(data.user);
    if (instantUser) onAuthenticated?.(instantUser);
    const appUser = await fetchAppUserWithProfile(data.user);
    if (!appUser) throw new Error('Không thể tải thông tin tài khoản.');
    return appUser;
  }

  // Case 2: Username + password
  const cleanUsername = cleanId.toLowerCase();
  if (!isValidUsername(cleanUsername)) {
    throw new Error('Tên đăng nhập hoặc mật khẩu không đúng.');
  }

  // 2a. Try direct Supabase Auth with internal synthetic email (new username-only accounts)
  const internalEmail = usernameToInternalEmail(cleanUsername);
  const { data: directData, error: directErr } = await supabase.auth.signInWithPassword({
    email: internalEmail,
    password,
  });
  if (!directErr && directData.user) {
    const instantUser = mapSupabaseUserToAppUser(directData.user, { username: cleanUsername });
    if (instantUser) {
      onAuthenticated?.({
        ...instantUser,
        username: instantUser.username || cleanUsername,
      });
    }
    const appUser = await fetchAppUserWithProfile(directData.user);
    if (!appUser) throw new Error('Không thể tải thông tin tài khoản.');
    return appUser;
  }
  if (directErr?.message?.toLowerCase().includes('email not confirmed')) {
    throw new Error(
      'Tài khoản này chưa được kích hoạt vì Supabase đang bật "Confirm email". Hãy tắt mục Confirm email trong Supabase Dashboard → Authentication → Providers → Email.'
    );
  }

  // 2b. Backward-compatible fallback for older accounts registered with a real email + username
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/username-login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({ username: cleanUsername, password }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok && body?.session?.access_token && body?.session?.refresh_token) {
      const { data: sessData, error: sessErr } = await supabase.auth.setSession({
        access_token: body.session.access_token,
        refresh_token: body.session.refresh_token,
      });
      if (sessErr || !sessData.user) {
        throw new Error(formatSupabaseAuthError(sessErr));
      }
      const instantUser = mapSupabaseUserToAppUser(sessData.user, { username: cleanUsername });
      if (instantUser) {
        onAuthenticated?.({
          ...instantUser,
          username: instantUser.username || cleanUsername,
        });
      }
      const appUser = await fetchAppUserWithProfile(sessData.user);
      if (!appUser) throw new Error('Không thể khôi phục phiên đăng nhập.');
      return appUser;
    }
    if (res.status === 429 && typeof body?.error === 'string') {
      throw new Error(body.error);
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('quá nhiều lần')) {
      throw err;
    }
    // Edge Function not deployed or network unreachable -> fall through to generic invalid message
  }

  throw new Error('Tên đăng nhập hoặc mật khẩu không đúng.');
}

export async function signInWithGoogleSupabase(): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase chưa được cấu hình (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).');
  }
  setRememberMePreference(true);
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: getAuthRedirectUrl('oauth'),
      queryParams: {
        prompt: 'select_account',
      },
    },
  });
  if (error) {
    throw new Error(formatSupabaseAuthError(error));
  }
}

export async function sendPasswordResetEmail(email: string): Promise<void> {
  if (!supabase || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error('Supabase chưa được cấu hình (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).');
  }
  const cleanEmail = email.trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) {
    throw new Error('Vui lòng nhập địa chỉ email hợp lệ.');
  }
  const redirectTo = getAuthRedirectUrl('recovery');
  // Call /auth/v1/recover without PKCE code_challenge so the emailed link works
  // across browsers, phones, Gmail in-app webviews, and when triggered from preview/localhost.
  const url = `${SUPABASE_URL.replace(/\/+$/, '')}/auth/v1/recover?redirect_to=${encodeURIComponent(redirectTo)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({ email: cleanEmail }),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    const msg =
      (typeof errBody?.msg === 'string' && errBody.msg) ||
      (typeof errBody?.error_description === 'string' && errBody.error_description) ||
      (typeof errBody?.message === 'string' && errBody.message) ||
      (typeof errBody?.error === 'string' && errBody.error) ||
      `HTTP ${res.status}`;
    throw new Error(formatSupabaseAuthError(msg));
  }
}

export async function updateUserPassword(newPassword: string): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase chưa được cấu hình.');
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    throw new Error(formatSupabaseAuthError(error));
  }
}

export async function signOutSupabase(): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.warn('Supabase signOut warning:', error);
  }
}

export async function getCurrentSession(): Promise<Session | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session ?? null;
}

/**
 * Uploads an avatar image to Supabase Storage (`avatars/{uid}/avatar.{ext}`).
 * Validates MIME type and max file size (2MB) before uploading.
 */
export async function uploadAvatarToSupabaseStorage(
  uid: string,
  file: File
): Promise<string> {
  if (!supabase) {
    throw new Error('Supabase Storage chưa được cấu hình.');
  }
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Chỉ hỗ trợ ảnh JPG, PNG, WebP hoặc GIF.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Dung lượng ảnh đại diện tối đa là 2MB.');
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uid)) {
    throw new Error('ID tài khoản không hợp lệ khi tải ảnh đại diện.');
  }
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : file.type === 'image/gif' ? 'gif' : 'jpg';
  const filePath = `${uid}/avatar.${ext}`;

  const { error: uploadErr } = await supabase.storage
    .from('avatars')
    .upload(filePath, file, { upsert: true, contentType: file.type, cacheControl: '3600' });

  if (uploadErr) {
    throw new Error(`Không thể tải ảnh lên Supabase Storage: ${uploadErr.message}`);
  }

  const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
  // Append timestamp query so browsers refresh cached avatar immediately
  return `${data.publicUrl}?t=${Date.now()}`;
}
