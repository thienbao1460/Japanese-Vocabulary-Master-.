import { FormEvent, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
} from 'lucide-react';
import { evaluatePasswordStrength, isPasswordAcceptable } from '../lib/supabase';

interface ResetPasswordScreenProps {
  email: string | null;
  loading: boolean;
  error: string;
  done: boolean;
  onSubmit: (newPassword: string) => Promise<void>;
  onContinueToApp: () => void;
  onBackToForgot?: () => void;
}

export function ResetPasswordScreen({
  email,
  loading,
  error,
  done,
  onSubmit,
  onContinueToApp,
  onBackToForgot,
}: ResetPasswordScreenProps) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [localError, setLocalError] = useState('');

  const strength = evaluatePasswordStrength(newPassword);
  const displayError = localError || error;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError('');
    if (!isPasswordAcceptable(newPassword)) {
      setLocalError(
        'Mật khẩu mới cần ít nhất 8 ký tự, gồm chữ thường và chữ hoa, số hoặc ký tự đặc biệt.'
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setLocalError('Hai lần nhập mật khẩu mới chưa trùng khớp.');
      return;
    }
    await onSubmit(newPassword);
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-[var(--bg-base,#f8f5f5)] text-[var(--text-primary)]">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] theme-surface p-6 sm:p-8 shadow-xl space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center border ${
              done
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-600 dark:text-emerald-300'
                : 'bg-[var(--accent-soft)] border-[var(--accent)]/30 text-[var(--accent)]'
            }`}
          >
            {done ? <CheckCircle2 className="w-7 h-7" /> : <KeyRound className="w-7 h-7" />}
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
              {done ? 'Đặt lại mật khẩu thành công' : 'Đặt lại mật khẩu mới'}
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              THCS Bình Thắng · Hệ thống học tiếng Nhật
            </p>
          </div>
        </div>

        {email && (
          <div className="flex items-center gap-2.5 p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-xs">
            <Mail className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <div className="min-w-0">
              <div className="text-[var(--text-secondary)]">Tài khoản đang đổi mật khẩu:</div>
              <div className="font-semibold text-[var(--text-primary)] truncate">{email}</div>
            </div>
          </div>
        )}

        {displayError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2 leading-relaxed">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{displayError}</span>
          </div>
        )}

        {done ? (
          <div className="space-y-4 text-center">
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Mật khẩu mới đã được lưu an toàn trên Supabase. Bạn có thể tiếp tục sử dụng chương trình học tiếng Nhật ngay bây giờ.
            </p>
            <button
              type="button"
              onClick={onContinueToApp}
              className="w-full py-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-sm font-bold transition-colors cursor-pointer"
            >
              Vào học tiếng Nhật
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
                Mật khẩu mới <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPw ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                  placeholder="Ít nhất 8 ký tự"
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label="Hiện/ẩn mật khẩu"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {strength.score > 0 && (
                <div className="space-y-1.5 pt-2">
                  <div className="grid grid-cols-4 gap-1">
                    {[1, 2, 3, 4].map((step) => (
                      <div
                        key={step}
                        className={`h-1.5 rounded-full transition-colors ${
                          strength.score >= step
                            ? strength.colorClass
                            : 'bg-slate-200 dark:bg-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)]">{strength.label}</p>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
                Nhập lại mật khẩu mới <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPw ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                  placeholder="Nhập lại giống mật khẩu trên"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-[var(--accent-text)] text-sm font-bold transition-colors cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Lưu mật khẩu mới
            </button>

            <div className="flex items-center justify-between gap-2 pt-1 text-xs">
              {onBackToForgot ? (
                <button
                  type="button"
                  onClick={onBackToForgot}
                  className="text-[var(--accent)] hover:underline cursor-pointer"
                >
                  Gửi lại email khác
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={onContinueToApp}
                className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Về trang chủ
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
