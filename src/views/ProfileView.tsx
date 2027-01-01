import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Cloud,
  FileSpreadsheet,
  Image as ImageIcon,
  Music,
  Palette,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { ACHIEVEMENTS, getLevelTitle } from '../lib/gamification';
import { DEFAULT_AVATAR_URL } from '../lib/storage';
import { BG_COLOR_SWATCHES, WALLPAPER_PRESETS } from '../lib/appearancePresets';
import { compressAvatarFile } from '../lib/mediaStore';
import { resolveAccountDisplayName } from '../lib/syncEngine';
import { AppUser, CustomAppearance, JlptLevel, ThemePreset, UserComputedStats, UserProfile, VocabDeck } from '../types';

interface ProfileViewProps {
  profile: UserProfile;
  stats: UserComputedStats;
  decks: VocabDeck[];
  user: AppUser | null;
  isAdmin: boolean;
  legacyPrivateCount: number;
  themePreset?: ThemePreset;
  targetJlpt?: JlptLevel;
  customAvatarUrl?: string | null;
  appearance?: CustomAppearance;
  onSelectThemePreset?: (preset: ThemePreset) => void;
  onSelectTargetJlpt?: (level: JlptLevel) => void;
  onUpdateCustomAvatar?: (dataUrl: string | null, publicUrl?: string) => void;
  onUpdateAppearance?: (partial: Partial<CustomAppearance>) => void;
  onUploadWallpaper?: (file: File) => Promise<void>;
  onClearWallpaper?: () => Promise<void>;
  onOpenMusicPanel?: () => void;
  onMigrateLegacy: () => void;
  onUpdateProfile: (partial: Partial<UserProfile>) => void;
  onOpenAuth: () => void;
  onOpenImport: () => void;
  onDeleteDeck: (deckId: string) => Promise<void>;
  onResetLocal: () => void;
}

const THEME_OPTIONS: Array<{ id: ThemePreset; label: string; desc: string; swatch: string }> = [
  { id: 'sakura', label: 'Sakura Beni', desc: 'Đỏ son, trắng giấy washi, đen sumi', swatch: '#c8372d' },
  { id: 'indigo', label: 'Aizome Indigo', desc: 'Xanh chàm truyền thống Nhật Bản', swatch: '#274c8c' },
  { id: 'matcha', label: 'Matcha Washi', desc: 'Xanh trà đạo dịu mắt', swatch: '#3d6e47' },
  { id: 'fuji', label: 'Fuji Violet', desc: 'Tím hoa tử đằng hiện đại', swatch: '#6d4ff0' },
];

const JLPT_OPTIONS: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

export function ProfileView({
  profile,
  stats,
  decks,
  user,
  isAdmin,
  legacyPrivateCount,
  themePreset = 'sakura',
  targetJlpt = 'N5',
  customAvatarUrl,
  appearance,
  onSelectThemePreset,
  onSelectTargetJlpt,
  onUpdateCustomAvatar,
  onUpdateAppearance,
  onUploadWallpaper,
  onClearWallpaper,
  onOpenMusicPanel,
  onMigrateLegacy,
  onUpdateProfile,
  onOpenAuth,
  onOpenImport,
  onDeleteDeck,
  onResetLocal,
}: ProfileViewProps) {
  const resolvedDisplayName = resolveAccountDisplayName(user, profile.displayName);

  const [nameDraft, setNameDraft] = useState(resolvedDisplayName);
  const [wordGoalDraft, setWordGoalDraft] = useState(profile.dailyWordGoal);
  const [xpGoalDraft, setXpGoalDraft] = useState(profile.dailyXpGoal);
  const [savedNotice, setSavedNotice] = useState(false);
  const [avatarUrlInput, setAvatarUrlInput] = useState('');
  const [avatarMsg, setAvatarMsg] = useState('');
  const avatarFileRef = useRef<HTMLInputElement | null>(null);
  const wallpaperFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setNameDraft(resolvedDisplayName);
  }, [resolvedDisplayName, user?.uid]);

  useEffect(() => {
    setWordGoalDraft(profile.dailyWordGoal);
  }, [profile.dailyWordGoal]);

  useEffect(() => {
    setXpGoalDraft(profile.dailyXpGoal);
  }, [profile.dailyXpGoal]);

  const effectiveAvatar =
    customAvatarUrl ||
    (profile.avatarUrl && profile.avatarUrl !== DEFAULT_AVATAR_URL ? profile.avatarUrl : null) ||
    user?.photoURL ||
    DEFAULT_AVATAR_URL;
  const unlockedBadges = ACHIEVEMENTS.filter((a) => a.isUnlocked(stats)).length;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      displayName: nameDraft.trim() || user?.username || 'Học viên tiếng Nhật',
      dailyWordGoal: Math.max(1, Math.min(200, Number(wordGoalDraft) || 15)),
      dailyXpGoal: Math.max(10, Math.min(2000, Number(xpGoalDraft) || 100)),
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleAvatarFile = async (file: File | undefined) => {
    if (!file || !onUpdateCustomAvatar) return;
    if (!file.type.startsWith('image/')) {
      setAvatarMsg('Vui lòng chọn tệp hình ảnh (JPG, PNG, WEBP).');
      return;
    }
    try {
      const dataUrl = await compressAvatarFile(file);
      onUpdateCustomAvatar(dataUrl);
      setAvatarMsg('Đã cập nhật ảnh đại diện từ thiết bị.');
      window.setTimeout(() => setAvatarMsg(''), 3000);
    } catch {
      setAvatarMsg('Không thể xử lý ảnh đại diện này.');
    }
  };

  const handleApplyAvatarUrl = () => {
    if (!onUpdateCustomAvatar) return;
    const trimmed = avatarUrlInput.trim();
    if (!trimmed.startsWith('https://') && !trimmed.startsWith('http://')) {
      setAvatarMsg('Vui lòng nhập đường dẫn ảnh hợp lệ bắt đầu bằng https://');
      return;
    }
    if (trimmed.length > 300) {
      setAvatarMsg('Đường dẫn quá dài (tối đa 300 ký tự).');
      return;
    }
    onUpdateCustomAvatar(null, trimmed);
    setAvatarUrlInput('');
    setAvatarMsg('Đã cập nhật ảnh đại diện bằng URL.');
    window.setTimeout(() => setAvatarMsg(''), 3000);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header Card */}
      <section className="rounded-2xl border theme-surface p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="relative group shrink-0">
              <img
                src={effectiveAvatar}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border border-[var(--border-subtle)]"
              />
              {onUpdateCustomAvatar && (
                <>
                  <input
                    ref={avatarFileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      void handleAvatarFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => avatarFileRef.current?.click()}
                    title="Đổi ảnh đại diện"
                    aria-label="Đổi ảnh đại diện"
                    className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full theme-btn-primary flex items-center justify-center shadow-md cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                {resolvedDisplayName}
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Cấp độ {stats.level} · {getLevelTitle(stats.level)}
              </p>
              {(user?.username || user?.email) && (
                <p className="text-xs text-[var(--accent-secondary)] mt-0.5">
                  {user?.username ? `Tên đăng nhập: @${user.username}` : ''}
                  {user?.username && user?.email ? ' · ' : ''}
                  {user?.email || ''}
                </p>
              )}
              <p className="text-xs text-[var(--text-secondary)] mt-1 flex items-center gap-1">
                {isAdmin && <ShieldCheck className="w-3.5 h-3.5 theme-accent-text shrink-0" />}
                <span>
                  {isAdmin
                    ? 'Quản trị viên · THCS Bình Thắng · Toàn quyền file Excel'
                    : 'Học viên · THCS Bình Thắng · Lưu tiến độ cá nhân'}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--surface-muted)] text-sm font-semibold text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
          >
            <Cloud className="w-4 h-4 text-[var(--accent-secondary)]" />
            {user ? 'Quản lý đồng bộ Supabase' : 'Đăng nhập / Đồng bộ Supabase'}
          </button>
        </div>

        {/* Custom Avatar Controls */}
        {onUpdateCustomAvatar && (
          <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => avatarFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl theme-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5" />
                Tải ảnh đại diện từ máy
              </button>
              <div className="flex items-center gap-1.5 flex-1 min-w-[210px]">
                <input
                  type="url"
                  value={avatarUrlInput}
                  onChange={(e) => setAvatarUrlInput(e.target.value)}
                  placeholder="Hoặc dán URL ảnh (https://...)"
                  className="flex-1 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--canvas)] text-xs text-[var(--text-primary)]"
                />
                <button
                  type="button"
                  onClick={handleApplyAvatarUrl}
                  className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--canvas)] hover:bg-[var(--surface-muted)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
                >
                  Dùng URL
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  onUpdateCustomAvatar(null, user?.photoURL || DEFAULT_AVATAR_URL);
                  setAvatarMsg('Đã khôi phục ảnh đại diện mặc định.');
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Mặc định
              </button>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Ảnh tải từ máy được nén và lưu ngay trên trình duyệt này. Nếu muốn hiển thị trên bảng xếp hạng online cho mọi người, hãy dán link ảnh HTTPS.
            </p>
            {avatarMsg && (
              <p className="text-xs font-medium theme-accent-text">{avatarMsg}</p>
            )}
          </div>
        )}
      </section>

      {/* Stats Summary */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-4 tabular-nums">
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#171A26] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Tổng XP</div>
          <div className="font-display text-2xl font-bold text-violet-600 dark:text-violet-300 mt-1">
            {stats.xp}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#171A26] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Từ đã thuộc</div>
          <div className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
            {stats.masteredCount}/{stats.totalVocab}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#171A26] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Thành tích</div>
          <div className="font-display text-2xl font-bold text-sky-600 dark:text-sky-400 mt-1">
            {unlockedBadges}/{ACHIEVEMENTS.length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#171A26] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Chuỗi kỷ lục</div>
          <div className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
            {stats.longestStreak} ngày
          </div>
        </div>
      </section>

      {/* Edit Goals Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#171A26] p-6 space-y-5"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
            Cài đặt hồ sơ & Mục tiêu học tập hằng ngày
          </h3>
          {savedNotice && (
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Đã lưu thay đổi
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Tên người học
              </span>
              {user?.username && nameDraft.trim() !== user.username && (
                <button
                  type="button"
                  onClick={() => setNameDraft(user.username!)}
                  className="text-[11px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                >
                  Dùng @{user.username}
                </button>
              )}
            </div>
            <input
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 text-sm text-slate-900 dark:text-slate-100"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Mục tiêu từ/ngày
            </span>
            <input
              type="number"
              min={1}
              max={200}
              value={wordGoalDraft}
              onChange={(e) => setWordGoalDraft(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 text-sm font-mono-num text-slate-900 dark:text-slate-100"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Mục tiêu XP/ngày
            </span>
            <input
              type="number"
              min={10}
              max={2000}
              step={10}
              value={xpGoalDraft}
              onChange={(e) => setXpGoalDraft(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 text-sm font-mono-num text-slate-900 dark:text-slate-100"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl theme-btn-primary text-sm font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Lưu cài đặt
          </button>
        </div>
      </form>

      {/* Theme & Target JLPT */}
      {(onSelectThemePreset || onSelectTargetJlpt) && (
        <section className="rounded-2xl border theme-surface p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 theme-accent-text" />
            <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
              Giao diện & Mục tiêu JLPT
            </h3>
          </div>

          {onSelectThemePreset && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {THEME_OPTIONS.map((opt) => {
                const active = themePreset === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSelectThemePreset(opt.id)}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--accent)] theme-accent-soft'
                        : 'border-[var(--border-subtle)] bg-[var(--canvas)] hover:bg-[var(--surface-muted)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: opt.swatch }}
                      />
                      <span className="font-semibold text-sm text-[var(--text-primary)]">{opt.label}</span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          )}

          {onSelectTargetJlpt && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
              <span className="text-sm font-medium text-[var(--text-primary)]">Cấp độ JLPT mục tiêu</span>
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--surface-muted)]">
                {JLPT_OPTIONS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onSelectTargetJlpt(lvl)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      targetJlpt === lvl
                        ? 'bg-[var(--surface)] theme-accent-text shadow-xs'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Custom Background Color, Wallpaper & Music */}
          {onUpdateAppearance && appearance && (
            <div className="pt-4 border-t border-[var(--border-subtle)] space-y-5">
              {/* Background Color */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[var(--text-primary)]">
                    Màu nền tùy thích
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                      <span>Chọn màu:</span>
                      <input
                        type="color"
                        value={appearance.customBgColor || (profile.theme === 'dark' ? '#121011' : '#faf7f5')}
                        onChange={(e) => onUpdateAppearance({ customBgColor: e.target.value })}
                        className="w-8 h-7 rounded border border-[var(--border-subtle)] cursor-pointer bg-transparent"
                      />
                    </label>
                    {appearance.customBgColor && (
                      <button
                        type="button"
                        onClick={() => onUpdateAppearance({ customBgColor: null })}
                        className="text-xs font-semibold theme-accent-text hover:underline cursor-pointer"
                      >
                        Mặc định
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {BG_COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.color}
                      type="button"
                      title={sw.label}
                      onClick={() => onUpdateAppearance({ customBgColor: sw.color })}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs cursor-pointer ${
                        appearance.customBgColor === sw.color
                          ? 'border-[var(--accent)] theme-accent-soft font-semibold'
                          : 'border-[var(--border-subtle)] bg-[var(--canvas)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: sw.color }}
                      />
                      {sw.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Wallpaper Image */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 theme-accent-text" />
                    Hình nền ứng dụng
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={wallpaperFileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f && onUploadWallpaper) void onUploadWallpaper(f);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => wallpaperFileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl theme-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Tải hình nền riêng
                    </button>
                    {(appearance.wallpaperPreset || appearance.hasCustomWallpaper) && onClearWallpaper && (
                      <button
                        type="button"
                        onClick={() => void onClearWallpaper()}
                        className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer whitespace-nowrap"
                      >
                        Bỏ hình nền
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                  {WALLPAPER_PRESETS.map((wp) => {
                    const active = !appearance.hasCustomWallpaper && appearance.wallpaperPreset === wp.id;
                    return (
                      <button
                        key={wp.id}
                        type="button"
                        onClick={() =>
                          onUpdateAppearance({ wallpaperPreset: wp.id, hasCustomWallpaper: false })
                        }
                        className={`rounded-xl overflow-hidden border text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40'
                            : 'border-[var(--border-subtle)] hover:border-[var(--accent)]'
                        }`}
                      >
                        <img
                          src={wp.src}
                          alt={wp.label}
                          className="w-full h-16 object-cover"
                        />
                        <div className="px-2 py-1.5 text-[11px] font-medium text-[var(--text-primary)] truncate bg-[var(--canvas)]">
                          {wp.label}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <label className="space-y-1">
                    <div className="flex justify-between text-xs text-[var(--text-secondary)] tabular-nums">
                      <span>Độ hiển thị hình nền</span>
                      <span>{Math.round(appearance.wallpaperOpacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.08}
                      max={0.85}
                      step={0.02}
                      value={appearance.wallpaperOpacity}
                      onChange={(e) =>
                        onUpdateAppearance({ wallpaperOpacity: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--accent)] cursor-pointer"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between text-xs text-[var(--text-secondary)] tabular-nums">
                      <span>Độ làm mờ nền</span>
                      <span>{appearance.wallpaperBlur}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={16}
                      step={1}
                      value={appearance.wallpaperBlur}
                      onChange={(e) =>
                        onUpdateAppearance({ wallpaperBlur: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--accent)] cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              {/* Music Player Shortcut */}
              {onOpenMusicPanel && (
                <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-[var(--text-primary)]">
                      Nhạc nền học tập
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Thêm file MP3/WAV của riêng bạn hoặc bật 3 bản nhạc nền tổng hợp Nhật Bản.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenMusicPanel}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl theme-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Music className="w-3.5 h-3.5" />
                    Mở trình phát nhạc
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Deck Manager & Data Backup */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#171A26] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
              {isAdmin ? `Quản lý bộ từ vựng công khai (${decks.length})` : `Bộ từ vựng của quản trị viên (${decks.length})`}
            </h3>
            {!isAdmin && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Chế độ chỉ đọc — chỉ quản trị viên mới có thể thêm, sửa hoặc xóa file Excel.
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && legacyPrivateCount > 0 && (
              <button
                type="button"
                onClick={onMigrateLegacy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                Đăng {legacyPrivateCount} bộ cũ lên công khai
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenImport}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Nhập thêm Excel
              </button>
            )}
          </div>
        </div>

        {decks.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
            {isAdmin
              ? 'Chưa có bộ từ vựng công khai nào. Hãy nhấn "Nhập thêm Excel" để xuất bản cho mọi người.'
              : 'Quản trị viên chưa đăng tải bộ từ vựng nào lên hệ thống.'}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {decks.map((d) => (
              <li key={d.id} className="py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {d.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                    {d.vocabCount} từ vựng · {d.grammarCount} mục ngữ pháp · {d.sourceFileName || 'Tự tạo'}
                  </div>
                </div>
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => void onDeleteDeck(d.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                    aria-label={`Xóa bộ ${d.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                ) : (
                  <span className="text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0">
                    Chỉ xem
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Đặt lại tiến độ học cá nhân đang lưu trên trình duyệt này (không ảnh hưởng dữ liệu Excel của Admin).
          </span>
          <button
            type="button"
            onClick={onResetLocal}
            className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer whitespace-nowrap"
          >
            Đặt lại tiến độ cục bộ
          </button>
        </div>
      </section>
    </div>
  );
}
