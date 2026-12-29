import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Lock,
  Map,
  Play,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  ActivityEvent,
  AppTab,
  JlptLevel,
  PlatformLocalState,
  QuizResult,
  UserComputedStats,
  VocabItem,
} from '../types';
import { computeAdaptiveInsights, LEARNING_MAP_NODES } from '../lib/ecosystem';
import { getDateKey } from '../lib/gamification';

interface LearningMapViewProps {
  vocab: VocabItem[];
  quizzes: QuizResult[];
  activities: ActivityEvent[];
  stats: UserComputedStats;
  platformState: PlatformLocalState;
  onToggleNodeComplete: (nodeId: string, title: string) => void;
  onNavigate: (tab: AppTab) => void;
}

const LEVELS: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

export function LearningMapView({
  vocab,
  quizzes,
  activities,
  stats,
  platformState,
  onToggleNodeComplete,
  onNavigate,
}: LearningMapViewProps) {
  const [selectedLevel, setSelectedLevel] = useState<JlptLevel | 'ALL'>('ALL');

  const insights = useMemo(
    () => computeAdaptiveInsights(vocab, quizzes, activities, platformState),
    [vocab, quizzes, activities, platformState]
  );

  const visibleNodes = useMemo(
    () =>
      selectedLevel === 'ALL'
        ? LEARNING_MAP_NODES
        : LEARNING_MAP_NODES.filter((n) => n.level === selectedLevel),
    [selectedLevel]
  );

  const calendarDays = useMemo(() => {
    const out: Array<{ key: string; label: string; xp: number; minutes: number }> = [];
    const now = new Date();
    for (let i = 27; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = getDateKey(d.getTime());
      const xp = activities
        .filter((a) => a.dateKey === key)
        .reduce((sum, a) => sum + a.xpEarned, 0);
      const minutes = platformState.studyMinutesByDate[key] ?? 0;
      out.push({ key, label: `${d.getDate()}/${d.getMonth() + 1}`, xp, minutes });
    }
    return out;
  }, [activities, platformState.studyMinutesByDate]);

  const weeklyXp = useMemo(
    () => calendarDays.slice(-7).reduce((s, d) => s + d.xp, 0),
    [calendarDays]
  );
  const monthlyXp = useMemo(
    () => calendarDays.reduce((s, d) => s + d.xp, 0),
    [calendarDays]
  );

  const missions = [
    {
      scope: 'Hằng ngày',
      title: 'Tích lũy 30 XP hôm nay',
      current: Math.min(30, stats.todayXpEarned),
      target: 30,
      actionTab: 'vocabulary' as AppTab,
    },
    {
      scope: 'Hằng tuần',
      title: 'Đạt 200 XP trong 7 ngày gần nhất',
      current: Math.min(200, weeklyXp),
      target: 200,
      actionTab: 'arena' as AppTab,
    },
    {
      scope: 'Hằng tháng',
      title: 'Chinh phục 1.000 XP trong 28 ngày',
      current: Math.min(1000, monthlyXp),
      target: 1000,
      actionTab: 'competitions' as AppTab,
    },
  ];

  const completedCount = platformState.completedMapNodes.length;

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <section className="rounded-2xl border theme-surface p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-medium text-[var(--accent)] flex items-center gap-1.5">
            <Map className="w-4 h-4 shrink-0" />
            <span>Bản đồ học tập thích ứng · N5 đến N1</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            Hành trình tiếng Nhật của bạn
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Đã hoàn thành <span className="font-semibold text-[var(--text-primary)] tabular-nums">{completedCount}/{LEARNING_MAP_NODES.length}</span> chặng · Tổng XP hiện tại:{' '}
            <span className="font-semibold text-[var(--accent)] tabular-nums">{stats.xp.toLocaleString('vi-VN')} XP</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--surface-muted)]">
          <button
            type="button"
            onClick={() => setSelectedLevel('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
              selectedLevel === 'ALL'
                ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Tất cả
          </button>
          {LEVELS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setSelectedLevel(lvl)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                selectedLevel === lvl
                  ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </section>

      {/* Main Split: Map Nodes + Adaptive Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <section className="lg:col-span-2 rounded-2xl border theme-surface p-5 sm:p-6 space-y-4">
          <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
            Lộ trình từng chương
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleNodes.map((node) => {
              const unlocked = stats.xp >= node.requiredXp;
              const completed = platformState.completedMapNodes.includes(node.id);
              const statusLabel = completed
                ? 'Đã hoàn thành'
                : unlocked
                ? 'Sẵn sàng học'
                : `Mở ở ${node.requiredXp} XP`;
              return (
                <article
                  key={node.id}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-4 transition-colors ${
                    completed
                      ? 'border-emerald-500/40 bg-emerald-500/5'
                      : unlocked
                      ? 'border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 hover:border-[var(--accent)]/50'
                      : 'border-[var(--border-subtle)] opacity-65'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                      <span>
                        {node.level} · {node.chapter}
                      </span>
                      <span className={completed ? 'text-emerald-600 dark:text-emerald-400 font-medium' : ''}>
                        {statusLabel}
                      </span>
                    </div>
                    <h4 className="font-bold text-sm text-[var(--text-primary)] flex items-center gap-2">
                      {completed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : unlocked ? (
                        <Play className="w-4 h-4 text-[var(--accent)] shrink-0" />
                      ) : (
                        <Lock className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
                      )}
                      <span>{node.title}</span>
                    </h4>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {node.desc}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]/70">
                    <button
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onNavigate(node.targetTab)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-40 text-[var(--accent-text)] text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Vào học
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    {unlocked && (
                      <button
                        type="button"
                        onClick={() => onToggleNodeComplete(node.id, node.title)}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
                      >
                        {completed ? 'Bỏ đánh dấu' : 'Đánh dấu xong'}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Adaptive Recommendations & Weak Topics */}
        <aside className="space-y-6">
          <section className="rounded-2xl border theme-surface p-5 space-y-4">
            <h3 className="font-display font-bold text-base text-[var(--text-primary)] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--accent)]" />
              <span>Gợi ý học thích ứng</span>
            </h3>
            <div className="space-y-3">
              {insights.recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="p-3.5 rounded-xl bg-[var(--surface-muted)]/60 space-y-2"
                >
                  <div className="text-sm font-semibold text-[var(--text-primary)]">{rec.title}</div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{rec.reason}</p>
                  <button
                    type="button"
                    onClick={() => onNavigate(rec.targetTab)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    {rec.actionLabel}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border theme-surface p-5 space-y-4">
            <h3 className="font-display font-bold text-base text-[var(--text-primary)] flex items-center gap-2">
              <Target className="w-4 h-4 text-[var(--accent)]" />
              <span>Độ thành thạo kỹ năng</span>
            </h3>
            <div className="space-y-3">
              {insights.skills.map((skill) => (
                <button
                  key={skill.id}
                  type="button"
                  onClick={() => onNavigate(skill.targetTab)}
                  className="w-full text-left space-y-1.5 group cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                      {skill.label}
                    </span>
                    <span className="text-[var(--text-secondary)] tabular-nums">
                      {skill.pct}% · {skill.detail}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${skill.pct}%`, backgroundColor: 'var(--accent)' }}
                    />
                  </div>
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>

      {/* Missions & 28-Day Streak Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl border theme-surface p-5 space-y-4">
          <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
            Nhiệm vụ ngày / tuần / tháng
          </h3>
          <div className="space-y-3.5">
            {missions.map((m) => {
              const pct = Math.round((m.current / m.target) * 100);
              return (
                <div key={m.scope} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="text-[var(--text-secondary)]">{m.scope} · </span>
                      <span className="font-semibold text-[var(--text-primary)]">{m.title}</span>
                    </div>
                    <span className="tabular-nums font-semibold text-[var(--accent)]">
                      {m.current}/{m.target}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border theme-surface p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display font-bold text-base text-[var(--text-primary)] flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-[var(--accent)]" />
              <span>Lịch học 28 ngày gần nhất</span>
            </h3>
            <span className="text-xs text-[var(--text-secondary)] tabular-nums">
              {monthlyXp} XP / 28 ngày
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((day) => {
              const active = day.xp > 0 || day.minutes > 0;
              const intensity =
                day.xp >= 80
                  ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                  : day.xp >= 30
                  ? 'bg-[var(--accent)]/60 text-[var(--text-primary)]'
                  : active
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'bg-[var(--surface-muted)] text-[var(--text-secondary)]';
              return (
                <div
                  key={day.key}
                  title={`${day.label}: ${day.xp} XP · ${day.minutes} phút`}
                  className={`aspect-square rounded-lg flex items-center justify-center text-[10px] font-medium tabular-nums ${intensity}`}
                >
                  {day.label.split('/')[0]}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
