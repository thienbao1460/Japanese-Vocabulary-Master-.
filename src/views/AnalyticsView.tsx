import { useMemo, useState } from 'react';
import { BarChart3, Download, Target, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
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
  VocabItem,
} from '../types';
import { computeAdaptiveInsights } from '../lib/ecosystem';
import { getDateKey } from '../lib/gamification';

interface AnalyticsViewProps {
  vocab: VocabItem[];
  quizzes: QuizResult[];
  activities: ActivityEvent[];
  stats: UserComputedStats;
  platformState: PlatformLocalState;
  onNavigate: (tab: AppTab) => void;
}

export function AnalyticsView({
  vocab,
  quizzes,
  activities,
  stats,
  platformState,
  onNavigate,
}: AnalyticsViewProps) {
  const [range, setRange] = useState<'week' | 'month'>('week');

  const insights = useMemo(
    () => computeAdaptiveInsights(vocab, quizzes, activities, platformState),
    [vocab, quizzes, activities, platformState]
  );

  const xpSeries = useMemo(() => {
    const days = range === 'week' ? 7 : 30;
    const out: Array<{ label: string; xp: number; minutes: number }> = [];
    const now = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = getDateKey(d.getTime());
      const xp = activities.filter((a) => a.dateKey === key).reduce((s, a) => s + a.xpEarned, 0);
      const minutes = platformState.studyMinutesByDate[key] ?? 0;
      out.push({ label: `${d.getDate()}/${d.getMonth() + 1}`, xp, minutes });
    }
    return out;
  }, [activities, platformState.studyMinutesByDate, range]);

  const totalMinutes = useMemo(
    () => Object.values(platformState.studyMinutesByDate).reduce((s, m) => s + m, 0),
    [platformState.studyMinutesByDate]
  );

  const handleExportCsv = () => {
    const rows = [
      ['Chi so', 'Gia tri'],
      ['Tong XP', String(stats.xp)],
      ['Cap do', String(stats.level)],
      ['Chuoi ngay', String(stats.streakDays)],
      ['Tu da thuoc', `${stats.masteredCount}/${stats.totalVocab}`],
      ['Diem trung binh Quiz', `${stats.averageScore}%`],
      ['Luot nop Arena', String(platformState.arenaSubmissions.length)],
      ['Luot thi IOE', String(platformState.competitionHistory.length)],
      ['Tong phut hoc', String(totalMinutes)],
      ['Xu', String(platformState.coins)],
      ['Ngoc', String(platformState.gems)],
    ];
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bao_cao_hoc_tap_${getDateKey()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border theme-surface p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-[var(--accent)]" />
            <span>Trung tâm phân tích học tập</span>
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Tổng hợp trực tiếp từ dữ liệu học tập, bài kiểm tra, Đấu trường LQDOJ và các vòng thi IOE của bạn.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-xs font-semibold cursor-pointer whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          Xuất báo cáo CSV
        </button>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Tổng XP', value: stats.xp.toLocaleString('vi-VN'), sub: `Cấp ${stats.level}` },
          { label: 'Độ chính xác Quiz', value: `${stats.averageScore}%`, sub: `${stats.totalQuizzes} bài đã làm` },
          { label: 'Thời lượng học', value: `${totalMinutes} phút`, sub: `Chuỗi ${stats.streakDays} ngày` },
          { label: 'Bài tập Arena & IOE', value: String(platformState.arenaSubmissions.length + platformState.competitionHistory.length), sub: `${platformState.coins} Xu · ${platformState.gems} Ngọc` },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border theme-surface p-5 space-y-1">
            <div className="text-xs text-[var(--text-secondary)]">{kpi.label}</div>
            <div className="font-display text-2xl font-bold text-[var(--text-primary)] tabular-nums">
              {kpi.value}
            </div>
            <div className="text-xs text-[var(--text-secondary)] tabular-nums">{kpi.sub}</div>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border theme-surface p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display font-bold text-base text-[var(--text-primary)] flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[var(--accent)]" />
            <span>Biểu đồ XP theo ngày</span>
          </h3>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
            <button
              type="button"
              onClick={() => setRange('week')}
              className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                range === 'week' ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs' : 'text-[var(--text-secondary)]'
              }`}
            >
              7 ngày
            </button>
            <button
              type="button"
              onClick={() => setRange('month')}
              className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                range === 'month' ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs' : 'text-[var(--text-secondary)]'
              }`}
            >
              30 ngày
            </button>
          </div>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={xpSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="xp" fill="var(--accent)" radius={[6, 6, 0, 0]} name="XP" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl border theme-surface p-6 space-y-4">
          <h3 className="font-display font-bold text-base text-[var(--text-primary)] flex items-center gap-2">
            <Target className="w-4 h-4 text-[var(--accent)]" />
            <span>Ước tính mức sẵn sàng JLPT</span>
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Số liệu mang tính tham khảo, được ước tính tự động từ tiến độ từ vựng, Kanji, ngữ pháp và đề thi thử không chính thức.
          </p>
          <div className="space-y-3">
            {insights.jlptReadiness.map((row) => (
              <div key={row.level} className="space-y-1">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {row.level} · <span className="font-normal text-[var(--text-secondary)]">{row.basis}</span>
                  </span>
                  <span className="font-bold text-[var(--accent)]">{row.pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${row.pct}%`, backgroundColor: 'var(--accent)' }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border theme-surface p-6 space-y-4">
          <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
            Chủ đề cần cải thiện
          </h3>
          {insights.weakTopics.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)]">
              Chưa phát hiện chủ đề yếu nào. Hãy tiếp tục làm bài kiểm tra hoặc nộp bài tại Đấu trường để hệ thống phân tích chính xác hơn.
            </p>
          ) : (
            <div className="space-y-3">
              {insights.weakTopics.map((wt) => (
                <div
                  key={wt.topic}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--surface-muted)]/60"
                >
                  <div>
                    <div className="text-sm font-semibold text-[var(--text-primary)]">{wt.topic}</div>
                    <div className="text-xs text-[var(--text-secondary)] tabular-nums">
                      {wt.count} lỗi / lượt chưa đạt
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(wt.targetTab)}
                    className="px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-text)] text-xs font-semibold cursor-pointer"
                  >
                    Ôn lại
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
