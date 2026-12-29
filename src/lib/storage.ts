import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query as fsQuery,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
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
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  CloudPlatformSettings,
  parsePlatformFromCloud,
  PLATFORM_SCHEMA_VERSION,
  PLATFORM_SETTINGS_DOC_ID,
  serializePlatformForCloud,
} from './syncEngine';
import defaultAvatarImg from '../assets/images/avatar_learner_default_1798347885436.jpg';

const STORAGE_KEYS = {
  profile: 'jvm_profile_v1',
  decks: 'jvm_decks_v1',
  vocab: 'jvm_vocab_v1',
  grammar: 'jvm_grammar_v1',
  progress: 'jvm_progress_v1',
  quizzes: 'jvm_quizzes_v1',
  activities: 'jvm_activities_v1',
  awardedKeys: 'jvm_awarded_keys_v1',
};

export const DEFAULT_AVATAR_URL = defaultAvatarImg;

function normalizeAvatarUrl(url: unknown): string {
  if (!url || typeof url !== 'string') return DEFAULT_AVATAR_URL;
  if (url.includes('/src/assets/images/avatar_learner_default_')) return DEFAULT_AVATAR_URL;
  return url;
}

export function createDefaultProfile(): UserProfile {
  return {
    displayName: 'Học viên tiếng Nhật',
    avatarUrl: DEFAULT_AVATAR_URL,
    xp: 0,
    streakDays: 0,
    longestStreak: 0,
    lastStudyDate: null,
    dailyWordGoal: 15,
    dailyXpGoal: 100,
    theme: 'light',
    updatedAt: 0,
  };
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('LocalStorage write warning:', err);
  }
}

export interface PersistedWorkspace {
  profile: UserProfile;
  decks: VocabDeck[];
  vocab: VocabItem[];
  grammar: GrammarSection[];
  progressMap: Record<string, VocabProgress>;
  quizzes: QuizResult[];
  activities: ActivityEvent[];
  awardedKeys: string[];
}

export interface PublicCatalog {
  decks: VocabDeck[];
  vocab: VocabItem[];
  grammar: GrammarSection[];
}

export function mergeVocabWithProgress(
  items: VocabItem[],
  progressMap: Record<string, VocabProgress>
): VocabItem[] {
  return items.map((item) => {
    const prog = progressMap[item.id];
    if (!prog) {
      return {
        ...item,
        isMastered: false,
        isFavorite: false,
        reviewCount: 0,
        correctCount: 0,
        wrongCount: 0,
        lastReviewedAt: null,
      };
    }
    return {
      ...item,
      isMastered: Boolean(prog.isMastered),
      isFavorite: Boolean(prog.isFavorite),
      reviewCount: Number(prog.reviewCount ?? 0),
      correctCount: Number(prog.correctCount ?? 0),
      wrongCount: Number(prog.wrongCount ?? 0),
      lastReviewedAt: prog.lastReviewedAt ?? null,
    };
  });
}

export function extractProgressFromVocab(items: VocabItem[]): Record<string, VocabProgress> {
  const map: Record<string, VocabProgress> = {};
  for (const item of items) {
    if (
      item.isMastered ||
      item.isFavorite ||
      item.reviewCount > 0 ||
      item.correctCount > 0 ||
      item.wrongCount > 0
    ) {
      map[item.id] = {
        vocabId: item.id,
        isMastered: Boolean(item.isMastered),
        isFavorite: Boolean(item.isFavorite),
        reviewCount: Number(item.reviewCount ?? 0),
        correctCount: Number(item.correctCount ?? 0),
        wrongCount: Number(item.wrongCount ?? 0),
        lastReviewedAt: item.lastReviewedAt ?? null,
        updatedAt: item.updatedAt ?? Date.now(),
      };
    }
  }
  return map;
}

export function loadLocalWorkspace(): PersistedWorkspace {
  const savedProfile = readJson<Partial<UserProfile>>(STORAGE_KEYS.profile, {});
  const mergedProfile = { ...createDefaultProfile(), ...savedProfile };
  mergedProfile.avatarUrl = normalizeAvatarUrl(mergedProfile.avatarUrl);
  const rawVocab = readJson<VocabItem[]>(STORAGE_KEYS.vocab, []);
  const savedProgress = readJson<Record<string, VocabProgress>>(STORAGE_KEYS.progress, {});
  const progressMap =
    Object.keys(savedProgress).length > 0 ? savedProgress : extractProgressFromVocab(rawVocab);
  return {
    profile: mergedProfile,
    decks: readJson<VocabDeck[]>(STORAGE_KEYS.decks, []),
    vocab: mergeVocabWithProgress(rawVocab, progressMap),
    grammar: readJson<GrammarSection[]>(STORAGE_KEYS.grammar, []),
    progressMap,
    quizzes: readJson<QuizResult[]>(STORAGE_KEYS.quizzes, []),
    activities: readJson<ActivityEvent[]>(STORAGE_KEYS.activities, []),
    awardedKeys: readJson<string[]>(STORAGE_KEYS.awardedKeys, []),
  };
}

export function saveLocalWorkspace(data: PersistedWorkspace): void {
  writeJson(STORAGE_KEYS.profile, data.profile);
  writeJson(STORAGE_KEYS.decks, data.decks);
  writeJson(STORAGE_KEYS.vocab, data.vocab);
  writeJson(STORAGE_KEYS.grammar, data.grammar);
  writeJson(STORAGE_KEYS.progress, data.progressMap);
  writeJson(STORAGE_KEYS.quizzes, data.quizzes.slice(0, 100));
  writeJson(STORAGE_KEYS.activities, data.activities.slice(0, 200));
  writeJson(STORAGE_KEYS.awardedKeys, data.awardedKeys.slice(-500));
}

export function clearPersonalLocalData(): void {
  const personalKeys = [
    STORAGE_KEYS.profile,
    STORAGE_KEYS.progress,
    STORAGE_KEYS.quizzes,
    STORAGE_KEYS.activities,
    STORAGE_KEYS.awardedKeys,
  ];
  personalKeys.forEach((k) => {
    try {
      localStorage.removeItem(k);
    } catch {
      // ignore
    }
  });
}

function safeId(input: string, fallbackPrefix: string): string {
  const cleaned = input.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  return cleaned || `${fallbackPrefix}_${Date.now().toString(36)}`;
}

function truncate(val: string | null | undefined, max: number): string {
  if (!val) return '';
  return String(val).slice(0, max);
}

function ownerQuery(colRef: ReturnType<typeof collection>, uid: string, maxDocs: number) {
  return fsQuery(colRef, where('ownerId', '==', uid), limit(maxDocs));
}

function toMillis(val: unknown): number {
  if (!val) return Date.now();
  if (typeof val === 'number') return val;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

// =========================================================================
// Public Shared Excel Catalog (Read by EVERYONE, Written ONLY by Admin)
// =========================================================================

export async function loadPublicCatalog(): Promise<PublicCatalog> {
  if (!db) return { decks: [], vocab: [], grammar: [] };
  let currentPath = 'publicDecks';
  try {
    const decksSnap = await getDocs(fsQuery(collection(db, 'publicDecks'), limit(50)));

    currentPath = 'publicVocab';
    const vocabSnap = await getDocs(fsQuery(collection(db, 'publicVocab'), limit(2000)));

    currentPath = 'publicGrammar';
    const grammarSnap = await getDocs(fsQuery(collection(db, 'publicGrammar'), limit(200)));

    const decks: VocabDeck[] = decksSnap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          title: String(x.title ?? ''),
          description: String(x.description ?? ''),
          sourceFileName: String(x.sourceFileName ?? ''),
          vocabCount: Number(x.vocabCount ?? 0),
          grammarCount: Number(x.grammarCount ?? 0),
          createdAt: toMillis(x.createdAt),
          updatedAt: toMillis(x.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);

    const vocab: VocabItem[] = vocabSnap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          deckId: String(x.deckId ?? ''),
          kanji: String(x.kanji ?? ''),
          hiragana: String(x.hiragana ?? ''),
          romaji: String(x.romaji ?? ''),
          meaning: String(x.meaning ?? ''),
          note: String(x.note ?? ''),
          category: String(x.category ?? ''),
          rawIndex: Number(x.rawIndex ?? 0),
          isMastered: false,
          isFavorite: false,
          reviewCount: 0,
          correctCount: 0,
          wrongCount: 0,
          lastReviewedAt: null,
          createdAt: toMillis(x.createdAt),
          updatedAt: toMillis(x.updatedAt),
        };
      })
      .sort((a, b) => a.rawIndex - b.rawIndex || a.createdAt - b.createdAt);

    const grammar: GrammarSection[] = grammarSnap.docs
      .map((d) => {
        const x = d.data();
        const rowsRaw = Array.isArray(x.rowsSerialized)
          ? (x.rowsSerialized as Array<Record<string, unknown>>)
          : [];
        const rows = rowsRaw.map((rowObj) => {
          const cells = Array.isArray(rowObj?.cells) ? rowObj.cells : [];
          return cells.map((c) => String(c ?? ''));
        });
        return {
          id: d.id,
          deckId: String(x.deckId ?? ''),
          sheetName: String(x.sheetName ?? ''),
          title: String(x.title ?? ''),
          category: String(x.category ?? 'Ngữ pháp'),
          headers: Array.isArray(x.headers) ? x.headers.map(String) : [],
          rows,
          notes: Array.isArray(x.notes) ? x.notes.map(String) : [],
          rawIndex: Number(x.rawIndex ?? 0),
          createdAt: toMillis(x.createdAt),
        };
      })
      .sort((a, b) => a.rawIndex - b.rawIndex);

    return { decks, vocab, grammar };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, currentPath);
  }
}

export async function publishDeckToPublic(uid: string, deck: VocabDeck): Promise<void> {
  if (!db || !uid) return;
  const deckId = safeId(deck.id, 'deck');
  const path = `publicDecks/${deckId}`;
  try {
    const ref = doc(db, 'publicDecks', deckId);
    const existing = await getDoc(ref);
    const mutableFields = {
      title: truncate(deck.title, 120) || 'Bộ từ vựng',
      description: truncate(deck.description, 300),
      sourceFileName: truncate(deck.sourceFileName, 160),
      vocabCount: Math.max(0, Math.floor(deck.vocabCount)),
      grammarCount: Math.max(0, Math.floor(deck.grammarCount)),
      updatedAt: serverTimestamp(),
    };
    if (!existing.exists()) {
      await setDoc(ref, {
        createdBy: uid,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, mutableFields);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function publishVocabBatchToPublic(uid: string, items: VocabItem[]): Promise<void> {
  if (!db || !uid || items.length === 0) return;
  const path = 'publicVocab';
  try {
    const CHUNK = 350;
    for (let i = 0; i < items.length; i += CHUNK) {
      const slice = items.slice(i, i + CHUNK);
      const batch = writeBatch(db);
      for (const item of slice) {
        const id = safeId(item.id, 'v');
        batch.set(doc(db, 'publicVocab', id), {
          createdBy: uid,
          deckId: safeId(item.deckId, 'deck'),
          kanji: truncate(item.kanji, 120),
          hiragana: truncate(item.hiragana, 160),
          romaji: truncate(item.romaji, 160),
          meaning: truncate(item.meaning, 400),
          note: truncate(item.note, 400),
          category: truncate(item.category, 100),
          rawIndex: Math.max(0, Math.floor(item.rawIndex)),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updatePublicVocabCloud(item: VocabItem): Promise<void> {
  if (!db) return;
  const id = safeId(item.id, 'v');
  const path = `publicVocab/${id}`;
  try {
    await updateDoc(doc(db, 'publicVocab', id), {
      kanji: truncate(item.kanji, 120),
      hiragana: truncate(item.hiragana, 160),
      romaji: truncate(item.romaji, 160),
      meaning: truncate(item.meaning, 400),
      note: truncate(item.note, 400),
      category: truncate(item.category, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePublicVocabCloud(vocabId: string): Promise<void> {
  if (!db) return;
  const id = safeId(vocabId, 'v');
  const path = `publicVocab/${id}`;
  try {
    await deleteDoc(doc(db, 'publicVocab', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function publishGrammarBatchToPublic(
  uid: string,
  sections: GrammarSection[]
): Promise<void> {
  if (!db || !uid || sections.length === 0) return;
  const path = 'publicGrammar';
  try {
    const CHUNK = 100;
    for (let i = 0; i < sections.length; i += CHUNK) {
      const slice = sections.slice(i, i + CHUNK);
      const batch = writeBatch(db);
      for (const sec of slice) {
        const id = safeId(sec.id, 'g');
        const safeHeaders = sec.headers.slice(0, 20).map((h) => truncate(h, 120));
        const safeRows = sec.rows.slice(0, 120).map((r) => ({
          cells: r.slice(0, 20).map((c) => truncate(c, 220)),
        }));
        const safeNotes = sec.notes.slice(0, 30).map((n) => truncate(n, 400));
        batch.set(doc(db, 'publicGrammar', id), {
          createdBy: uid,
          deckId: safeId(sec.deckId, 'deck'),
          sheetName: truncate(sec.sheetName, 80),
          title: truncate(sec.title, 160),
          category: truncate(sec.category, 80),
          headers: safeHeaders,
          rowsSerialized: safeRows,
          notes: safeNotes,
          rawIndex: Math.max(0, Math.floor(sec.rawIndex)),
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePublicDeckCloud(
  deckId: string,
  vocabIds: string[],
  grammarIds: string[]
): Promise<void> {
  const firestore = db;
  if (!firestore) return;
  const safeDeckId = safeId(deckId, 'deck');
  const path = `publicDecks/${safeDeckId}`;
  try {
    await deleteDoc(doc(firestore, 'publicDecks', safeDeckId));
    const refs = [
      ...vocabIds.map((id) => doc(firestore, 'publicVocab', safeId(id, 'v'))),
      ...grammarIds.map((id) => doc(firestore, 'publicGrammar', safeId(id, 'g'))),
    ];
    for (let i = 0; i < refs.length; i += 350) {
      const batch = writeBatch(firestore);
      refs.slice(i, i + 350).forEach((r) => batch.delete(r));
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================================
// Private Per-User Profile, Progress, Quizzes & Activity
// =========================================================================

export interface UserCloudData {
  profile?: UserProfile;
  platformSettings?: CloudPlatformSettings | null;
  progressMap: Record<string, VocabProgress>;
  quizzes: QuizResult[];
  activities: ActivityEvent[];
  awardedKeys: string[];
}

function mapProfileDoc(pData: Record<string, unknown>): UserProfile {
  return {
    displayName: String(pData.displayName ?? 'Học viên tiếng Nhật'),
    avatarUrl: normalizeAvatarUrl(pData.avatarUrl),
    xp: Number(pData.xp ?? 0),
    streakDays: Number(pData.streakDays ?? 0),
    longestStreak: Number(pData.longestStreak ?? 0),
    lastStudyDate: pData.lastStudyDate ? String(pData.lastStudyDate) : null,
    dailyWordGoal: Number(pData.dailyWordGoal ?? 15),
    dailyXpGoal: Number(pData.dailyXpGoal ?? 100),
    theme: pData.theme === 'dark' ? 'dark' : 'light',
    updatedAt: toMillis(pData.updatedAt),
  };
}

function mapProgressDoc(id: string, x: Record<string, unknown>): VocabProgress {
  return {
    vocabId: id,
    isMastered: Boolean(x.isMastered),
    isFavorite: Boolean(x.isFavorite),
    reviewCount: Number(x.reviewCount ?? 0),
    correctCount: Number(x.correctCount ?? 0),
    wrongCount: Number(x.wrongCount ?? 0),
    lastReviewedAt: x.lastReviewedAt ? toMillis(x.lastReviewedAt) : null,
    updatedAt: toMillis(x.updatedAt),
  };
}

function mapQuizDoc(id: string, x: Record<string, unknown>): QuizResult {
  const wrongRaw = Array.isArray(x.wrongItems) ? x.wrongItems : [];
  return {
    id,
    deckId: String(x.deckId ?? ''),
    title: String(x.title ?? ''),
    difficulty: (x.difficulty as QuizResult['difficulty']) ?? 'basic',
    totalQuestions: Number(x.totalQuestions ?? 0),
    correctCount: Number(x.correctCount ?? 0),
    wrongCount: Number(x.wrongCount ?? 0),
    score: Number(x.score ?? 0),
    durationSeconds: Number(x.durationSeconds ?? 0),
    timeLimitMinutes: Number(x.timeLimitMinutes ?? 0),
    wrongItems: wrongRaw.map((w: Record<string, unknown>) => ({
      vocabId: String(w.vocabId ?? ''),
      question: String(w.question ?? ''),
      userAnswer: String(w.userAnswer ?? ''),
      correctAnswer: String(w.correctAnswer ?? ''),
      explanation: String(w.explanation ?? ''),
      mode: String(w.mode ?? ''),
    })),
    createdAt: toMillis(x.createdAt),
  };
}

function mapActivityDoc(id: string, x: Record<string, unknown>): ActivityEvent {
  return {
    id,
    dedupeKey: String(x.dedupeKey ?? id),
    type: (x.type as ActivityEvent['type']) ?? 'vocab_review',
    title: String(x.title ?? ''),
    xpEarned: Number(x.xpEarned ?? 0),
    dateKey: String(x.dateKey ?? ''),
    createdAt: toMillis(x.createdAt),
  };
}

function mapSettingsDoc(x: Record<string, unknown>): CloudPlatformSettings {
  const stateJson = typeof x.stateJson === 'string' ? x.stateJson : '{}';
  return {
    schemaVersion: Number(x.schemaVersion ?? PLATFORM_SCHEMA_VERSION),
    clientUpdatedAt: Number(x.clientUpdatedAt ?? 0),
    stateJson,
    state: parsePlatformFromCloud(stateJson),
    updatedAt: toMillis(x.updatedAt),
  };
}

export async function loadUserCloudData(uid: string): Promise<UserCloudData | null> {
  if (!db || !uid) return null;
  let currentPath = `users/${uid}`;
  let currentOp: OperationType = OperationType.GET;
  try {
    const profileSnap = await getDoc(doc(db, 'users', uid));

    currentPath = `users/${uid}/settings/${PLATFORM_SETTINGS_DOC_ID}`;
    const settingsSnap = await getDoc(doc(db, 'users', uid, 'settings', PLATFORM_SETTINGS_DOC_ID)).catch(
      () => null
    );

    currentOp = OperationType.LIST;
    currentPath = `users/${uid}/progress`;
    const progressSnap = await getDocs(ownerQuery(collection(db, 'users', uid, 'progress'), uid, 2000));

    currentPath = `users/${uid}/quizzes`;
    const quizzesSnap = await getDocs(ownerQuery(collection(db, 'users', uid, 'quizzes'), uid, 100));

    currentPath = `users/${uid}/activity`;
    const activitiesSnap = await getDocs(ownerQuery(collection(db, 'users', uid, 'activity'), uid, 200));

    if (
      !profileSnap.exists() &&
      (!settingsSnap || !settingsSnap.exists()) &&
      progressSnap.empty &&
      quizzesSnap.empty &&
      activitiesSnap.empty
    ) {
      return null;
    }

    const profile = profileSnap.exists() ? mapProfileDoc(profileSnap.data()) : undefined;
    const platformSettings =
      settingsSnap && settingsSnap.exists() ? mapSettingsDoc(settingsSnap.data()) : null;

    const progressMap: Record<string, VocabProgress> = {};
    for (const d of progressSnap.docs) {
      progressMap[d.id] = mapProgressDoc(d.id, d.data());
    }

    const quizzes: QuizResult[] = quizzesSnap.docs
      .map((d) => mapQuizDoc(d.id, d.data()))
      .sort((a, b) => b.createdAt - a.createdAt);

    const activities: ActivityEvent[] = activitiesSnap.docs
      .map((d) => mapActivityDoc(d.id, d.data()))
      .sort((a, b) => b.createdAt - a.createdAt);

    const awardedKeys = activities.map((a) => a.dedupeKey);

    return {
      profile,
      platformSettings,
      progressMap,
      quizzes,
      activities,
      awardedKeys,
    };
  } catch (error) {
    handleFirestoreError(error, currentOp, currentPath);
  }
}

export async function loadPlatformSettingsCloud(
  uid: string
): Promise<CloudPlatformSettings | null> {
  if (!db || !uid) return null;
  const path = `users/${uid}/settings/${PLATFORM_SETTINGS_DOC_ID}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'settings', PLATFORM_SETTINGS_DOC_ID));
    if (!snap.exists()) return null;
    return mapSettingsDoc(snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function savePlatformSettingsCloud(
  uid: string,
  stateOrJson: PlatformLocalState | string,
  clientUpdatedAt = Date.now()
): Promise<string> {
  if (!db || !uid) return '';
  const stateJson =
    typeof stateOrJson === 'string' ? stateOrJson : serializePlatformForCloud(stateOrJson);
  const path = `users/${uid}/settings/${PLATFORM_SETTINGS_DOC_ID}`;
  const ref = doc(db, 'users', uid, 'settings', PLATFORM_SETTINGS_DOC_ID);
  const safeClientTs = toSafeInt(clientUpdatedAt, 0, 9999999999999);
  try {
    const existing = await getDoc(ref);
    const mutableFields = {
      schemaVersion: PLATFORM_SCHEMA_VERSION,
      clientUpdatedAt: safeClientTs,
      stateJson,
      updatedAt: serverTimestamp(),
    };
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, mutableFields);
    }
    return stateJson;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Real-time listeners (read-only: callers MUST NOT echo writes back inside callbacks)

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  if (!db || !uid) return () => undefined;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onData(snap.exists() ? mapProfileDoc(snap.data()) : null);
    },
    (err) => {
      console.warn('Profile snapshot error:', err);
      onError?.(err);
    }
  );
}

export function subscribeUserPlatformSettings(
  uid: string,
  onData: (settings: CloudPlatformSettings | null) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  if (!db || !uid) return () => undefined;
  return onSnapshot(
    doc(db, 'users', uid, 'settings', PLATFORM_SETTINGS_DOC_ID),
    (snap) => {
      onData(snap.exists() ? mapSettingsDoc(snap.data()) : null);
    },
    (err) => {
      console.warn('Platform settings snapshot error:', err);
      onError?.(err);
    }
  );
}

export function subscribeUserProgress(
  uid: string,
  onData: (progressMap: Record<string, VocabProgress>) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  if (!db || !uid) return () => undefined;
  return onSnapshot(
    ownerQuery(collection(db, 'users', uid, 'progress'), uid, 2000),
    (snap) => {
      const map: Record<string, VocabProgress> = {};
      for (const d of snap.docs) {
        map[d.id] = mapProgressDoc(d.id, d.data());
      }
      onData(map);
    },
    (err) => {
      console.warn('Progress snapshot error:', err);
      onError?.(err);
    }
  );
}

export function subscribeUserQuizzes(
  uid: string,
  onData: (quizzes: QuizResult[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  if (!db || !uid) return () => undefined;
  return onSnapshot(
    ownerQuery(collection(db, 'users', uid, 'quizzes'), uid, 100),
    (snap) => {
      const list = snap.docs
        .map((d) => mapQuizDoc(d.id, d.data()))
        .sort((a, b) => b.createdAt - a.createdAt);
      onData(list);
    },
    (err) => {
      console.warn('Quizzes snapshot error:', err);
      onError?.(err);
    }
  );
}

export function subscribeUserActivity(
  uid: string,
  onData: (activities: ActivityEvent[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  if (!db || !uid) return () => undefined;
  return onSnapshot(
    ownerQuery(collection(db, 'users', uid, 'activity'), uid, 200),
    (snap) => {
      const list = snap.docs
        .map((d) => mapActivityDoc(d.id, d.data()))
        .sort((a, b) => b.createdAt - a.createdAt);
      onData(list);
    },
    (err) => {
      console.warn('Activity snapshot error:', err);
      onError?.(err);
    }
  );
}

export async function saveUserProgressCloud(
  uid: string,
  progress: VocabProgress
): Promise<void> {
  if (!db || !uid) return;
  const vocabId = safeId(progress.vocabId, 'v');
  const path = `users/${uid}/progress/${vocabId}`;
  try {
    const ref = doc(db, 'users', uid, 'progress', vocabId);
    const existing = await getDoc(ref);
    const mutableFields = {
      isMastered: Boolean(progress.isMastered),
      isFavorite: Boolean(progress.isFavorite),
      reviewCount: Math.max(0, Math.floor(progress.reviewCount)),
      correctCount: Math.max(0, Math.floor(progress.correctCount)),
      wrongCount: Math.max(0, Math.floor(progress.wrongCount)),
      lastReviewedAt: progress.lastReviewedAt ? serverTimestamp() : null,
      updatedAt: serverTimestamp(),
    };
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        vocabId,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, mutableFields);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncProfileToCloud(uid: string, profile: UserProfile): Promise<void> {
  if (!db || !uid) return;
  const path = `users/${uid}`;
  const docRef = doc(db, 'users', uid);
  try {
    const existing = await getDoc(docRef);
    const payload = {
      ownerId: uid,
      displayName: truncate(profile.displayName, 80) || 'Học viên',
      avatarUrl: profile.avatarUrl.startsWith('data:') ? '' : truncate(profile.avatarUrl, 300),
      xp: Math.max(0, Math.floor(profile.xp)),
      streakDays: Math.max(0, Math.floor(profile.streakDays)),
      longestStreak: Math.max(0, Math.floor(profile.longestStreak)),
      lastStudyDate: profile.lastStudyDate ? truncate(profile.lastStudyDate, 12) : '',
      dailyWordGoal: Math.max(1, Math.min(200, Math.floor(profile.dailyWordGoal))),
      dailyXpGoal: Math.max(10, Math.min(2000, Math.floor(profile.dailyXpGoal))),
      theme: profile.theme === 'dark' ? 'dark' : 'light',
      updatedAt: serverTimestamp(),
    };
    if (!existing.exists()) {
      await setDoc(docRef, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(docRef, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveQuizResultCloud(uid: string, quiz: QuizResult): Promise<void> {
  if (!db || !uid) return;
  const id = safeId(quiz.id, 'q');
  const path = `users/${uid}/quizzes/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'quizzes', id), {
      ownerId: uid,
      deckId: safeId(quiz.deckId || 'all', 'deck'),
      title: truncate(quiz.title, 160),
      difficulty: quiz.difficulty,
      totalQuestions: Math.max(1, Math.floor(quiz.totalQuestions)),
      correctCount: Math.max(0, Math.floor(quiz.correctCount)),
      wrongCount: Math.max(0, Math.floor(quiz.wrongCount)),
      score: Math.max(0, Math.min(100, Math.floor(quiz.score))),
      durationSeconds: Math.max(0, Math.floor(quiz.durationSeconds)),
      timeLimitMinutes: Math.max(0, Math.floor(quiz.timeLimitMinutes)),
      wrongItems: quiz.wrongItems.slice(0, 40).map((w) => ({
        vocabId: truncate(w.vocabId, 100),
        question: truncate(w.question, 200),
        userAnswer: truncate(w.userAnswer, 200),
        correctAnswer: truncate(w.correctAnswer, 200),
        explanation: truncate(w.explanation, 300),
        mode: truncate(w.mode, 40),
      })),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveActivityCloud(uid: string, activity: ActivityEvent): Promise<void> {
  if (!db || !uid) return;
  const docId = safeId(activity.dedupeKey || activity.id, 'act');
  const path = `users/${uid}/activity/${docId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'activity', docId), {
      ownerId: uid,
      dedupeKey: docId,
      type: activity.type,
      title: truncate(activity.title, 160),
      xpEarned: Math.max(0, Math.min(500, Math.floor(activity.xpEarned))),
      dateKey: truncate(activity.dateKey, 12),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// =========================================================================
// Legacy Private Deck Loader (Used ONLY by Admin to migrate old uploads)
// =========================================================================

export async function loadLegacyPrivateCatalog(uid: string): Promise<PublicCatalog> {
  if (!db || !uid) return { decks: [], vocab: [], grammar: [] };
  let currentPath = `users/${uid}/decks`;
  try {
    const decksSnap = await getDocs(ownerQuery(collection(db, 'users', uid, 'decks'), uid, 50));
    if (decksSnap.empty) return { decks: [], vocab: [], grammar: [] };

    currentPath = `users/${uid}/vocab`;
    const vocabSnap = await getDocs(ownerQuery(collection(db, 'users', uid, 'vocab'), uid, 2000));

    currentPath = `users/${uid}/grammar`;
    const grammarSnap = await getDocs(ownerQuery(collection(db, 'users', uid, 'grammar'), uid, 200));

    const decks: VocabDeck[] = decksSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        title: String(x.title ?? ''),
        description: String(x.description ?? ''),
        sourceFileName: String(x.sourceFileName ?? ''),
        vocabCount: Number(x.vocabCount ?? 0),
        grammarCount: Number(x.grammarCount ?? 0),
        createdAt: toMillis(x.createdAt),
        updatedAt: toMillis(x.updatedAt),
      };
    });

    const vocab: VocabItem[] = vocabSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        deckId: String(x.deckId ?? ''),
        kanji: String(x.kanji ?? ''),
        hiragana: String(x.hiragana ?? ''),
        romaji: String(x.romaji ?? ''),
        meaning: String(x.meaning ?? ''),
        note: String(x.note ?? ''),
        category: String(x.category ?? ''),
        rawIndex: Number(x.rawIndex ?? 0),
        isMastered: Boolean(x.isMastered),
        isFavorite: Boolean(x.isFavorite),
        reviewCount: Number(x.reviewCount ?? 0),
        correctCount: Number(x.correctCount ?? 0),
        wrongCount: Number(x.wrongCount ?? 0),
        lastReviewedAt: x.lastReviewedAt ? toMillis(x.lastReviewedAt) : null,
        createdAt: toMillis(x.createdAt),
        updatedAt: toMillis(x.updatedAt),
      };
    });

    const grammar: GrammarSection[] = grammarSnap.docs.map((d) => {
      const x = d.data();
      const rowsRaw = Array.isArray(x.rowsSerialized)
        ? (x.rowsSerialized as Array<Record<string, unknown>>)
        : [];
      const rows = rowsRaw.map((rowObj) => {
        const cells = Array.isArray(rowObj?.cells) ? rowObj.cells : [];
        return cells.map((c) => String(c ?? ''));
      });
      return {
        id: d.id,
        deckId: String(x.deckId ?? ''),
        sheetName: String(x.sheetName ?? ''),
        title: String(x.title ?? ''),
        category: String(x.category ?? 'Ngữ pháp'),
        headers: Array.isArray(x.headers) ? x.headers.map(String) : [],
        rows,
        notes: Array.isArray(x.notes) ? x.notes.map(String) : [],
        rawIndex: Number(x.rawIndex ?? 0),
        createdAt: toMillis(x.createdAt),
      };
    });

    return { decks, vocab, grammar };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, currentPath);
  }
}

export async function publishLegacyCatalogToPublic(
  uid: string,
  catalog: PublicCatalog
): Promise<void> {
  for (const deck of catalog.decks) {
    await publishDeckToPublic(uid, deck);
  }
  if (catalog.vocab.length > 0) {
    await publishVocabBatchToPublic(uid, catalog.vocab);
  }
  if (catalog.grammar.length > 0) {
    await publishGrammarBatchToPublic(uid, catalog.grammar);
  }
}

// =========================================================================
// Public Online Leaderboard (Auto-join for learners · Full Admin CRUD)
// =========================================================================

function sanitizePublicAvatar(url: string | null | undefined): string {
  if (!url || typeof url !== 'string') return '';
  if (url.startsWith('data:')) return '';
  if (url.includes('/src/assets/images/')) return '';
  return truncate(url, 300);
}

export async function loadLeaderboard(): Promise<LeaderboardEntry[]> {
  if (!db) return [];
  const path = 'leaderboard';
  try {
    const snap = await getDocs(fsQuery(collection(db, 'leaderboard'), limit(200)));
    return snap.docs
      .map((d) => {
        const x = d.data();
        const rawAvatar = typeof x.avatarUrl === 'string' ? x.avatarUrl : '';
        const rawGrade = Number(x.grade);
        const parsedGrade: ThcsGrade | null =
          rawGrade === 6 || rawGrade === 7 || rawGrade === 8 || rawGrade === 9
            ? rawGrade
            : null;
        return {
          id: d.id,
          ownerId: String(x.ownerId ?? d.id),
          displayName: String(x.displayName ?? 'Học viên'),
          avatarUrl: rawAvatar && !rawAvatar.startsWith('data:') ? normalizeAvatarUrl(rawAvatar) : DEFAULT_AVATAR_URL,
          xp: Number(x.xp ?? 0),
          level: Math.max(1, Number(x.level ?? 1)),
          streakDays: Number(x.streakDays ?? 0),
          masteredCount: Number(x.masteredCount ?? 0),
          grade: parsedGrade,
          isHidden: Boolean(x.isHidden),
          isAdminManaged: Boolean(x.isAdminManaged),
          note: String(x.note ?? ''),
          createdAt: toMillis(x.createdAt),
          updatedAt: toMillis(x.updatedAt),
        };
      })
      .sort((a, b) => b.xp - a.xp || b.masteredCount - a.masteredCount || b.streakDays - a.streakDays);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface MyLeaderboardSyncPayload {
  displayName: string;
  avatarUrl: string;
  xp: number;
  level: number;
  streakDays: number;
  masteredCount: number;
  grade?: ThcsGrade | null;
}

function toSafeInt(val: unknown, min: number, max: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

export async function syncMyLeaderboardEntry(
  uid: string,
  payload: MyLeaderboardSyncPayload
): Promise<'created' | 'updated' | 'skipped'> {
  if (!db || !uid) return 'skipped';
  const entryId = safeId(uid, 'u');
  const path = `leaderboard/${entryId}`;
  let currentOp: OperationType = OperationType.GET;
  try {
    const ref = doc(db, 'leaderboard', entryId);
    const snap = await getDoc(ref);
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

    if (!snap.exists()) {
      currentOp = OperationType.CREATE;
      const createData: Record<string, unknown> = {
        ownerId: entryId,
        displayName: safeName,
        avatarUrl: safeAvatar,
        xp: safeXp,
        level: safeLevel,
        streakDays: safeStreak,
        masteredCount: safeMastered,
        isHidden: false,
        isAdminManaged: false,
        note: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (safeGrade !== null) createData.grade = safeGrade;
      await setDoc(ref, createData);
      return 'created';
    }

    const cur = snap.data();
    const curGrade = Number(cur.grade);
    const normalizedCurGrade: ThcsGrade | null =
      curGrade === 6 || curGrade === 7 || curGrade === 8 || curGrade === 9 ? curGrade : null;

    const gradeNeedsUpdate = safeGrade !== null && normalizedCurGrade !== safeGrade;

    const unchanged =
      String(cur.displayName ?? '') === safeName &&
      String(cur.avatarUrl ?? '') === safeAvatar &&
      Number(cur.xp ?? 0) === safeXp &&
      Number(cur.level ?? 1) === safeLevel &&
      Number(cur.streakDays ?? 0) === safeStreak &&
      Number(cur.masteredCount ?? 0) === safeMastered &&
      !gradeNeedsUpdate;

    if (unchanged) return 'skipped';

    currentOp = OperationType.UPDATE;
    const updateData: Record<string, unknown> = {
      displayName: safeName,
      avatarUrl: safeAvatar,
      xp: safeXp,
      level: safeLevel,
      streakDays: safeStreak,
      masteredCount: safeMastered,
      updatedAt: serverTimestamp(),
    };
    if (safeGrade !== null) updateData.grade = safeGrade;
    await updateDoc(ref, updateData);
    return 'updated';
  } catch (error) {
    handleFirestoreError(error, currentOp, path);
  }
}

export async function adminUpdateLeaderboardModeration(
  entryId: string,
  moderation: {
    isHidden: boolean;
    note: string;
  }
): Promise<void> {
  if (!db) return;
  const id = safeId(entryId, 'lb');
  const path = `leaderboard/${id}`;
  try {
    await updateDoc(doc(db, 'leaderboard', id), {
      isHidden: Boolean(moderation.isHidden),
      note: truncate(String(moderation.note ?? '').trim(), 160),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteLeaderboardEntry(entryId: string): Promise<void> {
  if (!db) return;
  const id = safeId(entryId, 'lb');
  const path = `leaderboard/${id}`;
  try {
    await deleteDoc(doc(db, 'leaderboard', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}


