import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AppUser, ThcsGrade } from '../types';
import {
  evaluatePasswordStrength,
  getRememberMePreference,
  isPasswordAcceptable,
  isValidEmail,
  isValidUsername,
} from '../lib/supabase';
import { checkUsernameAvailable, RegisterPayload } from '../lib/supabaseAuth';
import { SyncStatus } from '../lib/syncEngine';

export type AuthModalMode = 'login' | 'register' | 'forgot' | 'reset';

interface AuthModalProps {
  open: boolean;
  initialMode?: AuthModalMode;
  user: AppUser | null;
  isAdmin: boolean;
  supabaseEnabled: boolean;
  loading: boolean;
  error: string;
  successMessage?: string;
  syncStatus?: SyncStatus;
  lastSyncedAt?: number | null;
  pendingSyncCount?: number;
  syncError?: string;
  onManualSync?: () => void;
  onClearMessages?: () => void;
  onClose: () => void;
  onLoginPassword: (identifier: string, password: string, rememberMe: boolean) => Promise<void>;
  onRegister: (payload: RegisterPayload) => Promise<void>;
  onSignInGoogle: () => Promise<void>;
  onForgotPassword: (email: string) => Promise<void>;
  onResetPassword: (newPassword: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

function formatSyncTime(ts: number | null | undefined): string {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
}

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function AuthModal({
  open,
  initialMode = 'login',
  user,
  isAdmin,
  supabaseEnabled,
  loading,
  error,
  successMessage = '',
  syncStatus = 'idle',
  lastSyncedAt = null,
  pendingSyncCount = 0,
  syncError = '',
  onManualSync,
  onClearMessages,
  onClose,
  onLoginPassword,
  onRegister,
  onSignInGoogle,
  onForgotPassword,
  onResetPassword,
  onSignOut,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [localError, setLocalError] = useState('');

  // Login fields
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(getRememberMePreference);
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Register fields
  const [regFullName, setRegFullName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regGrade, setRegGrade] = useState<ThcsGrade | ''>('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [showRegPw, setShowRegPw] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);
  const [usernameCheckState, setUsernameCheckState] = useState<'idle' | 'checking' | 'ok' | 'taken'>('idle');
  const [usernameCheckMsg, setUsernameCheckMsg] = useState('');

  // Forgot / Reset fields
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirm, setResetConfirm] = useState('');
  const [showResetPw, setShowResetPw] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setLocalError('');
    }
  }, [open, initialMode]);

  if (!open) return null;

  const switchMode = (next: AuthModalMode) => {
    setMode(next);
    setLocalError('');
    onClearMessages?.();
  };

  const displayError = localError || error;
  const regStrength = evaluatePasswordStrength(regPassword);
  const resetStrength = evaluatePasswordStrength(resetPassword);

  const handleUsernameBlur = async () => {
    const clean = regUsername.trim().toLowerCase();
    if (!clean || !supabaseEnabled) {
      setUsernameCheckState('idle');
      setUsernameCheckMsg('');
      return;
    }
    if (!isValidUsername(clean)) {
      setUsernameCheckState('taken');
      setUsernameCheckMsg('3–30 ký tự: chữ thường không dấu, số, dấu . _ -');
      return;
    }
    setUsernameCheckState('checking');
    setUsernameCheckMsg('Đang kiểm tra...');
    const res = await checkUsernameAvailable(clean);
    if (res.available) {
      setUsernameCheckState('ok');
      setUsernameCheckMsg('Tên tài khoản có thể sử dụng.');
    } else {
      setUsernameCheckState('taken');
      setUsernameCheckMsg(res.reason || 'Tên tài khoản đã được sử dụng.');
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError('');
    onClearMessages?.();
    if (!loginIdentifier.trim()) {
      setLocalError('Vui lòng nhập tên tài khoản hoặc email.');
      return;
    }
    if (!loginPassword) {
      setLocalError('Vui lòng nhập mật khẩu.');
      return;
    }
    await onLoginPassword(loginIdentifier, loginPassword, rememberMe);
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError('');
    onClearMessages?.();

    const cleanName = regFullName.trim();
    const cleanUsername = regUsername.trim().toLowerCase();
    const cleanEmail = regEmail.trim().toLowerCase();

    if (!cleanName || cleanName.length < 2) {
      setLocalError('Vui lòng nhập họ và tên đầy đủ.');
      return;
    }
    if (!isValidUsername(cleanUsername)) {
      setLocalError('Tên tài khoản gồm 3–30 ký tự: chữ thường không dấu, số, dấu . _ -');
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setLocalError('Địa chỉ email không hợp lệ.');
      return;
    }
    if (!isPasswordAcceptable(regPassword)) {
      setLocalError('Mật khẩu cần ít nhất 8 ký tự, gồm chữ thường và chữ hoa/số/ký tự đặc biệt.');
      return;
    }
    if (regPassword !== regConfirm) {
      setLocalError('Hai lần nhập mật khẩu chưa trùng khớp.');
      return;
    }

    await onRegister({
      fullName: cleanName,
      username: cleanUsername,
      email: cleanEmail,
      password: regPassword,
      grade: regGrade === '' ? null : regGrade,
    });
  };

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError('');
    onClearMessages?.();
    if (!isValidEmail(forgotEmail)) {
      setLocalError('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    await onForgotPassword(forgotEmail);
  };

  const handleResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError('');
    onClearMessages?.();
    if (!isPasswordAcceptable(resetPassword)) {
      setLocalError('Mật khẩu mới cần ít nhất 8 ký tự, gồm chữ thường và chữ hoa/số/ký tự đặc biệt.');
      return;
    }
    if (resetPassword !== resetConfirm) {
      setLocalError('Hai lần nhập mật khẩu mới chưa trùng khớp.');
      return;
    }
    await onResetPassword(resetPassword);
  };

  const renderStrengthBar = (strength: ReturnType<typeof evaluatePasswordStrength>) => {
    if (strength.score === 0) return null;
    return (
      <div className="space-y-1.5 pt-1">
        <div className="grid grid-cols-4 gap-1">
          {[1, 2, 3, 4].map((step) => (
            <div
              key={step}
              className={`h-1.5 rounded-full transition-colors ${
                strength.score >= step ? strength.colorClass : 'bg-slate-200 dark:bg-slate-700'
              }`}
            />
          ))}
        </div>
        <p className="text-[11px] text-slate-600 dark:text-slate-400">{strength.label}</p>
      </div>
    );
  };

  const renderSyncBadge = () => {
    if (syncStatus === 'loading' || syncStatus === 'syncing') {
      return (
        <div className="flex items-center gap-2 text-xs text-sky-700 dark:text-sky-300">
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span>{syncStatus === 'loading' ? 'Đang tải dữ liệu Supabase...' : 'Đang đồng bộ lên Supabase...'}</span>
        </div>
      );
    }
    if (syncStatus === 'offline') {
      return (
        <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300">
          <CloudOff className="w-3.5 h-3.5 shrink-0" />
          <span>
            Đang ngoại tuyến{pendingSyncCount > 0 ? ` · ${pendingSyncCount} thay đổi chờ gửi` : ' · tự đồng bộ khi có mạng'}
          </span>
        </div>
      );
    }
    if (syncStatus === 'error') {
      return (
        <div className="flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            Lỗi đồng bộ{pendingSyncCount > 0 ? ` (${pendingSyncCount} chờ thử lại)` : ''}
            {syncError ? `: ${syncError}` : '.'}
          </span>
        </div>
      );
    }
    if (syncStatus === 'synced' || lastSyncedAt) {
      return (
        <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>
            Đã đồng bộ{lastSyncedAt ? ` lúc ${formatSyncTime(lastSyncedAt)}` : ''}
            {pendingSyncCount > 0 ? ` · còn ${pendingSyncCount} mục chờ` : ''}
          </span>
        </div>
      );
    }
    return (
      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Cloud className="w-3.5 h-3.5 shrink-0" />
        <span>Sẵn sàng đồng bộ tự động đa thiết bị.</span>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#171A26] p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              {mode === 'forgot' || mode === 'reset' ? (
                <KeyRound className="w-5 h-5" />
              ) : (
                <Cloud className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                THCS Bình Thắng – Đồng bộ Online
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {user && mode !== 'reset'
                  ? 'Quản lý tài khoản & đồng bộ đa thiết bị'
                  : mode === 'register'
                    ? 'Tạo tài khoản học sinh mới'
                    : mode === 'forgot'
                      ? 'Khôi phục mật khẩu qua email'
                      : mode === 'reset'
                        ? 'Đặt lại mật khẩu mới'
                        : 'Đăng nhập bằng tài khoản, email hoặc Google'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Supabase Setup Notice when env vars missing */}
        {!supabaseEnabled && (
          <div className="mb-4 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 space-y-1.5 leading-relaxed">
            <p className="font-semibold">Chưa cấu hình kết nối Supabase</p>
            <p>
              Hãy thêm <code className="font-mono bg-amber-100 dark:bg-amber-900/40 px-1 rounded">VITE_SUPABASE_URL</code> và{' '}
              <code className="font-mono bg-amber-100 dark:bg-amber-900/40 px-1 rounded">VITE_SUPABASE_ANON_KEY</code> (xem file{' '}
              <code className="font-mono">supabase/README_SETUP.md</code>) để kích hoạt đăng ký, đăng nhập và đồng bộ trực tuyến.
            </p>
          </div>
        )}

        {/* Messages */}
        {displayError && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 leading-relaxed flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{displayError}</span>
          </div>
        )}
        {successMessage && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* RESET PASSWORD MODE (even when authenticated via recovery token) */}
        {mode === 'reset' ? (
          <form onSubmit={handleResetSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Mật khẩu mới <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showResetPw ? 'text' : 'password'}
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  required
                  placeholder="Ít nhất 8 ký tự"
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
                />
                <button
                  type="button"
                  onClick={() => setShowResetPw((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Hiện/ẩn mật khẩu"
                >
                  {showResetPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {renderStrengthBar(resetStrength)}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Nhập lại mật khẩu mới <span className="text-rose-500">*</span>
              </label>
              <input
                type={showResetPw ? 'text' : 'password'}
                value={resetConfirm}
                onChange={(e) => setResetConfirm(e.target.value)}
                required
                placeholder="Nhập lại giống mật khẩu trên"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !supabaseEnabled}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Cập nhật mật khẩu
            </button>
          </form>
        ) : user ? (
          /* SIGNED IN ACCOUNT VIEW */
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Người dùng'}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 font-bold flex items-center justify-center shrink-0">
                  {(user.displayName || user.username || user.email || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {user.displayName || 'Học viên THCS Bình Thắng'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {user.username ? `@${user.username} · ` : ''}
                  {user.email || ''}
                </div>
                <div className="text-[10px] text-slate-400 dark:text-slate-500 font-mono truncate mt-0.5">
                  ID: {user.uid.slice(0, 12)}… · {isAdmin ? 'Admin' : 'Học viên'}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">{renderSyncBadge()}</div>
              {onManualSync && (
                <button
                  type="button"
                  onClick={onManualSync}
                  disabled={syncStatus === 'loading' || syncStatus === 'syncing'}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer shrink-0"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      syncStatus === 'loading' || syncStatus === 'syncing' ? 'animate-spin' : ''
                    }`}
                  />
                  Đồng bộ ngay
                </button>
              )}
            </div>

            <div className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-400 leading-relaxed">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {isAdmin
                  ? 'Bạn đang đăng nhập với quyền Quản trị viên (Admin) trường THCS Bình Thắng trên Supabase.'
                  : 'Dữ liệu học tập của bạn (từ vựng, bài học, điểm thi, Kanji, ngữ pháp, XP, chuỗi ngày học và cài đặt) được bảo vệ riêng bằng RLS và tự động đồng bộ đa thiết bị.'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => switchMode('reset')}
                className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
              >
                Đổi mật khẩu
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/25 text-sm font-semibold cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Đăng xuất
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* SIGNED OUT: LOGIN / REGISTER / FORGOT */
          <div className="space-y-4">
            {mode !== 'forgot' && (
              <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Đăng nhập
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    mode === 'register'
                      ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Đăng ký mới
                </button>
              </div>
            )}

            {mode === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Tên tài khoản hoặc Email
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      autoComplete="username"
                      required
                      placeholder="vd: nguyenvana hoặc email@gmail.com"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Mật khẩu
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showLoginPw ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      autoComplete="current-password"
                      required
                      placeholder="Nhập mật khẩu"
                      className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPw((v) => !v)}
                      aria-label="Hiện/ẩn mật khẩu"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showLoginPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                    />
                    Ghi nhớ đăng nhập
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    Quên mật khẩu?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading || !supabaseEnabled}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Đăng nhập
                </button>
              </form>
            )}

            {mode === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Họ và tên <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={regFullName}
                    onChange={(e) => setRegFullName(e.target.value)}
                    required
                    maxLength={80}
                    placeholder="Nguyễn Văn A"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Tên tài khoản (Username) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={regUsername}
                      onChange={(e) => {
                        setRegUsername(e.target.value.toLowerCase().replace(/\s+/g, ''));
                        setUsernameCheckState('idle');
                        setUsernameCheckMsg('');
                      }}
                      onBlur={() => void handleUsernameBlur()}
                      required
                      maxLength={30}
                      placeholder="nguyenvana_6a"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
                    />
                    {usernameCheckMsg && (
                      <p
                        className={`text-[11px] mt-1 ${
                          usernameCheckState === 'ok'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : usernameCheckState === 'taken'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-500'
                        }`}
                      >
                        {usernameCheckMsg}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Lớp
                    </label>
                    <select
                      value={regGrade}
                      onChange={(e) =>
                        setRegGrade(e.target.value ? (Number(e.target.value) as ThcsGrade) : '')
                      }
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
                    >
                      <option value="">Chọn</option>
                      <option value="6">Lớp 6</option>
                      <option value="7">Lớp 7</option>
                      <option value="8">Lớp 8</option>
                      <option value="9">Lớp 9</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Email <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      autoComplete="email"
                      required
                      placeholder="hocsinh@gmail.com"
                      className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Mật khẩu <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showRegPw ? 'text' : 'password'}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      autoComplete="new-password"
                      required
                      placeholder="Ít nhất 8 ký tự (chữ hoa/số/ký tự)"
                      className="w-full pl-9 pr-10 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPw((v) => !v)}
                      aria-label="Hiện/ẩn mật khẩu"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showRegPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {renderStrengthBar(regStrength)}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nhập lại mật khẩu <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showRegConfirm ? 'text' : 'password'}
                      value={regConfirm}
                      onChange={(e) => setRegConfirm(e.target.value)}
                      autoComplete="new-password"
                      required
                      placeholder="Nhập lại giống mật khẩu trên"
                      className="w-full pl-9 pr-10 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegConfirm((v) => !v)}
                      aria-label="Hiện/ẩn mật khẩu xác nhận"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showRegConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {regConfirm && regPassword !== regConfirm && (
                    <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">
                      Mật khẩu nhập lại chưa khớp.
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading || !supabaseEnabled}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Tạo tài khoản
                </button>
              </form>
            )}

            {mode === 'forgot' && (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Nhập email đã đăng ký tài khoản. Hệ thống sẽ gửi liên kết đặt lại mật khẩu an toàn qua Supabase Auth.
                </p>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    required
                    placeholder="email@gmail.com"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading || !supabaseEnabled}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Gửi liên kết đặt lại mật khẩu
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Quay lại đăng nhập
                </button>
              </form>
            )}

            {/* Google Sign-In Divider & Button */}
            {mode !== 'forgot' && (
              <>
                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
                  <span className="shrink-0 mx-3 text-[11px] font-medium text-slate-400 uppercase">
                    hoặc
                  </span>
                  <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
                </div>

                <button
                  type="button"
                  disabled={loading || !supabaseEnabled}
                  onClick={() => void onSignInGoogle()}
                  className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 text-sm font-semibold text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
                >
                  <GoogleIcon />
                  Tiếp tục với Google
                </button>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={onClose}
                    className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Xem trước với tư cách khách
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
