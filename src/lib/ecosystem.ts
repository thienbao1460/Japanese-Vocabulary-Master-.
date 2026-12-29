import {
  ActivityEvent,
  AppTab,
  ArenaSubmission,
  CompetitionRecord,
  JlptLevel,
  PlatformLocalState,
  QuizResult,
  ShopItem,
  VocabItem,
} from '../types';
import { KANJI_LIBRARY } from '../data/kanjiData';
import { GRAMMAR_ACADEMY } from '../data/grammarAcademy';

export interface SkillMastery {
  id: string;
  label: string;
  pct: number;
  detail: string;
  targetTab: AppTab;
}

export interface AdaptiveInsight {
  skills: SkillMastery[];
  weakTopics: Array<{ topic: string; count: number; targetTab: AppTab }>;
  recommendations: Array<{
    id: string;
    title: string;
    reason: string;
    targetTab: AppTab;
    actionLabel: string;
  }>;
  jlptReadiness: Array<{ level: JlptLevel; pct: number; basis: string }>;
}

/**
 * Pure adaptive learning engine driven 100% by real user learning records.
 */
export function computeAdaptiveInsights(
  vocab: VocabItem[],
  quizzes: QuizResult[],
  activities: ActivityEvent[],
  state: PlatformLocalState
): AdaptiveInsight {
  const masteredVocab = vocab.filter((v) => v.isMastered).length;
  const vocabPct = vocab.length > 0 ? Math.round((masteredVocab / vocab.length) * 100) : 0;

  const totalKanji = KANJI_LIBRARY.length + state.customKanji.length;
  const kanjiPct = totalKanji > 0 ? Math.round((state.kanjiMastered.length / totalKanji) * 100) : 0;

  const grammarBookmarks = state.grammarBookmarks.length;
  const grammarArena = state.arenaSubmissions.filter(
    (s) => (s.category === 'grammar' || s.category === 'error_detection') && s.verdict === 'Accepted'
  ).length;
  const grammarPct = Math.min(
    100,
    Math.round(((grammarBookmarks + grammarArena * 2) / Math.max(1, GRAMMAR_ACADEMY.length)) * 100)
  );

  const listeningDone =
    state.arenaSubmissions.filter((s) => s.category === 'listening').length +
    state.jlptHistory.filter((h) => h.section === 'listening' || h.section === 'all').length +
    state.competitionHistory.filter((c) => c.mode === 'listening_champ').length;
  const listeningPct = Math.min(100, listeningDone * 20);

  const readingDone =
    state.arenaSubmissions.filter((s) => s.category === 'reading').length +
    state.jlptHistory.filter((h) => h.section === 'reading' || h.section === 'all').length +
    state.competitionHistory.filter((c) => c.mode === 'reading_champ').length;
  const readingPct = Math.min(100, readingDone * 20);

  const practiceCount =
    activities.filter((a) => a.type === 'practice').length + state.arenaSubmissions.length;
  const writingPct = Math.min(100, practiceCount * 8);

  const avgQuizScore =
    quizzes.length > 0
      ? Math.round(quizzes.reduce((s, q) => s + q.score, 0) / quizzes.length)
      : 0;

  const skills: SkillMastery[] = [
    { id: 'vocab', label: 'Từ vựng & SRS', pct: vocabPct, detail: `${masteredVocab}/${vocab.length} từ`, targetTab: 'vocabulary' },
    { id: 'kanji', label: 'Kanji', pct: kanjiPct, detail: `${state.kanjiMastered.length}/${totalKanji} chữ`, targetTab: 'kanji' },
    { id: 'grammar', label: 'Ngữ pháp', pct: grammarPct, detail: `${grammarBookmarks} mẫu lưu · ${grammarArena} AC`, targetTab: 'grammar' },
    { id: 'reading', label: 'Đọc hiểu', pct: readingPct, detail: `${readingDone} lượt luyện`, targetTab: 'arena' },
    { id: 'listening', label: 'Nghe hiểu', pct: listeningPct, detail: `${listeningDone} lượt luyện`, targetTab: 'listening' },
    { id: 'writing', label: 'Luyện tập & Viết', pct: writingPct, detail: `${practiceCount} hoạt động`, targetTab: 'arena' },
  ];

  // Detect real weak topics from unresolved mistakes + failed arena submissions
  const topicCounter = new Map<string, { count: number; targetTab: AppTab }>();
  for (const m of state.mistakes) {
    if (m.resolved) continue;
    const key =
      m.source === 'kanji'
        ? 'Kanji'
        : m.source === 'jlpt'
        ? 'Thi thử JLPT'
        : m.source === 'quiz'
        ? 'Từ vựng / Kiểm tra'
        : 'Bài luyện tập';
    const tab: AppTab =
      m.source === 'kanji' ? 'kanji' : m.source === 'jlpt' ? 'jlpt' : m.source === 'quiz' ? 'quiz' : 'practice';
    const prev = topicCounter.get(key);
    topicCounter.set(key, { count: (prev?.count ?? 0) + 1, targetTab: tab });
  }
  for (const s of state.arenaSubmissions) {
    if (s.verdict !== 'Accepted') {
      const label =
        s.category === 'grammar' || s.category === 'error_detection'
          ? 'Ngữ pháp'
          : s.category === 'kanji'
          ? 'Kanji'
          : s.category === 'listening'
          ? 'Nghe hiểu'
          : s.category === 'reading'
          ? 'Đọc hiểu'
          : 'Bài tập LQDOJ';
      const tab: AppTab = 'arena';
      const prev = topicCounter.get(label);
      topicCounter.set(label, { count: (prev?.count ?? 0) + 1, targetTab: tab });
    }
  }
  const weakTopics = Array.from(topicCounter.entries())
    .map(([topic, val]) => ({ topic, count: val.count, targetTab: val.targetTab }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);

  // Personalized recommendations
  const recommendations: AdaptiveInsight['recommendations'] = [];
  const dueSrsCount = Object.values(state.srsMap).filter((s) => s.dueAt <= Date.now()).length;
  if (dueSrsCount > 0) {
    recommendations.push({
      id: 'rec_srs',
      title: `Ôn tập ${dueSrsCount} thẻ SRS đến hạn`,
      reason: 'Các từ này sắp bị quên theo đường cong ghi nhớ SM-2.',
      targetTab: 'vocabulary',
      actionLabel: 'Ôn SRS ngay',
    });
  }
  if (weakTopics.length > 0) {
    const top = weakTopics[0];
    recommendations.push({
      id: 'rec_weak',
      title: `Củng cố chủ đề: ${top.topic}`,
      reason: `Phát hiện ${top.count} lỗi/lượt chưa đạt gần đây.`,
      targetTab: top.targetTab,
      actionLabel: 'Luyện lại',
    });
  }
  if (state.arenaSubmissions.length === 0) {
    recommendations.push({
      id: 'rec_arena',
      title: 'Thử sức tại Đấu trường bài tập',
      reason: 'Chấm điểm tự động với 10 dạng bài từ Beginner đến Olympiad.',
      targetTab: 'arena',
      actionLabel: 'Vào Đấu trường',
    });
  }
  if (state.competitionHistory.length === 0) {
    recommendations.push({
      id: 'rec_comp',
      title: 'Tham gia Thử thách mỗi ngày (IOE)',
      reason: 'Hoàn thành vòng thi tính giờ để nhận Xu và Ngọc.',
      targetTab: 'competitions',
      actionLabel: 'Thi ngay',
    });
  }
  if (recommendations.length < 3 && vocab.length > masteredVocab) {
    recommendations.push({
      id: 'rec_vocab',
      title: `Học thêm ${Math.min(10, vocab.length - masteredVocab)} từ vựng mới`,
      reason: `Bạn đã thuộc ${masteredVocab}/${vocab.length} từ trong file Excel của lớp.`,
      targetTab: 'vocabulary',
      actionLabel: 'Học từ mới',
    });
  }

  // Transparent JLPT readiness estimates (explicitly labeled as estimates in UI)
  const overallCore = Math.round(vocabPct * 0.35 + kanjiPct * 0.25 + grammarPct * 0.2 + avgQuizScore * 0.2);
  const jlptReadiness: AdaptiveInsight['jlptReadiness'] = (['N5', 'N4', 'N3', 'N2', 'N1'] as JlptLevel[]).map(
    (level, idx) => {
      const exams = state.jlptHistory.filter((h) => h.level === level);
      const examAvg =
        exams.length > 0 ? Math.round(exams.reduce((s, e) => s + e.score, 0) / exams.length) : null;
      const scale = Math.max(0.2, 1 - idx * 0.2);
      const estimated = examAvg !== null ? Math.round(examAvg * 0.6 + overallCore * scale * 0.4) : Math.round(overallCore * scale);
      return {
        level,
        pct: Math.min(100, estimated),
        basis: exams.length > 0 ? `${exams.length} đề thi thử ${level}` : 'Ước tính từ tiến độ học chung',
      };
    }
  );

  return { skills, weakTopics, recommendations, jlptReadiness };
}

export interface LearningMapNode {
  id: string;
  level: JlptLevel;
  chapter: string;
  title: string;
  desc: string;
  targetTab: AppTab;
  requiredXp: number;
}

export const LEARNING_MAP_NODES: LearningMapNode[] = [
  // N5
  { id: 'n5_kana', level: 'N5', chapter: 'Chương 1', title: 'Hiragana & Katakana', desc: 'Làm chủ 2 bảng chữ cái cơ bản và quy tắc trường âm.', targetTab: 'arena', requiredXp: 0 },
  { id: 'n5_vocab', level: 'N5', chapter: 'Chương 2', title: 'Từ vựng sinh hoạt', desc: 'Học bộ từ vựng trong file Excel của lớp bằng Flashcard & SRS.', targetTab: 'vocabulary', requiredXp: 0 },
  { id: 'n5_grammar', level: 'N5', chapter: 'Chương 3', title: 'Ngữ pháp & Trợ từ N5', desc: 'Nắm chắc は, が, を, に, で và thể lịch sự です/ます.', targetTab: 'grammar', requiredXp: 50 },
  { id: 'n5_kanji', level: 'N5', chapter: 'Chương 4', title: 'Kanji cơ bản N5', desc: 'Học các bộ thủ và chữ Hán nền tảng 日, 月, 水, 人, 学.', targetTab: 'kanji', requiredXp: 100 },
  // N4
  { id: 'n4_listen', level: 'N4', chapter: 'Chương 1', title: 'Nghe hiểu & Shadowing', desc: 'Luyện nghe hội thoại thực tế và điều chỉnh tốc độ TTS.', targetTab: 'listening', requiredXp: 200 },
  { id: 'n4_vocab', level: 'N4', chapter: 'Chương 2', title: 'Mở rộng từ vựng N4', desc: 'Đẩy mạnh tốc độ ghi nhớ qua bài kiểm tra và Đấu trường.', targetTab: 'quiz', requiredXp: 300 },
  { id: 'n4_grammar', level: 'N4', chapter: 'Chương 3', title: 'Chia thể & Mẫu câu N4', desc: 'Luyện て, ない, た, ように và câu điều kiện.', targetTab: 'grammar', requiredXp: 400 },
  // N3
  { id: 'n3_reading', level: 'N3', chapter: 'Chương 1', title: 'Đọc hiểu trung cấp', desc: 'Đọc đoạn văn ngắn và tìm ý chính qua liên từ chuyển ý.', targetTab: 'arena', requiredXp: 600 },
  { id: 'n3_exam', level: 'N3', chapter: 'Chương 2', title: 'Mô phỏng JLPT N3', desc: 'Làm đề tổng hợp có đồng hồ đếm ngược và phân tích lỗi.', targetTab: 'jlpt', requiredXp: 800 },
  // N2
  { id: 'n2_arena', level: 'N2', chapter: 'Chương 1', title: 'Kính ngữ & Hội thoại công sở', desc: 'Xử lý tình huống nâng cao trong Đấu trường & AI Tutor.', targetTab: 'tutor', requiredXp: 1100 },
  { id: 'n2_comp', level: 'N2', chapter: 'Chương 2', title: 'Giải đấu tốc độ IOE', desc: 'Thi đấu vòng tổng hợp tính giờ với người học khác.', targetTab: 'competitions', requiredXp: 1350 },
  // N1
  { id: 'n1_olympiad', level: 'N1', chapter: 'Chương 1', title: 'Olympiad & N1 Chuyên sâu', desc: 'Chinh phục các câu hỏi khó cấp độ Very Hard & Olympiad.', targetTab: 'arena', requiredXp: 1700 },
];

export const SHOP_ITEMS: ShopItem[] = [
  { id: 'title_sakura', type: 'title', name: 'Hoa Anh Đào Nở', description: 'Danh hiệu hiển thị bên cạnh tên trong hồ sơ.', costCoins: 60, costGems: 0, previewValue: 'Hoa Anh Đào' },
  { id: 'title_samurai', type: 'title', name: 'Chiến Binh Kanji', description: 'Dành cho học viên yêu thích chinh phục chữ Hán.', costCoins: 120, costGems: 0, previewValue: 'Chiến Binh Kanji' },
  { id: 'title_scholar', type: 'title', name: 'Học Giả Nihongo', description: 'Danh hiệu biểu trưng cho sự bền bỉ mỗi ngày.', costCoins: 180, costGems: 2, previewValue: 'Học Giả Nihongo' },
  { id: 'title_champion', type: 'title', name: 'Nhà Vô Địch IOE', description: 'Danh hiệu hiếm mở khóa bằng Ngọc học tập.', costCoins: 0, costGems: 5, previewValue: 'Nhà Vô Địch IOE' },
  { id: 'frame_gold', type: 'frame', name: 'Viền Vàng Hoàng Gia', description: 'Khung viền vàng sang trọng cho ảnh đại diện.', costCoins: 100, costGems: 0, previewValue: 'ring-2 ring-amber-400' },
  { id: 'frame_crimson', type: 'frame', name: 'Viền Đỏ Torii', description: 'Khung viền sắc đỏ truyền thống Nhật Bản.', costCoins: 90, costGems: 0, previewValue: 'ring-2 ring-rose-500' },
  { id: 'frame_indigo', type: 'frame', name: 'Viền Lam Aizome', description: 'Khung viền xanh chàm thanh lịch.', costCoins: 90, costGems: 0, previewValue: 'ring-2 ring-sky-500' },
  { id: 'frame_emerald', type: 'frame', name: 'Viền Ngọc Bích', description: 'Khung viền đặc biệt dành cho cao thủ.', costCoins: 0, costGems: 4, previewValue: 'ring-2 ring-emerald-500' },
  { id: 'theme_indigo', type: 'theme', name: 'Chủ đề Lam Aizome', description: 'Áp dụng nhanh bảng màu chàm Nhật Bản.', costCoins: 40, costGems: 0, previewValue: 'indigo' },
  { id: 'theme_matcha', type: 'theme', name: 'Chủ đề Trà Matcha', description: 'Bảng màu xanh dịu mắt cho giờ học dài.', costCoins: 40, costGems: 0, previewValue: 'matcha' },
  { id: 'theme_fuji', type: 'theme', name: 'Chủ đề Núi Phú Sĩ', description: 'Sắc tím xanh hiện đại lấy cảm hứng hoàng hôn.', costCoins: 40, costGems: 0, previewValue: 'fuji' },
];

export interface SpecialEventDef {
  id: string;
  title: string;
  season: string;
  desc: string;
  goalLabel: string;
  rewardCoins: number;
  rewardGems: number;
  getProgress: (state: PlatformLocalState, vocabCount: number, streakDays: number) => { current: number; target: number };
}

export const SPECIAL_EVENTS: SpecialEventDef[] = [
  {
    id: 'evt_30day_vocab',
    title: 'Thử thách 30 ngày Từ vựng',
    season: 'Diễn ra quanh năm',
    desc: 'Duy trì chuỗi học và đánh dấu thuộc từ vựng từ bài học mỗi ngày.',
    goalLabel: 'Chuỗi 30 ngày hoặc thuộc 30 từ',
    rewardCoins: 200,
    rewardGems: 5,
    getProgress: (_s, mastered, streak) => ({ current: Math.min(30, Math.max(mastered, streak)), target: 30 }),
  },
  {
    id: 'evt_sakura',
    title: 'Lễ hội Sakura Mùa Xuân',
    season: 'Sự kiện theo mùa',
    desc: 'Hoàn thành các bài tập tại Đấu trường LQDOJ để tích lũy cánh hoa anh đào.',
    goalLabel: '5 bài nộp Accepted',
    rewardCoins: 150,
    rewardGems: 3,
    getProgress: (s) => ({
      current: Math.min(5, s.arenaSubmissions.filter((x) => x.verdict === 'Accepted').length),
      target: 5,
    }),
  },
  {
    id: 'evt_kanji_cup',
    title: 'Cúp Vô Địch Kanji Master',
    season: 'Giải đấu chuyên đề',
    desc: 'Ghi nhớ và đánh dấu đã thuộc chữ Hán từ N5 đến N1.',
    goalLabel: 'Thuộc 15 chữ Kanji',
    rewardCoins: 180,
    rewardGems: 4,
    getProgress: (s) => ({ current: Math.min(15, s.kanjiMastered.length), target: 15 }),
  },
  {
    id: 'evt_jlpt_prep',
    title: 'Tháng Tăng Tốc JLPT',
    season: 'Ôn thi định kỳ',
    desc: 'Hoàn thành các đề luyện tập JLPT và các vòng thi IOE tính giờ.',
    goalLabel: '3 lượt thi / đề luyện tập',
    rewardCoins: 160,
    rewardGems: 4,
    getProgress: (s) => ({
      current: Math.min(3, s.jlptHistory.length + s.competitionHistory.length),
      target: 3,
    }),
  },
];

export function getArenaAcceptedCount(submissions: ArenaSubmission[]): number {
  return new Set(submissions.filter((s) => s.verdict === 'Accepted').map((s) => s.problemId)).size;
}

export function getCompetitionBestScore(history: CompetitionRecord[], mode?: CompetitionRecord['mode']): number {
  const list = mode ? history.filter((h) => h.mode === mode) : history;
  if (list.length === 0) return 0;
  return Math.max(...list.map((h) => h.score));
}
