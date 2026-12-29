import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  ADMIN_EMAIL,
  FIREBASE_PROJECT_ID,
  isInsideIframe,
  isLikelyInAppBrowser,
} from '../lib/firebase';
import { SyncStatus } from '../lib/syncEngine';

interface AuthModalProps {
  open: boolean;
  user: User | null;
  isAdmin: boolean;
  firebaseEnabled: boolean;
  loading: boolean;
  error: string;
  syncStatus?: SyncStatus;
  lastSyncedAt?: number | null;
  pendingSyncCount?: number;
  syncError?: string;
  onManualSync?: () => void;
  onClose: () => void;
  onSignIn: (preferredMethod?: 'auto' | 'popup' | 'redirect') => void;
  onSignOut: () => void;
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

export function AuthModal({
  open,
  user,
  isAdmin,
  firebaseEnabled,
  loading,
  error,
  syncStatus = 'idle',
  lastSyncedAt = null,
  pendingSyncCount = 0,
  syncError = '',
  onManualSync,
  onClose,
  onSignIn,
  onSignOut,
}: AuthModalProps) {
  if (!open) return null;

  const inAppBrowser = isLikelyInAppBrowser();
  const inIframe = isInsideIframe();
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
  const isDomainError = error.includes('unauthorized-domain') || error.includes('chưa được cấp quyền');

  const renderSyncBadge = () => {
    if (syncStatus === 'loading' || syncStatus === 'syncing') {
      return (
        <div className="flex items-center gap-2 text-xs text-sky-700 dark:text-sky-300">
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span>{syncStatus === 'loading' ? 'Đang tải dữ liệu đám mây...' : 'Đang đồng bộ lên Cloud Firestore...'}</span>
        </div>
      );
    }
    if (syncStatus === 'offline') {
      return (
        <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300">
          <CloudOff className="w-3.5 h-3.5 shrink-0" />
          <span>
            Đang ngoại tuyến{pendingSyncCount > 0 ? ` · ${pendingSyncCount} thay đổi chờ gửi` : ' · sẽ tự đồng bộ khi có mạng'}
          </span>
        </div>
      );
    }
    if (syncStatus === 'error') {
      return (
        <div className="flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            Lỗi đồng bộ{pendingSyncCount > 0 ? ` (${pendingSyncCount} mục đang chờ thử lại)` : ''}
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
        <span>Sẵn sàng đồng bộ tự động giữa các thiết bị.</span>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#171A26] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                THCS Bình Thắng · Đồng bộ Online
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Đăng nhập Google để đồng bộ tiến độ trên máy tính &amp; điện thoại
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

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 space-y-1.5 leading-relaxed">
            <p className="font-medium">{error}</p>
            {isDomainError && currentHost && (
              <p className="text-[11px] opacity-90">
                Dự án Firebase: <span className="font-mono font-semibold">{FIREBASE_PROJECT_ID}</span> · Tên miền cần cấp quyền: <span className="font-mono font-semibold">{currentHost}</span>
              </p>
            )}
          </div>
        )}

        {inAppBrowser && !user && (
          <div className="mb-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2 leading-relaxed">
            <Smartphone className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Bạn đang mở trang trong trình duyệt nhúng (Zalo/Facebook/TikTok). Google có thể chặn đăng nhập — hãy bấm menu <strong>⋯</strong> → <strong>Mở bằng Chrome / Safari</strong>.
            </span>
          </div>
        )}

        {user ? (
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
                <div className="w-11 h-11 rounded-full bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 font-bold flex items-center justify-center shrink-0">
                  {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {user.displayName || 'Học viên Google'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {user.email}
                </div>
                <div className="text-[10px] text-slate-400 dark:text-slate-500 font-mono truncate mt-0.5">
                  UID: {user.uid.slice(0, 12)}… · {isAdmin ? 'Admin' : 'Học viên'}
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
                  ? 'Bạn đang đăng nhập với quyền Quản trị viên (Admin) trường THCS Bình Thắng. Toàn bộ tiến độ cá nhân (từ vựng, Kanji, Kana, THCS, điểm thi, chuỗi, XP, cài đặt) đều tự động đồng bộ đa thiết bị.'
                  : 'Bạn đang ở chế độ Học viên trường THCS Bình Thắng. Toàn bộ tiến độ cá nhân (từ vựng, Kanji, Kana, THCS, điểm thi, yêu thích, chuỗi, XP, cài đặt) được lưu riêng an toàn và tự đồng bộ khi bạn đăng nhập trên máy khác.'}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/25 text-sm font-semibold cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Đăng xuất
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              <p>
                Học sinh trường <strong>THCS Bình Thắng</strong> có thể xem và học miễn phí toàn bộ bài học, từ vựng và ngữ pháp do quản trị viên đăng tải.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Đăng nhập Google để tự động lưu và đồng bộ giữa máy tính, máy tính bảng và điện thoại: từ đã thuộc, bài học đã hoàn thành, điểm kiểm tra, Kanji/Kana, ngữ pháp, chuỗi ngày học, XP và cài đặt cá nhân. Chỉ tài khoản quản trị (<span className="font-mono">{ADMIN_EMAIL}</span>) mới có quyền chỉnh sửa dữ liệu Excel.
              </p>
            </div>

            {!firebaseEnabled && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-300">
                Firebase chưa được cấu hình. Ứng dụng đang hoạt động ổn định với LocalStorage.
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Xem với tư cách khách
              </button>
              <button
                type="button"
                disabled={!firebaseEnabled || loading}
                onClick={() => onSignIn('auto')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                Đăng nhập Google
              </button>
            </div>

            {!inIframe && firebaseEnabled && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Bị chặn cửa sổ popup trên điện thoại/máy tính bảng?
                </span>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => onSignIn('redirect')}
                  className="text-[11px] font-semibold text-violet-600 dark:text-violet-400 hover:underline disabled:opacity-50 cursor-pointer shrink-0"
                >
                  Đăng nhập bằng chuyển hướng
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
