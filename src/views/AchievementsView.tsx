import {
  Award,
  BookOpen,
  CheckCircle2,
  Flame,
  Layers,
  Lock,
  Star,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ACHIEVEMENTS, getLevelTitle } from '../lib/gamification';
import { QuizResult, UserComputedStats, UserProfile } from '../types';

interface AchievementsViewProps {
  profile: UserProfile;
  stats: UserComputedStats;
  quizzes: QuizResult[];
}

function getBadgeIcon(name: string) {
  switch (name) {
    case 'book':
      return BookOpen;
    case 'target':
      return Target;
    case 'flame':
      return Flame;
    case 'trophy':
      return Trophy;
    case 'star':
      return Star;
    case 'zap':
      return Zap;
    case 'layers':
      return Layers;
    default:
      return Award;
  }
}

export function AchievementsView({ profile, stats, quizzes }: AchievementsViewProps) {
  const unlockedCount = ACHIEVEMENTS.filter((a) => a.isUnlocked(stats)).length;
  const quizChartData = [...quizzes]
    .slice(0, 10)
    .reverse()
    .map((q, idx) => ({
      name: `#${idx + 1}`,
      score: q.score,
    }));

  const dailyChallenges = [
    {
      title: `Ôn tập ${profile.dailyWordGoal} từ vựng`,
      current: Math.min(stats.todayWordsStudied, profile.dailyWordGoal),
      target: profile.dailyWordGoal,
      unit: 'từ',
    },
    {
      title: 'Hoàn thành 5 câu luyện tập',
      current: Math.min(stats.todayPracticeCount, 5),
      target: 5,
      unit: 'câu',
    },
    {
      title: `Tích lũy ${profile.dailyXpGoal} XP hôm nay`,
      current: Math.min(stats.todayXpEarned, profile.dailyXpGoal),
      target: profile.dailyXpGoal,
      unit: 'XP',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Level Summary */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#171A26] p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-7 space-y-3">
          <p className="text-xs font-medium text-violet-600 dark:text-violet-300">
            Cấp độ {stats.level} · {getLevelTitle(stats.level)}
          </p>
          <h2 className="font-display text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {stats.xp} XP tổng tích lũy
          </h2>
          <div className="space-y-1.5 max-w-md">
            <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>Tiến độ lên cấp {stats.level + 1}</span>
              <span>
                {stats.levelXpCurrent} / {stats.levelXpNext} XP
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400 transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.round((stats.levelXpCurrent / Math.max(1, stats.levelXpNext)) * 100))}%`,
                }}
              />
            </div>
          </div>
        </div>

        <div className="md:col-span-5 grid grid-cols-3 gap-3 text-center tabular-nums">
          <div className="p-3 rounded-xl bg-violet-50/70 dark:bg-violet-500/10">
            <div className="font-display text-xl font-bold text-violet-700 dark:text-violet-300">
              {unlockedCount}/{ACHIEVEMENTS.length}
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">Huy hiệu</div>
          </div>
          <div className="p-3 rounded-xl bg-sky-50/70 dark:bg-sky-500/10">
            <div className="font-display text-xl font-bold text-sky-700 dark:text-sky-300">
              {stats.streakDays}
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">Chuỗi ngày</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-800/80">
            <div className="font-display text-xl font-bold text-slate-800 dark:text-slate-100">
              {stats.longestStreak}
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">Kỷ lục</div>
          </div>
        </div>
      </section>

      {/* Daily Challenges + Quiz Score Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#171A26] p-6 space-y-4">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
            Nhiệm vụ hằng ngày (Daily Challenge)
          </h3>
          <div className="space-y-4">
            {dailyChallenges.map((c) => {
              const done = c.current >= c.target;
              const pct = Math.min(100, Math.round((c.current / Math.max(1, c.target)) * 100));
              return (
                <div key={c.title} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2">
                      {done && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                      {c.title}
                    </span>
                    <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                      {c.current}/{c.target} {c.unit}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        done ? 'bg-emerald-500' : 'bg-violet-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#171A26] p-6">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100 mb-4">
            Lịch sử điểm kiểm tra gần đây
          </h3>
          {quizChartData.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              Hoàn thành ít nhất 1 bài kiểm tra để xem biểu đồ điểm số.
            </div>
          ) : (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={quizChartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" vertical={false} />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 12 }} />
                  <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid rgba(148,163,184,0.25)',
                      backgroundColor: 'var(--surface)',
                      color: 'var(--text-primary)',
                      fontSize: '12px',
                    }}
                    formatter={(v: unknown) => [`${v}/100`, 'Điểm']}
                  />
                  <Bar dataKey="score" fill="#38BDF8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Badges Grid */}
      <section className="space-y-4">
        <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
          Huy hiệu thành tích ({unlockedCount}/{ACHIEVEMENTS.length})
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {ACHIEVEMENTS.map((badge) => {
            const Icon = getBadgeIcon(badge.iconName);
            const unlocked = badge.isUnlocked(stats);
            const prog = badge.progress(stats);
            const pct = Math.min(100, Math.round((prog.current / Math.max(1, prog.target)) * 100));
            return (
              <div
                key={badge.id}
                className={`rounded-2xl border p-5 space-y-3 transition-colors ${
                  unlocked
                    ? 'border-violet-300 dark:border-violet-500/40 bg-white dark:bg-[#171A26]'
                    : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#141722] opacity-80'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      unlocked
                        ? 'bg-gradient-to-br from-violet-500 to-sky-400 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-400'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    {unlocked ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        Đã mở khóa
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        Chưa đạt
                      </>
                    )}
                  </span>
                </div>

                <div>
                  <h4 className="font-display font-bold text-sm text-slate-900 dark:text-slate-100">
                    {badge.title}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {badge.description}
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>{badge.requirementLabel}</span>
                    <span>
                      {prog.current}/{prog.target}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${unlocked ? 'bg-emerald-500' : 'bg-violet-400'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
