import { useMemo, useState } from 'react';
import heroToriiImg from '../assets/images/hero_nihongo_torii_1798548799069.jpg';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileSpreadsheet,
  Flame,
  Gift,
  GraduationCap,
  Languages,
  PenLine,
  Target,
  Trophy,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ActivityEvent,
  AppTab,
  PlatformLocalState,
  QuizResult,
  UserComputedStats,
  UserProfile,
  VocabDeck,
} from '../types';
import { getDateKey, getLevelTitle } from '../lib/gamification';
import { KANJI_LIBRARY } from '../data/kanjiData';

interface DashboardViewProps {
  profile: UserProfile;
  stats: UserComputedStats;
  decks: VocabDeck[];
  quizzes: QuizResult[];
  activities: ActivityEvent[];
  platformState: PlatformLocalState;
  isAdmin: boolean;
  legacyPrivateCount: number;
  onMigrateLegacy: () => void;
  onRefreshPublic: () => void;
  onClaimDailyReward: () => void;
  onNavigate: (tab: AppTab) => void;
  onOpenImport: () => void;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Chào buổi sáng';
  if (hour < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

export function DashboardView({
  profile,
  stats,
  decks,
  quizzes,
  activities,
  platformState,
  isAdmin,
  legacyPrivateCount,
  onMigrateLegacy,
  onRefreshPublic,
  onClaimDailyReward,
  onNavigate,
  onOpenImport,
}: DashboardViewProps) {
  const [chartRange, setChartRange] = useState<'week' | 'month'>('week');
  const todayKey = getDateKey();
  const rewardClaimed = platformState.dailyRewardDate === todayKey;

  const dailyWordPct = Math.min(
    100,
    Math.round((stats.todayWordsStudied / Math.max(1, profile.dailyWordGoal)) * 100)
  );
  const dailyXpPct = Math.min(
    100,
    Math.round((stats.todayXpEarned / Math.max(1, profile.dailyXpGoal)) * 100)
  );

  const dueSrsCount = useMemo(() => {
    const now = Date.now();
    return Object.values(platformState.srsMap).filter((s) => s.dueAt <= now).length;
  }, [platformState.srsMap]);

  const totalStudyMinutes = useMemo(
    () => Object.values(platformState.studyMinutesByDate).reduce((sum, m) => sum + m, 0),
    [platformState.studyMinutesByDate]
  );

  const unresolvedMistakes = platformState.mistakes.filter((m) => !m.resolved).length;
  const totalKanji = KANJI_LIBRARY.length + platformState.customKanji.length;

  const chartData = useMemo(() => {
    const span = chartRange === 'week' ? 7 : 30;
    const days: Array<{ dateKey: string; label: string; xp: number }> = [];
    const now = new Date();
    for (let i = span - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = getDateKey(d.getTime());
      const label = `${d.getDate()}/${d.getMonth() + 1}`;
      const dayActs = activities.filter((a) => a.dateKey === key);
      days.push({
        dateKey: key,
        label,
        xp: dayActs.reduce((sum, a) => sum + a.xpEarned, 0),
      });
    }
    return days;
  }, [activities, chartRange]);

  const recentActivities = useMemo(() => activities.slice(0, 6), [activities]);

  const dailyMissions = [
    {
      id: 'm_words',
      title: `Ôn tập tối thiểu 5 từ vựng`,
      done: stats.todayWordsStudied >= 5,
      progress: `${Math.min(stats.todayWordsStudied, 5)}/5`,
      action: () => onNavigate('vocabulary'),
    },
    {
      id: 'm_xp',
      title: `Đạt ít nhất 30 XP trong ngày`,
      done: stats.todayXpEarned >= 30,
      progress: `${Math.min(stats.todayXpEarned, 30)}/30`,
      action: () => onNavigate('practice'),
    },
    {
      id: 'm_kanji',
      title: `Làm quen hoặc luyện viết 1 chữ Kanji`,
      done: platformState.kanjiMastered.length >= 1,
      progress: `${Math.min(platformState.kanjiMastered.length, 1)}/1`,
      action: () => onNavigate('kanji'),
    },
  ];

  const recommendations = useMemo(() => {
    const list: Array<{ title: string; desc: string; tab: AppTab }> = [];
    if (dueSrsCount > 0) {
      list.push({
        title: `Ôn ${dueSrsCount} thẻ SRS đến hạn`,
        desc: 'Ôn đúng thời điểm lặp lại ngắt quãng giúp ghi nhớ dài hạn hơn.',
        tab: 'vocabulary',
      });
    }
    if (unresolvedMistakes > 0) {
      list.push({
        title: `Xem lại ${unresolvedMistakes} lỗi sai chưa xử lý`,
        desc: 'Tập trung sửa điểm yếu trong Sổ tay lỗi sai để nâng điểm thi.',
        tab: 'notebook',
      });
    }
    list.push({
      title: `Thử sức đề luyện tập JLPT ${platformState.targetJlpt}`,
      desc: 'Đề luyện tập không chính thức có đếm giờ và giải thích chi tiết.',
      tab: 'jlpt',
    });
    return list.slice(0, 3);
  }, [dueSrsCount, unresolvedMistakes, platformState.targetJlpt]);

  const kpiCards = [
    { label: 'Tổng từ vựng', value: stats.totalVocab, sub: `${decks.length} bộ · Đã thuộc ${stats.masteredCount}` },
    { label: 'Kanji đã học', value: `${platformState.kanjiMastered.length}/${totalKanji}`, sub: `Mục tiêu JLPT ${platformState.targetJlpt}` },
    { label: 'Độ chính xác TB', value: stats.totalQuizzes > 0 ? `${stats.averageScore}%` : '—', sub: `${stats.totalQuizzes} bài kiểm tra` },
    { label: 'Thẻ SRS đến hạn', value: dueSrsCount, sub: `${stats.favoriteCount} từ yêu thích` },
    { label: 'Thời gian học', value: `${totalStudyMinutes}p`, sub: `${stats.grammarSectionCount} mục ngữ pháp` },
    { label: 'Chuỗi học tập', value: `${stats.streakDays} ngày`, sub: `Kỷ lục ${stats.longestStreak} ngày` },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner Split */}
      <section className="rounded-2xl border theme-surface overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <p className="text-xs font-medium text-[var(--accent)] mb-2">
              THCS Bình Thắng · {getGreeting()}, {profile.displayName} · Cấp độ {stats.level} ({getLevelTitle(stats.level)}) · JLPT {platformState.targetJlpt}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)] leading-tight [text-wrap:balance] mb-3">
              Hôm nay bạn muốn chinh phục kiến thức tiếng Nhật nào?
            </h2>
            <p className="text-sm text-[var(--text-secondary)] max-w-xl leading-relaxed">
              {stats.totalVocab > 0
                ? `Bạn đã thuộc ${stats.masteredCount}/${stats.totalVocab} từ (${stats.completionRate}%). Kết hợp Flashcard SRS, luyện viết Kanji, nghe Shadowing và đề luyện tập JLPT mỗi ngày.`
                : 'Khám phá ngay Kanji Master, Ngữ pháp JLPT N5–N1, Luyện nghe Shadowing, Văn hóa Nhật Bản hoặc tải bộ Excel do Admin đăng tải.'}
            </p>

            {isAdmin && legacyPrivateCount > 0 && (
              <div className="mt-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
                <span>
                  Phát hiện <strong>{legacyPrivateCount} bộ Excel cũ</strong> đang ở chế độ riêng tư. Xuất bản công khai?
                </span>
                <button
                  type="button"
                  onClick={onMigrateLegacy}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer whitespace-nowrap"
                >
                  Đăng công khai
                </button>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5 theme-accent-text" />
                    Từ vựng hôm nay
                  </span>
                  <span className="font-mono-num text-[var(--text-secondary)]">
                    {stats.todayWordsStudied}/{profile.dailyWordGoal}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ backgroundColor: 'var(--accent)', width: `${dailyWordPct}%` }}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />
                    XP hôm nay
                  </span>
                  <span className="font-mono-num text-[var(--text-secondary)]">
                    {stats.todayXpEarned}/{profile.dailyXpGoal} XP
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ backgroundColor: 'var(--accent-secondary)', width: `${dailyXpPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {stats.totalVocab > 0 ? (
                <button
                  type="button"
                  onClick={() => onNavigate('vocabulary')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl theme-btn-primary text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  Học từ vựng & SRS
                </button>
              ) : isAdmin ? (
                <button
                  type="button"
                  onClick={onOpenImport}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl theme-btn-primary text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Nhập file Excel
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onRefreshPublic}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl theme-btn-primary text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Tải bài học mới nhất
                </button>
              )}

              <button
                type="button"
                onClick={() => onNavigate('kanji')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border theme-surface hover:bg-[var(--surface-muted)] text-[var(--text-primary)] text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Languages className="w-4 h-4" />
                Kanji Master
              </button>

              <button
                type="button"
                onClick={onClaimDailyReward}
                disabled={rewardClaimed}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border theme-surface text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-muted)] disabled:opacity-55 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Gift className="w-4 h-4 theme-accent-text" />
                {rewardClaimed ? 'Đã nhận quà' : 'Quà hằng ngày (+20 XP)'}
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[240px] lg:min-h-full bg-[var(--surface-muted)]">
          <img
            src={heroToriiImg}
            alt="Cổng Torii đỏ, núi Phú Sĩ và hoa anh đào nhìn từ hiên nhà gỗ Nhật Bản"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* 6 KPI Strip */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {kpiCards.map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border theme-surface p-4 flex flex-col justify-between gap-2"
          >
            <div className="text-xs font-medium text-[var(--text-secondary)]">{item.label}</div>
            <div className="font-display text-2xl font-bold text-[var(--text-primary)] tabular-nums">
              {item.value}
            </div>
            <div className="text-xs text-[var(--text-secondary)] truncate">{item.sub}</div>
          </div>
        ))}
      </section>

      {/* Daily Missions & Personalized Recommendations */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl border theme-surface p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
              Nhiệm vụ hằng ngày
            </h3>
            <span className="text-xs text-[var(--text-secondary)] tabular-nums">
              {dailyMissions.filter((m) => m.done).length}/{dailyMissions.length} hoàn thành
            </span>
          </div>
          <div className="space-y-2.5">
            {dailyMissions.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={m.action}
                className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--surface-muted)] hover:bg-[var(--accent-soft)] transition-colors text-left cursor-pointer"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      m.done ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-secondary)] opacity-45'
                    }`}
                  />
                  <span className={`text-xs font-medium truncate ${m.done ? 'line-through text-[var(--text-secondary)]' : 'text-[var(--text-primary)]'}`}>
                    {m.title}
                  </span>
                </span>
                <span className="font-mono-num text-xs text-[var(--text-secondary)] shrink-0">
                  {m.progress}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl border theme-surface p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
              Gợi ý học tập dành cho bạn
            </h3>
            <PenLine className="w-4 h-4 theme-accent-text shrink-0" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {recommendations.map((rec) => (
              <button
                key={rec.title}
                type="button"
                onClick={() => onNavigate(rec.tab)}
                className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--canvas)] hover:border-[var(--accent)] text-left flex flex-col justify-between gap-3 transition-colors cursor-pointer"
              >
                <div>
                  <div className="font-semibold text-sm text-[var(--text-primary)]">
                    {rec.title}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                    {rec.desc}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold theme-accent-text">
                  Bắt đầu
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Progress Chart + Recent Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-2xl border theme-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
                Thống kê XP {chartRange === 'week' ? '7 ngày' : '30 ngày'} gần nhất
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Tổng tích lũy: {stats.xp} XP · Hoàn thành bộ từ: {stats.completionRate}%
              </p>
            </div>
            <div className="flex items-center p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
              <button
                type="button"
                onClick={() => setChartRange('week')}
                className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                  chartRange === 'week' ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs' : 'text-[var(--text-secondary)]'
                }`}
              >
                Tuần
              </button>
              <button
                type="button"
                onClick={() => setChartRange('month')}
                className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                  chartRange === 'month' ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs' : 'text-[var(--text-secondary)]'
                }`}
              >
                Tháng
              </button>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="xpGradientTheme" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="var(--accent)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#7a7274', fontSize: 11 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#7a7274', fontSize: 11 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid var(--border-subtle)',
                    backgroundColor: 'var(--surface)',
                    color: 'var(--text-primary)',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown) => [`${value} XP`, 'Điểm kinh nghiệm']}
                />
                <Area
                  type="monotone"
                  dataKey="xp"
                  stroke="var(--accent)"
                  strokeWidth={2.5}
                  fill="url(#xpGradientTheme)"
                  activeDot={{ r: 5, fill: 'var(--accent)' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl border theme-surface p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
              Hoạt động gần đây
            </h3>
            <Trophy className="w-4 h-4 theme-accent-text shrink-0" />
          </div>

          {recentActivities.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
              <p className="text-sm text-[var(--text-secondary)]">
                Chưa có hoạt động học tập nào. Bắt đầu từ Kanji Master, Từ vựng hoặc JLPT ngay hôm nay!
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {recentActivities.map((act) => (
                <li key={act.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                      {act.title}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] mt-0.5 tabular-nums">
                      {new Date(act.createdAt).toLocaleDateString('vi-VN')} ·{' '}
                      {new Date(act.createdAt).toLocaleTimeString('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                  {act.xpEarned > 0 && (
                    <span className="font-mono-num text-xs font-semibold theme-accent-text shrink-0">
                      +{act.xpEarned} XP
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}

          {quizzes.length > 0 && (
            <div className="mt-auto pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
              <span className="text-[var(--text-secondary)]">Bài kiểm tra gần nhất</span>
              <button
                type="button"
                onClick={() => onNavigate('quiz')}
                className="font-mono-num font-semibold text-[var(--accent-secondary)] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                {quizzes[0].score}/100
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
