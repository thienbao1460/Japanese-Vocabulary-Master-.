import {
  ActivityEvent,
  PlatformLocalState,
  QuizResult,
  SrsState,
  ThcsGrade,
  UserProfile,
  VocabProgress,
} from '../types';
import { createDefaultPlatformState, DEFAULT_APPEARANCE } from './learningStore';
import { DEFAULT_AVATAR_URL } from './storage';

export type SyncStatus = 'idle' | 'loading' | 'syncing' | 'synced' | 'offline' | 'error';

export const PLATFORM_SETTINGS_DOC_ID = 'platform';
export const PLATFORM_SCHEMA_VERSION = 1;
const MAX_CLOUD_STATE_BYTES = 420000;
const SYNC_QUEUE_KEY = 'jvm_sync_queue_v1';

export type SyncQueueTask =
  | { id: string; kind: 'profile'; ownerId: string; payload: UserProfile; createdAt: number }
  | { id: string; kind: 'progress'; ownerId: string; payload: VocabProgress; createdAt: number }
  | { id: string; kind: 'quiz'; ownerId: string; payload: QuizResult; createdAt: number }
  | { id: string; kind: 'activity'; ownerId: string; payload: ActivityEvent; createdAt: number }
  | {
      id: string;
      kind: 'platform';
      ownerId: string;
      payload: { clientUpdatedAt: number; stateJson: string };
      createdAt: number;
    };

export interface CloudPlatformSettings {
  schemaVersion: number;
  clientUpdatedAt: number;
  stateJson: string;
  state: PlatformLocalState | null;
  updatedAt: number;
}

function uniqueStrings(a: string[] | undefined, b: string[] | undefined, maxLen?: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of [...(a ?? []), ...(b ?? [])]) {
    if (typeof item === 'string' && item && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return typeof maxLen === 'number' ? out.slice(-maxLen) : out;
}

function unionById<T extends { id: string; createdAt?: number }>(
  a: T[] | undefined,
  b: T[] | undefined,
  maxLen: number
): T[] {
  const map = new Map<string, T>();
  for (const item of [...(a ?? []), ...(b ?? [])]) {
    if (!item || typeof item.id !== 'string' || !item.id) continue;
    const prev = map.get(item.id);
    if (!prev || (item.createdAt ?? 0) >= (prev.createdAt ?? 0)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values())
    .sort((x, y) => (y.createdAt ?? 0) - (x.createdAt ?? 0))
    .slice(0, maxLen);
}

function mergeNumberRecord(
  a: Record<string, number> | undefined,
  b: Record<string, number> | undefined
): Record<string, number> {
  const out: Record<string, number> = {};
  const keys = new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]);
  for (const k of keys) {
    const va = Number(a?.[k] ?? 0);
    const vb = Number(b?.[k] ?? 0);
    const best = Math.max(Number.isFinite(va) ? va : 0, Number.isFinite(vb) ? vb : 0);
    if (best > 0) out[k] = best;
  }
  return out;
}

function mergeStringArrayRecord(
  a: Record<string, string[]> | undefined,
  b: Record<string, string[]> | undefined
): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const keys = new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]);
  for (const k of keys) {
    const merged = uniqueStrings(a?.[k], b?.[k], 50);
    if (merged.length > 0) out[k] = merged;
  }
  return out;
}

function mergeSrsMaps(
  a: Record<string, SrsState> | undefined,
  b: Record<string, SrsState> | undefined
): Record<string, SrsState> {
  const out: Record<string, SrsState> = {};
  const keys = new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]);
  for (const k of keys) {
    const sa = a?.[k];
    const sb = b?.[k];
    if (sa && !sb) {
      out[k] = sa;
    } else if (!sa && sb) {
      out[k] = sb;
    } else if (sa && sb) {
      out[k] = (sb.lastRatedAt ?? 0) >= (sa.lastRatedAt ?? 0) ? sb : sa;
    }
  }
  return out;
}

/**
 * Normalizes and strips local-only binary/IndexedDB fields before cloud serialization.
 * Ensures the JSON payload always fits comfortably within Firestore rules (450KB limit).
 */
export function serializePlatformForCloud(state: PlatformLocalState): string {
  const sanitize = (src: PlatformLocalState): PlatformLocalState => ({
    ...src,
    // Strip data: URLs & IndexedDB-only wallpaper flags (kept locally per device)
    customAvatarUrl:
      src.customAvatarUrl && !src.customAvatarUrl.startsWith('data:')
        ? src.customAvatarUrl.slice(0, 400)
        : null,
    appearance: {
      customBgColor: src.appearance?.customBgColor ?? null,
      wallpaperPreset: src.appearance?.wallpaperPreset ?? null,
      hasCustomWallpaper: false,
      wallpaperOpacity: Number.isFinite(src.appearance?.wallpaperOpacity)
        ? src.appearance.wallpaperOpacity
        : DEFAULT_APPEARANCE.wallpaperOpacity,
      wallpaperBlur: Number.isFinite(src.appearance?.wallpaperBlur)
        ? src.appearance.wallpaperBlur
        : DEFAULT_APPEARANCE.wallpaperBlur,
    },
    arenaSubmissions: (src.arenaSubmissions ?? []).slice(0, 120),
    competitionHistory: (src.competitionHistory ?? []).slice(0, 120),
    thcsExerciseHistory: (src.thcsExerciseHistory ?? []).slice(0, 150),
    jlptHistory: (src.jlptHistory ?? []).slice(0, 100),
    mistakes: (src.mistakes ?? []).slice(0, 200),
    dictHistory: (src.dictHistory ?? []).slice(0, 100),
    dictFavorites: (src.dictFavorites ?? []).slice(0, 400),
    collections: (src.collections ?? []).slice(0, 50),
    customKanji: (src.customKanji ?? []).slice(0, 200),
    customJlptQuestions: (src.customJlptQuestions ?? []).slice(0, 200),
  });

  const working = sanitize(state);
  let json = JSON.stringify(working);

  // Guard against exceeding Firestore rules maxLength (450000 chars)
  if (json.length > MAX_CLOUD_STATE_BYTES) {
    working.arenaSubmissions = working.arenaSubmissions.map((s) => ({ ...s, answers: {} })).slice(0, 60);
    working.thcsExerciseHistory = working.thcsExerciseHistory.map((r) => ({ ...r, wrongItems: r.wrongItems.slice(0, 10) })).slice(0, 80);
    working.competitionHistory = working.competitionHistory.slice(0, 60);
    working.jlptHistory = working.jlptHistory.slice(0, 60);
    working.mistakes = working.mistakes.slice(0, 100);
    json = JSON.stringify(working);
  }
  if (json.length > MAX_CLOUD_STATE_BYTES) {
    working.arenaSubmissions = working.arenaSubmissions.slice(0, 30);
    working.thcsExerciseHistory = working.thcsExerciseHistory.slice(0, 40);
    working.mistakes = working.mistakes.slice(0, 50);
    json = JSON.stringify(working);
  }

  return json;
}

export function parsePlatformFromCloud(stateJson: string): PlatformLocalState | null {
  try {
    const parsed = JSON.parse(stateJson) as Partial<PlatformLocalState>;
    if (!parsed || typeof parsed !== 'object') return null;
    const defaults = createDefaultPlatformState();
    return {
      ...defaults,
      ...parsed,
      appearance: {
        ...DEFAULT_APPEARANCE,
        ...(parsed.appearance && typeof parsed.appearance === 'object' ? parsed.appearance : {}),
      },
      thcsStudySecondsByGrade: {
        6: Number(parsed.thcsStudySecondsByGrade?.[6] ?? 0) || 0,
        7: Number(parsed.thcsStudySecondsByGrade?.[7] ?? 0) || 0,
        8: Number(parsed.thcsStudySecondsByGrade?.[8] ?? 0) || 0,
        9: Number(parsed.thcsStudySecondsByGrade?.[9] ?? 0) || 0,
      },
      srsMap: parsed.srsMap && typeof parsed.srsMap === 'object' ? parsed.srsMap : {},
      studyMinutesByDate:
        parsed.studyMinutesByDate && typeof parsed.studyMinutesByDate === 'object'
          ? parsed.studyMinutesByDate
          : {},
      completedMissionsByDate:
        parsed.completedMissionsByDate && typeof parsed.completedMissionsByDate === 'object'
          ? parsed.completedMissionsByDate
          : {},
    };
  } catch {
    return null;
  }
}

export function isPlaceholderDisplayName(value: string | null | undefined): boolean {
  const t = (value ?? '').trim();
  return (
    !t ||
    t === 'Học viên tiếng Nhật' ||
    t === 'Học viên' ||
    t === 'Học viên THCS Bình Thắng'
  );
}

export function resolveAccountDisplayName(
  user: { displayName?: string | null; username?: string | null; email?: string | null } | null | undefined,
  profileDisplayName?: string | null
): string {
  if (user) {
    if (!isPlaceholderDisplayName(user.displayName)) return user.displayName!.trim();
    if (user.username?.trim()) return user.username.trim();
    if (user.email) return user.email.split('@')[0];
  }
  if (!isPlaceholderDisplayName(profileDisplayName)) return profileDisplayName!.trim();
  return 'Học viên tiếng Nhật';
}

export function mergeProfiles(local: UserProfile, remote: UserProfile): UserProfile {
  const remoteNewer = (remote.updatedAt ?? 0) >= (local.updatedAt ?? 0);
  const preferred = remoteNewer ? remote : local;
  const fallback = remoteNewer ? local : remote;

  const displayName = !isPlaceholderDisplayName(preferred.displayName)
    ? preferred.displayName
    : !isPlaceholderDisplayName(fallback.displayName)
      ? fallback.displayName
      : preferred.displayName || 'Học viên tiếng Nhật';

  const isDefaultAvatar = (u: string) =>
    !u || u === DEFAULT_AVATAR_URL || u.includes('/src/assets/images/avatar_learner_default_');

  const avatarUrl = !isDefaultAvatar(preferred.avatarUrl)
    ? preferred.avatarUrl
    : !isDefaultAvatar(fallback.avatarUrl)
      ? fallback.avatarUrl
      : preferred.avatarUrl || DEFAULT_AVATAR_URL;

  const localDate = local.lastStudyDate ?? '';
  const remoteDate = remote.lastStudyDate ?? '';
  let lastStudyDate: string | null = preferred.lastStudyDate ?? fallback.lastStudyDate ?? null;
  let streakDays = preferred.streakDays;
  if (remoteDate > localDate) {
    lastStudyDate = remote.lastStudyDate;
    streakDays = remote.streakDays;
  } else if (localDate > remoteDate) {
    lastStudyDate = local.lastStudyDate;
    streakDays = local.streakDays;
  } else {
    lastStudyDate = remoteDate || null;
    streakDays = Math.max(local.streakDays ?? 0, remote.streakDays ?? 0);
  }

  return {
    displayName,
    avatarUrl,
    xp: Math.max(local.xp ?? 0, remote.xp ?? 0),
    streakDays,
    longestStreak: Math.max(local.longestStreak ?? 0, remote.longestStreak ?? 0, streakDays),
    lastStudyDate,
    dailyWordGoal: preferred.dailyWordGoal || fallback.dailyWordGoal || 15,
    dailyXpGoal: preferred.dailyXpGoal || fallback.dailyXpGoal || 100,
    theme: preferred.theme === 'dark' ? 'dark' : 'light',
    updatedAt: Math.max(local.updatedAt ?? 0, remote.updatedAt ?? 0),
  };
}

export function mergeProgressMaps(
  local: Record<string, VocabProgress>,
  remote: Record<string, VocabProgress>
): { merged: Record<string, VocabProgress>; localOnlyOrNewer: VocabProgress[] } {
  const merged: Record<string, VocabProgress> = {};
  const localOnlyOrNewer: VocabProgress[] = [];
  const keys = new Set([...Object.keys(local), ...Object.keys(remote)]);

  for (const vocabId of keys) {
    const l = local[vocabId];
    const r = remote[vocabId];
    if (l && !r) {
      merged[vocabId] = l;
      localOnlyOrNewer.push(l);
      continue;
    }
    if (!l && r) {
      merged[vocabId] = r;
      continue;
    }
    if (!l || !r) continue;

    const lTime = l.updatedAt ?? 0;
    const rTime = r.updatedAt ?? 0;
    const newer = lTime > rTime ? l : r;
    const item: VocabProgress = {
      vocabId,
      isMastered: Boolean(newer.isMastered),
      isFavorite: Boolean(newer.isFavorite),
      reviewCount: Math.max(l.reviewCount ?? 0, r.reviewCount ?? 0),
      correctCount: Math.max(l.correctCount ?? 0, r.correctCount ?? 0),
      wrongCount: Math.max(l.wrongCount ?? 0, r.wrongCount ?? 0),
      lastReviewedAt:
        Math.max(l.lastReviewedAt ?? 0, r.lastReviewedAt ?? 0) > 0
          ? Math.max(l.lastReviewedAt ?? 0, r.lastReviewedAt ?? 0)
          : null,
      updatedAt: Math.max(lTime, rTime),
    };
    merged[vocabId] = item;

    const differsFromRemote =
      item.isMastered !== r.isMastered ||
      item.isFavorite !== r.isFavorite ||
      item.reviewCount > r.reviewCount ||
      item.correctCount > r.correctCount ||
      item.wrongCount > r.wrongCount;
    if (differsFromRemote) {
      localOnlyOrNewer.push(item);
    }
  }

  return { merged, localOnlyOrNewer };
}

export function mergeQuizzes(local: QuizResult[], remote: QuizResult[]): {
  merged: QuizResult[];
  localOnly: QuizResult[];
} {
  const remoteIds = new Set(remote.map((q) => q.id));
  const localOnly = local.filter((q) => !remoteIds.has(q.id));
  const merged = unionById(local, remote, 100);
  return { merged, localOnly };
}

export function mergeActivities(local: ActivityEvent[], remote: ActivityEvent[]): {
  merged: ActivityEvent[];
  localOnly: ActivityEvent[];
} {
  const map = new Map<string, ActivityEvent>();
  const remoteKeys = new Set<string>();
  for (const r of remote) {
    const k = r.dedupeKey || r.id;
    remoteKeys.add(k);
    map.set(k, r);
  }
  const localOnly: ActivityEvent[] = [];
  for (const l of local) {
    const k = l.dedupeKey || l.id;
    if (!remoteKeys.has(k)) {
      localOnly.push(l);
      map.set(k, l);
    }
  }
  const merged = Array.from(map.values())
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
    .slice(0, 200);
  return { merged, localOnly };
}

export function mergePlatformStates(
  local: PlatformLocalState,
  remote: PlatformLocalState,
  localUpdatedAt: number,
  remoteUpdatedAt: number
): PlatformLocalState {
  const remoteNewer = remoteUpdatedAt >= localUpdatedAt;
  const pref = remoteNewer ? remote : local;
  const other = remoteNewer ? local : remote;

  const validGrade = (g: unknown): ThcsGrade | null =>
    g === 6 || g === 7 || g === 8 || g === 9 ? g : null;

  const mergedDailyRewardDate =
    (local.dailyRewardDate ?? '') >= (remote.dailyRewardDate ?? '')
      ? local.dailyRewardDate
      : remote.dailyRewardDate;

  // Keep local-only wallpaper flag & custom data: avatar if present on this device
  const keepLocalCustomAvatar =
    local.customAvatarUrl && local.customAvatarUrl.startsWith('data:')
      ? local.customAvatarUrl
      : pref.customAvatarUrl ?? other.customAvatarUrl ?? null;

  const scheduleMap = new Map<string, PlatformLocalState['schedule'][number]>();
  for (const item of [...(other.schedule ?? []), ...(pref.schedule ?? [])]) {
    if (item && item.id) scheduleMap.set(item.id, item);
  }
  const mergedSchedule =
    scheduleMap.size > 0 ? Array.from(scheduleMap.values()) : createDefaultPlatformState().schedule;

  const colMap = new Map<string, PlatformLocalState['collections'][number]>();
  for (const c of [...(other.collections ?? []), ...(pref.collections ?? [])]) {
    if (!c || !c.id) continue;
    const prev = colMap.get(c.id);
    if (!prev) {
      colMap.set(c.id, c);
    } else {
      colMap.set(c.id, {
        ...c,
        vocabIds: uniqueStrings(prev.vocabIds, c.vocabIds),
      });
    }
  }

  return {
    themePreset: pref.themePreset ?? other.themePreset ?? 'sakura',
    targetJlpt: pref.targetJlpt ?? other.targetJlpt ?? 'N5',
    customAvatarUrl: keepLocalCustomAvatar,
    appearance: {
      customBgColor: pref.appearance?.customBgColor ?? other.appearance?.customBgColor ?? null,
      wallpaperPreset: pref.appearance?.wallpaperPreset ?? other.appearance?.wallpaperPreset ?? null,
      hasCustomWallpaper: Boolean(local.appearance?.hasCustomWallpaper),
      wallpaperOpacity: Number.isFinite(pref.appearance?.wallpaperOpacity)
        ? pref.appearance.wallpaperOpacity
        : DEFAULT_APPEARANCE.wallpaperOpacity,
      wallpaperBlur: Number.isFinite(pref.appearance?.wallpaperBlur)
        ? pref.appearance.wallpaperBlur
        : DEFAULT_APPEARANCE.wallpaperBlur,
    },
    musicVolume: Number.isFinite(pref.musicVolume) ? pref.musicVolume : 0.45,
    musicLoop: typeof pref.musicLoop === 'boolean' ? pref.musicLoop : true,
    soundMuted: typeof pref.soundMuted === 'boolean' ? pref.soundMuted : false,
    memberGrade: validGrade(pref.memberGrade) ?? validGrade(other.memberGrade),
    unlockedThcsGrades: Array.from(
      new Set(
        [...(local.unlockedThcsGrades ?? []), ...(remote.unlockedThcsGrades ?? [])].filter(
          (g): g is ThcsGrade => g === 6 || g === 7 || g === 8 || g === 9
        )
      )
    ).sort((a, b) => a - b),
    coins: Math.max(local.coins ?? 0, remote.coins ?? 0),
    gems: Math.max(local.gems ?? 0, remote.gems ?? 0),
    ownedShopItems: uniqueStrings(local.ownedShopItems, remote.ownedShopItems),
    equippedTitle: pref.equippedTitle ?? other.equippedTitle ?? null,
    equippedFrame: pref.equippedFrame ?? other.equippedFrame ?? null,
    completedMapNodes: uniqueStrings(local.completedMapNodes, remote.completedMapNodes),
    arenaSubmissions: unionById(local.arenaSubmissions, remote.arenaSubmissions, 120),
    competitionHistory: unionById(local.competitionHistory, remote.competitionHistory, 120),
    dictHistory: uniqueStrings(pref.dictHistory, other.dictHistory, 100),
    dictFavorites: uniqueStrings(local.dictFavorites, remote.dictFavorites, 400),
    completedThcsLessons: uniqueStrings(local.completedThcsLessons, remote.completedThcsLessons),
    thcsLearnedWords: uniqueStrings(local.thcsLearnedWords, remote.thcsLearnedWords),
    thcsBookmarkedWords: uniqueStrings(local.thcsBookmarkedWords, remote.thcsBookmarkedWords),
    thcsExerciseHistory: unionById(local.thcsExerciseHistory, remote.thcsExerciseHistory, 150),
    kanaMastered: uniqueStrings(local.kanaMastered, remote.kanaMastered),
    thcsStudySecondsByGrade: {
      6: Math.max(Number(local.thcsStudySecondsByGrade?.[6] ?? 0), Number(remote.thcsStudySecondsByGrade?.[6] ?? 0)),
      7: Math.max(Number(local.thcsStudySecondsByGrade?.[7] ?? 0), Number(remote.thcsStudySecondsByGrade?.[7] ?? 0)),
      8: Math.max(Number(local.thcsStudySecondsByGrade?.[8] ?? 0), Number(remote.thcsStudySecondsByGrade?.[8] ?? 0)),
      9: Math.max(Number(local.thcsStudySecondsByGrade?.[9] ?? 0), Number(remote.thcsStudySecondsByGrade?.[9] ?? 0)),
    },
    srsMap: mergeSrsMaps(local.srsMap, remote.srsMap),
    kanjiMastered: uniqueStrings(local.kanjiMastered, remote.kanjiMastered),
    kanjiBookmarks: uniqueStrings(local.kanjiBookmarks, remote.kanjiBookmarks),
    grammarBookmarks: uniqueStrings(local.grammarBookmarks, remote.grammarBookmarks),
    mistakes: unionById(local.mistakes, remote.mistakes, 200),
    jlptHistory: unionById(local.jlptHistory, remote.jlptHistory, 100),
    studyMinutesByDate: mergeNumberRecord(local.studyMinutesByDate, remote.studyMinutesByDate),
    dailyRewardDate: mergedDailyRewardDate ?? null,
    schedule: mergedSchedule,
    collections: Array.from(colMap.values()).slice(0, 50),
    completedMissionsByDate: mergeStringArrayRecord(
      local.completedMissionsByDate,
      remote.completedMissionsByDate
    ),
    customKanji: (() => {
      const m = new Map<string, PlatformLocalState['customKanji'][number]>();
      for (const k of [...(other.customKanji ?? []), ...(pref.customKanji ?? [])]) {
        if (k && k.char) m.set(k.char, k);
      }
      return Array.from(m.values()).slice(0, 200);
    })(),
    customJlptQuestions: unionById(local.customJlptQuestions, remote.customJlptQuestions, 200),
  };
}

// =========================================================================
// Persistent Offline Retry Queue (localStorage)
// =========================================================================

export function loadSyncQueue(): SyncQueueTask[] {
  try {
    const raw = localStorage.getItem(SYNC_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SyncQueueTask[]) : [];
  } catch {
    return [];
  }
}

export function saveSyncQueue(tasks: SyncQueueTask[]): void {
  try {
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(tasks.slice(-250)));
  } catch {
    // ignore storage quota errors
  }
}

export function enqueueSyncTask(task: SyncQueueTask): SyncQueueTask[] {
  const queue = loadSyncQueue();
  // Deduplicate single-slot tasks (profile, platform, progress per vocabId) to avoid redundant writes
  const filtered = queue.filter((existing) => {
    if (existing.ownerId !== task.ownerId) return true;
    if (task.kind === 'profile' && existing.kind === 'profile') return false;
    if (task.kind === 'platform' && existing.kind === 'platform') return false;
    if (
      task.kind === 'progress' &&
      existing.kind === 'progress' &&
      existing.payload.vocabId === task.payload.vocabId
    ) {
      return false;
    }
    if (existing.id === task.id) return false;
    return true;
  });
  filtered.push(task);
  saveSyncQueue(filtered);
  return filtered;
}

export function removeSyncTask(taskId: string): SyncQueueTask[] {
  const filtered = loadSyncQueue().filter((t) => t.id !== taskId);
  saveSyncQueue(filtered);
  return filtered;
}

export function countSyncTasksForUser(ownerId: string | null | undefined): number {
  if (!ownerId) return 0;
  return loadSyncQueue().filter((t) => t.ownerId === ownerId).length;
}
