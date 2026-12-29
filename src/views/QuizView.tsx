import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  History,
  Play,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { DifficultyLevel, QuizResult, QuizWrongItem, VocabDeck, VocabItem } from '../types';
import { getQuizFeedback } from '../lib/gamification';
import { speakJapanese } from '../lib/tts';
import { EmptyDeckNotice } from '../components/EmptyDeckNotice';

interface QuizViewProps {
  decks: VocabDeck[];
  vocab: VocabItem[];
  quizzes: QuizResult[];
  isAdmin: boolean;
  onRefreshPublic: () => void;
  onOpenImport: () => void;
  onSaveQuizResult: (result: QuizResult) => Promise<void>;
}

interface QuizQuestion {
  vocab: VocabItem;
  mode: string;
  prompt: string;
  subPrompt?: string;
  audioText?: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function QuizView({
  decks,
  vocab,
  quizzes,
  isAdmin,
  onRefreshPublic,
  onOpenImport,
  onSaveQuizResult,
}: QuizViewProps) {
  const [stage, setStage] = useState<'setup' | 'running' | 'result'>('setup');
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('basic');
  const [contentFilter, setContentFilter] = useState<'all' | 'unmastered' | 'favorite'>('all');
  const [deckFilter, setDeckFilter] = useState('all');
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<number>(0);

  // Active exam state
  const [examQuestions, setExamQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [latestResult, setLatestResult] = useState<QuizResult | null>(null);
  const [viewingHistoryItem, setViewingHistoryItem] = useState<QuizResult | null>(null);

  const eligiblePool = useMemo(() => {
    return vocab.filter((v) => {
      if (deckFilter !== 'all' && v.deckId !== deckFilter) return false;
      if (contentFilter === 'unmastered' && v.isMastered) return false;
      if (contentFilter === 'favorite' && !v.isFavorite) return false;
      return Boolean((v.kanji || v.hiragana || v.romaji) && v.meaning);
    });
  }, [vocab, deckFilter, contentFilter]);

  useEffect(() => {
    if (stage !== 'running') return;
    const timer = window.setInterval(() => {
      setSecondsElapsed((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage]);

  useEffect(() => {
    if (stage !== 'running' || timeLimitMinutes <= 0) return;
    if (secondsElapsed >= timeLimitMinutes * 60) {
      void submitQuiz(secondsElapsed);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, timeLimitMinutes, secondsElapsed]);

  const startQuiz = () => {
    const source = eligiblePool.length >= 2 ? eligiblePool : vocab;
    if (source.length === 0) return;

    const targetCount =
      questionCount === 0 ? source.length : Math.min(questionCount, source.length);
    const chosen = shuffle(source).slice(0, targetCount);

    const built: QuizQuestion[] = chosen.map((item) => {
      const modes: Array<'jp-vi' | 'vi-jp' | 'hira' | 'romaji' | 'listen'> =
        difficulty === 'basic'
          ? ['jp-vi', 'vi-jp']
          : difficulty === 'intermediate'
          ? ['jp-vi', 'vi-jp', 'hira', 'romaji']
          : ['vi-jp', 'hira', 'romaji', 'listen'];

      const modeCandidates = modes.filter((m) => {
        if (m === 'hira') return Boolean(item.hiragana);
        if (m === 'romaji') return Boolean(item.romaji);
        if (m === 'listen') return Boolean(item.hiragana || item.kanji);
        return true;
      });
      const chosenMode = modeCandidates[Math.floor(Math.random() * modeCandidates.length)] ?? 'jp-vi';

      let prompt = '';
      let subPrompt = '';
      let audioText: string | undefined;
      let correctAnswer = '';
      let optionPool: string[] = [];

      if (chosenMode === 'jp-vi') {
        prompt = item.kanji || item.hiragana;
        subPrompt = difficulty === 'basic' ? [item.hiragana, item.romaji].filter(Boolean).join(' · ') : '';
        audioText = item.hiragana || item.kanji;
        correctAnswer = item.meaning;
        optionPool = source.filter((x) => x.id !== item.id).map((x) => x.meaning);
      } else if (chosenMode === 'vi-jp') {
        prompt = item.meaning;
        subPrompt = difficulty === 'basic' ? item.romaji : '';
        correctAnswer = item.kanji || item.hiragana;
        optionPool = source.filter((x) => x.id !== item.id).map((x) => x.kanji || x.hiragana);
      } else if (chosenMode === 'hira') {
        prompt = item.kanji || item.meaning;
        subPrompt = item.kanji ? item.meaning : '';
        correctAnswer = item.hiragana;
        optionPool = source.filter((x) => x.id !== item.id).map((x) => x.hiragana);
      } else if (chosenMode === 'romaji') {
        prompt = item.kanji || item.hiragana;
        subPrompt = '';
        correctAnswer = item.romaji;
        optionPool = source.filter((x) => x.id !== item.id).map((x) => x.romaji);
      } else {
        prompt = 'Nghe phát âm và chọn nghĩa tiếng Việt đúng';
        audioText = item.hiragana || item.kanji;
        correctAnswer = item.meaning;
        optionPool = source.filter((x) => x.id !== item.id).map((x) => x.meaning);
      }

      const distractors = shuffle(
        Array.from(new Set(optionPool.filter((o) => o && o !== correctAnswer)))
      ).slice(0, 3);
      const options = shuffle([correctAnswer, ...distractors]);

      return {
        vocab: item,
        mode: chosenMode,
        prompt,
        subPrompt,
        audioText,
        options,
        correctAnswer,
        explanation: [
          item.kanji ? `Kanji: ${item.kanji}` : '',
          item.hiragana ? `Hiragana: ${item.hiragana}` : '',
          item.romaji ? `Romaji: ${item.romaji}` : '',
          item.meaning ? `Nghĩa: ${item.meaning}` : '',
        ]
          .filter(Boolean)
          .join(' · '),
      };
    });

    setExamQuestions(built);
    setAnswers({});
    setCurrentIdx(0);
    setSecondsElapsed(0);
    setLatestResult(null);
    setViewingHistoryItem(null);
    setStage('running');
  };

  const submitQuiz = async (finalSeconds = secondsElapsed) => {
    if (examQuestions.length === 0) return;
    let correctCount = 0;
    const wrongItems: QuizWrongItem[] = [];

    examQuestions.forEach((q, idx) => {
      const userAns = answers[idx] ?? '';
      if (userAns === q.correctAnswer) {
        correctCount += 1;
      } else {
        wrongItems.push({
          vocabId: q.vocab.id,
          question: q.prompt,
          userAnswer: userAns || '(Bỏ trống)',
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
          mode: q.mode,
        });
      }
    });

    const total = examQuestions.length;
    const score = Math.round((correctCount / total) * 100);
    const diffLabel =
      difficulty === 'basic' ? 'Cơ bản' : difficulty === 'intermediate' ? 'Trung bình' : 'Nâng cao';

    const result: QuizResult = {
      id: `quiz_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      deckId: deckFilter,
      title: `Kiểm tra ${total} câu · ${diffLabel}`,
      difficulty,
      totalQuestions: total,
      correctCount,
      wrongCount: total - correctCount,
      score,
      durationSeconds: finalSeconds,
      timeLimitMinutes,
      wrongItems,
      createdAt: Date.now(),
    };

    setLatestResult(result);
    setStage('result');
    await onSaveQuizResult(result);
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (vocab.length === 0) {
    return (
      <EmptyDeckNotice
        title="Chưa có từ vựng để tạo bài kiểm tra"
        description="Nhập file Excel để tạo đề kiểm tra trắc nghiệm tự động theo số câu, độ khó, thời gian làm bài và chấm điểm trên thang 100."
        isAdmin={isAdmin}
        onImportClick={onOpenImport}
        onRefreshClick={onRefreshPublic}
      />
    );
  }

  // Result display (either fresh or from history)
  const shownResult = stage === 'result' ? latestResult : viewingHistoryItem;
  if (shownResult) {
    const fb = getQuizFeedback(shownResult.score);
    const toneClass =
      fb.tone === 'emerald'
        ? 'text-emerald-600 dark:text-emerald-400'
        : fb.tone === 'sky'
        ? 'text-sky-600 dark:text-sky-400'
        : fb.tone === 'amber'
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-rose-600 dark:text-rose-400';

    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171A26] p-6 sm:p-8 text-center space-y-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {shownResult.title} · Thời gian làm bài {formatTimer(shownResult.durationSeconds)}
          </div>
          <div className={`font-display text-5xl font-bold tabular-nums ${toneClass}`}>
            {shownResult.score}/100
          </div>
          <div className="text-base font-bold text-slate-900 dark:text-slate-100">
            {fb.label}
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto leading-relaxed">
            {fb.message}
          </p>

          <div className="flex flex-wrap justify-center gap-8 pt-2 tabular-nums text-sm">
            <div>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {shownResult.correctCount}
              </span>{' '}
              <span className="text-slate-500">câu đúng</span>
            </div>
            <div>
              <span className="font-bold text-rose-600 dark:text-rose-400">
                {shownResult.wrongCount}
              </span>{' '}
              <span className="text-slate-500">câu sai</span>
            </div>
            <div>
              <span className="font-bold text-slate-800 dark:text-slate-200">
                {shownResult.totalQuestions}
              </span>{' '}
              <span className="text-slate-500">tổng câu</span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-3">
            <button
              type="button"
              onClick={startQuiz}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Làm lại bài kiểm tra
            </button>
            <button
              type="button"
              onClick={() => {
                setStage('setup');
                setViewingHistoryItem(null);
              }}
              className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Cấu hình bài mới
            </button>
          </div>
        </div>

        {shownResult.wrongItems.length > 0 && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171A26] overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
                Giải thích các câu làm sai ({shownResult.wrongItems.length})
              </h3>
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {shownResult.wrongItems.map((w, i) => (
                <li key={i} className="p-5 space-y-2 text-sm">
                  <div className="font-jp font-bold text-slate-900 dark:text-slate-100">
                    {i + 1}. {w.question}
                  </div>
                  <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs">
                    <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                      <XCircle className="w-3.5 h-3.5" />
                      Bạn chọn: <strong className="font-jp">{w.userAnswer}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Đáp án đúng: <strong className="font-jp">{w.correctAnswer}</strong>
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-jp">
                    {w.explanation}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  // Running Quiz
  if (stage === 'running') {
    const q = examQuestions[currentIdx];
    const remainingSecs =
      timeLimitMinutes > 0 ? Math.max(0, timeLimitMinutes * 60 - secondsElapsed) : null;
    const answeredCount = Object.keys(answers).length;

    return (
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171A26] px-5 py-3.5">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400 tabular-nums">
            Câu {currentIdx + 1} / {examQuestions.length} · Đã trả lời {answeredCount}/{examQuestions.length}
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-mono-num text-sm font-semibold text-violet-600 dark:text-violet-300">
              <Clock className="w-4 h-4" />
              {remainingSecs !== null ? formatTimer(remainingSecs) : formatTimer(secondsElapsed)}
            </span>
            <button
              type="button"
              onClick={() => void submitQuiz()}
              className="px-4 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Nộp bài
            </button>
          </div>
        </div>

        {/* Question Palette */}
        <div className="flex flex-wrap gap-1.5">
          {examQuestions.map((_, i) => {
            const answered = Boolean(answers[i]);
            const active = i === currentIdx;
            return (
              <button
                key={i}
                type="button"
                onClick={() => setCurrentIdx(i)}
                className={`w-8 h-8 rounded-lg text-xs font-mono-num font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-violet-600 text-white'
                    : answered
                    ? 'bg-sky-100 dark:bg-sky-500/20 text-sky-800 dark:text-sky-200'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                }`}
              >
                {i + 1}
              </button>
            );
          })}
        </div>

        {/* Question Card */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171A26] p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-3">
            <div className="font-jp text-3xl sm:text-4xl font-bold text-slate-900 dark:text-slate-50">
              {q.prompt}
            </div>
            {q.subPrompt && (
              <div className="text-sm text-slate-500 dark:text-slate-400 font-jp">{q.subPrompt}</div>
            )}
            {q.audioText && (
              <button
                type="button"
                onClick={() => speakJapanese(q.audioText!)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 text-xs font-semibold cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                Phát âm tiếng Nhật
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {q.options.map((opt) => {
              const selected = answers[currentIdx] === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setAnswers((prev) => ({ ...prev, [currentIdx]: opt }))}
                  className={`p-4 rounded-xl border text-left text-sm font-medium transition-all font-jp cursor-pointer ${
                    selected
                      ? 'border-violet-600 bg-violet-50 dark:bg-violet-500/20 text-violet-900 dark:text-violet-100 ring-2 ring-violet-500/30'
                      : 'border-slate-200 dark:border-slate-700 hover:border-violet-400 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
            >
              Câu trước
            </button>
            {currentIdx + 1 < examQuestions.length ? (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => i + 1)}
                className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold cursor-pointer"
              >
                Câu tiếp theo
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void submitQuiz()}
                className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold cursor-pointer"
              >
                Hoàn thành & Chấm điểm
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Setup + History
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#171A26] p-6 space-y-6">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
            Thiết lập bài kiểm tra
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Câu hỏi và đáp án được xáo trộn ngẫu nhiên · Chấm điểm tự động trên thang 100
          </p>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Số lượng câu hỏi</span>
            <div className="flex flex-wrap gap-2">
              {[
                { val: 10, label: '10 câu' },
                { val: 20, label: '20 câu' },
                { val: 30, label: '30 câu' },
                { val: 50, label: '50 câu' },
                { val: 0, label: `Toàn bộ (${eligiblePool.length || vocab.length})` },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setQuestionCount(opt.val)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    questionCount === opt.val
                      ? 'border-violet-600 bg-violet-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Mức độ khó</span>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'basic', label: 'Cơ bản (Nhật ↔ Việt có gợi ý)' },
                { id: 'intermediate', label: 'Trung bình (Thêm Hiragana & Romaji)' },
                { id: 'advanced', label: 'Nâng cao (Không gợi ý & Nghe)' },
              ].map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDifficulty(d.id as DifficultyLevel)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    difficulty === d.id
                      ? 'border-violet-600 bg-violet-50 dark:bg-violet-500/20 text-violet-700 dark:text-violet-200'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Nội dung kiểm tra</span>
              <select
                value={contentFilter}
                onChange={(e) => setContentFilter(e.target.value as typeof contentFilter)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="all">Toàn bộ từ vựng</option>
                <option value="unmastered">Chỉ từ chưa thuộc</option>
                <option value="favorite">Chỉ từ yêu thích</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Thời gian làm bài</span>
              <select
                value={timeLimitMinutes}
                onChange={(e) => setTimeLimitMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value={0}>Không giới hạn</option>
                <option value={5}>5 phút</option>
                <option value={10}>10 phút</option>
                <option value={15}>15 phút</option>
                <option value={30}>30 phút</option>
              </select>
            </label>
          </div>

          {decks.length > 1 && (
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Bộ từ vựng</span>
              <select
                value={deckFilter}
                onChange={(e) => setDeckFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="all">Tất cả bộ từ</option>
                {decks.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} ({d.vocabCount} từ)
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <button
          type="button"
          onClick={startQuiz}
          className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          <Play className="w-4 h-4" />
          Bắt đầu kiểm tra ({questionCount === 0 ? eligiblePool.length || vocab.length : Math.min(questionCount, eligiblePool.length || vocab.length)} câu)
        </button>
      </div>

      {/* History */}
      <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#171A26] p-6 flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <History className="w-4 h-4 text-violet-500" />
            Lịch sử kiểm tra
          </h3>
          <span className="text-xs text-slate-400 tabular-nums">{quizzes.length} lượt</span>
        </div>

        {quizzes.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-center py-10 text-sm text-slate-500 dark:text-slate-400">
            Chưa có bài kiểm tra nào được lưu.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[420px] overflow-y-auto">
            {quizzes.map((q) => (
              <li key={q.id}>
                <button
                  type="button"
                  onClick={() => setViewingHistoryItem(q)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-violet-50/40 dark:hover:bg-violet-500/5 px-2 -mx-2 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {q.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                      {q.correctCount}/{q.totalQuestions} đúng ·{' '}
                      {new Date(q.createdAt).toLocaleDateString('vi-VN')}
                    </div>
                  </div>
                  <div className="font-mono-num text-base font-bold text-violet-600 dark:text-violet-300 shrink-0">
                    {q.score}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
