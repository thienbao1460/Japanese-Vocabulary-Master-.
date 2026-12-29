import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Ear,
  Grid2x2,
  Keyboard,
  Languages,
  Link2,
  RotateCcw,
  Shuffle,
  Type,
  Volume2,
  XCircle,
} from 'lucide-react';
import { PracticeMode, VocabItem } from '../types';
import { speakJapanese } from '../lib/tts';
import { EmptyDeckNotice } from '../components/EmptyDeckNotice';

interface PracticeViewProps {
  vocab: VocabItem[];
  isAdmin: boolean;
  onRefreshPublic: () => void;
  onOpenImport: () => void;
  onRecordPracticeAnswer: (vocabId: string, correct: boolean, modeLabel: string, sessionId: string, qIndex: number) => void;
}

const PRACTICE_MODES: Array<{
  id: PracticeMode;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'jp-to-vi', title: 'Chọn nghĩa tiếng Việt', desc: 'Nhìn từ tiếng Nhật, chọn nghĩa đúng', icon: Languages },
  { id: 'vi-to-kanji', title: 'Chọn Kanji đúng', desc: 'Đọc nghĩa tiếng Việt, chọn Kanji tương ứng', icon: Type },
  { id: 'hiragana', title: 'Chọn Hiragana đúng', desc: 'Nhìn từ hoặc nghĩa, chọn cách viết Hiragana', icon: Grid2x2 },
  { id: 'romaji', title: 'Chọn Romaji đúng', desc: 'Nhìn tiếng Nhật, chọn phiên âm Romaji', icon: Keyboard },
  { id: 'listening', title: 'Nghe và chọn từ', desc: 'Nghe phát âm tiếng Nhật và chọn đáp án', icon: Ear },
  { id: 'fill-blank', title: 'Điền từ còn thiếu', desc: 'Gõ lại Hiragana hoặc Romaji chính xác', icon: Keyboard },
  { id: 'matching', title: 'Nối từ tiếng Nhật – Việt', desc: 'Ghép cặp các từ vựng với nghĩa tương ứng', icon: Link2 },
  { id: 'scramble', title: 'Sắp xếp chữ thành từ', desc: 'Chọn đúng thứ tự các ký tự tạo thành từ', icon: Shuffle },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getEligibleVocab(vocab: VocabItem[], mode: PracticeMode): VocabItem[] {
  switch (mode) {
    case 'vi-to-kanji':
      return vocab.filter((v) => v.kanji.trim() && v.meaning.trim());
    case 'hiragana':
      return vocab.filter((v) => v.hiragana.trim() && (v.kanji.trim() || v.meaning.trim()));
    case 'romaji':
      return vocab.filter((v) => v.romaji.trim() && (v.kanji.trim() || v.hiragana.trim()));
    case 'listening':
      return vocab.filter((v) => (v.hiragana.trim() || v.kanji.trim()) && v.meaning.trim());
    case 'fill-blank':
      return vocab.filter((v) => v.meaning.trim() && (v.hiragana.trim() || v.romaji.trim()));
    case 'scramble':
      return vocab.filter((v) => {
        const target = (v.hiragana || v.kanji).replace(/\s+/g, '');
        return target.length >= 2 && v.meaning.trim();
      });
    default:
      return vocab.filter((v) => (v.kanji.trim() || v.hiragana.trim()) && v.meaning.trim());
  }
}

interface McqQuestion {
  vocab: VocabItem;
  promptTitle: string;
  promptMain: string;
  promptSub?: string;
  audioText?: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export function PracticeView({
  vocab,
  isAdmin,
  onRefreshPublic,
  onOpenImport,
  onRecordPracticeAnswer,
}: PracticeViewProps) {
  const [selectedMode, setSelectedMode] = useState<PracticeMode | null>(null);
  const [onlyUnmastered, setOnlyUnmastered] = useState(false);
  const [sessionId, setSessionId] = useState('');

  // MCQ / Fill / Scramble state
  const [questions, setQuestions] = useState<McqQuestion[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [pickedOption, setPickedOption] = useState<string | null>(null);
  const [typedInput, setTypedInput] = useState('');
  const [answerChecked, setAnswerChecked] = useState(false);
  const [lastWasCorrect, setLastWasCorrect] = useState(false);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  // Scramble state
  const [scramblePool, setScramblePool] = useState<Array<{ id: number; char: string; used: boolean }>>([]);
  const [scramblePicked, setScramblePicked] = useState<Array<{ id: number; char: string }>>([]);

  // Matching state
  const [matchPairs, setMatchPairs] = useState<VocabItem[]>([]);
  const [matchRightOrder, setMatchRightOrder] = useState<VocabItem[]>([]);
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [matchMistakes, setMatchMistakes] = useState(0);
  const [wrongFlashId, setWrongFlashId] = useState<string | null>(null);

  const poolBase = useMemo(
    () => (onlyUnmastered ? vocab.filter((v) => !v.isMastered) : vocab),
    [vocab, onlyUnmastered]
  );

  const setupScrambleForItem = (item: VocabItem) => {
    const rawTarget = (item.hiragana || item.kanji).replace(/\s+/g, '');
    const chars = Array.from(rawTarget).map((char, id) => ({ id, char, used: false }));
    setScramblePool(shuffle(chars));
    setScramblePicked([]);
  };

  const startMode = (mode: PracticeMode) => {
    const eligible = getEligibleVocab(poolBase.length >= 2 ? poolBase : vocab, mode);
    if (eligible.length === 0) {
      setSelectedMode(mode);
      setQuestions([]);
      setMatchPairs([]);
      return;
    }

    const newSession = `prac_${Date.now().toString(36)}`;
    setSessionId(newSession);
    setSelectedMode(mode);
    setFinished(false);
    setScore(0);
    setQIndex(0);
    setPickedOption(null);
    setTypedInput('');
    setAnswerChecked(false);
    setLastWasCorrect(false);

    if (mode === 'matching') {
      const selected = shuffle(eligible).slice(0, Math.min(6, eligible.length));
      setMatchPairs(selected);
      setMatchRightOrder(shuffle(selected));
      setSelectedLeftId(null);
      setMatchedIds([]);
      setMatchMistakes(0);
      setWrongFlashId(null);
      return;
    }

    const count = Math.min(10, eligible.length);
    const chosen = shuffle(eligible).slice(0, count);

    const built: McqQuestion[] = chosen.map((item) => {
      let promptTitle = '';
      let promptMain = '';
      let promptSub: string | undefined = '';
      let audioText: string | undefined;
      let correctAnswer = '';
      let distractorPool: string[] = [];

      if (mode === 'jp-to-vi') {
        promptTitle = 'Chọn nghĩa tiếng Việt đúng';
        promptMain = item.kanji || item.hiragana;
        promptSub = item.kanji && item.hiragana ? item.hiragana : item.romaji;
        audioText = item.hiragana || item.kanji;
        correctAnswer = item.meaning;
        distractorPool = eligible.filter((x) => x.id !== item.id).map((x) => x.meaning);
      } else if (mode === 'vi-to-kanji') {
        promptTitle = 'Chọn Kanji tương ứng với nghĩa';
        promptMain = item.meaning;
        promptSub = item.hiragana || item.romaji;
        correctAnswer = item.kanji;
        distractorPool = eligible.filter((x) => x.id !== item.id).map((x) => x.kanji);
      } else if (mode === 'hiragana') {
        promptTitle = 'Chọn cách viết Hiragana đúng';
        promptMain = item.kanji || item.meaning;
        promptSub = item.kanji ? item.meaning : '';
        audioText = item.hiragana;
        correctAnswer = item.hiragana;
        distractorPool = eligible.filter((x) => x.id !== item.id).map((x) => x.hiragana);
      } else if (mode === 'romaji') {
        promptTitle = 'Chọn phiên âm Romaji đúng';
        promptMain = item.kanji || item.hiragana;
        promptSub = item.kanji && item.hiragana ? item.hiragana : item.meaning;
        audioText = item.hiragana || item.kanji;
        correctAnswer = item.romaji;
        distractorPool = eligible.filter((x) => x.id !== item.id).map((x) => x.romaji);
      } else if (mode === 'listening') {
        promptTitle = 'Nghe phát âm tiếng Nhật và chọn nghĩa đúng';
        promptMain = 'Nhấn nút nghe để phát âm';
        audioText = item.hiragana || item.kanji;
        correctAnswer = item.meaning;
        distractorPool = eligible.filter((x) => x.id !== item.id).map((x) => x.meaning);
      } else if (mode === 'fill-blank') {
        promptTitle = 'Nhập Hiragana hoặc Romaji của từ sau';
        promptMain = item.meaning;
        promptSub = item.kanji ? `Gợi ý Kanji: ${item.kanji}` : undefined;
        audioText = item.hiragana || item.kanji;
        correctAnswer = item.hiragana || item.romaji;
      } else if (mode === 'scramble') {
        promptTitle = 'Sắp xếp các ký tự thành từ đúng';
        promptMain = item.meaning;
        promptSub = item.romaji ? `Romaji: ${item.romaji}` : undefined;
        audioText = item.hiragana || item.kanji;
        correctAnswer = (item.hiragana || item.kanji).replace(/\s+/g, '');
      }

      const uniqueDistractors = shuffle(
        Array.from(new Set(distractorPool.filter((d) => d && d !== correctAnswer)))
      ).slice(0, 3);

      const options = shuffle([correctAnswer, ...uniqueDistractors]);
      const explanation = [
        item.kanji ? `Kanji: ${item.kanji}` : '',
        item.hiragana ? `Hiragana: ${item.hiragana}` : '',
        item.romaji ? `Romaji: ${item.romaji}` : '',
        item.meaning ? `Nghĩa: ${item.meaning}` : '',
      ]
        .filter(Boolean)
        .join(' · ');

      return {
        vocab: item,
        promptTitle,
        promptMain,
        promptSub,
        audioText,
        options,
        correctAnswer,
        explanation,
      };
    });

    setQuestions(built);
    if (mode === 'scramble' && built[0]) {
      setupScrambleForItem(built[0].vocab);
    }
    if (mode === 'listening' && built[0]?.audioText) {
      speakJapanese(built[0].audioText);
    }
  };

  if (vocab.length === 0) {
    return (
      <EmptyDeckNotice
        title="Chưa có từ vựng để luyện tập"
        description="Nhập file Excel tu_vung_tieng_nhat_nhat_viet.xlsx để mở khóa đầy đủ 8 dạng bài tập tương tác (chọn nghĩa, Kanji, Hiragana, Romaji, nghe, điền từ, nối từ, sắp xếp chữ)."
        isAdmin={isAdmin}
        onImportClick={onOpenImport}
        onRefreshClick={onRefreshPublic}
      />
    );
  }

  // Mode selector grid
  if (!selectedMode) {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#171A26] p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
              Chọn dạng bài luyện tập
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              8 chế độ tương tác · Không lặp câu hỏi trong cùng một lượt · Tự động cộng XP khi trả lời đúng
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyUnmastered}
              onChange={(e) => setOnlyUnmastered(e.target.checked)}
              className="rounded border-slate-300 text-violet-600 focus:ring-violet-500"
            />
            Ưu tiên từ chưa thuộc
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PRACTICE_MODES.map((mode) => {
            const Icon = mode.icon;
            const eligibleCount = getEligibleVocab(poolBase.length >= 2 ? poolBase : vocab, mode.id).length;
            return (
              <button
                key={mode.id}
                type="button"
                disabled={eligibleCount === 0}
                onClick={() => startMode(mode.id)}
                className="text-left rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#171A26] hover:border-violet-400 dark:hover:border-violet-500/60 p-5 flex flex-col justify-between gap-4 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer group"
              >
                <div className="w-10 h-10 rounded-xl bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-300 group-hover:bg-violet-600 group-hover:text-white transition-colors flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-sm text-slate-900 dark:text-slate-100 mb-1">
                    {mode.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {mode.desc}
                  </p>
                </div>
                <div className="text-[11px] font-medium text-sky-600 dark:text-sky-400 tabular-nums">
                  {eligibleCount} từ khả dụng
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const modeMeta = PRACTICE_MODES.find((m) => m.id === selectedMode)!;

  // Matching Game UI
  if (selectedMode === 'matching') {
    const allMatched = matchPairs.length > 0 && matchedIds.length === matchPairs.length;

    const handleLeftClick = (id: string) => {
      if (matchedIds.includes(id)) return;
      setSelectedLeftId(id);
      const item = matchPairs.find((v) => v.id === id);
      if (item) speakJapanese(item.hiragana || item.kanji);
    };

    const handleRightClick = (rightItem: VocabItem) => {
      if (!selectedLeftId || matchedIds.includes(rightItem.id)) return;
      if (selectedLeftId === rightItem.id) {
        const nextMatched = [...matchedIds, rightItem.id];
        setMatchedIds(nextMatched);
        setSelectedLeftId(null);
        setScore((s) => s + 1);
        onRecordPracticeAnswer(rightItem.id, true, modeMeta.title, sessionId, nextMatched.length);
        if (nextMatched.length === matchPairs.length) {
          setFinished(true);
        }
      } else {
        setMatchMistakes((m) => m + 1);
        setWrongFlashId(rightItem.id);
        onRecordPracticeAnswer(selectedLeftId, false, modeMeta.title, sessionId, matchedIds.length);
        window.setTimeout(() => setWrongFlashId(null), 500);
      }
    };

    return (
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedMode(null)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-violet-600 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Chọn dạng bài khác
          </button>
          <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
            Đã nối: {matchedIds.length}/{matchPairs.length} · Sai: {matchMistakes}
          </span>
        </div>

        {allMatched ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171A26] p-8 text-center space-y-4">
            <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              Hoàn thành nối {matchPairs.length} cặp từ!
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Số lần ghép sai: {matchMistakes}. Tiếp tục luyện tập để phản xạ từ vựng nhanh hơn nhé.
            </p>
            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={() => startMode('matching')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Chơi lượt mới
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171A26] p-6 space-y-5">
            <p className="text-sm text-slate-600 dark:text-slate-400 text-center">
              Chọn 1 từ tiếng Nhật bên trái, sau đó chọn nghĩa tiếng Việt tương ứng bên phải.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2.5">
                {matchPairs.map((item) => {
                  const isMatched = matchedIds.includes(item.id);
                  const isSelected = selectedLeftId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={isMatched}
                      onClick={() => handleLeftClick(item.id)}
                      className={`w-full p-3.5 rounded-xl border text-left transition-all font-jp cursor-pointer ${
                        isMatched
                          ? 'border-emerald-300 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 opacity-65'
                          : isSelected
                          ? 'border-violet-500 bg-violet-50 dark:bg-violet-500/20 text-violet-900 dark:text-violet-100 ring-2 ring-violet-500/30'
                          : 'border-slate-200 dark:border-slate-700 hover:border-violet-400 text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      <div className="font-semibold text-base">{item.kanji || item.hiragana}</div>
                      {item.kanji && item.hiragana && (
                        <div className="text-xs text-slate-500 dark:text-slate-400">{item.hiragana}</div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2.5">
                {matchRightOrder.map((item) => {
                  const isMatched = matchedIds.includes(item.id);
                  const isWrong = wrongFlashId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={isMatched}
                      onClick={() => handleRightClick(item)}
                      className={`w-full p-3.5 rounded-xl border text-left transition-all text-sm cursor-pointer ${
                        isMatched
                          ? 'border-emerald-300 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 opacity-65'
                          : isWrong
                          ? 'border-rose-500 bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-200'
                          : 'border-slate-200 dark:border-slate-700 hover:border-sky-400 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {item.meaning}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Empty eligible fallback
  if (questions.length === 0) {
    return (
      <div className="max-w-lg mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171A26] p-8 text-center space-y-4">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Bộ từ hiện tại chưa đủ dữ liệu phù hợp cho dạng bài <strong>{modeMeta.title}</strong>.
        </p>
        <button
          type="button"
          onClick={() => setSelectedMode(null)}
          className="px-4 py-2 rounded-xl bg-violet-600 text-white text-sm font-semibold cursor-pointer"
        >
          Chọn dạng bài khác
        </button>
      </div>
    );
  }

  if (finished) {
    const pct = Math.round((score / questions.length) * 100);
    return (
      <div className="max-w-lg mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171A26] p-8 text-center space-y-5">
        <div className="text-xs font-medium text-violet-600 dark:text-violet-300">
          Hoàn thành · {modeMeta.title}
        </div>
        <div className="font-display text-4xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
          {score} / {questions.length} ({pct}%)
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {pct >= 80
            ? 'Rất tốt! Bạn phản xạ chính xác với phần lớn câu hỏi.'
            : 'Hãy thử luyện thêm một lượt nữa để nhớ chắc hơn nhé.'}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => startMode(selectedMode)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Luyện lại
          </button>
          <button
            type="button"
            onClick={() => setSelectedMode(null)}
            className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            Đổi dạng bài
          </button>
        </div>
      </div>
    );
  }

  const currentQ = questions[qIndex];

  const handleMcqPick = (opt: string) => {
    if (answerChecked) return;
    const isCorrect = opt === currentQ.correctAnswer;
    setPickedOption(opt);
    setAnswerChecked(true);
    setLastWasCorrect(isCorrect);
    if (isCorrect) setScore((s) => s + 1);
    onRecordPracticeAnswer(currentQ.vocab.id, isCorrect, modeMeta.title, sessionId, qIndex);
  };

  const handleFillSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (answerChecked || !typedInput.trim()) return;
    const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, '');
    const userVal = norm(typedInput);
    const accepts = [currentQ.vocab.hiragana, currentQ.vocab.romaji, currentQ.vocab.kanji]
      .filter(Boolean)
      .map(norm);
    const isCorrect = accepts.includes(userVal);
    setAnswerChecked(true);
    setLastWasCorrect(isCorrect);
    if (isCorrect) setScore((s) => s + 1);
    onRecordPracticeAnswer(currentQ.vocab.id, isCorrect, modeMeta.title, sessionId, qIndex);
  };

  const handleScrambleCheck = () => {
    if (answerChecked || scramblePicked.length === 0) return;
    const built = scramblePicked.map((p) => p.char).join('');
    const target = currentQ.correctAnswer.replace(/\s+/g, '');
    const isCorrect = built === target;
    setAnswerChecked(true);
    setLastWasCorrect(isCorrect);
    if (isCorrect) setScore((s) => s + 1);
    onRecordPracticeAnswer(currentQ.vocab.id, isCorrect, modeMeta.title, sessionId, qIndex);
  };

  const goNextQuestion = () => {
    if (qIndex + 1 >= questions.length) {
      setFinished(true);
      return;
    }
    const nextIdx = qIndex + 1;
    setQIndex(nextIdx);
    setPickedOption(null);
    setTypedInput('');
    setAnswerChecked(false);
    setLastWasCorrect(false);
    if (selectedMode === 'scramble') {
      setupScrambleForItem(questions[nextIdx].vocab);
    }
    if (selectedMode === 'listening' && questions[nextIdx].audioText) {
      speakJapanese(questions[nextIdx].audioText!);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setSelectedMode(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-violet-600 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Chọn dạng bài khác
        </button>
        <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
          Câu {qIndex + 1}/{questions.length} · Điểm: {score}
        </span>
      </div>

      <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400 transition-all duration-300"
          style={{ width: `${Math.round(((qIndex + 1) / questions.length) * 100)}%` }}
        />
      </div>

      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#171A26] p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-3">
          <div className="text-xs font-medium text-violet-600 dark:text-violet-300">
            {currentQ.promptTitle}
          </div>
          {selectedMode === 'listening' ? (
            <button
              type="button"
              onClick={() => currentQ.audioText && speakJapanese(currentQ.audioText, 0.9)}
              className="mx-auto inline-flex items-center gap-3 px-6 py-4 rounded-2xl bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-500/25 font-semibold transition-colors cursor-pointer"
            >
              <Volume2 className="w-6 h-6" />
              Nghe phát âm tiếng Nhật
            </button>
          ) : (
            <div className="font-jp text-3xl sm:text-4xl font-bold text-slate-900 dark:text-slate-50">
              {currentQ.promptMain}
            </div>
          )}
          {currentQ.promptSub && (
            <div className="text-sm text-slate-500 dark:text-slate-400 font-jp">
              {currentQ.promptSub}
            </div>
          )}
          {currentQ.audioText && selectedMode !== 'listening' && (
            <button
              type="button"
              onClick={() => speakJapanese(currentQ.audioText!)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-500/10 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Nghe gợi ý
            </button>
          )}
        </div>

        {/* Mode-specific Answer Area */}
        {selectedMode === 'fill-blank' ? (
          <form onSubmit={handleFillSubmit} className="space-y-3">
            <input
              type="text"
              disabled={answerChecked}
              value={typedInput}
              onChange={(e) => setTypedInput(e.target.value)}
              placeholder="Gõ Hiragana hoặc Romaji..."
              className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/60 text-base text-center font-jp text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
            {!answerChecked && (
              <div className="flex justify-center">
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold cursor-pointer"
                >
                  Kiểm tra đáp án
                </button>
              </div>
            )}
          </form>
        ) : selectedMode === 'scramble' ? (
          <div className="space-y-4">
            <div className="min-h-[60px] p-3 rounded-xl border-2 border-dashed border-violet-300 dark:border-violet-500/40 bg-violet-50/40 dark:bg-violet-500/5 flex flex-wrap items-center justify-center gap-2">
              {scramblePicked.length === 0 ? (
                <span className="text-xs text-slate-400">Nhấn vào các ký tự bên dưới để ghép từ</span>
              ) : (
                scramblePicked.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={answerChecked}
                    onClick={() => {
                      setScramblePicked((prev) => prev.filter((x) => x.id !== p.id));
                      setScramblePool((prev) =>
                        prev.map((x) => (x.id === p.id ? { ...x, used: false } : x))
                      );
                    }}
                    className="px-3.5 py-2 rounded-xl bg-violet-600 text-white font-jp text-lg font-bold cursor-pointer"
                  >
                    {p.char}
                  </button>
                ))
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {scramblePool.map((tile) => (
                <button
                  key={tile.id}
                  type="button"
                  disabled={tile.used || answerChecked}
                  onClick={() => {
                    setScramblePool((prev) =>
                      prev.map((x) => (x.id === tile.id ? { ...x, used: true } : x))
                    );
                    setScramblePicked((prev) => [...prev, { id: tile.id, char: tile.char }]);
                  }}
                  className={`px-3.5 py-2 rounded-xl border font-jp text-lg font-semibold transition-all cursor-pointer ${
                    tile.used
                      ? 'opacity-30 border-slate-200 dark:border-slate-800 cursor-not-allowed'
                      : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:border-violet-500 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {tile.char}
                </button>
              ))}
            </div>

            {!answerChecked && (
              <div className="flex justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setupScrambleForItem(currentQ.vocab)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Đặt lại
                </button>
                <button
                  type="button"
                  disabled={scramblePicked.length === 0}
                  onClick={handleScrambleCheck}
                  className="px-6 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                >
                  Kiểm tra
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {currentQ.options.map((opt) => {
              const isSelected = pickedOption === opt;
              const isCorrect = opt === currentQ.correctAnswer;
              let cls =
                'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 hover:border-violet-400 text-slate-800 dark:text-slate-200';
              if (answerChecked) {
                if (isCorrect) {
                  cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-200';
                } else if (isSelected) {
                  cls = 'border-rose-500 bg-rose-50 dark:bg-rose-500/15 text-rose-900 dark:text-rose-200';
                } else {
                  cls = 'border-slate-200 dark:border-slate-800 opacity-50 text-slate-500';
                }
              }
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={answerChecked}
                  onClick={() => handleMcqPick(opt)}
                  className={`p-4 rounded-xl border text-left text-sm font-medium transition-colors flex items-center justify-between gap-2 cursor-pointer ${cls}`}
                >
                  <span className="font-jp">{opt}</span>
                  {answerChecked && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                  {answerChecked && isSelected && !isCorrect && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}

        {/* Feedback & Next */}
        {answerChecked && (
          <div
            className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              lastWasCorrect
                ? 'bg-emerald-50/80 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
                : 'bg-rose-50/80 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-900 dark:text-rose-200'
            }`}
          >
            <div className="space-y-1 text-sm">
              <div className="font-bold">
                {lastWasCorrect ? 'Chính xác! +5 XP' : `Chưa chính xác · Đáp án đúng: ${currentQ.correctAnswer}`}
              </div>
              <div className="text-xs opacity-90 font-jp">{currentQ.explanation}</div>
            </div>
            <button
              type="button"
              onClick={goNextQuestion}
              className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {qIndex + 1 >= questions.length ? 'Xem kết quả' : 'Câu tiếp theo'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
