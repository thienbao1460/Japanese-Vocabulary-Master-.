import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Play,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { JlptExamRecord, JlptLevel, JlptQuestion } from '../types';
import { JLPT_QUESTION_BANK } from '../data/jlptData';
import { speakJapanese } from '../lib/tts';

interface JlptExamViewProps {
  customQuestions: JlptQuestion[];
  history: JlptExamRecord[];
  defaultLevel: JlptLevel;
  onSaveExam: (record: JlptExamRecord) => void;
  onRecordMistake: (mistake: {
    source: 'jlpt';
    prompt: string;
    userAnswer: string;
    correctAnswer: string;
    explanation: string;
  }) => void;
  onAwardXp: (dedupeKey: string, title: string, xp: number) => void;
}

export function JlptExamView({
  customQuestions,
  history,
  defaultLevel,
  onSaveExam,
  onRecordMistake,
  onAwardXp,
}: JlptExamViewProps) {
  const bank = useMemo(() => [...JLPT_QUESTION_BANK, ...customQuestions], [customQuestions]);

  const [level, setLevel] = useState<JlptLevel>(defaultLevel);
  const [section, setSection] = useState<'all' | 'vocab' | 'grammar' | 'reading' | 'listening'>('all');
  const [minutesLimit, setMinutesLimit] = useState(5);
  const [phase, setPhase] = useState<'setup' | 'running' | 'result'>('setup');
  const [examQuestions, setExamQuestions] = useState<JlptQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [startedAt, setStartedAt] = useState(0);
  const [lastRecord, setLastRecord] = useState<JlptExamRecord | null>(null);

  useEffect(() => {
    if (phase !== 'running') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  const finishExam = () => {
    if (phase !== 'running') return;
    let correctCount = 0;
    examQuestions.forEach((q) => {
      const picked = answers[q.id];
      if (picked === q.correctIndex) {
        correctCount += 1;
      } else {
        onRecordMistake({
          source: 'jlpt',
          prompt: `[${q.level} · ${q.section}] ${q.question}`,
          userAnswer: picked !== undefined ? q.options[picked] : '(Chưa chọn)',
          correctAnswer: q.options[q.correctIndex],
          explanation: q.explanation,
        });
      }
    });

    const total = Math.max(1, examQuestions.length);
    const score = Math.round((correctCount / total) * 100);
    const durationSeconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
    const record: JlptExamRecord = {
      id: `jlpt_${Date.now()}`,
      level,
      section,
      totalQuestions: total,
      correctCount,
      score,
      durationSeconds,
      passed: score >= 60,
      createdAt: Date.now(),
    };
    setLastRecord(record);
    onSaveExam(record);
    onAwardXp(`jlpt_${record.id}`, `Thi thử JLPT ${level} (${score}/100)`, Math.max(15, Math.round(score * 0.5)));
    setPhase('result');
  };

  useEffect(() => {
    if (phase === 'running' && secondsLeft === 0) {
      finishExam();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, phase]);

  const startExam = () => {
    let pool = bank.filter((q) => q.level === level && (section === 'all' || q.section === section));
    if (pool.length === 0) {
      pool = bank.filter((q) => q.level === level);
    }
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    setExamQuestions(shuffled);
    setAnswers({});
    setSecondsLeft(minutesLimit * 60);
    setStartedAt(Date.now());
    setPhase('running');
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {phase === 'setup' && (
        <>
          <section className="rounded-2xl border theme-surface p-6 sm:p-8 space-y-6">
            <div>
              <p className="text-xs font-medium theme-accent-text mb-1">
                Mô phỏng kỳ thi năng lực tiếng Nhật · Đề luyện tập không chính thức
              </p>
              <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                JLPT Exam Simulator (N5–N1)
              </h2>
              <p className="text-sm text-[var(--text-secondary)] mt-1.5 max-w-2xl">
                Luyện tập theo cấu trúc Từ vựng, Ngữ pháp, Đọc hiểu và Nghe hiểu với đồng hồ đếm ngược, chấm điểm tự động và giải thích chi tiết. Phần nghe sử dụng tổng hợp giọng nói trình duyệt (Web Speech TTS), không phải audio thu âm bản xứ.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Cấp độ JLPT</span>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value as JlptLevel)}
                  className="w-full px-3.5 py-2.5 rounded-xl border theme-surface text-sm font-semibold text-[var(--text-primary)]"
                >
                  {(['N5', 'N4', 'N3', 'N2', 'N1'] as JlptLevel[]).map((lvl) => (
                    <option key={lvl} value={lvl}>
                      JLPT {lvl} ({bank.filter((q) => q.level === lvl).length} câu)
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Phần thi</span>
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value as typeof section)}
                  className="w-full px-3.5 py-2.5 rounded-xl border theme-surface text-sm font-semibold text-[var(--text-primary)]"
                >
                  <option value="all">Tổng hợp các phần</option>
                  <option value="vocab">Từ vựng</option>
                  <option value="grammar">Ngữ pháp</option>
                  <option value="reading">Đọc hiểu</option>
                  <option value="listening">Nghe hiểu (TTS)</option>
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Thời gian làm bài</span>
                <select
                  value={minutesLimit}
                  onChange={(e) => setMinutesLimit(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border theme-surface text-sm font-semibold text-[var(--text-primary)]"
                >
                  <option value={3}>3 phút</option>
                  <option value={5}>5 phút</option>
                  <option value={10}>10 phút</option>
                  <option value={15}>15 phút</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <span className="text-xs text-[var(--text-secondary)]">
                Điểm đạt chuẩn luyện tập: từ 60/100 trở lên · Câu sai tự lưu vào Sổ tay lỗi sai
              </span>
              <button
                type="button"
                onClick={startExam}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl theme-btn-primary text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4" />
                Bắt đầu làm đề
              </button>
            </div>
          </section>

          {/* Exam History */}
          <section className="rounded-2xl border theme-surface p-6 space-y-4">
            <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
              Lịch sử luyện đề ({history.length})
            </h3>
            {history.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)]">
                Bạn chưa hoàn thành đề luyện tập JLPT nào.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                    <tr>
                      <th className="py-2.5 pr-4">Cấp độ</th>
                      <th className="py-2.5 pr-4">Phần thi</th>
                      <th className="py-2.5 pr-4 text-right">Kết quả</th>
                      <th className="py-2.5 pr-4 text-right">Điểm</th>
                      <th className="py-2.5 text-right">Ngày làm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {history.slice(0, 10).map((h) => (
                      <tr key={h.id}>
                        <td className="py-3 pr-4 font-semibold text-[var(--text-primary)]">{h.level}</td>
                        <td className="py-3 pr-4 text-[var(--text-secondary)]">{h.section === 'all' ? 'Tổng hợp' : h.section}</td>
                        <td className="py-3 pr-4 text-right font-mono-num text-[var(--text-secondary)]">{h.correctCount}/{h.totalQuestions}</td>
                        <td className={`py-3 pr-4 text-right font-mono-num font-bold ${h.passed ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                          {h.score}/100
                        </td>
                        <td className="py-3 text-right text-xs text-[var(--text-secondary)] tabular-nums">
                          {new Date(h.createdAt).toLocaleDateString('vi-VN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {phase === 'running' && (
        <div className="space-y-5">
          <div className="sticky top-20 z-20 rounded-2xl border theme-surface px-5 py-3.5 flex items-center justify-between gap-4 shadow-sm">
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              JLPT {level} · Đề luyện tập không chính thức ({Object.keys(answers).length}/{examQuestions.length})
            </div>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 font-mono-num text-sm font-bold theme-accent-text">
                <Clock className="w-4 h-4" />
                {formatTimer(secondsLeft)}
              </span>
              <button
                type="button"
                onClick={finishExam}
                className="px-4 py-1.5 rounded-xl theme-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Nộp bài
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {examQuestions.map((q, qIdx) => (
              <div key={q.id} className="rounded-2xl border theme-surface p-6 space-y-4">
                <div className="text-xs font-medium text-[var(--text-secondary)]">
                  Câu {qIdx + 1} · {q.section.toUpperCase()} · {q.level}
                </div>
                {q.passage && (
                  <div className="p-4 rounded-xl bg-[var(--surface-muted)] font-jp text-sm leading-relaxed text-[var(--text-primary)]">
                    {q.passage}
                  </div>
                )}
                {q.audioText && (
                  <div className="flex items-center gap-3 p-3.5 rounded-xl bg-[var(--surface-muted)]">
                    <button
                      type="button"
                      onClick={() => speakJapanese(q.audioText!, 0.9)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl theme-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Volume2 className="w-4 h-4" />
                      Nghe câu hỏi (TTS)
                    </button>
                    <span className="text-xs text-[var(--text-secondary)]">
                      Tổng hợp giọng nói trình duyệt (không phải bản thu người Nhật)
                    </span>
                  </div>
                )}
                <p className="font-jp text-base font-semibold text-[var(--text-primary)]">
                  {q.question}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt, oIdx) => {
                    const picked = answers[q.id] === oIdx;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                        className={`p-3 rounded-xl border text-left text-sm font-jp transition-colors cursor-pointer ${
                          picked
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--text-primary)]'
                            : 'border-[var(--border-subtle)] hover:bg-[var(--surface-muted)] text-[var(--text-primary)]'
                        }`}
                      >
                        {oIdx + 1}. {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {phase === 'result' && lastRecord && (
        <div className="space-y-6">
          <section className="rounded-2xl border theme-surface p-8 text-center space-y-3">
            <div className="text-xs font-medium text-[var(--text-secondary)]">
              Kết quả đề luyện tập JLPT {lastRecord.level} (không chính thức)
            </div>
            <div className={`font-display text-5xl font-bold tabular-nums ${lastRecord.passed ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {lastRecord.score}/100
            </div>
            <p className="text-sm text-[var(--text-secondary)] tabular-nums">
              Đúng {lastRecord.correctCount}/{lastRecord.totalQuestions} câu · Thời gian {formatTimer(lastRecord.durationSeconds)} · {lastRecord.passed ? 'Đạt chuẩn luyện tập' : 'Cần ôn tập thêm'}
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={startExam}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl theme-btn-primary text-sm font-semibold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Làm lại đề khác
              </button>
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="px-5 py-2.5 rounded-xl border theme-surface text-sm font-semibold text-[var(--text-primary)] cursor-pointer"
              >
                Chọn cấp độ khác
              </button>
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
              Đáp án & Giải thích chi tiết
            </h3>
            {examQuestions.map((q, idx) => {
              const picked = answers[q.id];
              const ok = picked === q.correctIndex;
              return (
                <div key={q.id} className="rounded-2xl border theme-surface p-5 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="font-jp font-semibold text-sm text-[var(--text-primary)]">
                      Câu {idx + 1}: {q.question}
                    </div>
                    {ok ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-500 shrink-0" />
                    )}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Bạn chọn: <strong>{picked !== undefined ? q.options[picked] : '(Chưa trả lời)'}</strong> · Đáp án đúng: <strong className="text-emerald-600 dark:text-emerald-400">{q.options[q.correctIndex]}</strong>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {q.explanation}
                  </p>
                </div>
              );
            })}
          </section>
        </div>
      )}
    </div>
  );
}
