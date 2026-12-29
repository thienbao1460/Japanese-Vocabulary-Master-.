import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Clock,
  Flame,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
} from 'lucide-react';
import {
  CompetitionMode,
  CompetitionRecord,
  DifficultyLevel,
  PlatformLocalState,
  VocabItem,
} from '../types';
import { JLPT_QUESTION_BANK } from '../data/jlptData';
import { KANJI_LIBRARY } from '../data/kanjiData';
import { getCompetitionBestScore, SPECIAL_EVENTS } from '../lib/ecosystem';
import { speakJapanese } from '../lib/tts';

interface CompetitionViewProps {
  vocab: VocabItem[];
  streakDays: number;
  platformState: PlatformLocalState;
  onRecordCompetition: (record: CompetitionRecord) => void;
}

interface CompQuestion {
  prompt: string;
  audioText?: string;
  passage?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const COMP_MODES: Array<{
  id: CompetitionMode;
  title: string;
  roundName: string;
  durationSec: number;
  difficulty: DifficultyLevel;
  desc: string;
}> = [
  { id: 'daily', title: 'Thử thách mỗi ngày', roundName: 'Vòng 1 · Kiến thức cơ bản', durationSec: 120, difficulty: 'basic', desc: 'Bộ câu hỏi nhanh giúp giữ chuỗi học mỗi ngày.' },
  { id: 'weekly', title: 'Thử thách hàng tuần', roundName: 'Vòng 2 · Từ vựng', durationSec: 180, difficulty: 'intermediate', desc: 'Tổng hợp từ vựng và câu hỏi giao tiếp trọng tâm.' },
  { id: 'monthly', title: 'Giải đấu hàng tháng', roundName: 'Vòng 5 · Thử thách tổng hợp', durationSec: 240, difficulty: 'advanced', desc: 'Đề tổng hợp nhiều cấp độ tính giờ nghiêm ngặt.' },
  { id: 'speed', title: 'Đường đua tốc độ', roundName: 'Vòng tốc độ · 60 giây', durationSec: 60, difficulty: 'basic', desc: 'Trả lời càng nhanh càng nhiều câu trong 60 giây.' },
  { id: 'vocab_champ', title: 'Vô địch Từ vựng', roundName: 'Vòng 2 · Chuyên đề Từ vựng', durationSec: 150, difficulty: 'intermediate', desc: 'Ưu tiên lấy câu hỏi trực tiếp từ file Excel của lớp.' },
  { id: 'kanji_champ', title: 'Vô địch Kanji', roundName: 'Vòng chuyên đề Kanji', durationSec: 150, difficulty: 'intermediate', desc: 'Nhận diện âm Hán Việt, nghĩa và cách đọc chữ Hán.' },
  { id: 'grammar_champ', title: 'Vô địch Ngữ pháp', roundName: 'Vòng 3 · Ngữ pháp', durationSec: 180, difficulty: 'intermediate', desc: 'Luyện trợ từ, chia thể và cấu trúc câu JLPT.' },
  { id: 'reading_champ', title: 'Vô địch Đọc hiểu', roundName: 'Vòng 4 · Đọc hiểu', durationSec: 240, difficulty: 'advanced', desc: 'Đọc đoạn văn ngắn và suy luận đáp án chính xác.' },
  { id: 'listening_champ', title: 'Vô địch Nghe hiểu', roundName: 'Vòng chuyên đề Nghe', durationSec: 180, difficulty: 'intermediate', desc: 'Luyện nghe hội thoại ngắn qua tổng hợp giọng nói.' },
  { id: 'jlpt_mock', title: 'Đấu trường JLPT tổng hợp', roundName: 'Vòng 5 · Mô phỏng JLPT', durationSec: 300, difficulty: 'advanced', desc: 'Thi thử không chính thức với trộn ngẫu nhiên N5–N1.' },
];

function buildCompetitionQuestions(mode: CompetitionMode, vocab: VocabItem[]): CompQuestion[] {
  const pool: CompQuestion[] = [];

  if ((mode === 'vocab_champ' || mode === 'daily' || mode === 'speed') && vocab.length >= 4) {
    const meanings = Array.from(new Set(vocab.map((v) => v.meaning).filter(Boolean)));
    const picks = [...vocab].sort(() => Math.random() - 0.5).slice(0, 5);
    for (const item of picks) {
      const distractors = meanings.filter((m) => m !== item.meaning).sort(() => Math.random() - 0.5).slice(0, 3);
      if (distractors.length < 3) continue;
      const options = [item.meaning, ...distractors].sort(() => Math.random() - 0.5);
      pool.push({
        prompt: `Nghĩa của từ「${item.kanji || item.hiragana}」(${item.hiragana || item.romaji}) là gì?`,
        audioText: item.hiragana || item.kanji,
        options,
        correctIndex: options.indexOf(item.meaning),
        explanation: `${item.kanji || item.hiragana} (${item.romaji}): ${item.meaning}`,
      });
    }
  }

  if (mode === 'kanji_champ') {
    const picks = [...KANJI_LIBRARY].sort(() => Math.random() - 0.5).slice(0, 6);
    for (const k of picks) {
      const distractors = KANJI_LIBRARY.filter((x) => x.char !== k.char)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3)
        .map((x) => `${x.hanViet} · ${x.meaningVi}`);
      const correct = `${k.hanViet} · ${k.meaningVi}`;
      const options = [correct, ...distractors].sort(() => Math.random() - 0.5);
      pool.push({
        prompt: `Chữ Kanji「${k.char}」có âm Hán Việt và nghĩa là gì?`,
        options,
        correctIndex: options.indexOf(correct),
        explanation: `${k.char} (${k.hanViet}) = ${k.meaningVi}. Onyomi: ${k.onyomi.join(', ')}`,
      });
    }
  }

  const sectionFilter =
    mode === 'grammar_champ'
      ? 'grammar'
      : mode === 'reading_champ'
      ? 'reading'
      : mode === 'listening_champ'
      ? 'listening'
      : null;

  const jlptSource = sectionFilter
    ? JLPT_QUESTION_BANK.filter((q) => q.section === sectionFilter)
    : JLPT_QUESTION_BANK;

  const shuffledJlpt = [...jlptSource].sort(() => Math.random() - 0.5);
  for (const q of shuffledJlpt) {
    if (pool.length >= 6) break;
    pool.push({
      prompt: q.question,
      audioText: q.audioText,
      passage: q.passage,
      options: q.options,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
    });
  }

  return pool.slice(0, 6);
}

export function CompetitionView({
  vocab,
  streakDays,
  platformState,
  onRecordCompetition,
}: CompetitionViewProps) {
  const [subTab, setSubTab] = useState<'modes' | 'events' | 'history'>('modes');
  const [activeMode, setActiveMode] = useState<(typeof COMP_MODES)[number] | null>(null);
  const [practiceOnly, setPracticeOnly] = useState(false);
  const [questions, setQuestions] = useState<CompQuestion[]>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (!activeMode || finished || practiceOnly) return;
    if (timeLeft <= 0) {
      finishRun(correct);
      return;
    }
    const timer = window.setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMode, finished, practiceOnly, timeLeft]);

  const startCompetition = (modeDef: (typeof COMP_MODES)[number], isPractice: boolean) => {
    const qs = buildCompetitionQuestions(modeDef.id, vocab);
    if (qs.length === 0) return;
    setActiveMode(modeDef);
    setPracticeOnly(isPractice);
    setQuestions(qs);
    setIdx(0);
    setPicked(null);
    setCorrect(0);
    setTimeLeft(modeDef.durationSec);
    setStartedAt(Date.now());
    setFinished(false);
  };

  const finishRun = (finalCorrect: number) => {
    if (!activeMode || finished) return;
    setFinished(true);
    if (practiceOnly) return;
    const total = questions.length;
    const score = Math.round((finalCorrect / Math.max(1, total)) * 100);
    const durationSeconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
    const coinsEarned = Math.round(score * 0.25) + 5;
    const xpEarned = Math.round(score * 0.3) + 10;

    onRecordCompetition({
      id: `cmp_${Date.now().toString(36)}`,
      mode: activeMode.id,
      title: activeMode.title,
      roundName: activeMode.roundName,
      difficulty: activeMode.difficulty,
      totalQuestions: total,
      correctCount: finalCorrect,
      score,
      durationSeconds,
      coinsEarned,
      xpEarned,
      createdAt: Date.now(),
    });
  };

  const handleAnswer = (optIdx: number) => {
    if (picked !== null) return;
    setPicked(optIdx);
    const isRight = optIdx === questions[idx].correctIndex;
    const nextCorrect = isRight ? correct + 1 : correct;
    if (isRight) setCorrect(nextCorrect);

    window.setTimeout(() => {
      if (idx + 1 >= questions.length) {
        finishRun(nextCorrect);
      } else {
        setIdx((i) => i + 1);
        setPicked(null);
      }
    }, 650);
  };

  if (activeMode) {
    const q = questions[idx];
    const scorePct = Math.round((correct / Math.max(1, questions.length)) * 100);

    return (
      <div className="max-w-3xl mx-auto space-y-5">
        <section className="rounded-2xl border theme-surface p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs text-[var(--text-secondary)]">
              {practiceOnly ? 'Chế độ luyện tập' : activeMode.roundName}
            </div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              {activeMode.title}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            {!practiceOnly && (
              <span className="inline-flex items-center gap-1.5 font-mono-num text-sm font-bold text-[var(--text-primary)]">
                <Clock className="w-4 h-4 text-[var(--accent)]" />
                {timeLeft}s
              </span>
            )}
            <button
              type="button"
              onClick={() => setActiveMode(null)}
              className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)] cursor-pointer"
            >
              Thoát
            </button>
          </div>
        </section>

        {finished ? (
          <section className="rounded-2xl border theme-surface p-8 text-center space-y-4">
            <Trophy className="w-10 h-10 text-amber-500 mx-auto" />
            <div className="font-display text-4xl font-bold text-[var(--accent)] tabular-nums">
              {scorePct} / 100
            </div>
            <p className="text-sm text-[var(--text-secondary)]">
              Trả lời đúng {correct}/{questions.length} câu
              {practiceOnly ? ' (chế độ luyện tập không tính điểm giải đấu).' : ' · Đã cộng XP và Xu thưởng!'}
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => startCompetition(activeMode, practiceOnly)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-text)] text-sm font-semibold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Thi lại
              </button>
              <button
                type="button"
                onClick={() => setActiveMode(null)}
                className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-sm font-semibold text-[var(--text-primary)] cursor-pointer"
              >
                Về danh sách
              </button>
            </div>
          </section>
        ) : (
          <section className="rounded-2xl border theme-surface p-6 space-y-5">
            <div className="text-xs text-[var(--text-secondary)] tabular-nums">
              Câu {idx + 1} / {questions.length}
            </div>
            {q.passage && (
              <div className="p-4 rounded-xl bg-[var(--surface-muted)] font-jp text-sm text-[var(--text-primary)] leading-relaxed">
                {q.passage}
              </div>
            )}
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-jp font-bold text-base sm:text-lg text-[var(--text-primary)]">
                {q.prompt}
              </h3>
              {q.audioText && (
                <button
                  type="button"
                  onClick={() => speakJapanese(q.audioText!)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold shrink-0 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  Nghe
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {q.options.map((opt, optIdx) => {
                const isSelected = picked === optIdx;
                const isCorrectOpt = optIdx === q.correctIndex;
                let cls = 'border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 text-[var(--text-primary)] hover:border-[var(--accent)]/50';
                if (picked !== null) {
                  if (isCorrectOpt) cls = 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold';
                  else if (isSelected) cls = 'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300';
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={picked !== null}
                    onClick={() => handleAnswer(optIdx)}
                    className={`text-left px-4 py-3 rounded-xl border text-sm font-jp transition-colors cursor-pointer ${cls}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {picked !== null && (
              <p className="text-xs text-[var(--text-secondary)] pt-2 border-t border-[var(--border-subtle)]">
                {q.explanation}
              </p>
            )}
          </section>
        )}
      </div>
    );
  }

  const masteredCount = vocab.filter((v) => v.isMastered).length;
  const bestOverall = getCompetitionBestScore(platformState.competitionHistory);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border theme-surface p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Trophy className="w-6 h-6 text-[var(--accent)]" />
            <span>Cuộc thi & Sự kiện · THCS Bình Thắng</span>
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Điểm cao nhất cá nhân: <strong className="text-[var(--accent)] tabular-nums">{bestOverall}/100</strong> · {platformState.competitionHistory.length} lượt thi
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-muted)]">
          {[
            { id: 'modes', label: 'Giải đấu (10)' },
            { id: 'events', label: `Sự kiện (${SPECIAL_EVENTS.length})` },
            { id: 'history', label: `Lịch sử (${platformState.competitionHistory.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as 'modes' | 'events' | 'history')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                subTab === t.id
                  ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {subTab === 'modes' && (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {COMP_MODES.map((m) => {
            const best = getCompetitionBestScore(platformState.competitionHistory, m.id);
            return (
              <article key={m.id} className="rounded-2xl border theme-surface p-5 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="text-xs text-[var(--text-secondary)]">
                    {m.roundName} · {m.durationSec}s
                  </div>
                  <h3 className="font-bold text-base text-[var(--text-primary)]">{m.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{m.desc}</p>
                </div>
                <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]/70">
                  <div className="text-xs text-[var(--text-secondary)] tabular-nums">
                    Kỷ lục cá nhân: <strong className="text-[var(--text-primary)]">{best}/100</strong>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startCompetition(m, false)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-xs font-semibold cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Vào thi
                    </button>
                    <button
                      type="button"
                      onClick={() => startCompetition(m, true)}
                      className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-muted)] cursor-pointer"
                    >
                      Luyện trước
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {subTab === 'events' && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SPECIAL_EVENTS.map((ev) => {
            const prog = ev.getProgress(platformState, masteredCount, streakDays);
            const pct = Math.min(100, Math.round((prog.current / prog.target) * 100));
            return (
              <article key={ev.id} className="rounded-2xl border theme-surface p-5 space-y-4">
                <div className="space-y-1">
                  <div className="text-xs text-[var(--accent)] font-medium flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5" />
                    {ev.season}
                  </div>
                  <h3 className="font-bold text-base text-[var(--text-primary)]">{ev.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)]">{ev.desc}</p>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-[var(--text-secondary)]">{ev.goalLabel}</span>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {prog.current}/{prog.target} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }}
                    />
                  </div>
                </div>
                <div className="text-xs text-[var(--text-secondary)] flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-500" />
                  <span>
                    Phần thưởng mục tiêu: {ev.rewardCoins} Xu · {ev.rewardGems} Ngọc
                  </span>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {subTab === 'history' && (
        <section className="rounded-2xl border theme-surface overflow-hidden">
          {platformState.competitionHistory.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--text-secondary)]">
              Chưa có lịch sử tham gia cuộc thi nào. Hãy chọn một giải đấu để bắt đầu!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="bg-[var(--surface-muted)]/70 border-b border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
                  <tr>
                    <th className="px-4 py-3">Giải đấu</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">Điểm</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">Số câu đúng</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">Thời gian</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">Thưởng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {platformState.competitionHistory.map((h) => (
                    <tr key={h.id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[var(--text-primary)]">{h.title}</div>
                        <div className="text-xs text-[var(--text-secondary)]">
                          {new Date(h.createdAt).toLocaleString('vi-VN')}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num font-bold text-[var(--accent)]">
                        {h.score}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num text-xs text-[var(--text-primary)]">
                        {h.correctCount}/{h.totalQuestions}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num text-xs text-[var(--text-secondary)]">
                        {h.durationSeconds}s
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num text-xs text-[var(--text-secondary)]">
                        +{h.xpEarned} XP · +{h.coinsEarned} Xu
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
