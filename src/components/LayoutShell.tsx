import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  BookMarked,
  BookOpen,
  Bot,
  Cloud,
  Compass,
  FileSpreadsheet,
  GraduationCap,
  Headphones,
  Languages,
  LayoutDashboard,
  Library,
  Map,
  Menu,
  Moon,
  Music,
  NotebookPen,
  PenLine,
  RefreshCw,
  School,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sun,
  Swords,
  Trophy,
  UserCircle,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AppTab, AppUser, CustomAppearance, ThemePreset, UserComputedStats, UserProfile } from '../types';
import { DEFAULT_AVATAR_URL } from '../lib/storage';
import { resolveWallpaperSrc } from '../lib/appearancePresets';

interface LayoutShellProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  profile: UserProfile;
  stats: UserComputedStats;
  theme: 'light' | 'dark';
  themePreset: ThemePreset;
  customAvatarUrl?: string | null;
  appearance?: CustomAppearance;
  customWallpaperUrl?: string | null;
  musicPlaying?: boolean;
  soundMuted?: boolean;
  equippedFrame?: string | null;
  equippedTitle?: string | null;
  onToggleMusicPanel?: () => void;
  onToggleSoundMuted?: () => void;
  onOpenCommandMenu?: () => void;
  onToggleTheme: () => void;
  onSelectThemePreset: (preset: ThemePreset) => void;
  onOpenImport: () => void;
  onOpenAuth: () => void;
  onRefreshPublic: () => void;
  isAdmin: boolean;
  user: AppUser | null;
  syncing: boolean;
  children: React.ReactNode;
}

const NAV_GROUPS: Array<{
  title: string;
  items: Array<{
    id: AppTab;
    label: string;
    jpLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}> = [
  {
    title: 'Học tập',
    items: [
      { id: 'dashboard', label: 'Tổng quan', jpLabel: 'ホーム', icon: LayoutDashboard },
      { id: 'learning_map', label: 'Bản đồ học tập', jpLabel: '地図', icon: Map },
      { id: 'middle_school', label: 'Chương trình Lớp 6–9', jpLabel: '中学校', icon: School },
      { id: 'vocabulary', label: 'Từ vựng & SRS', jpLabel: '単語', icon: BookOpen },
      { id: 'dictionary', label: 'Từ điển Pro', jpLabel: '辞書', icon: BookMarked },
      { id: 'kanji', label: 'Kanji Master', jpLabel: '漢字', icon: Languages },
      { id: 'grammar', label: 'Ngữ pháp', jpLabel: '文法', icon: Library },
      { id: 'listening', label: 'Nghe & Nói', jpLabel: '聴解', icon: Headphones },
    ],
  },
  {
    title: 'Đấu trường & AI',
    items: [
      { id: 'arena', label: 'Đấu trường LQDOJ', jpLabel: '競技', icon: Swords },
      { id: 'competitions', label: 'Cuộc thi & Sự kiện', jpLabel: '大会', icon: Trophy },
      { id: 'practice', label: 'Luyện tập', jpLabel: '練習', icon: PenLine },
      { id: 'quiz', label: 'Kiểm tra', jpLabel: 'テスト', icon: GraduationCap },
      { id: 'jlpt', label: 'Thi thử JLPT', jpLabel: '模試', icon: Award },
      { id: 'tutor', label: 'AI Tutor', jpLabel: '先生AI', icon: Bot },
    ],
  },
  {
    title: 'Phân tích & Cá nhân',
    items: [
      { id: 'analytics', label: 'Phân tích', jpLabel: '分析', icon: BarChart3 },
      { id: 'leaderboard', label: 'Bảng xếp hạng', jpLabel: '順位表', icon: Trophy },
      { id: 'shop', label: 'Cửa hàng thưởng', jpLabel: '商店', icon: ShoppingBag },
      { id: 'culture', label: 'Văn hóa Nhật', jpLabel: '文化', icon: Compass },
      { id: 'notebook', label: 'Sổ tay & Lịch', jpLabel: 'ノート', icon: NotebookPen },
      { id: 'achievements', label: 'Thành tích', jpLabel: '達成', icon: Award },
      { id: 'profile', label: 'Cá nhân', jpLabel: '設定', icon: UserCircle },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

const THEME_SWATCHES: Array<{ id: ThemePreset; label: string; color: string }> = [
  { id: 'sakura', label: 'Sakura', color: '#c8372d' },
  { id: 'indigo', label: 'Aizome', color: '#274c8c' },
  { id: 'matcha', label: 'Matcha', color: '#3d6e47' },
  { id: 'fuji', label: 'Fuji', color: '#6d4ff0' },
];

export function LayoutShell({
  activeTab,
  onSelectTab,
  profile,
  stats,
  theme,
  themePreset,
  customAvatarUrl,
  appearance,
  customWallpaperUrl,
  musicPlaying = false,
  soundMuted = false,
  equippedFrame = null,
  equippedTitle = null,
  onToggleMusicPanel,
  onToggleSoundMuted,
  onOpenCommandMenu,
  onToggleTheme,
  onSelectThemePreset,
  onOpenImport,
  onOpenAuth,
  onRefreshPublic,
  isAdmin,
  user,
  syncing,
  children,
}: LayoutShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentNav = ALL_NAV_ITEMS.find((n) => n.id === activeTab) ?? ALL_NAV_ITEMS[0];
  const effectiveAvatar =
    customAvatarUrl ||
    (profile.avatarUrl && profile.avatarUrl !== DEFAULT_AVATAR_URL ? profile.avatarUrl : null) ||
    user?.photoURL ||
    DEFAULT_AVATAR_URL;
  const activeWallpaperSrc = appearance?.hasCustomWallpaper
    ? customWallpaperUrl || resolveWallpaperSrc(appearance?.wallpaperPreset ?? null)
    : resolveWallpaperSrc(appearance?.wallpaperPreset ?? null);

  const handleNav = (id: AppTab) => {
    onSelectTab(id);
    setMobileMenuOpen(false);
  };

  const SidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="px-5 py-4 flex items-center justify-between gap-2 border-b border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="flex items-center gap-3 text-left cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl theme-btn-primary flex items-center justify-center font-jp font-bold text-lg shadow-xs shrink-0">
            日
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-sm text-[var(--text-primary)] leading-tight truncate">
              THCS Bình Thắng
            </div>
            <div className="font-jp text-[11px] theme-accent-text leading-tight mt-0.5 truncate">
              日本語学習 · Tiếng Nhật
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer"
          aria-label="Đóng menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 px-3 py-3 space-y-4 overflow-y-auto" aria-label="Điều hướng chính">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <div className="px-3 text-[11px] font-medium text-[var(--text-secondary)]">
              {group.title}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'theme-btn-primary shadow-xs'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate whitespace-nowrap">{item.label}</span>
                  </span>
                  <span
                    className={`font-jp text-[10px] shrink-0 ${
                      active ? 'opacity-85' : 'opacity-65'
                    }`}
                  >
                    {item.jpLabel}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Theme Swatches + Level Footer */}
      <div className="p-3.5 border-t border-[var(--border-subtle)] space-y-3">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">Chủ đề</span>
          <div className="flex items-center gap-1.5">
            {THEME_SWATCHES.map((sw) => (
              <button
                key={sw.id}
                type="button"
                title={sw.label}
                aria-label={`Chủ đề ${sw.label}`}
                onClick={() => onSelectThemePreset(sw.id)}
                className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                  themePreset === sw.id ? 'ring-2 ring-offset-2 ring-[var(--text-primary)] scale-105' : 'opacity-75 hover:opacity-100'
                }`}
                style={{ backgroundColor: sw.color }}
              />
            ))}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[var(--accent-soft)]">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-[var(--text-primary)] tabular-nums">
              Cấp độ {stats.level}
            </span>
            <span className="font-mono-num theme-accent-text font-semibold">
              {stats.xp} XP
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-[var(--surface)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                backgroundColor: 'var(--accent)',
                width: `${Math.min(100, Math.round((stats.levelXpCurrent / Math.max(1, stats.levelXpNext)) * 100))}%`,
              }}
            />
          </div>
          <div className="text-[11px] text-[var(--text-secondary)] mt-1.5 tabular-nums">
            Chuỗi học: {stats.streakDays} ngày
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAuth}
          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[var(--surface-muted)] transition-colors text-left cursor-pointer"
        >
          <img
            src={effectiveAvatar}
            alt={profile.displayName}
            referrerPolicy="no-referrer"
            className={`w-8 h-8 rounded-full object-cover shrink-0 border border-[var(--border-subtle)] ${
              equippedFrame ?? ''
            }`}
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
              {user
                ? (user.displayName &&
                    user.displayName !== 'Học viên tiếng Nhật' &&
                    user.displayName !== 'Học viên'
                    ? user.displayName
                    : user.username || profile.displayName)
                : profile.displayName}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] truncate flex items-center gap-1">
              {isAdmin && <ShieldCheck className="w-3 h-3 text-[var(--accent)] shrink-0" />}
              <span className="truncate">
                {syncing
                  ? 'Đang đồng bộ...'
                  : equippedTitle
                  ? equippedTitle
                  : isAdmin
                  ? 'Quản trị viên (Admin)'
                  : user
                  ? 'Học viên · Đã kết nối'
                  : 'Khách · Chỉ xem'}
              </span>
            </div>
          </div>
          <Cloud className="w-4 h-4 text-[var(--accent-secondary)] shrink-0" />
        </button>
      </div>
    </div>
  );

  return (
    <div
      className={`min-h-screen relative text-[var(--text-primary)] flex ${
        appearance?.customBgColor ? '' : 'app-bg-mesh'
      }`}
      style={
        appearance?.customBgColor
          ? { backgroundColor: appearance.customBgColor }
          : undefined
      }
    >
      {/* Optional custom wallpaper backdrop */}
      {activeWallpaperSrc && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
        >
          <img
            src={activeWallpaperSrc}
            alt=""
            className="w-full h-full object-cover scale-105"
            style={{
              opacity: appearance?.wallpaperOpacity ?? 0.24,
              filter: appearance?.wallpaperBlur ? `blur(${appearance.wallpaperBlur}px)` : undefined,
            }}
          />
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-[var(--border-subtle)] glass-surface sticky top-0 h-screen z-20">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[84vw] h-full bg-[var(--surface)] border-r border-[var(--border-subtle)] shadow-2xl">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 border-b border-[var(--border-subtle)] glass-surface flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu"
              className="lg:hidden p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex items-center gap-2">
              <h1 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)] truncate whitespace-nowrap">
                {currentNav.label}
              </h1>
              <span aria-hidden="true" className="text-[var(--border-subtle)] hidden sm:inline">
                /
              </span>
              <span className="font-jp text-xs text-[var(--text-secondary)] hidden sm:inline whitespace-nowrap">
                {currentNav.jpLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {onOpenCommandMenu && (
              <button
                type="button"
                onClick={onOpenCommandMenu}
                title="Tìm nhanh (Ctrl+K)"
                aria-label="Tìm nhanh"
                className="inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-xl border theme-surface text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-muted)] text-xs font-medium transition-colors cursor-pointer shrink-0"
              >
                <Search className="w-4 h-4 shrink-0" />
                <span className="hidden xl:inline">Tìm nhanh</span>
              </button>
            )}
            {onToggleSoundMuted && (
              <button
                type="button"
                onClick={onToggleSoundMuted}
                title={soundMuted ? 'Bật hiệu ứng âm thanh' : 'Tắt hiệu ứng âm thanh'}
                aria-label={soundMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
                className="p-2 rounded-xl border theme-surface text-[var(--text-primary)] hover:bg-[var(--surface-muted)] transition-colors cursor-pointer shrink-0"
              >
                {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            )}
            {onToggleMusicPanel && (
              <button
                type="button"
                onClick={onToggleMusicPanel}
                title="Mở trình phát nhạc nền"
                aria-label="Mở trình phát nhạc nền"
                className={`p-2 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                  musicPlaying
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'theme-surface text-[var(--text-primary)] hover:bg-[var(--surface-muted)]'
                }`}
              >
                <Music className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onRefreshPublic}
              disabled={syncing}
              title="Tải dữ liệu Excel mới nhất từ Admin"
              aria-label="Làm mới dữ liệu"
              className="inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-xl border theme-surface text-[var(--text-primary)] hover:bg-[var(--surface-muted)] disabled:opacity-50 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 shrink-0 ${syncing ? 'animate-spin' : ''}`} />
              <span className="hidden md:inline">Làm mới</span>
            </button>
            {isAdmin ? (
              <button
                type="button"
                onClick={onOpenImport}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl theme-btn-primary text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Nhập Excel</span>
              </button>
            ) : !user ? (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl theme-btn-primary text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Cloud className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Đăng nhập</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              className="p-2 rounded-xl border theme-surface text-[var(--text-primary)] hover:bg-[var(--surface-muted)] transition-colors cursor-pointer shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
        <footer className="px-4 sm:px-6 lg:px-8 py-4 border-t border-[var(--border-subtle)] text-center sm:text-left text-xs text-[var(--text-secondary)]">
          <div className="max-w-[1360px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[var(--text-primary)]">
              © THCS Bình Thắng · Nền tảng học tiếng Nhật
            </span>
            <span className="font-jp">
              中学校日本語学習 · Lớp 6–9
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
