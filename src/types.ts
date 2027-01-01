export type AppTab =
  | 'dashboard'
  | 'learning_map'
  | 'middle_school'
  | 'vocabulary'
  | 'dictionary'
  | 'kanji'
  | 'grammar'
  | 'listening'
  | 'practice'
  | 'arena'
  | 'quiz'
  | 'competitions'
  | 'jlpt'
  | 'tutor'
  | 'analytics'
  | 'culture'
  | 'notebook'
  | 'leaderboard'
  | 'shop'
  | 'achievements'
  | 'profile';

export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export type ThcsGrade = 6 | 7 | 8 | 9;

export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  username: string | null;
  grade?: ThcsGrade | null;
  role: 'student' | 'admin';
  emailVerified: boolean;
  provider?: string;
}

export interface CustomAppearance {
  customBgColor: string | null;
  wallpaperPreset: string | null;
  hasCustomWallpaper: boolean;
  wallpaperOpacity: number;
  wallpaperBlur: number;
}

export type ThemePreset = 'sakura' | 'indigo' | 'matcha' | 'fuji';

export type TutorMode =
  | 'general'
  | 'grammar'
  | 'vocabulary'
  | 'translation'
  | 'conversation'
  | 'jlpt'
  | 'correction';

export type PracticeMode =
  | 'jp-to-vi'
  | 'vi-to-kanji'
  | 'hiragana'
  | 'romaji'
  | 'listening'
  | 'fill-blank'
  | 'matching'
  | 'scramble';

export type DifficultyLevel = 'basic' | 'intermediate' | 'advanced';

export interface VocabDeck {
  id: string;
  title: string;
  description: string;
  sourceFileName: string;
  vocabCount: number;
  grammarCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface VocabItem {
  id: string;
  deckId: string;
  kanji: string;
  hiragana: string;
  romaji: string;
  meaning: string;
  note: string;
  category: string;
  rawIndex: number;
  isMastered: boolean;
  isFavorite: boolean;
  reviewCount: number;
  correctCount: number;
  wrongCount: number;
  lastReviewedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface VocabProgress {
  vocabId: string;
  isMastered: boolean;
  isFavorite: boolean;
  reviewCount: number;
  correctCount: number;
  wrongCount: number;
  lastReviewedAt: number | null;
  updatedAt: number;
}

export interface SrsState {
  vocabId: string;
  intervalDays: number;
  easeFactor: number;
  reps: number;
  lapses: number;
  dueAt: number;
  lastRatedAt: number;
}

export interface MistakeEntry {
  id: string;
  source: 'quiz' | 'jlpt' | 'kanji' | 'practice';
  prompt: string;
  userAnswer: string;
  correctAnswer: string;
  explanation: string;
  createdAt: number;
  resolved: boolean;
}

export interface JlptExamRecord {
  id: string;
  level: JlptLevel;
  section: 'all' | 'vocab' | 'grammar' | 'reading' | 'listening';
  totalQuestions: number;
  correctCount: number;
  score: number;
  durationSeconds: number;
  passed: boolean;
  createdAt: number;
}

export interface StudyScheduleItem {
  id: string;
  day: string;
  timeSlot: string;
  focus: string;
  minutes: number;
  completed: boolean;
}

export interface VocabCollection {
  id: string;
  name: string;
  vocabIds: string[];
  createdAt: number;
}

export type ArenaCategory =
  | 'vocabulary'
  | 'grammar'
  | 'kanji'
  | 'reading'
  | 'listening'
  | 'translation'
  | 'sentence'
  | 'error_detection'
  | 'kana'
  | 'conversation';

export type ArenaDifficulty =
  | 'Beginner'
  | 'Easy'
  | 'Medium'
  | 'Hard'
  | 'Very Hard'
  | 'Olympiad Challenge';

export type ArenaQuestionType = 'mcq' | 'fill_blank' | 'arrange' | 'translation';

export type ArenaVerdict =
  | 'Accepted'
  | 'Partially Correct'
  | 'Wrong Answer'
  | 'Time Limit Exceeded';

export interface ArenaQuestion {
  id: string;
  type: ArenaQuestionType;
  prompt: string;
  passage?: string;
  audioText?: string;
  options?: string[];
  tokens?: string[];
  correctAnswer: string;
  acceptedAnswers?: string[];
  keywords?: string[];
  explanation: string;
}

export interface ArenaProblem {
  id: string;
  title: string;
  description: string;
  jlpt: JlptLevel;
  topic: string;
  category: ArenaCategory;
  difficulty: ArenaDifficulty;
  timeLimitSeconds: number;
  maxScore: number;
  hints: string[];
  explanation: string;
  questions: ArenaQuestion[];
  sourceLabel?: string;
}

export interface ArenaSubmission {
  id: string;
  problemId: string;
  problemTitle: string;
  category: ArenaCategory;
  difficulty: ArenaDifficulty;
  jlpt: JlptLevel;
  verdict: ArenaVerdict;
  score: number;
  maxScore: number;
  correctCount: number;
  totalQuestions: number;
  checkTimeMs: number;
  durationSeconds: number;
  answers: Record<string, string>;
  feedback: string;
  createdAt: number;
}

export type CompetitionMode =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'speed'
  | 'vocab_champ'
  | 'kanji_champ'
  | 'grammar_champ'
  | 'reading_champ'
  | 'listening_champ'
  | 'jlpt_mock';

export interface CompetitionRecord {
  id: string;
  mode: CompetitionMode;
  title: string;
  roundName: string;
  difficulty: DifficultyLevel;
  totalQuestions: number;
  correctCount: number;
  score: number;
  durationSeconds: number;
  coinsEarned: number;
  xpEarned: number;
  createdAt: number;
}

export interface DictionaryEntry {
  id: string;
  word: string;
  reading: string;
  romaji: string;
  meaningVi: string;
  meaningEn: string;
  partOfSpeech: string;
  jlpt: JlptLevel;
  exampleJp: string;
  exampleVi: string;
  synonyms?: string[];
  antonyms?: string[];
  related?: string[];
  source?: 'builtin' | 'excel' | 'kanji';
}

export interface ShopItem {
  id: string;
  type: 'title' | 'frame' | 'theme';
  name: string;
  description: string;
  costCoins: number;
  costGems: number;
  previewValue: string;
}

export interface ThcsExerciseWrongItem {
  question: string;
  userAnswer: string;
  correctAnswer: string;
  reading?: string;
}

export interface ThcsExerciseRecord {
  id: string;
  grade: ThcsGrade;
  direction: 'jp-to-vi' | 'vi-to-jp';
  mode: 'mcq' | 'fill';
  score: number;
  correctCount: number;
  totalQuestions: number;
  durationSeconds: number;
  wrongItems: ThcsExerciseWrongItem[];
  createdAt: number;
}

export interface PlatformLocalState {
  themePreset: ThemePreset;
  targetJlpt: JlptLevel;
  customAvatarUrl: string | null;
  appearance: CustomAppearance;
  musicVolume: number;
  musicLoop: boolean;
  soundMuted: boolean;
  memberGrade: ThcsGrade | null;
  unlockedThcsGrades: ThcsGrade[];
  coins: number;
  gems: number;
  ownedShopItems: string[];
  equippedTitle: string | null;
  equippedFrame: string | null;
  completedMapNodes: string[];
  arenaSubmissions: ArenaSubmission[];
  competitionHistory: CompetitionRecord[];
  dictHistory: string[];
  dictFavorites: string[];
  completedThcsLessons: string[];
  thcsLearnedWords: string[];
  thcsBookmarkedWords: string[];
  thcsExerciseHistory: ThcsExerciseRecord[];
  kanaMastered: string[];
  thcsStudySecondsByGrade: Record<ThcsGrade, number>;
  srsMap: Record<string, SrsState>;
  kanjiMastered: string[];
  kanjiBookmarks: string[];
  grammarBookmarks: string[];
  mistakes: MistakeEntry[];
  jlptHistory: JlptExamRecord[];
  studyMinutesByDate: Record<string, number>;
  dailyRewardDate: string | null;
  schedule: StudyScheduleItem[];
  collections: VocabCollection[];
  completedMissionsByDate: Record<string, string[]>;
  customKanji: KanjiEntry[];
  customJlptQuestions: JlptQuestion[];
}

export interface KanjiEntry {
  char: string;
  jlpt: JlptLevel;
  hanViet: string;
  meaningVi: string;
  meaningEn: string;
  onyomi: string[];
  kunyomi: string[];
  strokeCount: number;
  radical: string;
  radicalMeaning: string;
  similar: string[];
  examples: Array<{ word: string; reading: string; meaning: string }>;
  sentence?: { jp: string; reading: string; vi: string };
}

export interface GrammarLesson {
  id: string;
  jlpt: JlptLevel;
  pattern: string;
  titleVi: string;
  titleEn: string;
  formation: string;
  usageVi: string;
  usageEn: string;
  examples: Array<{ jp: string; reading: string; vi: string; en: string }>;
  commonMistake: string;
  compareSimilar?: string;
}

export interface JlptQuestion {
  id: string;
  level: JlptLevel;
  section: 'vocab' | 'grammar' | 'reading' | 'listening';
  difficulty: DifficultyLevel;
  passage?: string;
  audioText?: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface GrammarSection {
  id: string;
  deckId: string;
  sheetName: string;
  title: string;
  category: string;
  headers: string[];
  rows: string[][];
  notes: string[];
  rawIndex: number;
  createdAt: number;
}

export interface QuizWrongItem {
  vocabId: string;
  question: string;
  userAnswer: string;
  correctAnswer: string;
  explanation: string;
  mode: string;
}

export interface QuizResult {
  id: string;
  deckId: string;
  title: string;
  difficulty: DifficultyLevel;
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  score: number;
  durationSeconds: number;
  timeLimitMinutes: number;
  wrongItems: QuizWrongItem[];
  createdAt: number;
}

export interface ActivityEvent {
  id: string;
  dedupeKey: string;
  type: 'vocab_master' | 'vocab_review' | 'practice' | 'quiz' | 'import' | 'daily_goal';
  title: string;
  xpEarned: number;
  dateKey: string;
  createdAt: number;
}

export interface UserProfile {
  displayName: string;
  avatarUrl: string;
  xp: number;
  streakDays: number;
  longestStreak: number;
  lastStudyDate: string | null;
  dailyWordGoal: number;
  dailyXpGoal: number;
  theme: 'light' | 'dark';
  updatedAt: number;
}

export interface LeaderboardEntry {
  id: string;
  ownerId: string;
  displayName: string;
  avatarUrl: string;
  xp: number;
  level: number;
  streakDays: number;
  masteredCount: number;
  grade: ThcsGrade | null;
  isHidden: boolean;
  isAdminManaged: boolean;
  note: string;
  createdAt: number;
  updatedAt: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  requirementLabel: string;
  category: 'vocab' | 'quiz' | 'streak' | 'xp' | 'grammar';
  iconName: 'book' | 'target' | 'flame' | 'trophy' | 'star' | 'zap' | 'award' | 'layers';
  isUnlocked: (stats: UserComputedStats) => boolean;
  progress: (stats: UserComputedStats) => { current: number; target: number };
}

export interface UserComputedStats {
  totalVocab: number;
  masteredCount: number;
  unmasteredCount: number;
  favoriteCount: number;
  grammarSectionCount: number;
  totalQuizzes: number;
  highestScore: number;
  averageScore: number;
  completionRate: number;
  xp: number;
  level: number;
  levelXpCurrent: number;
  levelXpNext: number;
  streakDays: number;
  longestStreak: number;
  todayWordsStudied: number;
  todayXpEarned: number;
  todayPracticeCount: number;
}

export interface TutorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  error?: boolean;
  mode?: TutorMode;
}

export interface ParsedExcelSheet {
  name: string;
  rawRows: string[][];
  detectedType: 'vocab' | 'grammar' | 'unknown';
  headerRowIndex: number;
  headers: string[];
  suggestedMapping: {
    kanji: number;
    hiragana: number;
    romaji: number;
    meaning: number;
    note: number;
    category: number;
  };
}
