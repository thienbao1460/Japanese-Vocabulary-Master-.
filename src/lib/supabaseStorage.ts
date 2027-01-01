import { RealtimeChannel } from '@supabase/supabase-js';
import {
  ActivityEvent,
  GrammarSection,
  LeaderboardEntry,
  PlatformLocalState,
  QuizResult,
  ThcsGrade,
  UserProfile,
  VocabDeck,
  VocabItem,
  VocabProgress,
} from '../types';
import { supabase, supabaseEnabled } from './supabase';
import { DEFAULT_AVATAR_URL, MyLeaderboardSyncPayload, PublicCatalog, UserCloudData } from './storage';
import {
  CloudPlatformSettings,
  parsePlatformFromCloud,
  PLATFORM_SCHEMA_VERSION,
  serializePlatformForCloud,
} from './syncEngine';

function safeId(input: string, fallbackPrefix: string): string {
  const cleaned = input.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `${fallbackPrefix}_${Date.now().toString(36)}`;
}

function truncate(val: string | null | undefined, max: number): string {
  if (!val) return '';
  return String(val).slice(0, max);
}

function toSafeInt(val: unknown, min: number, max: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function toMillis(val: unknown): number {
  if (!val) return Date.now();
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const t = Date.parse(val);
    return Number.isFinite(t) ? t : Date.now();
  }
  return Date.now();
}

function normalizeAvatarUrl(url: unknown): string {
  if (!url || typeof url !== 'string') return DEFAULT_AVATAR_URL;
  if (url.includes('/src/assets/images/avatar_learner_default_')) return DEFAULT_AVATAR_URL;
  return url;
}

function sanitizePublicAvatar(url: string | null | undefined): string {
  if (!url || typeof url !== 'string') return '';
  if (url.startsWith('data:')) return '';
  if (url.includes('/src/assets/images/')) return '';
  return truncate(url, 500);
}

let hasWarnedMissingSchema = false;

export function isSupabaseMissingTableError(
  err: { code?: string | null; message?: string | null } | null | undefined
): boolean {
  if (!err) return false;
  const code = String(err.code ?? '').toUpperCase();
  if (code === 'PGRST205' || code === '42P01') return true;
  const msg = String(err.message ?? '').toLowerCase();
  return (
    msg.includes('could not find the table') ||
    msg.includes('in the schema cache') ||
    (msg.includes('relation') && msg.includes('does not exist'))
  );
}

function warnMissingSchemaOnce(tableHint: string): void {
  if (hasWarnedMissingSchema) return;
  hasWarnedMissingSchema = true;
  console.warn(
    `[Supabase] Chưa tìm thấy bảng (${tableHint}). Hãy mở Supabase Dashboard → SQL Editor → chạy file supabase/migrations/001_initial_schema.sql (kèm lệnh NOTIFY pgrst, 'reload schema'; ở cuối).`
  );
}

// =========================================================================
// Public Shared Excel Catalog (Read by everyone, Written ONLY by Admin)
// =========================================================================

export async function loadPublicCatalogSupabase(): Promise<PublicCatalog> {
  if (!supabase || !supabaseEnabled) return { decks: [], vocab: [], grammar: [] };

  const [decksRes, vocabRes, grammarRes] = await Promise.all([
    supabase
      .from('public_decks')
      .select('id, title, description, source_file_name, vocab_count, grammar_count, created_at, updated_at')
      .order('updated_at', { ascending: false })
      .limit(50),
    supabase
      .from('public_vocab')
      .select('id, deck_id, kanji, hiragana, romaji, meaning, note, category, raw_index, created_at, updated_at')
      .order('raw_index', { ascending: true })
      .limit(3000),
    supabase
      .from('public_grammar')
      .select('id, deck_id, sheet_name, title, category, headers, rows_serialized, notes, raw_index, created_at')
      .order('raw_index', { ascending: true })
      .limit(300),
  ]);

  const firstErr = decksRes.error ?? vocabRes.error ?? grammarRes.error;
  if (firstErr) {
    if (isSupabaseMissingTableError(firstErr)) {
      warnMissingSchemaOnce('public_decks / public_vocab / public_grammar');
      return { decks: [], vocab: [], grammar: [] };
    }
    throw new Error(firstErr.message);
  }

  const decks: VocabDeck[] = (decksRes.data ?? []).map((x) => ({
    id: String(x.id),
    title: String(x.title ?? ''),
    description: String(x.description ?? ''),
    sourceFileName: String(x.source_file_name ?? ''),
    vocabCount: Number(x.vocab_count ?? 0),
    grammarCount: Number(x.grammar_count ?? 0),
    createdAt: toMillis(x.created_at),
    updatedAt: toMillis(x.updated_at),
  }));

  const vocab: VocabItem[] = (vocabRes.data ?? []).map((x) => ({
    id: String(x.id),
    deckId: String(x.deck_id ?? ''),
    kanji: String(x.kanji ?? ''),
    hiragana: String(x.hiragana ?? ''),
    romaji: String(x.romaji ?? ''),
    meaning: String(x.meaning ?? ''),
    note: String(x.note ?? ''),
    category: String(x.category ?? ''),
    rawIndex: Number(x.raw_index ?? 0),
    isMastered: false,
    isFavorite: false,
    reviewCount: 0,
    correctCount: 0,
    wrongCount: 0,
    lastReviewedAt: null,
    createdAt: toMillis(x.created_at),
    updatedAt: toMillis(x.updated_at),
  }));

  const grammar: GrammarSection[] = (grammarRes.data ?? []).map((x) => {
    const rowsRaw = Array.isArray(x.rows_serialized) ? (x.rows_serialized as Array<Record<string, unknown> | string[]>) : [];
    const rows = rowsRaw.map((r) => {
      if (Array.isArray(r)) return r.map((c) => String(c ?? ''));
      const cells = Array.isArray(r?.cells) ? r.cells : [];
      return cells.map((c) => String(c ?? ''));
    });
    return {
      id: String(x.id),
      deckId: String(x.deck_id ?? ''),
      sheetName: String(x.sheet_name ?? ''),
      title: String(x.title ?? ''),
      category: String(x.category ?? 'Ngữ pháp'),
      headers: Array.isArray(x.headers) ? x.headers.map(String) : [],
      rows,
      notes: Array.isArray(x.notes) ? x.notes.map(String) : [],
      rawIndex: Number(x.raw_index ?? 0),
      createdAt: toMillis(x.created_at),
    };
  });

  return { decks, vocab, grammar };
}

export async function publishDeckSupabase(uid: string, deck: VocabDeck): Promise<void> {
  if (!supabase || !uid) return;
  const { error } = await supabase.from('public_decks').upsert({
    id: safeId(deck.id, 'deck'),
    created_by: uid,
    title: truncate(deck.title, 120) || 'Bộ từ vựng',
    description: truncate(deck.description, 300),
    source_file_name: truncate(deck.sourceFileName, 160),
    vocab_count: Math.max(0, Math.floor(deck.vocabCount)),
    grammar_count: Math.max(0, Math.floor(deck.grammarCount)),
  });
  if (error) throw new Error(error.message);
}

export async function publishVocabBatchSupabase(uid: string, items: VocabItem[]): Promise<void> {
  if (!supabase || !uid || items.length === 0) return;
  const CHUNK = 250;
  for (let i = 0; i < items.length; i += CHUNK) {
    const rows = items.slice(i, i + CHUNK).map((item) => ({
      id: safeId(item.id, 'v'),
      created_by: uid,
      deck_id: safeId(item.deckId, 'deck'),
      kanji: truncate(item.kanji, 120),
      hiragana: truncate(item.hiragana, 160),
      romaji: truncate(item.romaji, 160),
      meaning: truncate(item.meaning, 400),
      note: truncate(item.note, 400),
      category: truncate(item.category, 100),
      raw_index: Math.max(0, Math.floor(item.rawIndex)),
    }));
    const { error } = await supabase.from('public_vocab').upsert(rows);
    if (error) throw new Error(error.message);
  }
}

export async function updatePublicVocabSupabase(item: VocabItem): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('public_vocab')
    .update({
      kanji: truncate(item.kanji, 120),
      hiragana: truncate(item.hiragana, 160),
      romaji: truncate(item.romaji, 160),
      meaning: truncate(item.meaning, 400),
      note: truncate(item.note, 400),
      category: truncate(item.category, 100),
    })
    .eq('id', safeId(item.id, 'v'));
  if (error) throw new Error(error.message);
}

export async function deletePublicVocabSupabase(vocabId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('public_vocab').delete().eq('id', safeId(vocabId, 'v'));
  if (error) throw new Error(error.message);
}

export async function publishGrammarBatchSupabase(
  uid: string,
  sections: GrammarSection[]
): Promise<void> {
  if (!supabase || !uid || sections.length === 0) return;
  const CHUNK = 100;
  for (let i = 0; i < sections.length; i += CHUNK) {
    const rows = sections.slice(i, i + CHUNK).map((sec) => ({
      id: safeId(sec.id, 'g'),
      created_by: uid,
      deck_id: safeId(sec.deckId, 'deck'),
      sheet_name: truncate(sec.sheetName, 80),
      title: truncate(sec.title, 160),
      category: truncate(sec.category, 80),
      headers: sec.headers.slice(0, 20).map((h) => truncate(h, 120)),
      rows_serialized: sec.rows.slice(0, 120).map((r) => ({
        cells: r.slice(0, 20).map((c) => truncate(c, 220)),
      })),
      notes: sec.notes.slice(0, 30).map((n) => truncate(n, 400)),
      raw_index: Math.max(0, Math.floor(sec.rawIndex)),
    }));
    const { error } = await supabase.from('public_grammar').upsert(rows);
    if (error) throw new Error(error.message);
  }
}

export async function deletePublicDeckSupabase(deckId: string): Promise<void> {
  if (!supabase) return;
  // ON DELETE CASCADE automatically removes child public_vocab and public_grammar rows
  const { error } = await supabase.from('public_decks').delete().eq('id', safeId(deckId, 'deck'));
  if (error) throw new Error(error.message);
}

// =========================================================================
// Private Per-User Data (Strict RLS: auth.uid() = user_id)
// =========================================================================

function mapProfileRow(
  p: Record<string, unknown>,
  settings?: Record<string, unknown> | null
): UserProfile {
  return {
    displayName: String(p.full_name ?? 'Học viên tiếng Nhật'),
    avatarUrl: normalizeAvatarUrl(p.avatar_url),
    xp: Number(p.xp ?? 0),
    streakDays: Number(p.streak_days ?? 0),
    longestStreak: Number(p.longest_streak ?? 0),
    lastStudyDate: p.last_study_date ? String(p.last_study_date) : null,
    dailyWordGoal: Number(p.daily_word_goal ?? 15),
    dailyXpGoal: Number(p.daily_xp_goal ?? 100),
    theme: settings?.theme === 'dark' ? 'dark' : 'light',
    updatedAt: toMillis(p.updated_at),
  };
}

function mapSettingsRow(s: Record<string, unknown>): CloudPlatformSettings {
  const rawState = s.platform_state;
  const stateJson =
    typeof rawState === 'string'
      ? rawState
      : rawState && typeof rawState === 'object'
        ? JSON.stringify(rawState)
        : '{}';
  return {
    schemaVersion: PLATFORM_SCHEMA_VERSION,
    clientUpdatedAt: Number(s.client_updated_at ?? 0),
    stateJson,
    state: parsePlatformFromCloud(stateJson),
    updatedAt: toMillis(s.updated_at),
  };
}

export async function loadUserCloudDataSupabase(uid: string): Promise<UserCloudData | null> {
  if (!supabase || !uid) return null;

  const [profileRes, settingsRes, vocabRes, quizRes, activityRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, username, avatar_url, grade, role, xp, level, streak_days, longest_streak, last_study_date, daily_word_goal, daily_xp_goal, updated_at')
      .eq('id', uid)
      .maybeSingle(),
    supabase
      .from('user_settings')
      .select('theme, theme_preset, target_jlpt, platform_state, client_updated_at, updated_at')
      .eq('user_id', uid)
      .maybeSingle(),
    supabase
      .from('vocabulary_progress')
      .select('vocabulary_id, learned, favorite, review_count, correct_count, wrong_count, last_reviewed_at, client_updated_at, updated_at')
      .eq('user_id', uid)
      .limit(3000),
    supabase
      .from('quiz_history')
      .select('id, deck_id, title, difficulty, total_questions, score, correct_answers, wrong_answers, duration_seconds, time_limit_minutes, wrong_items, completed_at')
      .eq('user_id', uid)
      .order('completed_at', { ascending: false })
      .limit(100),
    supabase
      .from('activity_events')
      .select('id, dedupe_key, type, title, xp_earned, date_key, created_at')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(200),
  ]);

  const firstErr =
    profileRes.error ?? settingsRes.error ?? vocabRes.error ?? quizRes.error ?? activityRes.error;
  if (firstErr) {
    if (isSupabaseMissingTableError(firstErr)) {
      warnMissingSchemaOnce('profiles / user_settings / vocabulary_progress');
      return null;
    }
    throw new Error(firstErr.message);
  }

  if (
    !profileRes.data &&
    !settingsRes.data &&
    (vocabRes.data?.length ?? 0) === 0 &&
    (quizRes.data?.length ?? 0) === 0 &&
    (activityRes.data?.length ?? 0) === 0
  ) {
    return null;
  }

  const profile = profileRes.data
    ? mapProfileRow(profileRes.data, settingsRes.data ?? null)
    : undefined;
  const platformSettings = settingsRes.data ? mapSettingsRow(settingsRes.data) : null;

  const progressMap: Record<string, VocabProgress> = {};
  for (const row of vocabRes.data ?? []) {
    const vocabId = String(row.vocabulary_id);
    progressMap[vocabId] = {
      vocabId,
      isMastered: Boolean(row.learned),
      isFavorite: Boolean(row.favorite),
      reviewCount: Number(row.review_count ?? 0),
      correctCount: Number(row.correct_count ?? 0),
      wrongCount: Number(row.wrong_count ?? 0),
      lastReviewedAt: row.last_reviewed_at ? toMillis(row.last_reviewed_at) : null,
      updatedAt: Number(row.client_updated_at ?? 0) || toMillis(row.updated_at),
    };
  }

  const quizzes: QuizResult[] = (quizRes.data ?? []).map((x) => {
    const wrongRaw = Array.isArray(x.wrong_items) ? (x.wrong_items as Array<Record<string, unknown>>) : [];
    return {
      id: String(x.id),
      deckId: String(x.deck_id ?? 'all'),
      title: String(x.title ?? ''),
      difficulty: (x.difficulty as QuizResult['difficulty']) ?? 'basic',
      totalQuestions: Number(x.total_questions ?? 1),
      correctCount: Number(x.correct_answers ?? 0),
      wrongCount: Number(x.wrong_answers ?? 0),
      score: Number(x.score ?? 0),
      durationSeconds: Number(x.duration_seconds ?? 0),
      timeLimitMinutes: Number(x.time_limit_minutes ?? 0),
      wrongItems: wrongRaw.map((w) => ({
        vocabId: String(w.vocabId ?? ''),
        question: String(w.question ?? ''),
        userAnswer: String(w.userAnswer ?? ''),
        correctAnswer: String(w.correctAnswer ?? ''),
        explanation: String(w.explanation ?? ''),
        mode: String(w.mode ?? ''),
      })),
      createdAt: toMillis(x.completed_at),
    };
  });

  const activities: ActivityEvent[] = (activityRes.data ?? []).map((x) => ({
    id: String(x.id),
    dedupeKey: String(x.dedupe_key ?? x.id),
    type: (x.type as ActivityEvent['type']) ?? 'vocab_review',
    title: String(x.title ?? ''),
    xpEarned: Number(x.xp_earned ?? 0),
    dateKey: String(x.date_key ?? ''),
    createdAt: toMillis(x.created_at),
  }));

  return {
    profile,
    platformSettings,
    progressMap,
    quizzes,
    activities,
    awardedKeys: activities.map((a) => a.dedupeKey),
  };
}

const inFlightUserSettingsWrite = new Map<string, Promise<unknown>>();

async function runSerializedUserSettingsWrite<T>(uid: string, fn: () => Promise<T>): Promise<T> {
  const prev = inFlightUserSettingsWrite.get(uid) ?? Promise.resolve();
  const next = prev.catch(() => undefined).then(fn);
  inFlightUserSettingsWrite.set(uid, next);
  try {
    return await next;
  } finally {
    if (inFlightUserSettingsWrite.get(uid) === next) {
      inFlightUserSettingsWrite.delete(uid);
    }
  }
}

async function upsertUserSettingsSafe(
  uid: string,
  payload: Record<string, unknown>
): Promise<void> {
  if (!supabase || !uid) return;
  await runSerializedUserSettingsWrite(uid, async () => {
    if (!supabase) return;
    const { error } = await supabase
      .from('user_settings')
      .upsert({ user_id: uid, ...payload }, { onConflict: 'user_id' });
    if (error) {
      const lower = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
      if (lower.includes('23505') || lower.includes('user_settings_pkey')) {
        const { error: updErr } = await supabase
          .from('user_settings')
          .update(payload)
          .eq('user_id', uid);
        if (updErr) throw new Error(updErr.message);
        return;
      }
      throw new Error(error.message);
    }
  });
}

export async function syncProfileSupabase(uid: string, profile: UserProfile): Promise<void> {
  if (!supabase || !uid) return;
  const safeAvatar = profile.avatarUrl.startsWith('data:') ? '' : truncate(profile.avatarUrl, 500);
  const { error: pErr } = await supabase
    .from('profiles')
    .update({
      full_name: truncate(profile.displayName, 80) || 'Học viên',
      avatar_url: safeAvatar,
      xp: toSafeInt(profile.xp, 0, 10000000),
      streak_days: toSafeInt(profile.streakDays, 0, 10000),
      longest_streak: toSafeInt(profile.longestStreak, 0, 10000),
      last_study_date: profile.lastStudyDate ? truncate(profile.lastStudyDate, 12) : null,
      daily_word_goal: toSafeInt(profile.dailyWordGoal, 1, 200),
      daily_xp_goal: toSafeInt(profile.dailyXpGoal, 10, 2000),
    })
    .eq('id', uid);
  if (pErr) throw new Error(pErr.message);

  await upsertUserSettingsSafe(uid, {
    theme: profile.theme === 'dark' ? 'dark' : 'light',
  });
}

export async function saveUserProgressBatchSupabase(
  uid: string,
  items: VocabProgress[]
): Promise<void> {
  if (!supabase || !uid || items.length === 0) return;
  const rows = items.map((progress) => {
    const vocabId = safeId(progress.vocabId, 'v');
    return {
      id: `${uid}_${vocabId}`,
      user_id: uid,
      vocabulary_id: vocabId,
      learned: Boolean(progress.isMastered),
      favorite: Boolean(progress.isFavorite),
      review_count: toSafeInt(progress.reviewCount, 0, 1000000),
      correct_count: toSafeInt(progress.correctCount, 0, 1000000),
      wrong_count: toSafeInt(progress.wrongCount, 0, 1000000),
      last_reviewed_at: progress.lastReviewedAt ? new Date(progress.lastReviewedAt).toISOString() : null,
      client_updated_at: toSafeInt(progress.updatedAt || Date.now(), 0, 9999999999999),
    };
  });
  const { error } = await supabase
    .from('vocabulary_progress')
    .upsert(rows, { onConflict: 'user_id,vocabulary_id' });
  if (error) throw new Error(error.message);
}

export async function saveUserProgressSupabase(uid: string, progress: VocabProgress): Promise<void> {
  return saveUserProgressBatchSupabase(uid, [progress]);
}

export async function saveQuizResultsBatchSupabase(
  uid: string,
  items: QuizResult[]
): Promise<void> {
  if (!supabase || !uid || items.length === 0) return;
  const rows = items.map((quiz) => {
    const id = safeId(quiz.id, 'q');
    return {
      id,
      user_id: uid,
      quiz_id: id,
      deck_id: safeId(quiz.deckId || 'all', 'deck'),
      title: truncate(quiz.title, 160),
      difficulty: quiz.difficulty,
      total_questions: Math.max(1, Math.floor(quiz.totalQuestions)),
      score: toSafeInt(quiz.score, 0, 100),
      correct_answers: toSafeInt(quiz.correctCount, 0, 5000),
      wrong_answers: toSafeInt(quiz.wrongCount, 0, 5000),
      duration_seconds: toSafeInt(quiz.durationSeconds, 0, 86400),
      time_limit_minutes: toSafeInt(quiz.timeLimitMinutes, 0, 300),
      wrong_items: quiz.wrongItems.slice(0, 40),
      completed_at: new Date(quiz.createdAt || Date.now()).toISOString(),
    };
  });
  const { error } = await supabase.from('quiz_history').upsert(rows);
  if (error) throw new Error(error.message);
}

export async function saveQuizResultSupabase(uid: string, quiz: QuizResult): Promise<void> {
  return saveQuizResultsBatchSupabase(uid, [quiz]);
}

export async function saveActivitiesBatchSupabase(
  uid: string,
  items: ActivityEvent[]
): Promise<void> {
  if (!supabase || !uid || items.length === 0) return;
  const seen = new Set<string>();
  const rows = [];
  for (const activity of items) {
    const dedupe = safeId(activity.dedupeKey || activity.id, 'act');
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    rows.push({
      id: `${uid}_${dedupe}`,
      user_id: uid,
      dedupe_key: dedupe,
      type: activity.type,
      title: truncate(activity.title, 160),
      xp_earned: toSafeInt(activity.xpEarned, 0, 500),
      date_key: truncate(activity.dateKey, 12),
      created_at: new Date(activity.createdAt || Date.now()).toISOString(),
    });
  }
  if (rows.length === 0) return;
  const { error } = await supabase
    .from('activity_events')
    .upsert(rows, { onConflict: 'user_id,dedupe_key' });
  if (error) throw new Error(error.message);
}

export async function saveActivitySupabase(uid: string, activity: ActivityEvent): Promise<void> {
  return saveActivitiesBatchSupabase(uid, [activity]);
}

/**
 * Saves the normalized platform state into `user_settings.platform_state` AND
 * projects Kanji / Grammar / THCS lessons into their dedicated relational tables
 * (`learning_progress`, `kanji_progress`, `grammar_progress`) for clean SQL querying!
 */
export async function savePlatformSettingsSupabase(
  uid: string,
  stateOrJson: PlatformLocalState | string,
  clientUpdatedAt = Date.now()
): Promise<string> {
  if (!supabase || !uid) return '';
  const stateJson =
    typeof stateOrJson === 'string' ? stateOrJson : serializePlatformForCloud(stateOrJson);
  const parsedState =
    typeof stateOrJson === 'string' ? parsePlatformFromCloud(stateJson) : stateOrJson;
  const safeTs = toSafeInt(clientUpdatedAt, 0, 9999999999999);

  await upsertUserSettingsSafe(uid, {
    theme_preset: parsedState?.themePreset ?? 'sakura',
    target_jlpt: parsedState?.targetJlpt ?? 'N5',
    platform_state: parsedState ? JSON.parse(stateJson) : {},
    client_updated_at: safeTs,
  });

  // Best-effort projections to normalized relational tables run in parallel in the background
  // so they NEVER block sync completion or trigger unnecessary profiles realtime echoes.
  if (parsedState && supabase) {
    const client = supabase;
    const backgroundTasks: PromiseLike<unknown>[] = [];

    const lessonRows = (parsedState.completedThcsLessons ?? []).slice(0, 200).map((lessonId) => {
      const m = lessonId.match(/g([6-9])/i);
      const grade = m ? Number(m[1]) : parsedState.memberGrade;
      return {
        id: `${uid}_${safeId(lessonId, 'l')}`,
        user_id: uid,
        grade: grade && grade >= 6 && grade <= 9 ? grade : null,
        lesson_id: safeId(lessonId, 'l'),
        completed: true,
        score: 100,
      };
    });
    if (lessonRows.length > 0) {
      backgroundTasks.push(
        client.from('learning_progress').upsert(lessonRows, { onConflict: 'user_id,lesson_id' })
      );
    }

    const kanjiSet = new Set([
      ...(parsedState.kanjiMastered ?? []),
      ...(parsedState.kanjiBookmarks ?? []),
    ]);
    const kanjiRows = Array.from(kanjiSet).slice(0, 500).map((k) => ({
      id: `${uid}_${k}`,
      user_id: uid,
      kanji_id: k,
      mastered: (parsedState.kanjiMastered ?? []).includes(k),
      bookmarked: (parsedState.kanjiBookmarks ?? []).includes(k),
    }));
    if (kanjiRows.length > 0) {
      backgroundTasks.push(
        client.from('kanji_progress').upsert(kanjiRows, { onConflict: 'user_id,kanji_id' })
      );
    }

    const grammarRows = (parsedState.grammarBookmarks ?? []).slice(0, 300).map((gId) => ({
      id: `${uid}_${safeId(gId, 'g')}`,
      user_id: uid,
      grammar_id: safeId(gId, 'g'),
      completed: false,
      bookmarked: true,
    }));
    if (grammarRows.length > 0) {
      backgroundTasks.push(
        client.from('grammar_progress').upsert(grammarRows, { onConflict: 'user_id,grammar_id' })
      );
    }

    if (backgroundTasks.length > 0) {
      void Promise.allSettled(backgroundTasks);
    }
  }

  return stateJson;
}

// =========================================================================
// Real-time Cross-Device Sync via Supabase Realtime (postgres_changes)
// =========================================================================

export function subscribeUserRealtimeSupabase(
  uid: string,
  callbacks: {
    onProfile: (profile: Omit<UserProfile, 'theme'> & { theme?: 'light' | 'dark' }) => void;
    onTheme?: (theme: 'light' | 'dark') => void;
    onSettings: (settings: CloudPlatformSettings) => void;
    onVocabProgress: (progress: VocabProgress) => void;
    onQuiz: (quiz: QuizResult) => void;
    onActivity: (activity: ActivityEvent) => void;
  }
): () => void {
  if (!supabase || !uid) return () => undefined;

  const channel: RealtimeChannel = supabase
    .channel(`sync-user-${uid}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'profiles', filter: `id=eq.${uid}` },
      (payload) => {
        if (payload.new && typeof payload.new === 'object') {
          // `profiles` table does not store `theme` (it lives in `user_settings`),
          // so omit `theme` here to avoid overwriting dark mode back to light.
          const { theme: _ignoredTheme, ...profileWithoutTheme } = mapProfileRow(
            payload.new as Record<string, unknown>
          );
          callbacks.onProfile(profileWithoutTheme);
        }
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'user_settings', filter: `user_id=eq.${uid}` },
      (payload) => {
        if (payload.new && typeof payload.new === 'object') {
          const row = payload.new as Record<string, unknown>;
          if (row.theme === 'dark' || row.theme === 'light') {
            callbacks.onTheme?.(row.theme);
          }
          callbacks.onSettings(mapSettingsRow(row));
        }
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'vocabulary_progress', filter: `user_id=eq.${uid}` },
      (payload) => {
        if (payload.new && typeof payload.new === 'object') {
          const row = payload.new as Record<string, unknown>;
          const vocabId = String(row.vocabulary_id ?? '');
          if (!vocabId) return;
          callbacks.onVocabProgress({
            vocabId,
            isMastered: Boolean(row.learned),
            isFavorite: Boolean(row.favorite),
            reviewCount: Number(row.review_count ?? 0),
            correctCount: Number(row.correct_count ?? 0),
            wrongCount: Number(row.wrong_count ?? 0),
            lastReviewedAt: row.last_reviewed_at ? toMillis(row.last_reviewed_at) : null,
            updatedAt: Number(row.client_updated_at ?? 0) || toMillis(row.updated_at),
          });
        }
      }
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'quiz_history', filter: `user_id=eq.${uid}` },
      (payload) => {
        if (payload.new && typeof payload.new === 'object') {
          const x = payload.new as Record<string, unknown>;
          const wrongRaw = Array.isArray(x.wrong_items) ? (x.wrong_items as Array<Record<string, unknown>>) : [];
          callbacks.onQuiz({
            id: String(x.id ?? ''),
            deckId: String(x.deck_id ?? 'all'),
            title: String(x.title ?? ''),
            difficulty: (x.difficulty as QuizResult['difficulty']) ?? 'basic',
            totalQuestions: Number(x.total_questions ?? 1),
            correctCount: Number(x.correct_answers ?? 0),
            wrongCount: Number(x.wrong_answers ?? 0),
            score: Number(x.score ?? 0),
            durationSeconds: Number(x.duration_seconds ?? 0),
            timeLimitMinutes: Number(x.time_limit_minutes ?? 0),
            wrongItems: wrongRaw.map((w) => ({
              vocabId: String(w.vocabId ?? ''),
              question: String(w.question ?? ''),
              userAnswer: String(w.userAnswer ?? ''),
              correctAnswer: String(w.correctAnswer ?? ''),
              explanation: String(w.explanation ?? ''),
              mode: String(w.mode ?? ''),
            })),
            createdAt: toMillis(x.completed_at),
          });
        }
      }
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'activity_events', filter: `user_id=eq.${uid}` },
      (payload) => {
        if (payload.new && typeof payload.new === 'object') {
          const x = payload.new as Record<string, unknown>;
          callbacks.onActivity({
            id: String(x.id ?? ''),
            dedupeKey: String(x.dedupe_key ?? x.id ?? ''),
            type: (x.type as ActivityEvent['type']) ?? 'vocab_review',
            title: String(x.title ?? ''),
            xpEarned: Number(x.xp_earned ?? 0),
            dateKey: String(x.date_key ?? ''),
            createdAt: toMillis(x.created_at),
          });
        }
      }
    )
    .subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}

// =========================================================================
// Public Online Leaderboard (Zero PII · Admin moderation only)
// =========================================================================

export async function loadLeaderboardSupabase(): Promise<LeaderboardEntry[]> {
  if (!supabase || !supabaseEnabled) return [];
  const { data, error } = await supabase
    .from('leaderboard')
    .select('id, owner_id, display_name, avatar_url, grade, xp, level, streak_days, mastered_count, is_hidden, is_admin_managed, note, created_at, updated_at')
    .order('xp', { ascending: false })
    .limit(200);

  if (error) {
    if (isSupabaseMissingTableError(error)) {
      warnMissingSchemaOnce('leaderboard');
      return [];
    }
    throw new Error(error.message);
  }

  return (data ?? []).map((x) => {
    const rawGrade = Number(x.grade);
    const parsedGrade: ThcsGrade | null =
      rawGrade === 6 || rawGrade === 7 || rawGrade === 8 || rawGrade === 9 ? rawGrade : null;
    const rawAvatar = typeof x.avatar_url === 'string' ? x.avatar_url : '';
    return {
      id: String(x.id),
      ownerId: String(x.owner_id ?? x.id),
      displayName: String(x.display_name ?? 'Học viên'),
      avatarUrl:
        rawAvatar && !rawAvatar.startsWith('data:')
          ? normalizeAvatarUrl(rawAvatar)
          : DEFAULT_AVATAR_URL,
      xp: Number(x.xp ?? 0),
      level: Math.max(1, Number(x.level ?? 1)),
      streakDays: Number(x.streak_days ?? 0),
      masteredCount: Number(x.mastered_count ?? 0),
      grade: parsedGrade,
      isHidden: Boolean(x.is_hidden),
      isAdminManaged: Boolean(x.is_admin_managed),
      note: String(x.note ?? ''),
      createdAt: toMillis(x.created_at),
      updatedAt: toMillis(x.updated_at),
    };
  });
}

const inFlightLeaderboardSync = new Map<string, Promise<'created' | 'updated' | 'skipped'>>();

function isDuplicateKeyError(err: { code?: string | null; message?: string | null } | null | undefined): boolean {
  if (!err) return false;
  if (String(err.code ?? '') === '23505') return true;
  const msg = String(err.message ?? '').toLowerCase();
  return msg.includes('duplicate key') || msg.includes('leaderboard_pkey');
}

async function runSyncMyLeaderboardSupabase(
  uid: string,
  payload: MyLeaderboardSyncPayload
): Promise<'created' | 'updated' | 'skipped'> {
  if (!supabase || !uid) return 'skipped';
  const safeName = truncate(String(payload.displayName ?? '').trim(), 80) || 'Học viên tiếng Nhật';
  const safeAvatar = sanitizePublicAvatar(payload.avatarUrl);
  const safeXp = toSafeInt(payload.xp, 0, 10000000);
  const safeLevel = toSafeInt(payload.level, 1, 1000);
  const safeStreak = toSafeInt(payload.streakDays, 0, 10000);
  const safeMastered = toSafeInt(payload.masteredCount, 0, 50000);
  const safeGrade: ThcsGrade | null =
    payload.grade === 6 || payload.grade === 7 || payload.grade === 8 || payload.grade === 9
      ? payload.grade
      : null;

  const patch: Record<string, unknown> = {
    display_name: safeName,
    avatar_url: safeAvatar,
    xp: safeXp,
    level: safeLevel,
    streak_days: safeStreak,
    mastered_count: safeMastered,
  };
  if (safeGrade !== null) patch.grade = safeGrade;

  const { data: existing, error: existingErr } = await supabase
    .from('leaderboard')
    .select('display_name, avatar_url, grade, xp, level, streak_days, mastered_count')
    .eq('id', uid)
    .maybeSingle();

  if (existingErr) {
    if (isSupabaseMissingTableError(existingErr)) {
      warnMissingSchemaOnce('leaderboard');
      return 'skipped';
    }
    throw new Error(existingErr.message);
  }

  if (!existing) {
    const { error } = await supabase.from('leaderboard').insert({
      id: uid,
      owner_id: uid,
      display_name: safeName,
      avatar_url: safeAvatar,
      grade: safeGrade,
      xp: safeXp,
      level: safeLevel,
      streak_days: safeStreak,
      mastered_count: safeMastered,
      is_hidden: false,
      is_admin_managed: false,
      note: '',
    });
    if (!error) return 'created';
    // Race condition (e.g. two tabs or concurrent syncs inserted first) -> safely update stats only
    if (isDuplicateKeyError(error)) {
      const { error: updateErr } = await supabase.from('leaderboard').update(patch).eq('id', uid);
      if (updateErr) throw new Error(updateErr.message);
      return 'updated';
    }
    throw new Error(error.message);
  }

  const unchanged =
    String(existing.display_name ?? '') === safeName &&
    String(existing.avatar_url ?? '') === safeAvatar &&
    Number(existing.xp ?? 0) === safeXp &&
    Number(existing.level ?? 1) === safeLevel &&
    Number(existing.streak_days ?? 0) === safeStreak &&
    Number(existing.mastered_count ?? 0) === safeMastered &&
    (safeGrade === null || Number(existing.grade) === safeGrade);

  if (unchanged) return 'skipped';

  const { error } = await supabase.from('leaderboard').update(patch).eq('id', uid);
  if (error) throw new Error(error.message);
  return 'updated';
}

export function syncMyLeaderboardSupabase(
  uid: string,
  payload: MyLeaderboardSyncPayload
): Promise<'created' | 'updated' | 'skipped'> {
  if (!supabase || !uid) return Promise.resolve('skipped');
  const prev = inFlightLeaderboardSync.get(uid) ?? Promise.resolve('skipped');
  const next = prev
    .catch(() => 'skipped' as const)
    .then(() => runSyncMyLeaderboardSupabase(uid, payload));
  inFlightLeaderboardSync.set(uid, next);
  next.finally(() => {
    if (inFlightLeaderboardSync.get(uid) === next) {
      inFlightLeaderboardSync.delete(uid);
    }
  });
  return next;
}

export async function adminUpdateLeaderboardModerationSupabase(
  entryId: string,
  moderation: { isHidden: boolean; note: string }
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('leaderboard')
    .update({
      is_hidden: Boolean(moderation.isHidden),
      note: truncate(String(moderation.note ?? '').trim(), 160),
    })
    .eq('id', entryId);
  if (error) throw new Error(error.message);
}

export async function adminDeleteLeaderboardSupabase(entryId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('leaderboard').delete().eq('id', entryId);
  if (error) throw new Error(error.message);
}
