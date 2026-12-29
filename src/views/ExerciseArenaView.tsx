import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  HelpCircle,
  History,
  Play,
  RotateCcw,
  Send,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  ArenaCategory,
  ArenaDifficulty,
  ArenaProblem,
  ArenaQuestion,
  ArenaSubmission,
  ArenaVerdict,
  VocabItem,
} from '../types';
import {
  ARENA_CATEGORY_LABELS,
  ARENA_DIFFICULTIES,
  ARENA_PROBLEMS,
  buildExcelArenaProblem,
} from '../data/arenaProblems';
import { speakJapanese } from '../lib/tts';

interface ExerciseArenaViewProps {
  vocab: VocabItem[];
  submissions: ArenaSubmission[];
  onRecordSubmission: (submission: ArenaSubmission, rewardCoins: number, rewardXp: number) => void;
}

function normalizeAnswer(str: string): string {
  return str
    .toLowerCase()
    .replace(/[。．.,!?！？\s　]+/g, '')
    .trim();
}

function gradeQuestion(q: ArenaQuestion, rawAnswer: string): boolean {
  const userNorm = normalizeAnswer(rawAnswer);
  if (!userNorm) return false;
  if (q.type === 'mcq') {
    return userNorm === normalizeAnswer(q.correctAnswer);
  }
  const accepted = [q.correctAnswer, ...(q.acceptedAnswers ?? [])].map(normalizeAnswer);
  if (accepted.includes(userNorm)) return true;
  if (q.type === 'translation' && q.keywords && q.keywords.length > 0) {
    const rawLower = rawAnswer.toLowerCase();
    return q.keywords.every((kw) => rawLower.includes(kw.toLowerCase()));
  }
  return false;
}

function formatTime(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function ExerciseArenaView({
  vocab,
  submissions,
  onRecordSubmission,
}: ExerciseArenaViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | ArenaCategory>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | ArenaDifficulty>('all');
  const [viewMode, setViewMode] = useState<'problems' | 'history'>('problems');

  const [activeProblem, setActiveProblem] = useState<ArenaProblem | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [arrangeSelections, setArrangeSelections] = useState<Record<string, string[]>>({});
  const [hintsShown, setHintsShown] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [startedAt, setStartedAt] = useState<number>(0);
  const [lastSubmission, setLastSubmission] = useState<ArenaSubmission | null>(null);

  const excelProblem = useMemo(() => buildExcelArenaProblem(vocab), [vocab]);

  const allProblems = useMemo(
    () => (excelProblem ? [excelProblem, ...ARENA_PROBLEMS] : ARENA_PROBLEMS),
    [excelProblem]
  );

  const filteredProblems = useMemo(() => {
    return allProblems.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (difficultyFilter !== 'all' && p.difficulty !== difficultyFilter) return false;
      return true;
    });
  }, [allProblems, categoryFilter, difficultyFilter]);

  useEffect(() => {
    if (!activeProblem || lastSubmission) return;
    if (timeLeft <= 0) {
      handleSubmit(true);
      return;
    }
    const timer = window.setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProblem, timeLeft, lastSubmission]);

  const startProblem = (prob: ArenaProblem) => {
    const freshProb =
      prob.id === 'EXCEL-LIVE-01' ? buildExcelArenaProblem(vocab) ?? prob : prob;
    setActiveProblem(freshProb);
    setAnswers({});
    setArrangeSelections({});
    setHintsShown(0);
    setTimeLeft(freshProb.timeLimitSeconds);
    setStartedAt(Date.now());
    setLastSubmission(null);
  };

  const handleToggleToken = (qId: string, token: string) => {
    setArrangeSelections((prev) => {
      const current = prev[qId] ?? [];
      const next = current.includes(token)
        ? current.filter((t) => t !== token)
        : [...current, token];
      setAnswers((a) => ({ ...a, [qId]: next.join(' ') }));
      return { ...prev, [qId]: next };
    });
  };

  const handleSubmit = (timedOut = false) => {
    if (!activeProblem || lastSubmission) return;
    const t0 = performance.now();
    let correctCount = 0;
    const mergedAnswers: Record<string, string> = {};
    for (const q of activeProblem.questions) {
      const ans = answers[q.id] ?? '';
      mergedAnswers[q.id] = ans;
      if (!timedOut && gradeQuestion(q, ans)) correctCount += 1;
    }
    const total = activeProblem.questions.length;
    const score = timedOut ? 0 : Math.round((correctCount / Math.max(1, total)) * activeProblem.maxScore);
    const verdict: ArenaVerdict = timedOut
      ? 'Time Limit Exceeded'
      : correctCount === total
      ? 'Accepted'
      : correctCount > 0
      ? 'Partially Correct'
      : 'Wrong Answer';
    const checkTimeMs = Math.max(1, Math.round((performance.now() - t0) * 100) / 100);
    const durationSeconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000));

    const feedback =
      verdict === 'Accepted'
        ? 'Chính xác tuyệt đối! Bạn đã nắm vững dạng bài này.'
        : verdict === 'Time Limit Exceeded'
        ? 'Đã hết thời gian làm bài. Hãy thử lại và phân bổ thời gian tốt hơn.'
        : verdict === 'Partially Correct'
        ? `Bạn trả lời đúng ${correctCount}/${total} câu. Xem lại phần giải thích từng câu bên dưới nhé.`
        : 'Chưa chính xác. Hãy đọc gợi ý và giải thích chi tiết rồi nộp lại.';

    const sub: ArenaSubmission = {
      id: `sub_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      problemId: activeProblem.id,
      problemTitle: activeProblem.title,
      category: activeProblem.category,
      difficulty: activeProblem.difficulty,
      jlpt: activeProblem.jlpt,
      verdict,
      score,
      maxScore: activeProblem.maxScore,
      correctCount,
      totalQuestions: total,
      checkTimeMs,
      durationSeconds,
      answers: mergedAnswers,
      feedback,
      createdAt: Date.now(),
    };

    const rewardXp = verdict === 'Accepted' ? 25 : verdict === 'Partially Correct' ? 10 : 0;
    const rewardCoins = verdict === 'Accepted' ? 20 : verdict === 'Partially Correct' ? 8 : 0;

    setLastSubmission(sub);
    onRecordSubmission(sub, rewardCoins, rewardXp);
  };

  const getVerdictTextClass = (verdict: ArenaVerdict) => {
    if (verdict === 'Accepted') return 'text-emerald-600 dark:text-emerald-400';
    if (verdict === 'Partially Correct') return 'text-amber-600 dark:text-amber-400';
    return 'text-rose-600 dark:text-rose-400';
  };

  const getProblemStatus = (problemId: string): ArenaVerdict | null => {
    const subs = submissions.filter((s) => s.problemId === problemId);
    if (subs.length === 0) return null;
    if (subs.some((s) => s.verdict === 'Accepted')) return 'Accepted';
    return subs[0].verdict;
  };

  if (activeProblem) {
    return (
      <div className="space-y-5 max-w-4xl mx-auto">
        <div className="rounded-2xl border theme-surface p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="text-xs text-[var(--text-secondary)]">
              {activeProblem.id} · {activeProblem.jlpt} · {ARENA_CATEGORY_LABELS[activeProblem.category]} · {activeProblem.difficulty}
            </div>
            <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
              {activeProblem.title}
            </h2>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div
              className={`inline-flex items-center gap-1.5 text-sm font-mono-num font-bold ${
                timeLeft <= 30 ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--text-primary)]'
              }`}
            >
              <Clock className="w-4 h-4" />
              {formatTime(timeLeft)}
            </div>
            <button
              type="button"
              onClick={() => setActiveProblem(null)}
              className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer"
            >
              Quay lại
            </button>
          </div>
        </div>

        <section className="rounded-2xl border theme-surface p-5 space-y-4">
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            {activeProblem.description}
          </p>

          {activeProblem.hints.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={hintsShown >= activeProblem.hints.length}
                onClick={() => setHintsShown((h) => h + 1)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--surface-muted)] hover:bg-[var(--accent-soft)] text-xs font-semibold text-[var(--text-primary)] disabled:opacity-50 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Xem gợi ý ({hintsShown}/{activeProblem.hints.length})
              </button>
            </div>
          )}

          {hintsShown > 0 && (
            <ul className="space-y-1 text-xs text-[var(--text-secondary)] list-disc list-inside pt-1">
              {activeProblem.hints.slice(0, hintsShown).map((hint, idx) => (
                <li key={idx}>{hint}</li>
              ))}
            </ul>
          )}
        </section>

        {lastSubmission && (
          <section className="rounded-2xl border theme-surface p-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className={`font-display text-lg font-bold ${getVerdictTextClass(lastSubmission.verdict)}`}>
                {lastSubmission.verdict}
              </div>
              <div className="text-sm font-mono-num font-semibold text-[var(--text-primary)]">
                {lastSubmission.score}/{lastSubmission.maxScore} điểm · {lastSubmission.correctCount}/{lastSubmission.totalQuestions} câu đúng · kiểm tra {lastSubmission.checkTimeMs}ms
              </div>
            </div>
            <p className="text-sm text-[var(--text-secondary)]">{lastSubmission.feedback}</p>
            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => startProblem(activeProblem)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-text)] text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Làm lại
              </button>
              <button
                type="button"
                onClick={() => setActiveProblem(null)}
                className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
              >
                Chọn bài khác
              </button>
            </div>
          </section>
        )}

        <div className="space-y-4">
          {activeProblem.questions.map((q, idx) => {
            const val = answers[q.id] ?? '';
            const isGraded = lastSubmission !== null;
            const isCorrect = isGraded && lastSubmission.verdict !== 'Time Limit Exceeded' && gradeQuestion(q, val);
            const selectedTokens = arrangeSelections[q.id] ?? [];

            return (
              <article key={q.id} className="rounded-2xl border theme-surface p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-2 min-w-0">
                    <div className="text-xs text-[var(--text-secondary)]">Câu {idx + 1}</div>
                    {q.passage && (
                      <div className="p-3.5 rounded-xl bg-[var(--surface-muted)] font-jp text-sm text-[var(--text-primary)] leading-relaxed">
                        {q.passage}
                      </div>
                    )}
                    <h3 className="text-sm sm:text-base font-semibold text-[var(--text-primary)] font-jp">
                      {q.prompt}
                    </h3>
                  </div>
                  {q.audioText && (
                    <button
                      type="button"
                      onClick={() => speakJapanese(q.audioText!)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                      Nghe
                    </button>
                  )}
                </div>

                {q.type === 'mcq' && q.options && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {q.options.map((opt) => {
                      const picked = val === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={isGraded}
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                          className={`text-left px-4 py-3 rounded-xl border text-sm font-jp transition-colors cursor-pointer disabled:cursor-default ${
                            picked
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)] font-semibold'
                              : 'border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 text-[var(--text-primary)] hover:border-[var(--accent)]/50'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}

                {(q.type === 'fill_blank' || q.type === 'translation') && (
                  <input
                    type="text"
                    disabled={isGraded}
                    value={val}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                    placeholder={
                      q.type === 'translation'
                        ? 'Nhập bản dịch của bạn...'
                        : 'Nhập đáp án...'
                    }
                    className="w-full px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--canvas)] text-sm text-[var(--text-primary)] font-jp focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                  />
                )}

                {q.type === 'arrange' && q.tokens && (
                  <div className="space-y-3">
                    <div className="min-h-12 px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--canvas)] font-jp text-sm text-[var(--text-primary)]">
                      {selectedTokens.length > 0 ? selectedTokens.join(' ') : 'Chạm các từ bên dưới theo đúng thứ tự...'}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {q.tokens.map((tok) => {
                        const used = selectedTokens.includes(tok);
                        return (
                          <button
                            key={tok}
                            type="button"
                            disabled={isGraded}
                            onClick={() => handleToggleToken(q.id, tok)}
                            className={`px-3 py-1.5 rounded-lg border text-sm font-jp cursor-pointer transition-colors ${
                              used
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                                : 'border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-primary)]'
                            }`}
                          >
                            {tok}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {isGraded && (
                  <div className="pt-2 border-t border-[var(--border-subtle)] text-xs space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold">
                      {isCorrect ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-emerald-600 dark:text-emerald-400">Đúng</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                          <span className="text-rose-600 dark:text-rose-400">
                            Chưa đúng · Đáp án chuẩn: {q.correctAnswer}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-[var(--text-secondary)]">{q.explanation}</p>
                  </div>
                )}
              </article>
            );
          })}
        </div>

        {!lastSubmission && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => handleSubmit(false)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-sm font-semibold cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Nộp bài chấm tự động
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border theme-surface p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            Đấu trường bài tập tiếng Nhật
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Luyện 10 dạng bài chấm tự động từ Beginner đến Olympiad Challenge · Lưu toàn bộ lịch sử nộp bài.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-muted)]">
          <button
            type="button"
            onClick={() => setViewMode('problems')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
              viewMode === 'problems'
                ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Danh sách bài ({allProblems.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('history')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
              viewMode === 'history'
                ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Lịch sử nộp ({submissions.length})
          </button>
        </div>
      </section>

      {viewMode === 'problems' ? (
        <>
          <section className="flex flex-wrap items-center gap-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | ArenaCategory)}
              className="px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] text-xs font-semibold text-[var(--text-primary)]"
            >
              <option value="all">Tất cả dạng bài</option>
              {(Object.keys(ARENA_CATEGORY_LABELS) as ArenaCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {ARENA_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value as 'all' | ArenaDifficulty)}
              className="px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] text-xs font-semibold text-[var(--text-primary)]"
            >
              <option value="all">Tất cả độ khó</option>
              {ARENA_DIFFICULTIES.map((diff) => (
                <option key={diff} value={diff}>
                  {diff}
                </option>
              ))}
            </select>
          </section>

          <section className="rounded-2xl border theme-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="bg-[var(--surface-muted)]/70 border-b border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
                  <tr>
                    <th className="px-4 py-3">Mã bài</th>
                    <th className="px-4 py-3">Tên bài tập</th>
                    <th className="px-4 py-3 whitespace-nowrap">Dạng bài</th>
                    <th className="px-4 py-3 whitespace-nowrap">Độ khó</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">Điểm</th>
                    <th className="px-4 py-3 whitespace-nowrap">Trạng thái</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredProblems.map((p) => {
                    const st = getProblemStatus(p.id);
                    return (
                      <tr key={p.id} className="hover:bg-[var(--surface-muted)]/40 transition-colors">
                        <td className="px-4 py-3 font-mono-num text-xs text-[var(--text-secondary)] whitespace-nowrap">
                          {p.id}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[var(--text-primary)]">{p.title}</div>
                          <div className="text-xs text-[var(--text-secondary)]">
                            {p.jlpt} · {p.topic} · {p.questions.length} câu · {Math.round(p.timeLimitSeconds / 60)} phút
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--text-secondary)] whitespace-nowrap">
                          {ARENA_CATEGORY_LABELS[p.category]}
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--text-primary)] whitespace-nowrap">
                          {p.difficulty}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num text-xs text-[var(--text-primary)] whitespace-nowrap">
                          {p.maxScore}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold whitespace-nowrap">
                          {st ? (
                            <span className={getVerdictTextClass(st)}>{st}</span>
                          ) : (
                            <span className="text-[var(--text-secondary)] font-normal">Chưa làm</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => startProblem(p)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-xs font-semibold cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                            Làm bài
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : submissions.length === 0 ? (
        <section className="rounded-2xl border theme-surface p-10 text-center text-sm text-[var(--text-secondary)]">
          Bạn chưa có lượt nộp bài nào. Hãy chọn một bài tập ở tab Danh sách bài để bắt đầu!
        </section>
      ) : (
        <section className="rounded-2xl border theme-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead className="bg-[var(--surface-muted)]/70 border-b border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
                <tr>
                  <th className="px-4 py-3">Bài tập</th>
                  <th className="px-4 py-3 whitespace-nowrap">Kết quả</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Điểm</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Thời gian</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Chấm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {submissions.map((s) => (
                  <tr key={s.id} className="hover:bg-[var(--surface-muted)]/35">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[var(--text-primary)]">{s.problemTitle}</div>
                      <div className="text-xs text-[var(--text-secondary)]">
                        {s.problemId} · {new Date(s.createdAt).toLocaleString('vi-VN')}
                      </div>
                    </td>
                    <td className={`px-4 py-3 text-xs font-semibold whitespace-nowrap ${getVerdictTextClass(s.verdict)}`}>
                      {s.verdict}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num text-xs text-[var(--text-primary)] whitespace-nowrap">
                      {s.score}/{s.maxScore}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num text-xs text-[var(--text-secondary)] whitespace-nowrap">
                      {s.durationSeconds}s
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num text-xs text-[var(--text-secondary)] whitespace-nowrap">
                      {s.checkTimeMs}ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
