import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  FileSpreadsheet,
  GraduationCap,
  History,
  Layers,
  Lock,
  PenTool,
  Play,
  RefreshCw,
  RotateCcw,
  Star,
  Unlock,
  Upload,
  Volume2,
  XCircle,
} from 'lucide-react';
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
  GrammarSection,
  PlatformLocalState,
  ThcsExerciseRecord,
  ThcsExerciseWrongItem,
  ThcsGrade,
  VocabDeck,
  VocabItem,
} from '../types';
import { getDeckGrade, stripDeckGrade, THCS_GRADES } from '../lib/deckGrade';
import {
  getReferenceLessonsByGrade,
  GRADE_REFERENCE_SOURCE_BY_GRADE,
  GradeLesson,
  GradeLessonWord,
} from '../data/gradeCurriculumData';
import { speakJapanese } from '../lib/tts';
import { GrammarWritingPanel } from '../components/GrammarWritingPanel';

interface MiddleSchoolViewProps {
  decks: VocabDeck[];
  vocab: VocabItem[];
  grammar: GrammarSection[];
  platformState: PlatformLocalState;
  isAdmin: boolean;
  selectedGrade?: ThcsGrade;
  onSelectGrade?: (grade: ThcsGrade) => void;
  onRefreshPublic: () => void;
  onOpenImportForGrade: (grade: ThcsGrade) => void;
  onChangeDeckGrade: (deckId: string, grade: ThcsGrade) => Promise<void>;
  onToggleMastered: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onToggleThcsWordLearned: (wordId: string) => void;
  onToggleThcsWordBookmark: (wordId: string) => void;
  onToggleThcsLessonComplete: (lessonId: string) => void;
  onSaveThcsExercise: (record: ThcsExerciseRecord) => void;
  onToggleKanaMastered: (char: string) => void;
  onToggleKanjiMastered: (char: string) => void;
  onAddThcsStudySeconds: (grade: ThcsGrade, seconds: number) => void;
  onUnlockThcsGrade?: (grade: ThcsGrade, score: number) => void;
}

const GRADE_LABEL_JP: Record<ThcsGrade, string> = {
  6: '小学6年 / 中学準備',
  7: '中学1年',
  8: '中学2年',
  9: '中学3年',
};

interface UnifiedWord {
  id: string;
  source: 'excel' | 'reference';
  japanese: string;
  hiragana: string;
  romaji: string;
  meaningVi: string;
  meaningEn: string;
  exampleJp: string;
  exampleVi: string;
  learned: boolean;
  bookmarked: boolean;
}

interface UnifiedLesson {
  id: string;
  source: 'excel' | 'reference';
  sourceLabel: string;
  lessonNumber: number;
  title: string;
  topic: string;
  words: UnifiedWord[];
}

interface ExerciseQuestion {
  word: UnifiedWord;
  direction: 'jp-to-vi' | 'vi-to-jp';
  prompt: string;
  hint: string;
  options: string[];
  correctDisplay: string;
  acceptedAnswers: string[];
}

function normalizeAnswer(str: string): string {
  return str
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:()（）「」『』]/g, '')
    .replace(/\s+/g, ' ');
}

function chunkIntoLessons(items: VocabItem[], grade: ThcsGrade, deckTitle: string): UnifiedLesson[] {
  const lessons: UnifiedLesson[] = [];
  for (let i = 0; i < items.length; i += 10) {
    const slice = items.slice(i, i + 10);
    const num = Math.floor(i / 10) + 1;
    lessons.push({
      id: `excel_g${grade}_${slice[0]?.deckId ?? 'd'}_l${num}`,
      source: 'excel',
      sourceLabel: `Bộ Excel do Quản trị viên tải lên (${deckTitle})`,
      lessonNumber: num,
      title: `Bài ${num}: ${deckTitle} (${i + 1}–${i + slice.length})`,
      topic: 'Từ vựng Excel Admin',
      words: slice.map((v) => ({
        id: v.id,
        source: 'excel',
        japanese: v.kanji || v.hiragana,
        hiragana: v.hiragana || v.kanji,
        romaji: v.romaji,
        meaningVi: v.meaning,
        meaningEn: '',
        exampleJp: v.note || '',
        exampleVi: '',
        learned: v.isMastered,
        bookmarked: v.isFavorite,
      })),
    });
  }
  return lessons;
}

function mapRefLessons(
  lessons: GradeLesson[],
  learnedIds: string[],
  bookmarkedIds: string[]
): UnifiedLesson[] {
  return lessons.map((l) => ({
    id: l.id,
    source: 'reference',
    sourceLabel: GRADE_REFERENCE_SOURCE_BY_GRADE[l.grade].shortName,
    lessonNumber: l.lessonNumber,
    title: l.title,
    topic: l.topic,
    words: l.words.map((w: GradeLessonWord) => ({
      id: w.id,
      source: 'reference',
      japanese: w.japanese,
      hiragana: w.hiragana,
      romaji: w.romaji,
      meaningVi: w.meaningVi,
      meaningEn: w.meaningEn,
      exampleJp: w.exampleJp,
      exampleVi: w.exampleVi,
      learned: learnedIds.includes(w.id),
      bookmarked: bookmarkedIds.includes(w.id),
    })),
  }));
}

function buildExerciseQuestions(
  pool: UnifiedWord[],
  direction: 'jp-to-vi' | 'vi-to-jp',
  count: number
): ExerciseQuestion[] {
  const unique = pool.filter((w) => w.japanese && w.meaningVi);
  if (unique.length === 0) return [];
  const shuffled = [...unique].sort(() => Math.random() - 0.5).slice(0, Math.min(count, unique.length));
  return shuffled.map((word) => {
    if (direction === 'jp-to-vi') {
      const distractors = unique
        .filter((x) => x.id !== word.id && x.meaningVi !== word.meaningVi)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3)
        .map((x) => x.meaningVi);
      const options = [word.meaningVi, ...distractors].sort(() => Math.random() - 0.5);
      const viBase = word.meaningVi.split(/[\/,;()]/)[0]?.trim() || word.meaningVi;
      return {
        word,
        direction,
        prompt: word.japanese,
        hint: `${word.hiragana}${word.romaji ? ` · ${word.romaji}` : ''}`,
        options,
        correctDisplay: word.meaningVi,
        acceptedAnswers: [word.meaningVi, viBase],
      };
    }
    const distractors = unique
      .filter((x) => x.id !== word.id && x.japanese !== word.japanese)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map((x) => x.japanese);
    const options = [word.japanese, ...distractors].sort(() => Math.random() - 0.5);
    return {
      word,
      direction,
      prompt: word.meaningVi,
      hint: word.meaningEn || 'Gõ Kanji, Hiragana hoặc Romaji đều được chấp nhận',
      options,
      correctDisplay: `${word.japanese}${word.hiragana && word.hiragana !== word.japanese ? ` (${word.hiragana})` : ''}`,
      acceptedAnswers: [word.japanese, word.hiragana, word.romaji].filter(Boolean),
    };
  });
}

function buildPromotionExamQuestions(pool: UnifiedWord[], count: number): ExerciseQuestion[] {
  const unique = pool.filter((w) => w.japanese && w.meaningVi);
  if (unique.length === 0) return [];
  const shuffled = [...unique].sort(() => Math.random() - 0.5).slice(0, Math.min(count, unique.length));
  return shuffled.map((word, idx) => {
    const direction: 'jp-to-vi' | 'vi-to-jp' = idx % 2 === 0 ? 'jp-to-vi' : 'vi-to-jp';
    if (direction === 'jp-to-vi') {
      const distractors = unique
        .filter((x) => x.id !== word.id && x.meaningVi !== word.meaningVi)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3)
        .map((x) => x.meaningVi);
      const options = [word.meaningVi, ...distractors].sort(() => Math.random() - 0.5);
      const viBase = word.meaningVi.split(/[\/,;()]/)[0]?.trim() || word.meaningVi;
      return {
        word,
        direction,
        prompt: word.japanese,
        hint: `${word.hiragana}${word.romaji ? ` · ${word.romaji}` : ''}`,
        options,
        correctDisplay: word.meaningVi,
        acceptedAnswers: [word.meaningVi, viBase],
      };
    }
    const distractors = unique
      .filter((x) => x.id !== word.id && x.japanese !== word.japanese)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map((x) => x.japanese);
    const options = [word.japanese, ...distractors].sort(() => Math.random() - 0.5);
    return {
      word,
      direction,
      prompt: word.meaningVi,
      hint: word.meaningEn || 'Chọn từ tiếng Nhật tương ứng',
      options,
      correctDisplay: `${word.japanese}${word.hiragana && word.hiragana !== word.japanese ? ` (${word.hiragana})` : ''}`,
      acceptedAnswers: [word.japanese, word.hiragana, word.romaji].filter(Boolean),
    };
  });
}

const PROMOTION_PASS_SCORE = 70;
const PROMOTION_QUESTION_COUNT = 10;

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} giây`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return secs > 0 ? `${mins}p ${secs}s` : `${mins} phút`;
}

export function MiddleSchoolView({
  decks,
  vocab,
  grammar,
  platformState,
  isAdmin,
  selectedGrade: controlledGrade,
  onSelectGrade,
  onRefreshPublic,
  onOpenImportForGrade,
  onChangeDeckGrade,
  onToggleMastered,
  onToggleFavorite,
  onToggleThcsWordLearned,
  onToggleThcsWordBookmark,
  onToggleThcsLessonComplete,
  onSaveThcsExercise,
  onToggleKanaMastered,
  onToggleKanjiMastered,
  onAddThcsStudySeconds,
  onUnlockThcsGrade,
}: MiddleSchoolViewProps) {
  const [internalGrade, setInternalGrade] = useState<ThcsGrade>(6);
  const selectedGrade = controlledGrade ?? internalGrade;

  // Sequential grade unlock calculation:
  // - Admin can access all 4 grades.
  // - Learners start with 6..memberGrade unlocked (default memberGrade = 6).
  // - Additional grades unlock strictly in order (6 → 7 → 8 → 9) via "Thi lên lớp".
  const baseGrade: ThcsGrade = platformState.memberGrade ?? 6;
  const maxUnlockedGrade: ThcsGrade = useMemo(() => {
    if (isAdmin) return 9;
    const unlockedSet = new Set<number>(platformState.unlockedThcsGrades ?? []);
    let maxG: ThcsGrade = baseGrade;
    for (const g of THCS_GRADES) {
      if (g <= baseGrade) continue;
      if (unlockedSet.has(g)) {
        maxG = g;
      } else {
        break;
      }
    }
    return maxG;
  }, [isAdmin, baseGrade, platformState.unlockedThcsGrades]);

  const isGradeUnlocked = (g: ThcsGrade) => isAdmin || g <= maxUnlockedGrade;
  const nextLockedGrade: ThcsGrade | null =
    !isAdmin && maxUnlockedGrade < 9 ? ((maxUnlockedGrade + 1) as ThcsGrade) : null;
  const isSelectedUnlocked = isGradeUnlocked(selectedGrade);

  // Promotion exam ("Thi lên lớp") state
  const [examPhase, setExamPhase] = useState<'intro' | 'running' | 'result'>('intro');
  const [examTargetGrade, setExamTargetGrade] = useState<ThcsGrade | null>(null);
  const [examQuestions, setExamQuestions] = useState<ExerciseQuestion[]>([]);
  const [examIdx, setExamIdx] = useState(0);
  const [examPicked, setExamPicked] = useState<string | null>(null);
  const [examFeedback, setExamFeedback] = useState<{ ok: boolean; answer: string } | null>(null);
  const [examCorrect, setExamCorrect] = useState(0);
  const [examWrongItems, setExamWrongItems] = useState<ThcsExerciseWrongItem[]>([]);
  const [examScore, setExamScore] = useState(0);
  const [justPassedGrade, setJustPassedGrade] = useState<ThcsGrade | null>(null);
  const examTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (examTimerRef.current !== null) {
        window.clearTimeout(examTimerRef.current);
      }
    };
  }, []);

  // Main 2 sections: A. Từ vựng | B. Ngữ pháp & Cách viết
  const [mainSection, setMainSection] = useState<'vocab' | 'grammar'>('vocab');
  // Subsections inside Từ vựng: A1. Bài học | A2. Bài tập
  const [vocabSub, setVocabSub] = useState<'lessons' | 'exercises'>('lessons');
  // Lesson source: Admin Excel vs Reference 10-word curriculum
  const [lessonSource, setLessonSource] = useState<'excel' | 'reference'>('excel');
  const [activeLessonId, setActiveLessonId] = useState<string>('');
  const [flashcardMode, setFlashcardMode] = useState(false);
  const [cardIdx, setCardIdx] = useState(0);
  const [showMeaning, setShowMeaning] = useState(false);
  const [updatingDeckId, setUpdatingDeckId] = useState<string | null>(null);

  // Exercise state (A2)
  const [exDirection, setExDirection] = useState<'jp-to-vi' | 'vi-to-jp'>('jp-to-vi');
  const [exMode, setExMode] = useState<'mcq' | 'fill'>('mcq');
  const [exRunning, setExRunning] = useState(false);
  const [exFinished, setExFinished] = useState(false);
  const [exQuestions, setExQuestions] = useState<ExerciseQuestion[]>([]);
  const [exIdx, setExIdx] = useState(0);
  const [exInput, setExInput] = useState('');
  const [exPicked, setExPicked] = useState<string | null>(null);
  const [exFeedback, setExFeedback] = useState<{ ok: boolean; answer: string } | null>(null);
  const [exCorrect, setExCorrect] = useState(0);
  const [exWrongItems, setExWrongItems] = useState<ThcsExerciseWrongItem[]>([]);
  const [exTimeLeft, setExTimeLeft] = useState(0);
  const [exStartedAt, setExStartedAt] = useState(0);

  // Track real study time while user is actively viewing an unlocked grade
  useEffect(() => {
    if (!isSelectedUnlocked) return;
    const interval = window.setInterval(() => {
      onAddThcsStudySeconds(selectedGrade, 15);
    }, 15000);
    return () => window.clearInterval(interval);
  }, [selectedGrade, isSelectedUnlocked, onAddThcsStudySeconds]);

  const decksByGrade = useMemo(() => {
    const map: Record<ThcsGrade, VocabDeck[]> = { 6: [], 7: [], 8: [], 9: [] };
    for (const d of decks) map[getDeckGrade(d)].push(d);
    return map;
  }, [decks]);

  const gradeDecks = decksByGrade[selectedGrade];

  const excelLessonsForGrade = useMemo(() => {
    const list: UnifiedLesson[] = [];
    for (const d of gradeDecks) {
      const items = vocab.filter((v) => v.deckId === d.id);
      if (items.length > 0) {
        list.push(...chunkIntoLessons(items, selectedGrade, d.title));
      }
    }
    return list;
  }, [gradeDecks, vocab, selectedGrade]);

  const refLessonsForGrade = useMemo(
    () =>
      mapRefLessons(
        getReferenceLessonsByGrade(selectedGrade),
        platformState.thcsLearnedWords,
        platformState.thcsBookmarkedWords
      ),
    [selectedGrade, platformState.thcsLearnedWords, platformState.thcsBookmarkedWords]
  );

  // Automatically select Reference if this grade has no Excel vocab uploaded yet
  const effectiveSource: 'excel' | 'reference' =
    lessonSource === 'excel' && excelLessonsForGrade.length === 0 ? 'reference' : lessonSource;

  const activeLessonList = effectiveSource === 'excel' ? excelLessonsForGrade : refLessonsForGrade;

  const activeLesson = useMemo(() => {
    return activeLessonList.find((l) => l.id === activeLessonId) ?? activeLessonList[0] ?? null;
  }, [activeLessonList, activeLessonId]);

  const gradeGrammar = useMemo(() => {
    const ids = new Set(gradeDecks.map((d) => d.id));
    return grammar.filter((g) => ids.has(g.deckId));
  }, [gradeDecks, grammar]);

  // All words available for Grade exercises
  const gradeWordPool = useMemo(() => {
    const excelWords = excelLessonsForGrade.flatMap((l) => l.words);
    const refWords = refLessonsForGrade.flatMap((l) => l.words);
    return [...excelWords, ...refWords];
  }, [excelLessonsForGrade, refLessonsForGrade]);

  // Per-grade progress analytics
  const gradeProgressMap = useMemo(() => {
    const map: Record<
      ThcsGrade,
      {
        deckCount: number;
        totalLessons: number;
        completedLessons: number;
        totalWords: number;
        learnedWords: number;
        accuracyPct: number;
        exerciseCount: number;
        studySeconds: number;
        completionPct: number;
      }
    > = {
      6: { deckCount: 0, totalLessons: 0, completedLessons: 0, totalWords: 0, learnedWords: 0, accuracyPct: 0, exerciseCount: 0, studySeconds: 0, completionPct: 0 },
      7: { deckCount: 0, totalLessons: 0, completedLessons: 0, totalWords: 0, learnedWords: 0, accuracyPct: 0, exerciseCount: 0, studySeconds: 0, completionPct: 0 },
      8: { deckCount: 0, totalLessons: 0, completedLessons: 0, totalWords: 0, learnedWords: 0, accuracyPct: 0, exerciseCount: 0, studySeconds: 0, completionPct: 0 },
      9: { deckCount: 0, totalLessons: 0, completedLessons: 0, totalWords: 0, learnedWords: 0, accuracyPct: 0, exerciseCount: 0, studySeconds: 0, completionPct: 0 },
    };

    for (const g of THCS_GRADES) {
      const gDecks = decksByGrade[g];
      const refL = getReferenceLessonsByGrade(g);
      const gExcelIds = new Set(gDecks.map((d) => d.id));
      const gExcelVocab = vocab.filter((v) => gExcelIds.has(v.deckId));
      const excelLessonCount = gDecks.reduce((sum, d) => {
        const cnt = vocab.filter((v) => v.deckId === d.id).length;
        return sum + Math.ceil(cnt / 10);
      }, 0);

      const refWordIds = refL.flatMap((l) => l.words.map((w) => w.id));
      const learnedRef = refWordIds.filter((id) => platformState.thcsLearnedWords.includes(id)).length;
      const learnedExcel = gExcelVocab.filter((v) => v.isMastered).length;
      const totalWords = refWordIds.length + gExcelVocab.length;
      const learnedWords = learnedRef + learnedExcel;

      const totalLessons = refL.length + excelLessonCount;
      const refCompleted = refL.filter((l) => platformState.completedThcsLessons.includes(l.id)).length;
      const excelCompleted = platformState.completedThcsLessons.filter((id) =>
        id.startsWith(`excel_g${g}_`)
      ).length;
      const completedLessons = Math.min(totalLessons, refCompleted + excelCompleted);

      const gExercises = platformState.thcsExerciseHistory.filter((r) => r.grade === g);
      const totalQ = gExercises.reduce((sum, r) => sum + r.totalQuestions, 0);
      const correctQ = gExercises.reduce((sum, r) => sum + r.correctCount, 0);
      const accuracyPct = totalQ > 0 ? Math.round((correctQ / totalQ) * 100) : 0;

      const wordPct = totalWords > 0 ? learnedWords / totalWords : 0;
      const lessonPct = totalLessons > 0 ? completedLessons / totalLessons : 0;
      const completionPct = Math.round(((wordPct + lessonPct) / 2) * 100);

      map[g] = {
        deckCount: gDecks.length,
        totalLessons,
        completedLessons,
        totalWords,
        learnedWords,
        accuracyPct,
        exerciseCount: gExercises.length,
        studySeconds: platformState.thcsStudySecondsByGrade?.[g] ?? 0,
        completionPct,
      };
    }
    return map;
  }, [decksByGrade, vocab, platformState]);

  const activeProg = gradeProgressMap[selectedGrade];
  const gradeHistory = useMemo(
    () => platformState.thcsExerciseHistory.filter((r) => r.grade === selectedGrade).slice(0, 10),
    [platformState.thcsExerciseHistory, selectedGrade]
  );

  const chartData = useMemo(
    () => [
      { label: 'Từ đã thuộc', value: activeProg.learnedWords },
      { label: 'Chưa thuộc', value: Math.max(0, activeProg.totalWords - activeProg.learnedWords) },
      { label: 'Bài xong', value: activeProg.completedLessons },
      { label: 'Chính xác %', value: activeProg.accuracyPct },
    ],
    [activeProg]
  );

  // Exercise timer
  useEffect(() => {
    if (!exRunning || exFinished) return;
    if (exTimeLeft <= 0) {
      finishExercise(exCorrect, exWrongItems);
      return;
    }
    const t = window.setTimeout(() => setExTimeLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exRunning, exFinished, exTimeLeft]);

  const clearExamTimer = () => {
    if (examTimerRef.current !== null) {
      window.clearTimeout(examTimerRef.current);
      examTimerRef.current = null;
    }
  };

  const resetPromotionExam = () => {
    clearExamTimer();
    setExamPhase('intro');
    setExamTargetGrade(null);
    setExamQuestions([]);
    setExamIdx(0);
    setExamPicked(null);
    setExamFeedback(null);
    setExamCorrect(0);
    setExamWrongItems([]);
    setExamScore(0);
    setJustPassedGrade(null);
  };

  const buildPromotionPool = (targetGrade: ThcsGrade): UnifiedWord[] => {
    const prevGrade = Math.max(6, targetGrade - 1) as ThcsGrade;
    const collectForGrade = (g: ThcsGrade): UnifiedWord[] => {
      const excelItems: UnifiedWord[] = [];
      for (const d of decksByGrade[g]) {
        const items = vocab.filter((v) => v.deckId === d.id);
        if (items.length > 0) {
          excelItems.push(...chunkIntoLessons(items, g, d.title).flatMap((l) => l.words));
        }
      }
      const refItems = mapRefLessons(
        getReferenceLessonsByGrade(g),
        platformState.thcsLearnedWords,
        platformState.thcsBookmarkedWords
      ).flatMap((l) => l.words);
      return [...excelItems, ...refItems];
    };

    const dedupe = (items: UnifiedWord[]) => {
      const seen = new Set<string>();
      const out: UnifiedWord[] = [];
      for (const w of items) {
        const key = `${w.japanese.trim().toLowerCase()}|${w.meaningVi.trim().toLowerCase()}`;
        if (!w.japanese || !w.meaningVi || seen.has(key)) continue;
        seen.add(key);
        out.push(w);
      }
      return out;
    };

    let pool = dedupe(collectForGrade(prevGrade));
    if (pool.length < PROMOTION_QUESTION_COUNT) {
      const fallback: UnifiedWord[] = [...pool];
      for (const g of THCS_GRADES) {
        if (g < prevGrade) fallback.push(...collectForGrade(g));
      }
      pool = dedupe(fallback);
    }
    return pool;
  };

  const promotionPoolForSelected = useMemo(() => {
    if (isSelectedUnlocked || selectedGrade <= 6) return [];
    return buildPromotionPool(selectedGrade);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedGrade, isSelectedUnlocked, decksByGrade, vocab, platformState.thcsLearnedWords, platformState.thcsBookmarkedWords]);

  const startPromotionExam = (targetGrade: ThcsGrade) => {
    clearExamTimer();
    const pool = buildPromotionPool(targetGrade);
    const qs = buildPromotionExamQuestions(pool, PROMOTION_QUESTION_COUNT);
    if (qs.length === 0) return;
    setExamTargetGrade(targetGrade);
    setExamQuestions(qs);
    setExamIdx(0);
    setExamPicked(null);
    setExamFeedback(null);
    setExamCorrect(0);
    setExamWrongItems([]);
    setExamScore(0);
    setJustPassedGrade(null);
    setExamPhase('running');
  };

  const handleAnswerPromotion = (option: string) => {
    if (examFeedback || examPhase !== 'running') return;
    const q = examQuestions[examIdx];
    const targetVal = q.direction === 'jp-to-vi' ? q.word.meaningVi : q.word.japanese;
    const isOk = option === targetVal;
    const nextCorrect = isOk ? examCorrect + 1 : examCorrect;
    const nextWrong = isOk
      ? examWrongItems
      : [
          ...examWrongItems,
          {
            question: q.prompt,
            userAnswer: option,
            correctAnswer: q.correctDisplay,
            reading: q.word.hiragana,
          },
        ];

    setExamPicked(option);
    setExamCorrect(nextCorrect);
    setExamWrongItems(nextWrong);
    setExamFeedback({ ok: isOk, answer: q.correctDisplay });

    clearExamTimer();
    examTimerRef.current = window.setTimeout(() => {
      examTimerRef.current = null;
      if (examIdx + 1 >= examQuestions.length) {
        const finalScore = Math.round((nextCorrect / Math.max(1, examQuestions.length)) * 100);
        setExamScore(finalScore);
        setExamPhase('result');
        const target = examTargetGrade ?? selectedGrade;
        if (finalScore >= PROMOTION_PASS_SCORE) {
          setJustPassedGrade(target);
          onUnlockThcsGrade?.(target, finalScore);
        }
      } else {
        setExamIdx((i) => i + 1);
        setExamPicked(null);
        setExamFeedback(null);
      }
    }, 850);
  };

  const handleSelectGrade = (grade: ThcsGrade) => {
    if (onSelectGrade) onSelectGrade(grade);
    else setInternalGrade(grade);
    setActiveLessonId('');
    setFlashcardMode(false);
    setCardIdx(0);
    setShowMeaning(false);
    setExRunning(false);
    setExFinished(false);
    resetPromotionExam();
  };

  const handleToggleWordLearned = (word: UnifiedWord) => {
    if (word.source === 'excel') onToggleMastered(word.id);
    else onToggleThcsWordLearned(word.id);
  };

  const handleToggleWordBookmark = (word: UnifiedWord) => {
    if (word.source === 'excel') onToggleFavorite(word.id);
    else onToggleThcsWordBookmark(word.id);
  };

  const handleDeckGradeChange = async (deckId: string, nextGrade: ThcsGrade) => {
    setUpdatingDeckId(deckId);
    try {
      await onChangeDeckGrade(deckId, nextGrade);
    } finally {
      setUpdatingDeckId(null);
    }
  };

  const startExercise = () => {
    const qs = buildExerciseQuestions(gradeWordPool, exDirection, 10);
    if (qs.length === 0) return;
    setExQuestions(qs);
    setExIdx(0);
    setExInput('');
    setExPicked(null);
    setExFeedback(null);
    setExCorrect(0);
    setExWrongItems([]);
    setExTimeLeft(qs.length * 20);
    setExStartedAt(Date.now());
    setExFinished(false);
    setExRunning(true);
  };

  const finishExercise = (finalCorrect: number, wrongList: ThcsExerciseWrongItem[]) => {
    if (exFinished) return;
    setExFinished(true);
    setExRunning(false);
    const total = exQuestions.length;
    const score = Math.round((finalCorrect / Math.max(1, total)) * 100);
    const durationSeconds = Math.max(1, Math.round((Date.now() - exStartedAt) / 1000));
    onSaveThcsExercise({
      id: `thcs_ex_${Date.now().toString(36)}`,
      grade: selectedGrade,
      direction: exDirection,
      mode: exMode,
      score,
      correctCount: finalCorrect,
      totalQuestions: total,
      durationSeconds,
      wrongItems: wrongList,
      createdAt: Date.now(),
    });
  };

  const advanceQuestion = (isOk: boolean, userAns: string) => {
    const q = exQuestions[exIdx];
    const nextCorrect = isOk ? exCorrect + 1 : exCorrect;
    const nextWrong = isOk
      ? exWrongItems
      : [
          ...exWrongItems,
          {
            question: q.prompt,
            userAnswer: userAns || '(Bỏ trống)',
            correctAnswer: q.correctDisplay,
            reading: q.word.hiragana,
          },
        ];

    setExCorrect(nextCorrect);
    setExWrongItems(nextWrong);
    setExFeedback({ ok: isOk, answer: q.correctDisplay });

    window.setTimeout(() => {
      if (exIdx + 1 >= exQuestions.length) {
        finishExercise(nextCorrect, nextWrong);
      } else {
        setExIdx((i) => i + 1);
        setExInput('');
        setExPicked(null);
        setExFeedback(null);
      }
    }, 850);
  };

  const handleSubmitFill = (e: React.FormEvent) => {
    e.preventDefault();
    if (exFeedback) return;
    const q = exQuestions[exIdx];
    const normUser = normalizeAnswer(exInput);
    const isOk =
      normUser.length > 0 &&
      q.acceptedAnswers.some((ans) => normalizeAnswer(ans) === normUser);
    advanceQuestion(isOk, exInput.trim());
  };

  const currentCard = activeLesson?.words[cardIdx] ?? null;

  return (
    <div className="space-y-6">
      {/* Header & Grade Switcher */}
      <section className="rounded-2xl border theme-surface p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2.5">
              <GraduationCap className="w-6 h-6 text-[var(--accent)]" />
              <span>THCS Bình Thắng · Chương trình Lớp 6–9</span>
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Chọn khối lớp để mở giao diện học riêng gồm Từ vựng (bài 10 từ &amp; bài tập 2 chiều), Ngữ pháp và luyện viết Hiragana / Katakana / Kanji.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRefreshPublic}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] hover:bg-[var(--accent-soft)] text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Làm mới online
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onOpenImportForGrade(selectedGrade)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                Tải Excel lên Lớp {selectedGrade}
              </button>
            )}
          </div>
        </div>

        {/* 4 Grade Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {THCS_GRADES.map((grade) => {
            const p = gradeProgressMap[grade];
            const isActive = grade === selectedGrade;
            const unlocked = isGradeUnlocked(grade);
            const isNextExam = !unlocked && grade === nextLockedGrade;
            return (
              <button
                key={grade}
                type="button"
                onClick={() => handleSelectGrade(grade)}
                className={`text-left p-4 rounded-xl border transition-all cursor-pointer space-y-2 ${
                  isActive
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-xs'
                    : unlocked
                    ? 'border-[var(--border-subtle)] bg-[var(--surface-muted)]/55 hover:border-[var(--accent)]/50'
                    : 'border-dashed border-[var(--border-subtle)] bg-[var(--surface-muted)]/30 opacity-85 hover:opacity-100 hover:border-[var(--accent)]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-lg font-bold inline-flex items-center gap-1.5 ${
                      isActive ? 'text-[var(--accent)]' : unlocked ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {!unlocked && <Lock className="w-4 h-4 shrink-0" />}
                    Lớp {grade}
                  </span>
                  {unlocked ? (
                    <span className="text-[11px] font-jp text-[var(--text-secondary)]">
                      {GRADE_LABEL_JP[grade]}
                    </span>
                  ) : (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${
                        isNextExam
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'bg-[var(--surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)]'
                      }`}
                    >
                      {isNextExam ? 'Thi lên lớp' : 'Đã khóa'}
                    </span>
                  )}
                </div>
                {unlocked ? (
                  <>
                    <div className="text-xs text-[var(--text-secondary)] tabular-nums">
                      {p.deckCount} bộ Excel · {p.learnedWords}/{p.totalWords} từ đã học
                    </div>
                    <div className="space-y-1">
                      <div className="h-1.5 rounded-full bg-[var(--surface)] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${p.completionPct}%`, backgroundColor: 'var(--accent)' }}
                        />
                      </div>
                      <div className="text-[11px] font-mono-num text-[var(--text-secondary)]">
                        Hoàn thành {p.completionPct}%
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="space-y-1 pt-0.5">
                    <div className="text-xs text-[var(--text-secondary)]">
                      {isNextExam
                        ? `Đạt ≥ ${PROMOTION_PASS_SCORE}% bài thi Lớp ${grade - 1} để mở`
                        : `Cần mở khóa Lớp ${grade - 1} trước`}
                    </div>
                    <div className="text-[11px] font-semibold text-[var(--accent)]">
                      {isNextExam ? 'Bấm để thi lên lớp →' : 'Khóa theo thứ tự 6→7→8→9'}
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Locked Grade / Sequential Promotion Exam Panel */}
      {(!isSelectedUnlocked || (justPassedGrade === selectedGrade && examPhase === 'result')) ? (
        <section className="rounded-2xl border theme-surface p-6 sm:p-8 space-y-6">
          {/* Sequential Roadmap Strip */}
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            {THCS_GRADES.map((g, i) => {
              const unlocked = isGradeUnlocked(g);
              const isNext = g === nextLockedGrade;
              const isPassedNow = g === justPassedGrade;
              return (
                <div key={g} className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectGrade(g)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border font-semibold cursor-pointer transition-colors ${
                      unlocked || isPassedNow
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : isNext
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {unlocked || isPassedNow ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Lock className="w-3.5 h-3.5" />
                    )}
                    Lớp {g}
                  </button>
                  {i < THCS_GRADES.length - 1 && (
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  )}
                </div>
              );
            })}
          </div>

          {/* Case 1: Far-locked grade (must unlock earlier grade first) */}
          {!isSelectedUnlocked && nextLockedGrade !== null && selectedGrade > nextLockedGrade && (
            <div className="max-w-lg mx-auto text-center space-y-4 py-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)]">
                <Lock className="w-7 h-7" />
              </div>
              <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
                Lớp {selectedGrade} đang khóa
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Hệ thống mở khóa theo đúng thứ tự từ thấp lên cao. Để vào học <strong className="text-[var(--text-primary)]">Lớp {selectedGrade}</strong>, bạn cần vượt qua bài thi lên <strong className="text-[var(--text-primary)]">Lớp {selectedGrade - 1}</strong> trước.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleSelectGrade(nextLockedGrade)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-sm font-semibold cursor-pointer transition-colors"
                >
                  <Award className="w-4 h-4" />
                  Làm bài thi lên Lớp {nextLockedGrade}
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectGrade(maxUnlockedGrade)}
                  className="px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm font-semibold text-[var(--text-primary)] cursor-pointer hover:border-[var(--accent)]/50 transition-colors"
                >
                  Quay về Lớp {maxUnlockedGrade}
                </button>
              </div>
            </div>
          )}

          {/* Case 2: Next sequential grade — Intro */}
          {!isSelectedUnlocked && selectedGrade === nextLockedGrade && examPhase === 'intro' && (
            <div className="max-w-xl mx-auto text-center space-y-5 py-2">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent)]/30 flex items-center justify-center text-[var(--accent)]">
                <Award className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h3 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                  Thi lên Lớp {selectedGrade}
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  Hoàn thành bài kiểm tra tổng hợp kiến thức <strong className="text-[var(--text-primary)]">Lớp {selectedGrade - 1}</strong> để mở khóa toàn bộ bài học, bài tập và ngữ pháp <strong className="text-[var(--text-primary)]">Lớp {selectedGrade}</strong>.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-secondary)]">Số câu hỏi</div>
                  <div className="text-base font-bold text-[var(--text-primary)] mt-0.5 tabular-nums">
                    {Math.min(PROMOTION_QUESTION_COUNT, promotionPoolForSelected.length)} câu
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-secondary)]">Điều kiện đạt</div>
                  <div className="text-base font-bold text-[var(--accent)] mt-0.5 tabular-nums">
                    ≥ {PROMOTION_PASS_SCORE}%
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-secondary)]">Thưởng vượt cấp</div>
                  <div className="text-base font-bold text-[var(--text-primary)] mt-0.5">
                    +50 XP · +20 Xu
                  </div>
                </div>
              </div>

              <div className="text-xs text-[var(--text-secondary)]">
                Dạng đề: Trắc nghiệm kết hợp <strong>Nhật → Việt</strong> và <strong>Việt → Nhật</strong> từ {promotionPoolForSelected.length} từ vựng Lớp {selectedGrade - 1} (bộ Excel + giáo trình chuẩn).
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => startPromotionExam(selectedGrade)}
                  disabled={promotionPoolForSelected.length === 0}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-sm font-bold cursor-pointer transition-colors disabled:opacity-50"
                >
                  <Play className="w-4 h-4" />
                  Bắt đầu thi lên Lớp {selectedGrade}
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectGrade((selectedGrade - 1) as ThcsGrade)}
                  className="px-4 py-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm font-semibold text-[var(--text-primary)] cursor-pointer hover:border-[var(--accent)]/50 transition-colors"
                >
                  Ôn lại Lớp {selectedGrade - 1}
                </button>
              </div>
            </div>
          )}

          {/* Case 3: Promotion Exam — Running */}
          {examPhase === 'running' && examQuestions[examIdx] && (() => {
            const q = examQuestions[examIdx];
            const progressPct = Math.round(((examIdx + (examFeedback ? 1 : 0)) / Math.max(1, examQuestions.length)) * 100);
            const targetVal = q.direction === 'jp-to-vi' ? q.word.meaningVi : q.word.japanese;
            return (
              <div className="max-w-2xl mx-auto space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="inline-flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                    <span className="px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                      Thi lên Lớp {examTargetGrade ?? selectedGrade}
                    </span>
                    <span className="text-[var(--text-secondary)] tabular-nums">
                      Câu {examIdx + 1} / {examQuestions.length}
                    </span>
                    <span className="text-[var(--text-secondary)]">
                      · {q.direction === 'jp-to-vi' ? 'Nhật → Việt' : 'Việt → Nhật'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={resetPromotionExam}
                    className="px-3 py-1 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    Hủy bài thi
                  </button>
                </div>

                <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${progressPct}%`, backgroundColor: 'var(--accent)' }}
                  />
                </div>

                <div className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/55 text-center space-y-2">
                  <div className="text-xs font-medium text-[var(--text-secondary)]">
                    {q.direction === 'jp-to-vi' ? 'Chọn nghĩa tiếng Việt đúng:' : 'Chọn từ tiếng Nhật tương ứng:'}
                  </div>
                  <div
                    className={`font-bold text-[var(--text-primary)] ${
                      q.direction === 'jp-to-vi' ? 'text-3xl sm:text-4xl font-jp' : 'text-xl sm:text-2xl'
                    }`}
                  >
                    {q.prompt}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] font-jp">{q.hint}</div>
                  {(q.direction === 'jp-to-vi' || examFeedback) && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => speakJapanese(q.word.hiragana || q.word.japanese)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] hover:border-[var(--accent)] text-xs font-semibold text-[var(--accent)] cursor-pointer transition-colors"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        Nghe phát âm
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {q.options.map((opt) => {
                    const isPicked = examPicked === opt;
                    const isCorrectOpt = opt === targetVal;
                    let cls =
                      'border-[var(--border-subtle)] bg-[var(--surface)] hover:border-[var(--accent)] text-[var(--text-primary)]';
                    if (examFeedback) {
                      if (isCorrectOpt) {
                        cls = 'border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200';
                      } else if (isPicked) {
                        cls = 'border-rose-500 bg-rose-500/15 text-rose-800 dark:text-rose-200';
                      } else {
                        cls = 'border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 text-[var(--text-secondary)] opacity-70';
                      }
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={Boolean(examFeedback)}
                        onClick={() => handleAnswerPromotion(opt)}
                        className={`p-4 rounded-xl border text-left font-semibold transition-all cursor-pointer disabled:cursor-default ${
                          q.direction === 'vi-to-jp' ? 'font-jp text-lg' : 'text-sm'
                        } ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {examFeedback && (
                  <div
                    className={`text-center text-sm font-semibold ${
                      examFeedback.ok
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {examFeedback.ok
                      ? 'Chính xác!'
                      : `Chưa đúng. Đáp án đúng là: ${examFeedback.answer}`}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Case 4: Promotion Exam — Result */}
          {examPhase === 'result' && (() => {
            const passed = examScore >= PROMOTION_PASS_SCORE;
            const targetG = examTargetGrade ?? selectedGrade;
            return (
              <div className="max-w-2xl mx-auto space-y-5">
                <div className="text-center space-y-3 py-2">
                  <div
                    className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center border ${
                      passed
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-300'
                        : 'bg-rose-500/15 border-rose-500/40 text-rose-600 dark:text-rose-300'
                    }`}
                  >
                    {passed ? <Unlock className="w-8 h-8" /> : <XCircle className="w-8 h-8" />}
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                      {passed
                        ? `Đậu bài thi! Đã mở khóa Lớp ${targetG}`
                        : `Chưa đạt yêu cầu lên Lớp ${targetG}`}
                    </h3>
                    <div className="text-3xl font-mono-num font-bold text-[var(--accent)]">
                      {examScore}%
                    </div>
                    <p className="text-sm text-[var(--text-secondary)]">
                      Đúng {examCorrect}/{examQuestions.length} câu · Yêu cầu tối thiểu {PROMOTION_PASS_SCORE}%
                      {passed ? ' · Đã cộng +50 XP và +20 Xu (đồng bộ tự động lên tài khoản).' : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    {passed ? (
                      <>
                        <button
                          type="button"
                          onClick={resetPromotionExam}
                          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-sm font-bold cursor-pointer transition-colors"
                        >
                          <GraduationCap className="w-4 h-4" />
                          Vào học Lớp {targetG}
                        </button>
                        {targetG < 9 && (
                          <button
                            type="button"
                            onClick={() => handleSelectGrade((targetG + 1) as ThcsGrade)}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm font-semibold text-[var(--text-primary)] cursor-pointer hover:border-[var(--accent)]/50 transition-colors"
                          >
                            Thi tiếp Lớp {targetG + 1}
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => startPromotionExam(targetG)}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-sm font-bold cursor-pointer transition-colors"
                        >
                          <RotateCcw className="w-4 h-4" />
                          Thi lại
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectGrade(Math.max(6, targetG - 1) as ThcsGrade)}
                          className="px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm font-semibold text-[var(--text-primary)] cursor-pointer hover:border-[var(--accent)]/50 transition-colors"
                        >
                          Quay về ôn Lớp {Math.max(6, targetG - 1)}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {examWrongItems.length > 0 && (
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/50 p-4 space-y-2.5">
                    <div className="text-xs font-bold text-[var(--text-primary)]">
                      Xem lại câu trả lời sai ({examWrongItems.length} câu)
                    </div>
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {examWrongItems.map((item, idx) => (
                        <div
                          key={`${item.question}_${idx}`}
                          className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="space-y-0.5">
                            <div className="font-bold text-[var(--text-primary)] font-jp">
                              {item.question}
                            </div>
                            <div className="text-rose-600 dark:text-rose-400">
                              Bạn chọn: {item.userAnswer}
                            </div>
                            <div className="text-emerald-700 dark:text-emerald-300 font-semibold">
                              Đáp án đúng: {item.correctAnswer}
                            </div>
                          </div>
                          {item.reading && (
                            <button
                              type="button"
                              onClick={() => speakJapanese(item.reading || item.question)}
                              className="p-2 rounded-lg border border-[var(--border-subtle)] hover:border-[var(--accent)] text-[var(--accent)] cursor-pointer"
                              aria-label="Nghe phát âm"
                            >
                              <Volume2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      ) : (
        <>
      {/* Per-Grade Progress Analytics */}
      <section className="rounded-2xl border theme-surface p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
              Tiến độ học tập · Lớp {selectedGrade}
            </h3>
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono-num font-bold text-[var(--accent)]">
                Tổng hoàn thành: {activeProg.completionPct}%
              </span>
              {nextLockedGrade !== null && selectedGrade === maxUnlockedGrade && (
                <button
                  type="button"
                  onClick={() => handleSelectGrade(nextLockedGrade)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] hover:bg-[var(--accent)] hover:text-[var(--accent-text)] text-[var(--accent)] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Award className="w-3.5 h-3.5" />
                  Thi lên Lớp {nextLockedGrade}
                </button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
            <div className="p-3 rounded-xl bg-[var(--surface-muted)]">
              <div className="text-[var(--text-secondary)]">Bài học hoàn thành</div>
              <div className="text-lg font-bold text-[var(--text-primary)] mt-0.5">
                {activeProg.completedLessons}/{activeProg.totalLessons}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[var(--surface-muted)]">
              <div className="text-[var(--text-secondary)]">Từ đã thuộc</div>
              <div className="text-lg font-bold text-[var(--accent)] mt-0.5">
                {activeProg.learnedWords}/{activeProg.totalWords}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[var(--surface-muted)]">
              <div className="text-[var(--text-secondary)]">Tỷ lệ trả lời đúng</div>
              <div className="text-lg font-bold text-[var(--text-primary)] mt-0.5">
                {activeProg.exerciseCount > 0 ? `${activeProg.accuracyPct}%` : '—'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[var(--surface-muted)]">
              <div className="text-[var(--text-secondary)]">Thời gian học</div>
              <div className="text-lg font-bold text-[var(--text-primary)] mt-0.5">
                {formatDuration(activeProg.studySeconds)}
              </div>
            </div>
          </div>
        </div>
        <div className="lg:col-span-5 h-36">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#7a7274' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#7a7274' }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  borderRadius: '10px',
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--surface)',
                  color: 'var(--text-primary)',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="value" fill="var(--accent)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Main 2-Section Switcher: A. TỪ VỰNG | B. NGỮ PHÁP & CÁCH VIẾT */}
      <section className="rounded-2xl border theme-surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--surface-muted)]/35">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMainSection('vocab')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                mainSection === 'vocab'
                  ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                  : 'bg-[var(--surface)] border border-[var(--border-subtle)] text-[var(--text-primary)]'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              A. Từ vựng Lớp {selectedGrade}
            </button>
            <button
              type="button"
              onClick={() => setMainSection('grammar')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                mainSection === 'grammar'
                  ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                  : 'bg-[var(--surface)] border border-[var(--border-subtle)] text-[var(--text-primary)]'
              }`}
            >
              <PenTool className="w-4 h-4" />
              B. Ngữ pháp &amp; Cách viết
            </button>
          </div>

          {mainSection === 'vocab' && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)] text-xs">
              <button
                type="button"
                onClick={() => setVocabSub('lessons')}
                className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer whitespace-nowrap ${
                  vocabSub === 'lessons'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                A1. Bài học (10 từ/bài)
              </button>
              <button
                type="button"
                onClick={() => setVocabSub('exercises')}
                className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer whitespace-nowrap ${
                  vocabSub === 'exercises'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                A2. Bài tập ({gradeHistory.length})
              </button>
            </div>
          )}
        </div>

        <div className="p-5 sm:p-6">
          {/* ============ SECTION A: TỪ VỰNG ============ */}
          {mainSection === 'vocab' && vocabSub === 'lessons' && (
            <div className="space-y-5">
              {/* Source Switcher: Excel Admin vs Reference */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setLessonSource('excel');
                      setActiveLessonId('');
                      setFlashcardMode(false);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                      effectiveSource === 'excel'
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Bộ Excel Admin ({excelLessonsForGrade.length} bài)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLessonSource('reference');
                      setActiveLessonId('');
                      setFlashcardMode(false);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                      effectiveSource === 'reference'
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    Chương trình tham khảo ({refLessonsForGrade.length} bài · 10 từ/bài)
                  </button>
                </div>

                {activeLesson && (
                  <button
                    type="button"
                    onClick={() => {
                      setFlashcardMode((v) => !v);
                      setCardIdx(0);
                      setShowMeaning(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer whitespace-nowrap"
                  >
                    <Layers className="w-3.5 h-3.5 text-[var(--accent)]" />
                    {flashcardMode ? 'Xem danh sách 10 từ' : 'Học bằng Flashcard'}
                  </button>
                )}
              </div>

              {/* Admin Excel Deck Reassign Bar */}
              {isAdmin && effectiveSource === 'excel' && gradeDecks.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[var(--surface-muted)]/60 border border-[var(--border-subtle)] space-y-2">
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    Quản trị phân lớp bộ Excel (Lớp {selectedGrade})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {gradeDecks.map((d) => (
                      <div
                        key={d.id}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border-subtle)] text-xs"
                      >
                        <span className="font-medium text-[var(--text-primary)] max-w-[180px] truncate">
                          {d.title} {stripDeckGrade(d.description) ? '' : ''}
                        </span>
                        <select
                          value={getDeckGrade(d)}
                          disabled={updatingDeckId === d.id}
                          onChange={(e) =>
                            void handleDeckGradeChange(d.id, Number(e.target.value) as ThcsGrade)
                          }
                          aria-label={`Chuyển lớp cho ${d.title}`}
                          className="px-1.5 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--surface-muted)] font-semibold text-[var(--text-primary)]"
                        >
                          {THCS_GRADES.map((g) => (
                            <option key={g} value={g}>
                              Lớp {g}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {effectiveSource === 'reference' && (() => {
                const srcInfo = GRADE_REFERENCE_SOURCE_BY_GRADE[selectedGrade];
                return (
                  <div className="p-3.5 rounded-xl bg-[var(--surface-muted)]/70 border border-[var(--border-subtle)] space-y-2 text-xs leading-relaxed">
                    <div className="font-semibold text-[var(--text-primary)]">
                      Nguồn chương trình tham khảo · Lớp {selectedGrade}{' '}
                      <span className="text-[var(--accent)]">({srcInfo.level})</span>
                    </div>
                    <ul className="space-y-1 text-[var(--text-secondary)] list-disc pl-4">
                      {srcInfo.parts.map((item) => (
                        <li key={item.part}>
                          <strong className="text-[var(--text-primary)]">{item.part}:</strong>{' '}
                          {item.source}
                        </li>
                      ))}
                    </ul>
                    <p className="text-[11px] text-[var(--text-secondary)] italic">
                      {srcInfo.disclaimer}
                    </p>
                  </div>
                );
              })()}

              {/* Lesson Selector Pills */}
              {activeLessonList.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {activeLessonList.map((lesson) => {
                    const isSelected = activeLesson?.id === lesson.id;
                    const isDone = platformState.completedThcsLessons.includes(lesson.id);
                    const learnedCount = lesson.words.filter((w) => w.learned).length;
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => {
                          setActiveLessonId(lesson.id);
                          setCardIdx(0);
                          setShowMeaning(false);
                        }}
                        className={`text-left px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-muted)]/45 hover:border-[var(--accent)]/40'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                          {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                          <span className="truncate max-w-[230px]">{lesson.title}</span>
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] tabular-nums mt-0.5">
                          {learnedCount}/{lesson.words.length} từ đã thuộc
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Active Lesson Content */}
              {activeLesson && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
                    <div>
                      <h4 className="font-bold text-base text-[var(--text-primary)]">
                        {activeLesson.title}
                      </h4>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {activeLesson.topic} · {activeLesson.words.length} từ vựng · Nguồn:{' '}
                        <span className="font-medium text-[var(--text-primary)]">{activeLesson.sourceLabel}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleThcsLessonComplete(activeLesson.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                        platformState.completedThcsLessons.includes(activeLesson.id)
                          ? 'bg-emerald-600 text-white'
                          : 'border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {platformState.completedThcsLessons.includes(activeLesson.id)
                        ? 'Đã hoàn thành bài học'
                        : 'Đánh dấu hoàn thành bài'}
                    </button>
                  </div>

                  {flashcardMode && currentCard ? (
                    <div className="max-w-xl mx-auto space-y-4 py-2">
                      <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] tabular-nums">
                        <span>Thẻ {cardIdx + 1} / {activeLesson.words.length}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => speakJapanese(currentCard.hiragana || currentCard.japanese)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] font-semibold cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            Nghe
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowMeaning((s) => !s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] text-[var(--text-primary)] cursor-pointer"
                          >
                            {showMeaning ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            {showMeaning ? 'Ẩn nghĩa' : 'Hiện nghĩa'}
                          </button>
                        </div>
                      </div>

                      <div
                        onClick={() => setShowMeaning((s) => !s)}
                        className="min-h-[240px] rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--surface-muted)]/35 p-8 flex flex-col items-center justify-center text-center cursor-pointer select-none transition-all hover:border-[var(--accent)]/60"
                      >
                        <div className="font-jp text-5xl font-bold text-[var(--text-primary)]">
                          {currentCard.japanese}
                        </div>
                        <div className="font-jp text-lg text-[var(--text-secondary)] mt-2">
                          {currentCard.hiragana}
                        </div>
                        {currentCard.romaji && (
                          <div className="font-mono-num text-xs text-[var(--text-secondary)] mt-1">
                            {currentCard.romaji}
                          </div>
                        )}
                        {showMeaning && (
                          <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] w-full space-y-1.5">
                            <div className="text-lg font-bold text-[var(--accent)]">
                              {currentCard.meaningVi}
                            </div>
                            {currentCard.meaningEn && (
                              <div className="text-xs text-[var(--text-secondary)]">
                                EN: {currentCard.meaningEn}
                              </div>
                            )}
                            {currentCard.exampleJp && (
                              <div className="pt-2 text-xs font-jp text-[var(--text-primary)]">
                                {currentCard.exampleJp}
                                {currentCard.exampleVi && (
                                  <div className="text-[var(--text-secondary)] font-sans mt-0.5">
                                    {currentCard.exampleVi}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setCardIdx((i) => (i - 1 + activeLesson.words.length) % activeLesson.words.length);
                            setShowMeaning(false);
                          }}
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          Từ trước
                        </button>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleWordBookmark(currentCard)}
                            className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                              currentCard.bookmarked
                                ? 'border-amber-500/40 bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                            }`}
                          >
                            <Star className={`w-3.5 h-3.5 ${currentCard.bookmarked ? 'fill-current' : ''}`} />
                            Lưu
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleWordLearned(currentCard)}
                            className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                              currentCard.learned
                                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {currentCard.learned ? 'Đã thuộc' : 'Chưa thuộc'}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setCardIdx((i) => (i + 1) % activeLesson.words.length);
                            setShowMeaning(false);
                          }}
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-text)] text-xs font-semibold cursor-pointer"
                        >
                          Từ tiếp theo
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {activeLesson.words.map((word, idx) => (
                        <article
                          key={word.id}
                          className={`p-4 rounded-xl border transition-all space-y-2 ${
                            word.learned
                              ? 'border-emerald-500/35 bg-emerald-500/5'
                              : 'border-[var(--border-subtle)] bg-[var(--surface-muted)]/35'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-baseline gap-2 flex-wrap">
                                <span className="text-[11px] font-mono-num text-[var(--text-secondary)]">
                                  #{idx + 1}
                                </span>
                                <span className="font-jp text-xl font-bold text-[var(--text-primary)]">
                                  {word.japanese}
                                </span>
                                {word.hiragana && word.hiragana !== word.japanese && (
                                  <span className="font-jp text-sm text-[var(--text-secondary)]">
                                    ({word.hiragana})
                                  </span>
                                )}
                              </div>
                              {word.romaji && (
                                <div className="font-mono-num text-[11px] text-[var(--text-secondary)] mt-0.5">
                                  {word.romaji}
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => speakJapanese(word.hiragana || word.japanese)}
                                title="Nghe phát âm"
                                aria-label="Nghe phát âm"
                                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer"
                              >
                                <Volume2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleWordBookmark(word)}
                                title="Đánh dấu yêu thích"
                                aria-label="Đánh dấu yêu thích"
                                className={`p-1.5 rounded-lg cursor-pointer ${
                                  word.bookmarked
                                    ? 'text-amber-500 bg-amber-500/10'
                                    : 'text-[var(--text-secondary)] hover:text-amber-500'
                                }`}
                              >
                                <Star className={`w-4 h-4 ${word.bookmarked ? 'fill-current' : ''}`} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleWordLearned(word)}
                                title={word.learned ? 'Đã thuộc' : 'Đánh dấu đã thuộc'}
                                aria-label={word.learned ? 'Đã thuộc' : 'Đánh dấu đã thuộc'}
                                className={`p-1.5 rounded-lg cursor-pointer ${
                                  word.learned
                                    ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
                                    : 'text-[var(--text-secondary)] hover:text-emerald-600'
                                }`}
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          <div className="text-sm">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {word.meaningVi}
                            </span>
                            {word.meaningEn && (
                              <span className="text-xs text-[var(--text-secondary)] ml-2">
                                · {word.meaningEn}
                              </span>
                            )}
                          </div>

                          {word.exampleJp && (
                            <div className="text-xs bg-[var(--surface)] border border-[var(--border-subtle)]/80 rounded-lg px-3 py-2 space-y-0.5">
                              <div className="font-jp text-[var(--text-primary)]">{word.exampleJp}</div>
                              {word.exampleVi && (
                                <div className="text-[var(--text-secondary)]">{word.exampleVi}</div>
                              )}
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ============ SECTION A2: BÀI TẬP 2 CHIỀU ============ */}
          {mainSection === 'vocab' && vocabSub === 'exercises' && (
            <div className="space-y-6">
              {!exRunning && !exFinished && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/35 space-y-3">
                      <div className="text-xs font-semibold text-[var(--text-secondary)]">
                        Chọn hướng bài tập
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setExDirection('jp-to-vi')}
                          className={`p-3 rounded-xl border text-left cursor-pointer ${
                            exDirection === 'jp-to-vi'
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'border-[var(--border-subtle)] bg-[var(--surface)]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]">
                            <span>Nhật</span>
                            <ArrowRight className="w-3.5 h-3.5 text-[var(--accent)]" />
                            <span>Việt</span>
                          </div>
                          <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                            Xem từ Nhật, chọn/nhập nghĩa Việt
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setExDirection('vi-to-jp')}
                          className={`p-3 rounded-xl border text-left cursor-pointer ${
                            exDirection === 'vi-to-jp'
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'border-[var(--border-subtle)] bg-[var(--surface)]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]">
                            <span>Việt</span>
                            <ArrowLeft className="w-3.5 h-3.5 text-[var(--accent)]" />
                            <span>Nhật</span>
                          </div>
                          <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                            Xem nghĩa Việt, chọn/gõ từ Nhật
                          </div>
                        </button>
                      </div>
                    </div>

                    <div className="p-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/35 space-y-3">
                      <div className="text-xs font-semibold text-[var(--text-secondary)]">
                        Chọn hình thức làm bài
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setExMode('mcq')}
                          className={`p-3 rounded-xl border text-left cursor-pointer ${
                            exMode === 'mcq'
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'border-[var(--border-subtle)] bg-[var(--surface)]'
                          }`}
                        >
                          <div className="text-sm font-bold text-[var(--text-primary)]">Trắc nghiệm</div>
                          <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                            4 đáp án ngẫu nhiên, có bấm giờ
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setExMode('fill')}
                          className={`p-3 rounded-xl border text-left cursor-pointer ${
                            exMode === 'fill'
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'border-[var(--border-subtle)] bg-[var(--surface)]'
                          }`}
                        >
                          <div className="text-sm font-bold text-[var(--text-primary)]">Điền từ</div>
                          <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                            Chấp nhận Kanji, Hiragana, Romaji
                          </div>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[var(--accent-soft)]">
                    <div className="text-xs text-[var(--text-primary)]">
                      Nguồn câu hỏi: <strong>{gradeWordPool.length} từ vựng Lớp {selectedGrade}</strong> (trộn ngẫu nhiên 10 câu · giới hạn thời gian).
                    </div>
                    <button
                      type="button"
                      onClick={startExercise}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-sm font-semibold cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      Bắt đầu làm bài
                    </button>
                  </div>

                  {/* Saved Exercise History */}
                  <div className="space-y-2.5 pt-2">
                    <h4 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                      <History className="w-4 h-4 text-[var(--accent)]" />
                      Lịch sử bài tập Lớp {selectedGrade}
                    </h4>
                    {gradeHistory.length === 0 ? (
                      <p className="text-xs text-[var(--text-secondary)]">
                        Chưa có bài làm nào cho Lớp {selectedGrade}. Hãy nhấn &ldquo;Bắt đầu làm bài&rdquo; để lưu kết quả đầu tiên.
                      </p>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="bg-[var(--surface-muted)]/70 border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                            <tr>
                              <th className="px-3.5 py-2.5 font-semibold">Hướng &amp; Dạng</th>
                              <th className="px-3.5 py-2.5 font-semibold text-right">Điểm</th>
                              <th className="px-3.5 py-2.5 font-semibold text-right">Đúng/Tổng</th>
                              <th className="px-3.5 py-2.5 font-semibold text-right">Thời gian</th>
                              <th className="px-3.5 py-2.5 font-semibold text-right">Ngày làm</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--border-subtle)]">
                            {gradeHistory.map((h) => (
                              <tr key={h.id}>
                                <td className="px-3.5 py-2.5 font-medium text-[var(--text-primary)]">
                                  {h.direction === 'jp-to-vi' ? 'Nhật → Việt' : 'Việt → Nhật'} ·{' '}
                                  {h.mode === 'mcq' ? 'Trắc nghiệm' : 'Điền từ'}
                                </td>
                                <td className="px-3.5 py-2.5 text-right font-mono-num font-bold text-[var(--accent)]">
                                  {h.score}
                                </td>
                                <td className="px-3.5 py-2.5 text-right font-mono-num">
                                  {h.correctCount}/{h.totalQuestions}
                                </td>
                                <td className="px-3.5 py-2.5 text-right font-mono-num text-[var(--text-secondary)]">
                                  {h.durationSeconds}s
                                </td>
                                <td className="px-3.5 py-2.5 text-right text-[var(--text-secondary)]">
                                  {new Date(h.createdAt).toLocaleDateString('vi-VN')}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {exRunning && exQuestions[exIdx] && (
                <div className="max-w-xl mx-auto space-y-5">
                  <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] tabular-nums">
                    <span>
                      Câu {exIdx + 1} / {exQuestions.length} ·{' '}
                      {exDirection === 'jp-to-vi' ? 'Nhật → Việt' : 'Việt → Nhật'}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono-num font-bold text-[var(--accent)]">
                      <Clock className="w-3.5 h-3.5" />
                      {exTimeLeft}s
                    </span>
                  </div>

                  <div className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/35 text-center space-y-2">
                    <div className="font-jp text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
                      {exQuestions[exIdx].prompt}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      {exDirection === 'jp-to-vi' ? exQuestions[exIdx].hint : exQuestions[exIdx].hint}
                    </div>
                    {exDirection === 'jp-to-vi' && (
                      <button
                        type="button"
                        onClick={() => speakJapanese(exQuestions[exIdx].word.hiragana || exQuestions[exIdx].word.japanese)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold cursor-pointer mt-1"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        Nghe phát âm
                      </button>
                    )}
                  </div>

                  {exMode === 'mcq' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {exQuestions[exIdx].options.map((opt) => {
                        const q = exQuestions[exIdx];
                        const isTarget =
                          exDirection === 'jp-to-vi' ? opt === q.word.meaningVi : opt === q.word.japanese;
                        let cls = 'border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--accent)]';
                        if (exFeedback) {
                          if (isTarget) cls = 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold';
                          else if (opt === exPicked) cls = 'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300';
                        }
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={Boolean(exFeedback)}
                            onClick={() => {
                              setExPicked(opt);
                              advanceQuestion(isTarget, opt);
                            }}
                            className={`px-4 py-3 rounded-xl border text-sm font-jp text-left cursor-pointer ${cls}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitFill} className="space-y-3">
                      <input
                        type="text"
                        autoFocus
                        disabled={Boolean(exFeedback)}
                        value={exInput}
                        onChange={(e) => setExInput(e.target.value)}
                        placeholder={
                          exDirection === 'jp-to-vi'
                            ? 'Nhập nghĩa tiếng Việt...'
                            : 'Nhập từ Nhật (Kanji / Hiragana / Romaji)...'
                        }
                        className="w-full px-4 py-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                      />
                      <button
                        type="submit"
                        disabled={Boolean(exFeedback) || !exInput.trim()}
                        className="w-full py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-text)] text-sm font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        Kiểm tra đáp án
                      </button>
                    </form>
                  )}

                  {exFeedback && (
                    <div
                      className={`p-3 rounded-xl text-xs font-semibold text-center ${
                        exFeedback.ok
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {exFeedback.ok
                        ? `Chính xác! Đáp án: ${exFeedback.answer}`
                        : `Chưa đúng. Đáp án đúng là: ${exFeedback.answer}`}
                    </div>
                  )}
                </div>
              )}

              {exFinished && (
                <div className="max-w-xl mx-auto space-y-5 text-center">
                  <div className="font-display text-4xl font-bold text-[var(--accent)] tabular-nums">
                    {Math.round((exCorrect / Math.max(1, exQuestions.length)) * 100)} / 100
                  </div>
                  <p className="text-sm text-[var(--text-secondary)]">
                    Đúng <strong className="text-emerald-600 dark:text-emerald-400">{exCorrect}</strong> · Sai{' '}
                    <strong className="text-rose-600 dark:text-rose-400">{exWrongItems.length}</strong> / {exQuestions.length} câu · Đã lưu vào lịch sử Lớp {selectedGrade}.
                  </p>

                  {exWrongItems.length > 0 && (
                    <div className="text-left rounded-xl border border-[var(--border-subtle)] overflow-hidden">
                      <div className="px-4 py-2.5 bg-[var(--surface-muted)] text-xs font-bold text-[var(--text-primary)]">
                        Xem lại các câu trả lời sai ({exWrongItems.length})
                      </div>
                      <ul className="divide-y divide-[var(--border-subtle)] text-xs">
                        {exWrongItems.map((w, i) => (
                          <li key={i} className="px-4 py-3 space-y-0.5">
                            <div className="font-jp font-bold text-[var(--text-primary)]">{w.question}</div>
                            <div className="text-rose-600 dark:text-rose-400">Bạn trả lời: {w.userAnswer}</div>
                            <div className="text-emerald-600 dark:text-emerald-400">
                              Đáp án đúng: {w.correctAnswer}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={startExercise}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-text)] text-xs font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Làm lại đề mới
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setExFinished(false);
                        setExRunning(false);
                      }}
                      className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                    >
                      Chọn dạng khác
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ============ SECTION B: NGỮ PHÁP & CÁCH VIẾT ============ */}
          {mainSection === 'grammar' && (
            <GrammarWritingPanel
              grade={selectedGrade}
              gradeGrammar={gradeGrammar}
              kanaMastered={platformState.kanaMastered}
              kanjiMastered={platformState.kanjiMastered}
              customKanji={platformState.customKanji}
              onToggleKanaMastered={onToggleKanaMastered}
              onToggleKanjiMastered={onToggleKanjiMastered}
            />
          )}
        </div>
      </section>
        </>
      )}
    </div>
  );
}
