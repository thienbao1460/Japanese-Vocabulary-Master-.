import { PlatformLocalState } from '../types';

const PLATFORM_KEY = 'jvm_platform_state_v1';
const PLATFORM_UPDATED_AT_KEY = 'jvm_platform_updated_at_v1';

export function loadPlatformUpdatedAt(): number {
  try {
    const raw = localStorage.getItem(PLATFORM_UPDATED_AT_KEY);
    if (!raw) return 0;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function savePlatformUpdatedAt(ts: number): void {
  try {
    localStorage.setItem(PLATFORM_UPDATED_AT_KEY, String(Math.max(0, Math.floor(ts))));
  } catch {
    // ignore
  }
}

export const DEFAULT_APPEARANCE = {
  customBgColor: null,
  wallpaperPreset: null,
  hasCustomWallpaper: false,
  wallpaperOpacity: 0.24,
  wallpaperBlur: 0,
};

export function createDefaultPlatformState(): PlatformLocalState {
  return {
    themePreset: 'sakura',
    targetJlpt: 'N5',
    customAvatarUrl: null,
    appearance: { ...DEFAULT_APPEARANCE },
    musicVolume: 0.45,
    musicLoop: true,
    soundMuted: false,
    memberGrade: null,
    unlockedThcsGrades: [],
    coins: 0,
    gems: 0,
    ownedShopItems: [],
    equippedTitle: null,
    equippedFrame: null,
    completedMapNodes: [],
    arenaSubmissions: [],
    competitionHistory: [],
    dictHistory: [],
    dictFavorites: [],
    completedThcsLessons: [],
    thcsLearnedWords: [],
    thcsBookmarkedWords: [],
    thcsExerciseHistory: [],
    kanaMastered: [],
    thcsStudySecondsByGrade: { 6: 0, 7: 0, 8: 0, 9: 0 },
    srsMap: {},
    kanjiMastered: [],
    kanjiBookmarks: [],
    grammarBookmarks: [],
    mistakes: [],
    jlptHistory: [],
    studyMinutesByDate: {},
    dailyRewardDate: null,
    schedule: [
      { id: 'sch_mon', day: 'Thứ 2', timeSlot: '19:30', focus: 'Từ vựng SRS & Flashcard', minutes: 20, completed: false },
      { id: 'sch_wed', day: 'Thứ 4', timeSlot: '19:30', focus: 'Kanji & Luyện viết', minutes: 25, completed: false },
      { id: 'sch_fri', day: 'Thứ 6', timeSlot: '19:30', focus: 'Ngữ pháp & Nghe Shadowing', minutes: 25, completed: false },
      { id: 'sch_sun', day: 'Chủ nhật', timeSlot: '09:00', focus: 'Đề luyện tập JLPT tổng hợp', minutes: 35, completed: false },
    ],
    collections: [],
    completedMissionsByDate: {},
    customKanji: [],
    customJlptQuestions: [],
  };
}

export function loadPlatformState(): PlatformLocalState {
  try {
    const raw = localStorage.getItem(PLATFORM_KEY);
    if (!raw) return createDefaultPlatformState();
    const parsed = JSON.parse(raw) as Partial<PlatformLocalState>;
    const defaults = createDefaultPlatformState();
    return {
      ...defaults,
      ...parsed,
      customAvatarUrl: typeof parsed.customAvatarUrl === 'string' ? parsed.customAvatarUrl : null,
      appearance: {
        ...DEFAULT_APPEARANCE,
        ...(parsed.appearance && typeof parsed.appearance === 'object' ? parsed.appearance : {}),
      },
      musicVolume: typeof parsed.musicVolume === 'number' ? Math.max(0, Math.min(1, parsed.musicVolume)) : 0.45,
      musicLoop: typeof parsed.musicLoop === 'boolean' ? parsed.musicLoop : true,
      soundMuted: typeof parsed.soundMuted === 'boolean' ? parsed.soundMuted : false,
      memberGrade:
        parsed.memberGrade === 6 ||
        parsed.memberGrade === 7 ||
        parsed.memberGrade === 8 ||
        parsed.memberGrade === 9
          ? parsed.memberGrade
          : null,
      unlockedThcsGrades: Array.isArray(parsed.unlockedThcsGrades)
        ? Array.from(
            new Set(
              parsed.unlockedThcsGrades.filter(
                (g): g is 6 | 7 | 8 | 9 => g === 6 || g === 7 || g === 8 || g === 9
              )
            )
          ).sort((a, b) => a - b)
        : [],
      coins: typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) ? Math.max(0, Math.floor(parsed.coins)) : 0,
      gems: typeof parsed.gems === 'number' && Number.isFinite(parsed.gems) ? Math.max(0, Math.floor(parsed.gems)) : 0,
      ownedShopItems: Array.isArray(parsed.ownedShopItems) ? parsed.ownedShopItems : [],
      equippedTitle: typeof parsed.equippedTitle === 'string' ? parsed.equippedTitle : null,
      equippedFrame: typeof parsed.equippedFrame === 'string' ? parsed.equippedFrame : null,
      completedMapNodes: Array.isArray(parsed.completedMapNodes) ? parsed.completedMapNodes : [],
      arenaSubmissions: Array.isArray(parsed.arenaSubmissions) ? parsed.arenaSubmissions : [],
      competitionHistory: Array.isArray(parsed.competitionHistory) ? parsed.competitionHistory : [],
      dictHistory: Array.isArray(parsed.dictHistory) ? parsed.dictHistory : [],
      dictFavorites: Array.isArray(parsed.dictFavorites) ? parsed.dictFavorites : [],
      completedThcsLessons: Array.isArray(parsed.completedThcsLessons) ? parsed.completedThcsLessons : [],
      thcsLearnedWords: Array.isArray(parsed.thcsLearnedWords) ? parsed.thcsLearnedWords : [],
      thcsBookmarkedWords: Array.isArray(parsed.thcsBookmarkedWords) ? parsed.thcsBookmarkedWords : [],
      thcsExerciseHistory: Array.isArray(parsed.thcsExerciseHistory) ? parsed.thcsExerciseHistory : [],
      kanaMastered: Array.isArray(parsed.kanaMastered) ? parsed.kanaMastered : [],
      thcsStudySecondsByGrade: {
        6: Number(parsed.thcsStudySecondsByGrade?.[6] ?? 0) || 0,
        7: Number(parsed.thcsStudySecondsByGrade?.[7] ?? 0) || 0,
        8: Number(parsed.thcsStudySecondsByGrade?.[8] ?? 0) || 0,
        9: Number(parsed.thcsStudySecondsByGrade?.[9] ?? 0) || 0,
      },
      srsMap: parsed.srsMap ?? {},
      kanjiMastered: Array.isArray(parsed.kanjiMastered) ? parsed.kanjiMastered : [],
      kanjiBookmarks: Array.isArray(parsed.kanjiBookmarks) ? parsed.kanjiBookmarks : [],
      grammarBookmarks: Array.isArray(parsed.grammarBookmarks) ? parsed.grammarBookmarks : [],
      mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
      jlptHistory: Array.isArray(parsed.jlptHistory) ? parsed.jlptHistory : [],
      studyMinutesByDate: parsed.studyMinutesByDate ?? {},
      schedule: Array.isArray(parsed.schedule) && parsed.schedule.length > 0 ? parsed.schedule : defaults.schedule,
      collections: Array.isArray(parsed.collections) ? parsed.collections : [],
      completedMissionsByDate: parsed.completedMissionsByDate ?? {},
      customKanji: Array.isArray(parsed.customKanji) ? parsed.customKanji : [],
      customJlptQuestions: Array.isArray(parsed.customJlptQuestions) ? parsed.customJlptQuestions : [],
    };
  } catch {
    return createDefaultPlatformState();
  }
}

export function savePlatformState(state: PlatformLocalState): void {
  try {
    localStorage.setItem(PLATFORM_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Platform state save warning:', err);
  }
}
