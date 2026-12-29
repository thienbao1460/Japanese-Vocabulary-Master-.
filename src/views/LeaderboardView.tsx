import { useMemo, useState } from 'react';
import {
  Crown,
  Edit3,
  Eye,
  EyeOff,
  Flame,
  Medal,
  RefreshCw,
  Search,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { LeaderboardEntry, ThcsGrade } from '../types';
import { THCS_GRADES } from '../lib/deckGrade';
import { getLevelTitle } from '../lib/gamification';
import { DEFAULT_AVATAR_URL } from '../lib/storage';

interface LeaderboardViewProps {
  entries: LeaderboardEntry[];
  loading: boolean;
  user: User | null;
  isAdmin: boolean;
  memberGrade: ThcsGrade | null;
  onChangeMemberGrade: (grade: ThcsGrade) => Promise<void>;
  onRefresh: () => void;
  onOpenAuth: () => void;
  onAdminUpdateModeration: (entryId: string, moderation: { isHidden: boolean; note: string }) => Promise<void>;
  onAdminToggleHidden: (entry: LeaderboardEntry) => Promise<void>;
  onAdminDelete: (entryId: string) => Promise<void>;
}

type SortKey = 'xp' | 'masteredCount' | 'streakDays';
type GradeFilter = 'all' | ThcsGrade;

export function LeaderboardView({
  entries,
  loading,
  user,
  isAdmin,
  memberGrade,
  onChangeMemberGrade,
  onRefresh,
  onOpenAuth,
  onAdminUpdateModeration,
  onAdminToggleHidden,
  onAdminDelete,
}: LeaderboardViewProps) {
  const [sortKey, setSortKey] = useState<SortKey>('xp');
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');
  const [search, setSearch] = useState('');
  const [editingEntry, setEditingEntry] = useState<LeaderboardEntry | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [hiddenDraft, setHiddenDraft] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingGrade, setSavingGrade] = useState(false);

  const visibleBase = useMemo(
    () => (isAdmin ? entries : entries.filter((e) => !e.isHidden)),
    [entries, isAdmin]
  );

  const gradeCounts = useMemo(() => {
    const counts: Record<GradeFilter, number> = { all: 0, 6: 0, 7: 0, 8: 0, 9: 0 };
    for (const e of visibleBase) {
      if (e.isHidden && !isAdmin) continue;
      counts.all += 1;
      if (e.grade) counts[e.grade] += 1;
    }
    return counts;
  }, [visibleBase, isAdmin]);

  // Regular learners only see visible entries; Admin sees all (including hidden)
  const sortedEntries = useMemo(() => {
    const filteredByGrade =
      gradeFilter === 'all' ? visibleBase : visibleBase.filter((e) => e.grade === gradeFilter);
    const copy = [...filteredByGrade];
    copy.sort((a, b) => {
      if (sortKey === 'masteredCount') {
        return b.masteredCount - a.masteredCount || b.xp - a.xp || b.streakDays - a.streakDays;
      }
      if (sortKey === 'streakDays') {
        return b.streakDays - a.streakDays || b.xp - a.xp || b.masteredCount - a.masteredCount;
      }
      return b.xp - a.xp || b.masteredCount - a.masteredCount || b.streakDays - a.streakDays;
    });
    return copy;
  }, [visibleBase, gradeFilter, sortKey]);

  const rankedPublic = useMemo(() => {
    return sortedEntries.filter((e) => !e.isHidden);
  }, [sortedEntries]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sortedEntries;
    return sortedEntries.filter((e) =>
      `${e.displayName} ${e.note}`.toLowerCase().includes(q)
    );
  }, [sortedEntries, search]);

  const myRank = useMemo(() => {
    if (!user) return -1;
    const idx = rankedPublic.findIndex((e) => e.id === user.uid);
    return idx >= 0 ? idx + 1 : -1;
  }, [rankedPublic, user]);

  const topThree = rankedPublic.slice(0, 3);

  const openModerationModal = (entry: LeaderboardEntry) => {
    setEditingEntry(entry);
    setNoteDraft(entry.note);
    setHiddenDraft(entry.isHidden);
  };

  const handleSaveModeration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    setSaving(true);
    try {
      await onAdminUpdateModeration(editingEntry.id, {
        isHidden: hiddenDraft,
        note: noteDraft.trim(),
      });
      setEditingEntry(null);
    } finally {
      setSaving(false);
    }
  };

  const getRankIcon = (rank: number) => {
    if (rank === 1) return <Crown className="w-5 h-5 text-amber-500" />;
    if (rank === 2) return <Medal className="w-5 h-5 text-slate-400" />;
    if (rank === 3) return <Medal className="w-5 h-5 text-amber-700 dark:text-amber-600" />;
    return <span className="font-mono-num text-sm font-bold text-slate-500 dark:text-slate-400">{rank}</span>;
  };

  const getMetricValue = (entry: LeaderboardEntry) => {
    if (sortKey === 'masteredCount') return `${entry.masteredCount} từ`;
    if (sortKey === 'streakDays') return `${entry.streakDays} ngày`;
    return `${entry.xp.toLocaleString('vi-VN')} XP`;
  };

  const hiddenCount = entries.filter((e) => e.isHidden).length;

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#171A26] p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-violet-600 dark:text-violet-300">
            <Trophy className="w-4 h-4 shrink-0" />
            <span>Bảng xếp hạng học viên · THCS Bình Thắng</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            {rankedPublic.length > 0
              ? `${rankedPublic.length} học viên đang đua top`
              : 'Chưa có học viên nào trên bảng xếp hạng'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {user
              ? myRank > 0
                ? `Hạng hiện tại của bạn: #${myRank} / ${rankedPublic.length} · Điểm tự động cập nhật khi bạn học.`
                : 'Tài khoản của bạn đã sẵn sàng đồng bộ lên bảng xếp hạng.'
              : 'Đăng nhập Google để tên và điểm XP của bạn tự động xuất hiện trên bảng xếp hạng.'}
            {isAdmin && hiddenCount > 0 ? ` · Đang ẩn ${hiddenCount} mục.` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          {!user && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              Tham gia ngay
            </button>
          )}
        </div>

        {/* Grade tabs & current user's own grade selector */}
        <div className="w-full pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setGradeFilter('all')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                gradeFilter === 'all'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Tất cả các lớp ({gradeCounts.all})
            </button>
            {THCS_GRADES.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGradeFilter(g)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  gradeFilter === g
                    ? 'bg-white dark:bg-slate-700 text-violet-600 dark:text-violet-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Lớp {g} ({gradeCounts[g]})
              </button>
            ))}
          </div>

          {user && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap">
                Lớp của bạn:
              </span>
              <select
                value={memberGrade ?? ''}
                disabled={savingGrade}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (val === 6 || val === 7 || val === 8 || val === 9) {
                    setSavingGrade(true);
                    void onChangeMemberGrade(val).finally(() => setSavingGrade(false));
                  }
                }}
                aria-label="Chọn lớp của bạn"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
              >
                <option value="" disabled>
                  Chưa chọn lớp
                </option>
                {THCS_GRADES.map((g) => (
                  <option key={g} value={g}>
                    Lớp {g}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </section>

      {/* Top 3 Podium */}
      {topThree.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {topThree.map((entry, i) => {
            const rank = i + 1;
            const ringCls =
              rank === 1
                ? 'border-amber-300 dark:border-amber-500/50 bg-gradient-to-br from-amber-50/90 via-white to-violet-50/60 dark:from-amber-950/30 dark:via-[#171A26] dark:to-violet-950/20'
                : rank === 2
                ? 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#171A26]'
                : 'border-orange-200 dark:border-orange-500/30 bg-white dark:bg-[#171A26]';
            return (
              <div
                key={entry.id}
                className={`rounded-2xl border p-5 flex items-center gap-4 ${ringCls}`}
              >
                <div className="relative shrink-0">
                  <img
                    src={entry.avatarUrl || DEFAULT_AVATAR_URL}
                    alt={entry.displayName}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-2xl object-cover border border-slate-200 dark:border-slate-700"
                  />
                  <div className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shadow-xs">
                    {getRankIcon(rank)}
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                    Hạng #{rank} · Cấp {entry.level}
                  </div>
                  <div className="font-display font-bold text-base text-slate-900 dark:text-slate-100 flex items-center gap-1.5 min-w-0">
                    <span className="truncate">
                      {entry.displayName}
                      {user?.uid === entry.id ? ' (Bạn)' : ''}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-md shrink-0">
                      {entry.grade ? `Lớp ${entry.grade}` : 'Chưa chọn lớp'}
                    </span>
                  </div>
                  <div className="font-mono-num text-sm font-bold text-violet-600 dark:text-violet-300 mt-0.5">
                    {getMetricValue(entry)}
                  </div>
                  {entry.note && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {entry.note}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Search + Sort Controls */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#171A26] overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên học viên..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>

          <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs">
            {[
              { id: 'xp', label: 'Theo XP' },
              { id: 'masteredCount', label: 'Từ đã thuộc' },
              { id: 'streakDays', label: 'Chuỗi ngày' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSortKey(tab.id as SortKey)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  sortKey === tab.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-300 flex items-center justify-center mx-auto">
              <Users className="w-6 h-6" />
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
              {entries.length === 0
                ? 'Chưa có học viên nào xuất hiện trên bảng xếp hạng. Khi có người mới đăng nhập Google, họ sẽ tự động hiển thị tại đây.'
                : gradeFilter !== 'all' && sortedEntries.length === 0
                ? `Chưa có thành viên nào ở Lớp ${gradeFilter}.`
                : 'Không tìm thấy học viên khớp với từ khóa.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-4 w-16 text-center">Hạng</th>
                  <th className="py-3 px-4">Học viên</th>
                  <th className="py-3 px-4 whitespace-nowrap">Cấp độ</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Đã thuộc</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Chuỗi</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">XP</th>
                  {isAdmin && <th className="py-3 px-4 text-right whitespace-nowrap">Quản trị</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRows.map((entry) => {
                  const publicRank = rankedPublic.findIndex((x) => x.id === entry.id);
                  const isMe = user?.uid === entry.id;
                  return (
                    <tr
                      key={entry.id}
                      className={`transition-colors ${
                        entry.isHidden
                          ? 'opacity-55 bg-slate-50/60 dark:bg-slate-900/30'
                          : isMe
                          ? 'bg-violet-50/70 dark:bg-violet-500/10'
                          : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                      }`}
                    >
                      <td className="py-3 px-4 text-center">
                        <div className="inline-flex items-center justify-center w-7 h-7">
                          {entry.isHidden ? (
                            <EyeOff className="w-4 h-4 text-slate-400" />
                          ) : (
                            getRankIcon(publicRank + 1)
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[180px]">
                          <img
                            src={entry.avatarUrl || DEFAULT_AVATAR_URL}
                            alt={entry.displayName}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 min-w-0">
                              <span className="truncate">{entry.displayName}</span>
                              {isMe && (
                                <span className="text-[11px] font-semibold text-violet-600 dark:text-violet-300 shrink-0">
                                  (Bạn)
                                </span>
                              )}
                              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-md shrink-0">
                                {entry.grade ? `Lớp ${entry.grade}` : 'Chưa chọn lớp'}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {entry.isHidden ? 'Đang ẩn khỏi bảng xếp hạng' : entry.note || getLevelTitle(entry.level)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        Cấp {entry.level}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {entry.masteredCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <span className="inline-flex items-center justify-end gap-1">
                          <Flame className="w-3.5 h-3.5 text-sky-500" />
                          {entry.streakDays}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-bold text-violet-600 dark:text-violet-300 whitespace-nowrap">
                        {entry.xp.toLocaleString('vi-VN')}
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => void onAdminToggleHidden(entry)}
                              title={entry.isHidden ? 'Hiện lại trên BXH' : 'Ẩn khỏi BXH'}
                              aria-label={entry.isHidden ? 'Hiện lại' : 'Ẩn'}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-500/10 cursor-pointer"
                            >
                              {entry.isHidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => openModerationModal(entry)}
                              title="Chỉnh ghi chú / trạng thái hiển thị"
                              aria-label="Quản lý hiển thị"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-500/10 cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void onAdminDelete(entry.id)}
                              title="Xóa khỏi BXH"
                              aria-label="Xóa"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Admin Moderation Modal (Read-only member profile & stats) */}
      {isAdmin && editingEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm">
          <form
            onSubmit={(e) => void handleSaveModeration(e)}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#171A26] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
                Quản lý hiển thị trên BXH
              </h3>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                aria-label="Đóng"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Read-only member summary */}
              <div className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
                <img
                  src={editingEntry.avatarUrl || DEFAULT_AVATAR_URL}
                  alt={editingEntry.displayName}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-1.5 min-w-0">
                    <span className="truncate">{editingEntry.displayName}</span>
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-200/80 dark:bg-slate-800 px-1.5 py-0.5 rounded-md shrink-0">
                      {editingEntry.grade ? `Lớp ${editingEntry.grade}` : 'Chưa chọn lớp'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                    {editingEntry.xp.toLocaleString('vi-VN')} XP · {editingEntry.masteredCount} từ · {editingEntry.streakDays} ngày
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tên, ảnh đại diện, XP, từ đã thuộc và chuỗi ngày do thành viên tự đồng bộ từ tài khoản cá nhân — Admin không thể chỉnh sửa các thông tin này.
              </p>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Ghi chú / Danh hiệu hiển thị (tùy chọn)
                </span>
                <input
                  type="text"
                  maxLength={160}
                  placeholder="VD: Quán quân tuần này"
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={hiddenDraft}
                  onChange={(e) => setHiddenDraft(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                />
                <span>
                  <strong>Ẩn khỏi bảng xếp hạng công khai</strong> — chỉ Admin nhìn thấy mục này.
                </span>
              </label>
            </div>

            <div className="flex justify-end gap-2 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
              >
                {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
