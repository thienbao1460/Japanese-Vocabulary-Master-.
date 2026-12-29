import {
  AchievementDef,
  ActivityEvent,
  GrammarSection,
  QuizResult,
  UserComputedStats,
  UserProfile,
  VocabItem,
} from '../types';

export function getDateKey(timestamp = Date.now()): string {
  const d = new Date(timestamp);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getPreviousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() - 1);
  return getDateKey(dt.getTime());
}

/**
 * Progressive level calculation:
 * Level 1 starts at 0 XP. Each level requires 100 + (level - 1) * 50 XP.
 */
export function computeLevelInfo(totalXp: number): {
  level: number;
  levelXpCurrent: number;
  levelXpNext: number;
} {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXp));
  while (true) {
    const needed = 100 + (level - 1) * 50;
    if (remaining < needed) {
      return {
        level,
        levelXpCurrent: remaining,
        levelXpNext: needed,
      };
    }
    remaining -= needed;
    level += 1;
  }
}

export function getLevelTitle(level: number): string {
  if (level >= 20) return 'Bậc thầy ngôn ngữ';
  if (level >= 15) return 'Chuyên gia Kanji';
  if (level >= 10) return 'Người chinh phục N4–N3';
  if (level >= 6) return 'Học viên chăm chỉ';
  if (level >= 3) return 'Người khám phá Kana';
  return 'Tân binh tiếng Nhật';
}

export function computeUpdatedStreak(profile: UserProfile, studyDateKey = getDateKey()): {
  streakDays: number;
  longestStreak: number;
  lastStudyDate: string;
} {
  if (profile.lastStudyDate === studyDateKey) {
    return {
      streakDays: Math.max(1, profile.streakDays),
      longestStreak: Math.max(profile.longestStreak, Math.max(1, profile.streakDays)),
      lastStudyDate: studyDateKey,
    };
  }
  const yesterday = getPreviousDateKey(studyDateKey);
  const nextStreak = profile.lastStudyDate === yesterday ? profile.streakDays + 1 : 1;
  return {
    streakDays: nextStreak,
    longestStreak: Math.max(profile.longestStreak, nextStreak),
    lastStudyDate: studyDateKey,
  };
}

export function computeEffectiveStreak(profile: UserProfile): number {
  if (!profile.lastStudyDate) return 0;
  const today = getDateKey();
  const yesterday = getPreviousDateKey(today);
  if (profile.lastStudyDate === today || profile.lastStudyDate === yesterday) {
    return profile.streakDays;
  }
  return 0;
}

export function computeUserStats(
  profile: UserProfile,
  vocab: VocabItem[],
  grammar: GrammarSection[],
  quizzes: QuizResult[],
  activities: ActivityEvent[]
): UserComputedStats {
  const totalVocab = vocab.length;
  const masteredCount = vocab.filter((v) => v.isMastered).length;
  const unmasteredCount = Math.max(0, totalVocab - masteredCount);
  const favoriteCount = vocab.filter((v) => v.isFavorite).length;
  const totalQuizzes = quizzes.length;
  const highestScore = totalQuizzes > 0 ? Math.max(...quizzes.map((q) => q.score)) : 0;
  const averageScore =
    totalQuizzes > 0
      ? Math.round(quizzes.reduce((sum, q) => sum + q.score, 0) / totalQuizzes)
      : 0;
  const completionRate = totalVocab > 0 ? Math.round((masteredCount / totalVocab) * 100) : 0;
  const levelInfo = computeLevelInfo(profile.xp);

  const todayKey = getDateKey();
  const todayActivities = activities.filter((a) => a.dateKey === todayKey);
  const todayXpEarned = todayActivities.reduce((sum, a) => sum + a.xpEarned, 0);
  const todayWordsStudied = todayActivities.filter(
    (a) => a.type === 'vocab_master' || a.type === 'vocab_review'
  ).length;
  const todayPracticeCount = todayActivities.filter((a) => a.type === 'practice').length;

  return {
    totalVocab,
    masteredCount,
    unmasteredCount,
    favoriteCount,
    grammarSectionCount: grammar.length,
    totalQuizzes,
    highestScore,
    averageScore,
    completionRate,
    xp: profile.xp,
    level: levelInfo.level,
    levelXpCurrent: levelInfo.levelXpCurrent,
    levelXpNext: levelInfo.levelXpNext,
    streakDays: computeEffectiveStreak(profile),
    longestStreak: profile.longestStreak,
    todayWordsStudied,
    todayXpEarned,
    todayPracticeCount,
  };
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_import',
    title: 'Bước khởi đầu',
    description: 'Nhập bộ từ vựng đầu tiên từ file Excel hoặc thêm từ mới.',
    requirementLabel: 'Có ít nhất 1 từ vựng',
    category: 'vocab',
    iconName: 'layers',
    isUnlocked: (s) => s.totalVocab >= 1,
    progress: (s) => ({ current: Math.min(s.totalVocab, 1), target: 1 }),
  },
  {
    id: 'vocab_10',
    title: 'Chạm mốc 10 từ',
    description: 'Đánh dấu đã thuộc 10 từ vựng tiếng Nhật.',
    requirementLabel: 'Thuộc 10 từ',
    category: 'vocab',
    iconName: 'book',
    isUnlocked: (s) => s.masteredCount >= 10,
    progress: (s) => ({ current: Math.min(s.masteredCount, 10), target: 10 }),
  },
  {
    id: 'vocab_50',
    title: 'Kho tàng 50 từ',
    description: 'Ghi nhớ vững vàng 50 từ vựng trong bộ sưu tập.',
    requirementLabel: 'Thuộc 50 từ',
    category: 'vocab',
    iconName: 'book',
    isUnlocked: (s) => s.masteredCount >= 50,
    progress: (s) => ({ current: Math.min(s.masteredCount, 50), target: 50 }),
  },
  {
    id: 'vocab_150',
    title: 'Bứt phá trí nhớ',
    description: 'Làm chủ 150 từ vựng tiếng Nhật – Việt.',
    requirementLabel: 'Thuộc 150 từ',
    category: 'vocab',
    iconName: 'award',
    isUnlocked: (s) => s.masteredCount >= 150,
    progress: (s) => ({ current: Math.min(s.masteredCount, 150), target: 150 }),
  },
  {
    id: 'first_quiz',
    title: 'Thử sức đầu tiên',
    description: 'Hoàn thành bài kiểm tra chấm điểm đầu tiên.',
    requirementLabel: '1 bài kiểm tra',
    category: 'quiz',
    iconName: 'target',
    isUnlocked: (s) => s.totalQuizzes >= 1,
    progress: (s) => ({ current: Math.min(s.totalQuizzes, 1), target: 1 }),
  },
  {
    id: 'score_90',
    title: 'Điểm số xuất sắc',
    description: 'Đạt từ 90/100 điểm trở lên trong một bài kiểm tra.',
    requirementLabel: 'Điểm cao nhất ≥ 90',
    category: 'quiz',
    iconName: 'trophy',
    isUnlocked: (s) => s.highestScore >= 90,
    progress: (s) => ({ current: Math.min(s.highestScore, 90), target: 90 }),
  },
  {
    id: 'score_100',
    title: 'Hoàn hảo tuyệt đối',
    description: 'Chinh phục số điểm 100/100 trong một bài kiểm tra.',
    requirementLabel: 'Đạt 100/100 điểm',
    category: 'quiz',
    iconName: 'star',
    isUnlocked: (s) => s.highestScore >= 100,
    progress: (s) => ({ current: Math.min(s.highestScore, 100), target: 100 }),
  },
  {
    id: 'streak_3',
    title: 'Duy trì nhịp độ',
    description: 'Học tập liên tục trong 3 ngày liền.',
    requirementLabel: 'Chuỗi 3 ngày',
    category: 'streak',
    iconName: 'flame',
    isUnlocked: (s) => s.longestStreak >= 3,
    progress: (s) => ({ current: Math.min(s.longestStreak, 3), target: 3 }),
  },
  {
    id: 'streak_7',
    title: 'Thói quen bền vững',
    description: 'Giữ vững chuỗi học tập 7 ngày liên tiếp.',
    requirementLabel: 'Chuỗi 7 ngày',
    category: 'streak',
    iconName: 'flame',
    isUnlocked: (s) => s.longestStreak >= 7,
    progress: (s) => ({ current: Math.min(s.longestStreak, 7), target: 7 }),
  },
  {
    id: 'xp_500',
    title: 'Năng lượng dồi dào',
    description: 'Tích lũy tổng cộng 500 XP từ học tập và luyện tập.',
    requirementLabel: '500 XP',
    category: 'xp',
    iconName: 'zap',
    isUnlocked: (s) => s.xp >= 500,
    progress: (s) => ({ current: Math.min(s.xp, 500), target: 500 }),
  },
  {
    id: 'xp_1500',
    title: 'Cột mốc 1.500 XP',
    description: 'Vượt qua 1.500 XP trên hành trình chinh phục tiếng Nhật.',
    requirementLabel: '1.500 XP',
    category: 'xp',
    iconName: 'zap',
    isUnlocked: (s) => s.xp >= 1500,
    progress: (s) => ({ current: Math.min(s.xp, 1500), target: 1500 }),
  },
  {
    id: 'grammar_explorer',
    title: 'Chinh phục ngữ pháp',
    description: 'Đã nhập dữ liệu từ sheet Ngữ pháp để học tập.',
    requirementLabel: 'Ít nhất 1 bảng ngữ pháp',
    category: 'grammar',
    iconName: 'layers',
    isUnlocked: (s) => s.grammarSectionCount >= 1,
    progress: (s) => ({ current: Math.min(s.grammarSectionCount, 1), target: 1 }),
  },
];

export function getQuizFeedback(score: number): { label: string; message: string; tone: 'emerald' | 'sky' | 'amber' | 'rose' } {
  if (score >= 95) {
    return {
      label: 'Xuất sắc',
      message: 'Bạn nắm rất chắc bộ từ vựng này. Hãy tiếp tục duy trì phong độ và tăng độ khó hoặc thử sức với các từ mới nhé.',
      tone: 'emerald',
    };
  }
  if (score >= 80) {
    return {
      label: 'Rất tốt',
      message: 'Kết quả ấn tượng! Chỉ cần ôn lại vài câu sai bên dưới là bạn sẽ thuộc trọn vẹn bộ từ này.',
      tone: 'sky',
    };
  }
  if (score >= 60) {
    return {
      label: 'Khá ổn',
      message: 'Bạn đã đi đúng hướng. Hãy dùng chế độ Flashcard chỉ học từ chưa thuộc và luyện nghe thêm trước khi kiểm tra lại.',
      tone: 'amber',
    };
  }
  return {
    label: 'Cần ôn tập thêm',
    message: 'Đừng lo lắng! Hãy xem kỹ đáp án giải thích bên dưới, đánh dấu các từ khó và luyện tập từng nhóm nhỏ để ghi nhớ tốt hơn.',
    tone: 'rose',
  };
}
