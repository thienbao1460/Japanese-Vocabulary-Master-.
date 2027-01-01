import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityEvent,
  AppTab,
  AppUser,
  ArenaSubmission,
  CompetitionRecord,
  CustomAppearance,
  GrammarSection,
  JlptExamRecord,
  JlptLevel,
  KanjiEntry,
  LeaderboardEntry,
  MistakeEntry,
  PlatformLocalState,
  QuizResult,
  ShopItem,
  StudyScheduleItem,
  ThcsExerciseRecord,
  ThcsGrade,
  ThemePreset,
  UserProfile,
  VocabDeck,
  VocabItem,
  VocabProgress,
} from './types';
import {
  ADMIN_EMAIL,
  formatSupabaseAuthError,
  INITIAL_AUTH_CALLBACK,
  isAdminUser,
  supabase,
  supabaseEnabled as firebaseEnabled,
} from './lib/supabase';
import {
  fetchAppUserWithProfile,
  mapSupabaseUserToAppUser,
  RegisterPayload,
  registerWithSupabase,
  sendPasswordResetEmail,
  signInWithGoogleSupabase,
  signInWithIdentifierPassword,
  signOutSupabase,
  updateUserPassword,
} from './lib/supabaseAuth';
import {
  clearPersonalLocalData,
  createDefaultProfile,
  DEFAULT_AVATAR_URL,
  loadLocalWorkspace,
  loadPublicCatalog as loadLegacyFirebasePublicCatalog,
  mergeVocabWithProgress,
  PublicCatalog,
  saveLocalWorkspace,
} from './lib/storage';
import {
  adminDeleteLeaderboardSupabase as adminDeleteLeaderboardEntry,
  adminUpdateLeaderboardModerationSupabase as adminUpdateLeaderboardModeration,
  deletePublicDeckSupabase,
  deletePublicVocabSupabase as deletePublicVocabCloud,
  loadLeaderboardSupabase as loadLeaderboard,
  loadPublicCatalogSupabase as loadPublicCatalog,
  loadUserCloudDataSupabase as loadUserCloudData,
  publishDeckSupabase as publishDeckToPublic,
  publishGrammarBatchSupabase as publishGrammarBatchToPublic,
  publishVocabBatchSupabase as publishVocabBatchToPublic,
  saveActivitiesBatchSupabase as saveActivitiesBatchCloud,
  saveActivitySupabase as saveActivityCloud,
  savePlatformSettingsSupabase as savePlatformSettingsCloud,
  saveQuizResultsBatchSupabase as saveQuizResultsBatchCloud,
  saveQuizResultSupabase as saveQuizResultCloud,
  saveUserProgressBatchSupabase as saveUserProgressBatchCloud,
  saveUserProgressSupabase as saveUserProgressCloud,
  subscribeUserRealtimeSupabase,
  syncMyLeaderboardSupabase as syncMyLeaderboardEntry,
  syncProfileSupabase as syncProfileToCloud,
  updatePublicVocabSupabase as updatePublicVocabCloud,
} from './lib/supabaseStorage';
import { firebaseEnabled as legacyFirebaseAvailable } from './lib/firebase';
import {
  countSyncTasksForUser,
  enqueueSyncTask,
  isPlaceholderDisplayName,
  loadSyncQueue,
  mergeActivities,
  mergePlatformStates,
  mergeProfiles,
  mergeProgressMaps,
  mergeQuizzes,
  removeSyncTask,
  resolveAccountDisplayName,
  serializePlatformForCloud,
  SyncQueueTask,
  SyncStatus,
} from './lib/syncEngine';
import {
  computeUpdatedStreak,
  computeUserStats,
  getDateKey,
} from './lib/gamification';
import {
  createDefaultPlatformState,
  loadPlatformState,
  loadPlatformUpdatedAt,
  savePlatformState,
  savePlatformUpdatedAt,
} from './lib/learningStore';
import { computeNextSrs, SrsRating } from './lib/srs';
import { applyDeckGrade } from './lib/deckGrade';
import { playSfx } from './lib/sfx';
import { deleteWallpaperBlob, getWallpaperBlob, saveWallpaperBlob } from './lib/mediaStore';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LayoutShell } from './components/LayoutShell';
import { ExcelImportModal } from './components/ExcelImportModal';
import { AuthModal, AuthModalMode } from './components/AuthModal';
import { ResetPasswordScreen } from './components/ResetPasswordScreen';
import { MusicPlayerWidget } from './components/MusicPlayerWidget';
import { CommandMenu } from './components/CommandMenu';
import { DashboardView } from './views/DashboardView';
import { LearningMapView } from './views/LearningMapView';
import { MiddleSchoolView } from './views/MiddleSchoolView';
import { VocabularyView } from './views/VocabularyView';
import { DictionaryView } from './views/DictionaryView';
import { KanjiMasterView } from './views/KanjiMasterView';
import { PracticeView } from './views/PracticeView';
import { ExerciseArenaView } from './views/ExerciseArenaView';
import { CompetitionView } from './views/CompetitionView';
import { QuizView } from './views/QuizView';
import { JlptExamView } from './views/JlptExamView';
import { ListeningStudioView } from './views/ListeningStudioView';
import { GrammarView } from './views/GrammarView';
import { AiTutorView } from './views/AiTutorView';
import { AnalyticsView } from './views/AnalyticsView';
import { CultureCornerView } from './views/CultureCornerView';
import { NotebookView } from './views/NotebookView';
import { LeaderboardView } from './views/LeaderboardView';
import { RewardShopView } from './views/RewardShopView';
import { AchievementsView } from './views/AchievementsView';
import { ProfileView } from './views/ProfileView';

function MainApp() {
  const initialLocal = useMemo(() => loadLocalWorkspace(), []);
  const initialPlatform = useMemo(() => loadPlatformState(), []);

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [profile, setProfile] = useState<UserProfile>(initialLocal.profile);
  const [platformState, setPlatformState] = useState<PlatformLocalState>(initialPlatform);
  const [decks, setDecks] = useState<VocabDeck[]>(initialLocal.decks);
  const [rawVocab, setRawVocab] = useState<VocabItem[]>(initialLocal.vocab);
  const [grammar, setGrammar] = useState<GrammarSection[]>(initialLocal.grammar);
  const [progressMap, setProgressMap] = useState<Record<string, VocabProgress>>(
    initialLocal.progressMap
  );
  const [quizzes, setQuizzes] = useState<QuizResult[]>(initialLocal.quizzes);
  const [activities, setActivities] = useState<ActivityEvent[]>(initialLocal.activities);
  const [awardedKeys, setAwardedKeys] = useState<string[]>(initialLocal.awardedKeys);

  // Admin legacy migration state
  const [legacyCatalog, setLegacyCatalog] = useState<PublicCatalog | null>(null);

  // Public online leaderboard state
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);

  // Modals & UI feedback
  const [importOpen, setImportOpen] = useState(false);
  const [importDefaultGrade, setImportDefaultGrade] = useState<ThcsGrade>(6);
  const [activeThcsGrade, setActiveThcsGrade] = useState<ThcsGrade>(6);
  const [grammarGradeFilter, setGrammarGradeFilter] = useState<ThcsGrade | 'all'>(6);
  const [authOpen, setAuthOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [musicOpen, setMusicOpen] = useState(false);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [customWallpaperUrl, setCustomWallpaperUrl] = useState<string | null>(null);
  const wallpaperUrlRef = useRef<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'success' | 'error' } | null>(null);

  // Supabase Auth & Sync state
  const [user, setUser] = useState<AppUser | null>(null);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [resetPageOpen, setResetPageOpen] = useState<boolean>(
    () =>
      INITIAL_AUTH_CALLBACK.type === 'recovery' &&
      Boolean(INITIAL_AUTH_CALLBACK.accessToken || INITIAL_AUTH_CALLBACK.tokenHash)
  );
  const [resetPageDone, setResetPageDone] = useState(false);
  const [resetPageEmail, setResetPageEmail] = useState<string | null>(null);
  const authCallbackStartedRef = useRef(false);
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [syncError, setSyncError] = useState('');
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  const hydratedUidRef = useRef<string | null>(null);
  const inFlightHydrationUidRef = useRef<string | null>(null);
  const hasHydratedCloudRef = useRef(false);
  const applyingRemotePlatformRef = useRef(false);
  const lastRemotePlatformJsonRef = useRef<string>('');
  const platformClientUpdatedAtRef = useRef<number>(loadPlatformUpdatedAt());
  const isFlushingQueueRef = useRef(false);
  const snapshotUnsubsRef = useRef<Array<() => void>>([]);

  const userRef = useRef<AppUser | null>(user);
  const awardedKeysRef = useRef<Set<string>>(new Set(initialLocal.awardedKeys));
  const profileRef = useRef<UserProfile>(profile);
  const progressMapRef = useRef<Record<string, VocabProgress>>(progressMap);
  const quizzesRef = useRef<QuizResult[]>(quizzes);
  const activitiesRef = useRef<ActivityEvent[]>(activities);
  const platformStateRef = useRef<PlatformLocalState>(platformState);
  const rawVocabRef = useRef<VocabItem[]>(rawVocab);
  const grammarRef = useRef<GrammarSection[]>(grammar);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const isAdmin = useMemo(() => isAdminUser(user), [user]);

  // Combine shared public vocabulary with personal progress map
  const vocab = useMemo(
    () => mergeVocabWithProgress(rawVocab, progressMap),
    [rawVocab, progressMap]
  );

  useEffect(() => {
    awardedKeysRef.current = new Set(awardedKeys);
  }, [awardedKeys]);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);
  useEffect(() => {
    progressMapRef.current = progressMap;
  }, [progressMap]);
  useEffect(() => {
    quizzesRef.current = quizzes;
  }, [quizzes]);
  useEffect(() => {
    activitiesRef.current = activities;
  }, [activities]);
  useEffect(() => {
    platformStateRef.current = platformState;
  }, [platformState]);
  useEffect(() => {
    rawVocabRef.current = rawVocab;
  }, [rawVocab]);
  useEffect(() => {
    grammarRef.current = grammar;
  }, [grammar]);

  const cleanupRealtimeListeners = useCallback(() => {
    snapshotUnsubsRef.current.forEach((unsub) => {
      try {
        unsub();
      } catch {
        // ignore unsubscribe errors
      }
    });
    snapshotUnsubsRef.current = [];
  }, []);

  const classifySyncFailure = useCallback((err: unknown): { offline: boolean; message: string } => {
    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    const raw =
      err instanceof Error
        ? err.message
        : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: unknown }).message)
          : String(err);
    const lower = raw.toLowerCase();
    if (isOffline || lower.includes('offline') || lower.includes('network') || lower.includes('failed to fetch')) {
      return { offline: true, message: 'Mất kết nối mạng — dữ liệu đã lưu cục bộ.' };
    }
    if (lower.includes('schema cache') || lower.includes('could not find the table') || lower.includes('pgrst205')) {
      return {
        offline: false,
        message: 'Cơ sở dữ liệu Supabase chưa chạy SQL khởi tạo bảng (supabase/migrations/001_initial_schema.sql).',
      };
    }
    if (lower.includes('quota exceeded')) {
      return { offline: false, message: 'Đã chạm giới hạn lượt ghi dữ liệu trong ngày.' };
    }
    if (
      lower.includes('jwt expired') ||
      lower.includes('invalid jwt') ||
      lower.includes('refresh token') ||
      lower.includes('not authenticated') ||
      lower.includes('auth session missing')
    ) {
      return { offline: false, message: 'Phiên đăng nhập Supabase đã hết hạn. Hãy đăng xuất rồi đăng nhập lại.' };
    }
    if (lower.includes('permission') || lower.includes('row-level security')) {
      return {
        offline: false,
        message: 'Supabase từ chối quyền ghi (RLS). Hãy kiểm tra policies trong supabase/migrations/001_initial_schema.sql.',
      };
    }
    if (lower.includes('23505') || lower.includes('duplicate key')) {
      return {
        offline: false,
        message: 'Xung đột bản ghi khi đồng bộ đồng thời — hệ thống sẽ tự thử lại.',
      };
    }
    if (lower.includes('23514') || lower.includes('check constraint')) {
      return {
        offline: false,
        message: `Dữ liệu không khớp ràng buộc bảng Supabase (${raw.slice(0, 90)}).`,
      };
    }
    if (lower.includes('pgrst204') || lower.includes('column')) {
      return {
        offline: false,
        message: `Cấu trúc cột Supabase chưa khớp schema (${raw.slice(0, 90)}). Hãy chạy lại SQL mới nhất.`,
      };
    }
    if (raw.trim()) {
      console.warn('[Supabase sync error]', raw);
      return {
        offline: false,
        message: `Lỗi đồng bộ: ${raw.slice(0, 110)}`,
      };
    }
    return { offline: false, message: 'Chưa gửi được lên máy chủ, sẽ tự động thử lại.' };
  }, []);

  const LAST_ACTIVE_UID_KEY = 'jvm_last_active_uid_v1';

  const getPreferredAccountName = (targetUser: AppUser): string =>
    resolveAccountDisplayName(targetUser);

  const resetLocalPersonalState = useCallback(
    (nextUser: AppUser | null) => {
      const nextName = nextUser ? getPreferredAccountName(nextUser) : 'Học viên tiếng Nhật';
      const nextProfile: UserProfile = {
        ...createDefaultProfile(),
        displayName: nextName,
        avatarUrl: nextUser?.photoURL || DEFAULT_AVATAR_URL,
        // updatedAt = 0 ensures cloud profile always wins over blank local defaults after account switch
        updatedAt: 0,
      };
      const nextPlatform: PlatformLocalState = {
        ...createDefaultPlatformState(),
        memberGrade: nextUser?.grade ?? null,
      };

      clearPersonalLocalData();
      awardedKeysRef.current.clear();
      setAwardedKeys([]);
      setProgressMap({});
      progressMapRef.current = {};
      setQuizzes([]);
      quizzesRef.current = [];
      setActivities([]);
      activitiesRef.current = [];
      setProfile(nextProfile);
      profileRef.current = nextProfile;
      setPlatformState(nextPlatform);
      platformStateRef.current = nextPlatform;
      platformClientUpdatedAtRef.current = 0;
      savePlatformUpdatedAt(0);
      lastRemotePlatformJsonRef.current = '';
      if (nextUser?.grade) {
        setActiveThcsGrade(nextUser.grade);
        setGrammarGradeFilter(nextUser.grade);
      }
      try {
        if (nextUser) {
          localStorage.setItem(LAST_ACTIVE_UID_KEY, nextUser.uid);
        } else {
          localStorage.removeItem(LAST_ACTIVE_UID_KEY);
        }
      } catch {
        // ignore storage errors
      }
    },
    []
  );

  const switchToAccountImmediate = useCallback(
    (nextUser: AppUser, source: 'auth' | 'profile' = 'auth') => {
      const prevUser = userRef.current;
      const isSameActiveUser = prevUser?.uid === nextUser.uid;
      let prevUid: string | null = null;
      try {
        prevUid = localStorage.getItem(LAST_ACTIVE_UID_KEY);
      } catch {
        prevUid = null;
      }

      // If this exact account is already active and an unenriched auth event (TOKEN_REFRESHED,
      // INITIAL_SESSION, SIGNED_IN) arrives, do NOT overwrite the settled displayName with metadata.
      if (isSameActiveUser && source === 'auth') {
        return;
      }

      const preferredName = getPreferredAccountName(nextUser);

      if (prevUid !== nextUser.uid) {
        // Different account (or transitioning from guest): wipe stale local personal state first
        // so the sidebar, Dashboard, AND Profile page switch immediately with zero leak.
        hydratedUidRef.current = null;
        inFlightHydrationUidRef.current = null;
        hasHydratedCloudRef.current = false;
        resetLocalPersonalState(nextUser);
      } else {
        const curName = profileRef.current.displayName?.trim() ?? '';
        const shouldRefreshName =
          isPlaceholderDisplayName(curName) ||
          profileRef.current.updatedAt === 0 ||
          (source === 'profile' && !isPlaceholderDisplayName(preferredName) && curName !== preferredName && prevUser?.displayName !== preferredName);
        const shouldRefreshAvatar =
          (!profileRef.current.avatarUrl || profileRef.current.avatarUrl === DEFAULT_AVATAR_URL) &&
          Boolean(nextUser.photoURL);
        if ((shouldRefreshName && curName !== preferredName) || shouldRefreshAvatar) {
          const updatedProfile: UserProfile = {
            ...profileRef.current,
            displayName: shouldRefreshName ? preferredName : profileRef.current.displayName,
            avatarUrl: shouldRefreshAvatar && nextUser.photoURL ? nextUser.photoURL : profileRef.current.avatarUrl,
          };
          setProfile(updatedProfile);
          profileRef.current = updatedProfile;
        }
      }

      const lockedDisplayName =
        isSameActiveUser &&
        source === 'profile' &&
        isPlaceholderDisplayName(nextUser.displayName) &&
        !isPlaceholderDisplayName(prevUser?.displayName)
          ? prevUser!.displayName!
          : preferredName;

      const normalizedNext: AppUser =
        nextUser.displayName === lockedDisplayName
          ? nextUser
          : { ...nextUser, displayName: lockedDisplayName };

      if (
        prevUser &&
        prevUser.uid === normalizedNext.uid &&
        prevUser.displayName === normalizedNext.displayName &&
        prevUser.username === normalizedNext.username &&
        prevUser.email === normalizedNext.email &&
        prevUser.photoURL === normalizedNext.photoURL &&
        prevUser.grade === normalizedNext.grade &&
        prevUser.role === normalizedNext.role
      ) {
        return;
      }
      userRef.current = normalizedNext;
      setUser(normalizedNext);
    },
    [resetLocalPersonalState]
  );

  const enqueueAndMarkFailure = useCallback(
    (task: SyncQueueTask, err: unknown) => {
      const nextQueue = enqueueSyncTask(task);
      const count = nextQueue.filter((t) => t.ownerId === task.ownerId).length;
      setPendingSyncCount(count);
      const info = classifySyncFailure(err);
      setSyncError(info.message);
      setSyncStatus(info.offline ? 'offline' : 'error');
    },
    [classifySyncFailure]
  );

  const runCloudWrite = useCallback(
    async (
      uid: string,
      task: SyncQueueTask,
      action: () => Promise<unknown>
    ): Promise<boolean> => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        enqueueAndMarkFailure(task, new Error('client is offline'));
        return false;
      }
      if (!supabase) {
        enqueueAndMarkFailure(task, new Error('Supabase chưa được cấu hình'));
        return false;
      }
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) {
        enqueueAndMarkFailure(
          task,
          sessionError ?? new Error('Auth session missing - vui lòng đăng xuất và đăng nhập lại')
        );
        return false;
      }
      if (sessionData.session.user.id !== uid) {
        enqueueAndMarkFailure(task, new Error('Phiên đăng nhập không khớp tài khoản đang đồng bộ'));
        return false;
      }
      setSyncStatus('syncing');
      try {
        await action();
        setSyncError('');
        setLastSyncedAt(Date.now());
        setPendingSyncCount(countSyncTasksForUser(uid));
        setSyncStatus('synced');
        return true;
      } catch (err) {
        console.warn(`Cloud sync deferred (${task.kind}):`, err);
        enqueueAndMarkFailure(task, err);
        return false;
      }
    },
    [enqueueAndMarkFailure]
  );

  const flushSyncQueue = useCallback(
    async (uid: string): Promise<void> => {
      if (!firebaseEnabled || !uid || isFlushingQueueRef.current) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSyncStatus('offline');
        setPendingSyncCount(countSyncTasksForUser(uid));
        return;
      }
      if (!supabase) {
        setSyncError('Supabase chưa được cấu hình.');
        setSyncStatus('error');
        setPendingSyncCount(countSyncTasksForUser(uid));
        return;
      }
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session || sessionData.session.user.id !== uid) {
        const info = classifySyncFailure(
          sessionError ?? new Error('Auth session missing or does not match the account')
        );
        setSyncError(info.message);
        setSyncStatus(info.offline ? 'offline' : 'error');
        setPendingSyncCount(countSyncTasksForUser(uid));
        return;
      }
      const userTasks = loadSyncQueue().filter((t) => t.ownerId === uid);
      if (userTasks.length === 0) {
        setPendingSyncCount(0);
        return;
      }
      isFlushingQueueRef.current = true;
      setSyncStatus('syncing');
      let anyFailed = false;
      let lastErr: unknown = null;
      try {
        for (const task of userTasks) {
          try {
            if (task.kind === 'profile') {
              await syncProfileToCloud(uid, task.payload);
            } else if (task.kind === 'progress') {
              await saveUserProgressCloud(uid, task.payload);
            } else if (task.kind === 'quiz') {
              await saveQuizResultCloud(uid, task.payload);
            } else if (task.kind === 'activity') {
              await saveActivityCloud(uid, task.payload);
            } else if (task.kind === 'platform') {
              await savePlatformSettingsCloud(
                uid,
                task.payload.stateJson,
                task.payload.clientUpdatedAt
              );
              lastRemotePlatformJsonRef.current = task.payload.stateJson;
            }
            removeSyncTask(task.id);
          } catch (err) {
            anyFailed = true;
            lastErr = err;
            console.warn(`Retry failed (${task.kind}):`, err);
          }
        }
        const remaining = countSyncTasksForUser(uid);
        setPendingSyncCount(remaining);
        if (!anyFailed && remaining === 0) {
          setSyncError('');
          setLastSyncedAt(Date.now());
          setSyncStatus('synced');
        } else if (anyFailed) {
          const info = classifySyncFailure(lastErr);
          setSyncError(info.message);
          setSyncStatus(info.offline ? 'offline' : 'error');
        }
      } finally {
        isFlushingQueueRef.current = false;
      }
    },
    [classifySyncFailure]
  );

  const showToast = useCallback((text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3400);
  }, []);

  // Load shared public Excel catalog (works for BOTH signed-in users & guests)
  const refreshPublicCatalog = useCallback(
    async (silent = false) => {
      if (!firebaseEnabled) return;
      setSyncing(true);
      try {
        const catalog = await loadPublicCatalog();
        setDecks(catalog.decks);
        setRawVocab(catalog.vocab);
        setGrammar(catalog.grammar);
        if (!silent) {
          showToast(
            catalog.decks.length > 0
              ? `Đã tải ${catalog.decks.length} bộ từ (${catalog.vocab.length} từ vựng) từ máy chủ.`
              : 'Quản trị viên chưa đăng tải bộ Excel công khai nào.',
            'info'
          );
        }
      } catch (err) {
        console.error('Public catalog load error:', err);
        if (!silent) {
          showToast('Chưa thể tải dữ liệu trực tuyến; đang dùng bản lưu cục bộ.', 'error');
        }
      } finally {
        setSyncing(false);
      }
    },
    [showToast]
  );

  // Load public online leaderboard (accessible to everyone)
  const refreshLeaderboard = useCallback(
    async (silent = false) => {
      if (!firebaseEnabled) return;
      setLeaderboardLoading(true);
      try {
        const list = await loadLeaderboard();
        setLeaderboard(list);
      } catch (err) {
        console.error('Leaderboard load error:', err);
        if (!silent) {
          showToast('Chưa thể tải bảng xếp hạng.', 'error');
        }
      } finally {
        setLeaderboardLoading(false);
      }
    },
    [showToast]
  );

  // Sync Tailwind dark class and theme preset on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (profile.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.setAttribute('data-theme', platformState.themePreset);
  }, [profile.theme, platformState.themePreset]);

  // Persist platform learning state locally
  const hasMountedPlatformSaveRef = useRef(false);
  useEffect(() => {
    savePlatformState(platformState);
    if (!hasMountedPlatformSaveRef.current) {
      hasMountedPlatformSaveRef.current = true;
      return;
    }
    if (!applyingRemotePlatformRef.current) {
      const ts = Date.now();
      platformClientUpdatedAtRef.current = ts;
      savePlatformUpdatedAt(ts);
    }
  }, [platformState]);

  // Hydrate custom uploaded wallpaper blob from IndexedDB
  useEffect(() => {
    let active = true;
    if (platformState.appearance.hasCustomWallpaper) {
      void getWallpaperBlob().then((blob) => {
        if (!active || !blob) return;
        if (wallpaperUrlRef.current) {
          URL.revokeObjectURL(wallpaperUrlRef.current);
        }
        const url = URL.createObjectURL(blob);
        wallpaperUrlRef.current = url;
        setCustomWallpaperUrl(url);
      });
    }
    return () => {
      active = false;
    };
  }, [platformState.appearance.hasCustomWallpaper]);

  useEffect(() => {
    return () => {
      if (wallpaperUrlRef.current) {
        URL.revokeObjectURL(wallpaperUrlRef.current);
        wallpaperUrlRef.current = null;
      }
    };
  }, []);

  // Track active study minutes locally (once per minute while tab is visible)
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const key = getDateKey();
      setPlatformState((prev) => ({
        ...prev,
        studyMinutesByDate: {
          ...prev.studyMinutesByDate,
          [key]: (prev.studyMinutesByDate[key] ?? 0) + 1,
        },
      }));
    }, 60000);
    return () => window.clearInterval(timer);
  }, []);

  // Ctrl+K / Cmd+K global search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Persist to LocalStorage whenever workspace changes
  useEffect(() => {
    saveLocalWorkspace({
      profile,
      decks,
      vocab,
      grammar,
      progressMap,
      quizzes,
      activities,
      awardedKeys,
    });
  }, [profile, decks, vocab, grammar, progressMap, quizzes, activities, awardedKeys]);

  // Fetch public catalog and leaderboard immediately on app mount (no login required)
  useEffect(() => {
    if (!firebaseEnabled) return;
    void refreshPublicCatalog(true);
    void refreshLeaderboard(true);
  }, [refreshPublicCatalog, refreshLeaderboard]);

  // Online / offline detection + auto-flush queued sync writes
  useEffect(() => {
    const handleOnline = () => {
      if (user && hasHydratedCloudRef.current) {
        void flushSyncQueue(user.uid);
      }
    };
    const handleOffline = () => {
      if (user) {
        setSyncStatus('offline');
        setSyncError('Đang ngoại tuyến — thay đổi sẽ tự đồng bộ khi có mạng.');
      }
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [user, flushSyncQueue]);

  // Periodic retry backoff while there are pending offline writes
  useEffect(() => {
    if (!user || pendingSyncCount === 0 || !hasHydratedCloudRef.current) return;
    const timer = window.setInterval(() => {
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        void flushSyncQueue(user.uid);
      }
    }, 20000);
    return () => window.clearInterval(timer);
  }, [user, pendingSyncCount, flushSyncQueue]);

  // Reusable full cloud hydration + conflict-safe merge + batched diff push
  const hydrateAndMergeUserData = useCallback(
    async (targetUser: AppUser, showSuccessToast = true) => {
      if (inFlightHydrationUidRef.current === targetUser.uid) {
        return true;
      }
      inFlightHydrationUidRef.current = targetUser.uid;
      setSyncing(true);
      setSyncStatus('loading');
      setSyncError('');
      try {
        const [cloudUser, publicCatalog, sessionRes] = await Promise.all([
          loadUserCloudData(targetUser.uid),
          loadPublicCatalog(),
          supabase ? supabase.auth.getSession() : Promise.resolve({ data: { session: null }, error: null }),
        ]);

        // Discard result if user switched accounts or signed out while loading
        if (userRef.current?.uid !== targetUser.uid) {
          return false;
        }

        setDecks(publicCatalog.decks);
        setRawVocab(publicCatalog.vocab);
        setGrammar(publicCatalog.grammar);

        const localProfile = profileRef.current;
        const localProgress = progressMapRef.current;
        const localQuizzes = quizzesRef.current;
        const localActivities = activitiesRef.current;
        const localPlatform = platformStateRef.current;

        // 1. Merge Profile (never lose XP, streak, custom name, or newer settings)
        let mergedProfile: UserProfile;
        let shouldPushProfile = false;
        if (cloudUser?.profile) {
          mergedProfile = mergeProfiles(localProfile, cloudUser.profile);
          shouldPushProfile =
            mergedProfile.xp !== cloudUser.profile.xp ||
            mergedProfile.streakDays !== cloudUser.profile.streakDays ||
            mergedProfile.longestStreak !== cloudUser.profile.longestStreak ||
            mergedProfile.displayName !== cloudUser.profile.displayName ||
            mergedProfile.avatarUrl !== cloudUser.profile.avatarUrl ||
            mergedProfile.lastStudyDate !== cloudUser.profile.lastStudyDate;
        } else {
          mergedProfile = {
            ...localProfile,
            displayName: isPlaceholderDisplayName(localProfile.displayName)
              ? getPreferredAccountName(targetUser)
              : localProfile.displayName,
            avatarUrl:
              (!localProfile.avatarUrl || localProfile.avatarUrl.includes('avatar_learner_default')) &&
              targetUser.photoURL
                ? targetUser.photoURL
                : localProfile.avatarUrl,
            updatedAt: localProfile.updatedAt || Date.now(),
          };
          shouldPushProfile = true;
        }
        const resolvedName = !isPlaceholderDisplayName(mergedProfile.displayName)
          ? mergedProfile.displayName.trim()
          : getPreferredAccountName(targetUser);
        if (resolvedName !== mergedProfile.displayName) {
          mergedProfile = { ...mergedProfile, displayName: resolvedName };
          shouldPushProfile = true;
        }
        setProfile(mergedProfile);
        profileRef.current = mergedProfile;
        setUser((prev) =>
          prev && prev.uid === targetUser.uid && prev.displayName !== resolvedName
            ? { ...prev, displayName: resolvedName }
            : prev
        );

        // 2. Merge Vocab Progress (newer updatedAt wins flags; Math.max for counts)
        const remoteProgress = cloudUser?.progressMap ?? {};
        const { merged: mergedProgress, localOnlyOrNewer: progressToPush } = mergeProgressMaps(
          localProgress,
          remoteProgress
        );
        setProgressMap(mergedProgress);
        progressMapRef.current = mergedProgress;

        // 3. Merge Quizzes (union by id)
        const remoteQuizzes = cloudUser?.quizzes ?? [];
        const { merged: mergedQuizzes, localOnly: quizzesToPush } = mergeQuizzes(
          localQuizzes,
          remoteQuizzes
        );
        setQuizzes(mergedQuizzes);
        quizzesRef.current = mergedQuizzes;

        // 4. Merge Activities & Awarded Keys (union by dedupeKey)
        const remoteActivities = cloudUser?.activities ?? [];
        const { merged: mergedActivities, localOnly: activitiesToPush } = mergeActivities(
          localActivities,
          remoteActivities
        );
        setActivities(mergedActivities);
        activitiesRef.current = mergedActivities;
        const mergedKeys = Array.from(
          new Set([
            ...mergedActivities.map((a) => a.dedupeKey || a.id),
            ...(cloudUser?.awardedKeys ?? []),
          ])
        ).slice(-500);
        setAwardedKeys(mergedKeys);
        awardedKeysRef.current = new Set(mergedKeys);

        // 5. Merge Platform State (Kanji, Kana, THCS lessons & exercises, SRS, settings, etc.)
        const remoteSettings = cloudUser?.platformSettings ?? null;
        let mergedPlatform = localPlatform;
        if (remoteSettings?.state) {
          mergedPlatform = mergePlatformStates(
            localPlatform,
            remoteSettings.state,
            platformClientUpdatedAtRef.current,
            remoteSettings.clientUpdatedAt
          );
          applyingRemotePlatformRef.current = true;
          setPlatformState(mergedPlatform);
          platformStateRef.current = mergedPlatform;
          const nextTs = Math.max(
            platformClientUpdatedAtRef.current,
            remoteSettings.clientUpdatedAt
          );
          platformClientUpdatedAtRef.current = nextTs;
          savePlatformUpdatedAt(nextTs);
          lastRemotePlatformJsonRef.current = remoteSettings.stateJson;
        }
        if (!mergedPlatform.memberGrade && targetUser.grade) {
          mergedPlatform = { ...mergedPlatform, memberGrade: targetUser.grade };
          setPlatformState(mergedPlatform);
          platformStateRef.current = mergedPlatform;
          setActiveThcsGrade(targetUser.grade);
          setGrammarGradeFilter(targetUser.grade);
        }
        const mergedPlatformJson = serializePlatformForCloud(mergedPlatform);
        const shouldPushPlatform =
          !remoteSettings || mergedPlatformJson !== remoteSettings.stateJson;

        const hasValidSession =
          !sessionRes.error && sessionRes.data.session?.user?.id === targetUser.uid;
        let anyWriteFailed = false;

        // Push ONLY genuine local diffs using single batched requests (max 5 HTTP calls total!)
        if (hasValidSession && (typeof navigator === 'undefined' || navigator.onLine)) {
          const writePromises: Promise<unknown>[] = [];

          if (shouldPushProfile) {
            writePromises.push(
              syncProfileToCloud(targetUser.uid, mergedProfile).catch((err) => {
                anyWriteFailed = true;
                console.warn('Batch profile sync failed:', err);
                enqueueAndMarkFailure(
                  {
                    id: `profile_${Date.now()}`,
                    kind: 'profile',
                    ownerId: targetUser.uid,
                    payload: mergedProfile,
                    createdAt: Date.now(),
                  },
                  err
                );
              })
            );
          }

          if (shouldPushPlatform) {
            const ts = Date.now();
            platformClientUpdatedAtRef.current = ts;
            savePlatformUpdatedAt(ts);
            writePromises.push(
              savePlatformSettingsCloud(targetUser.uid, mergedPlatformJson, ts)
                .then(() => {
                  lastRemotePlatformJsonRef.current = mergedPlatformJson;
                })
                .catch((err) => {
                  anyWriteFailed = true;
                  console.warn('Batch platform sync failed:', err);
                  enqueueAndMarkFailure(
                    {
                      id: `platform_${ts}`,
                      kind: 'platform',
                      ownerId: targetUser.uid,
                      payload: { clientUpdatedAt: ts, stateJson: mergedPlatformJson },
                      createdAt: ts,
                    },
                    err
                  );
                })
            );
          }

          if (progressToPush.length > 0) {
            const batch = progressToPush.slice(0, 200);
            writePromises.push(
              saveUserProgressBatchCloud(targetUser.uid, batch).catch((err) => {
                anyWriteFailed = true;
                console.warn('Batch progress sync failed:', err);
                batch.slice(0, 60).forEach((prog) =>
                  enqueueAndMarkFailure(
                    {
                      id: `prog_${prog.vocabId}`,
                      kind: 'progress',
                      ownerId: targetUser.uid,
                      payload: prog,
                      createdAt: Date.now(),
                    },
                    err
                  )
                );
              })
            );
          }

          if (quizzesToPush.length > 0) {
            const batch = quizzesToPush.slice(0, 100);
            writePromises.push(
              saveQuizResultsBatchCloud(targetUser.uid, batch).catch((err) => {
                anyWriteFailed = true;
                console.warn('Batch quiz sync failed:', err);
                batch.slice(0, 30).forEach((quiz) =>
                  enqueueAndMarkFailure(
                    {
                      id: `quiz_${quiz.id}`,
                      kind: 'quiz',
                      ownerId: targetUser.uid,
                      payload: quiz,
                      createdAt: Date.now(),
                    },
                    err
                  )
                );
              })
            );
          }

          if (activitiesToPush.length > 0) {
            const batch = activitiesToPush.slice(0, 150);
            writePromises.push(
              saveActivitiesBatchCloud(targetUser.uid, batch).catch((err) => {
                anyWriteFailed = true;
                console.warn('Batch activity sync failed:', err);
                batch.slice(0, 40).forEach((act) =>
                  enqueueAndMarkFailure(
                    {
                      id: `act_${act.dedupeKey || act.id}`,
                      kind: 'activity',
                      ownerId: targetUser.uid,
                      payload: act,
                      createdAt: Date.now(),
                    },
                    err
                  )
                );
              })
            );
          }

          if (writePromises.length > 0) {
            await Promise.allSettled(writePromises);
          }
        }

        hasHydratedCloudRef.current = true;
        const remaining = countSyncTasksForUser(targetUser.uid);
        setPendingSyncCount(remaining);
        if (!anyWriteFailed && remaining === 0) {
          setSyncStatus('synced');
          setLastSyncedAt(Date.now());
          setSyncError('');
        }
        // Finish visible syncing immediately so login feels instant!
        setSyncing(false);

        if (isAdminUser(targetUser)) {
          if (showSuccessToast) {
            showToast('Đăng nhập thành công với quyền Quản trị viên (Admin).', 'success');
          }
        } else if (showSuccessToast && !anyWriteFailed && remaining === 0) {
          showToast('Đã đồng bộ đầy đủ dữ liệu học tập từ đám mây.', 'success');
        }

        // Run secondary tasks in the background (NEVER block login/sync spinner!)
        if (remaining > 0) {
          void flushSyncQueue(targetUser.uid);
        }
        const effectiveMastered = Object.values(mergedProgress).filter((p) => p.isMastered).length;
        const computedLevel = computeUserStats(
          mergedProfile,
          publicCatalog.vocab.map((v) => ({
            ...v,
            isMastered: Boolean(mergedProgress[v.id]?.isMastered),
          })),
          publicCatalog.grammar,
          mergedQuizzes,
          mergedActivities
        ).level;
        void syncMyLeaderboardEntry(targetUser.uid, {
          displayName: mergedProfile.displayName || targetUser.displayName || 'Học viên',
          avatarUrl: targetUser.photoURL || mergedProfile.avatarUrl || '',
          xp: mergedProfile.xp,
          level: computedLevel,
          streakDays: mergedProfile.streakDays,
          masteredCount: effectiveMastered,
          grade: mergedPlatform.memberGrade,
        })
          .catch((e) => console.error('Leaderboard auto-sync error:', e))
          .finally(() => {
            void refreshLeaderboard(true);
          });

        if (isAdminUser(targetUser) && legacyFirebaseAvailable) {
          void loadLegacyFirebasePublicCatalog()
            .then((legacy) => {
              const publicIds = new Set(publicCatalog.decks.map((d) => d.id));
              const unmigratedDecks = legacy.decks.filter((d) => !publicIds.has(d.id));
              if (unmigratedDecks.length > 0) {
                const keepIds = new Set(unmigratedDecks.map((d) => d.id));
                setLegacyCatalog({
                  decks: unmigratedDecks,
                  vocab: legacy.vocab.filter((v) => keepIds.has(v.deckId)),
                  grammar: legacy.grammar.filter((g) => keepIds.has(g.deckId)),
                });
              } else {
                setLegacyCatalog(null);
              }
            })
            .catch(() => setLegacyCatalog(null));
        } else {
          setLegacyCatalog(null);
        }

        return remaining === 0;
      } catch (err) {
        console.error('Cloud hydration error:', err);
        const info = classifySyncFailure(err);
        setSyncError(info.message);
        setSyncStatus(info.offline ? 'offline' : 'error');
        showToast('Chưa thể đồng bộ đám mây; đang dùng dữ liệu cục bộ.', 'error');
        return false;
      } finally {
        if (inFlightHydrationUidRef.current === targetUser.uid) {
          inFlightHydrationUidRef.current = null;
        }
        setSyncing(false);
      }
    },
    [classifySyncFailure, enqueueAndMarkFailure, flushSyncQueue, refreshLeaderboard, showToast]
  );

  // Attach read-only Supabase Realtime listeners (NEVER write back inside callbacks)
  const attachRealtimeListeners = useCallback(
    (uid: string) => {
      cleanupRealtimeListeners();
      const unsub = subscribeUserRealtimeSupabase(uid, {
        onProfile: (remoteProfile) => {
          if (!hasHydratedCloudRef.current) return;
          const prev = profileRef.current;
          const merged = mergeProfiles(prev, {
            ...remoteProfile,
            theme: remoteProfile.theme ?? prev.theme,
          });
          profileRef.current = merged;
          setProfile(merged);
          if (
            (remoteProfile.updatedAt ?? 0) > (prev.updatedAt ?? 0) &&
            !isPlaceholderDisplayName(merged.displayName)
          ) {
            setUser((u) => {
              if (!u || u.uid !== uid || u.displayName === merged.displayName) return u;
              const next = { ...u, displayName: merged.displayName };
              userRef.current = next;
              return next;
            });
          }
          setLastSyncedAt(Date.now());
          if (countSyncTasksForUser(uid) === 0) setSyncStatus('synced');
        },
        onTheme: (remoteTheme) => {
          if (!hasHydratedCloudRef.current) return;
          setProfile((prev) =>
            prev.theme === remoteTheme ? prev : { ...prev, theme: remoteTheme }
          );
        },
        onSettings: (remoteSettings) => {
          if (!remoteSettings.state || !hasHydratedCloudRef.current) return;
          if (remoteSettings.stateJson === lastRemotePlatformJsonRef.current) return;
          const prevLocalTs = platformClientUpdatedAtRef.current;
          applyingRemotePlatformRef.current = true;
          lastRemotePlatformJsonRef.current = remoteSettings.stateJson;
          const nextTs = Math.max(prevLocalTs, remoteSettings.clientUpdatedAt);
          platformClientUpdatedAtRef.current = nextTs;
          savePlatformUpdatedAt(nextTs);
          setPlatformState((prev) =>
            mergePlatformStates(
              prev,
              remoteSettings.state!,
              prevLocalTs,
              remoteSettings.clientUpdatedAt
            )
          );
          setLastSyncedAt(Date.now());
          if (countSyncTasksForUser(uid) === 0) setSyncStatus('synced');
        },
        onVocabProgress: (remoteProg) => {
          if (!hasHydratedCloudRef.current) return;
          setProgressMap((prev) => mergeProgressMaps(prev, { [remoteProg.vocabId]: remoteProg }).merged);
        },
        onQuiz: (remoteQuiz) => {
          if (!hasHydratedCloudRef.current) return;
          setQuizzes((prev) => mergeQuizzes(prev, [remoteQuiz]).merged);
        },
        onActivity: (remoteAct) => {
          if (!hasHydratedCloudRef.current) return;
          setActivities((prev) => mergeActivities(prev, [remoteAct]).merged);
        },
      });
      snapshotUnsubsRef.current = [unsub];
    },
    [cleanupRealtimeListeners]
  );

  // Supabase Auth listener: session restore, token refresh, OAuth callback, and password recovery
  useEffect(() => {
    if (!firebaseEnabled || !supabase) return;
    let active = true;

    const handleSessionUser = async (sessionUser: Parameters<typeof fetchAppUserWithProfile>[0]) => {
      if (!sessionUser) {
        userRef.current = null;
        setUser(null);
        cleanupRealtimeListeners();
        hydratedUidRef.current = null;
        inFlightHydrationUidRef.current = null;
        hasHydratedCloudRef.current = false;
        lastRemotePlatformJsonRef.current = '';
        setLegacyCatalog(null);
        setSyncStatus('idle');
        setSyncError('');
        setPendingSyncCount(0);
        return;
      }

      // Skip redundant token refresh / duplicate INITIAL_SESSION events for already-hydrated account
      if (hydratedUidRef.current === sessionUser.id || inFlightHydrationUidRef.current === sessionUser.id) {
        return;
      }

      // 1. Update bottom-left sidebar & Profile immediately only when switching to a different UID
      const instantUser = mapSupabaseUserToAppUser(sessionUser);
      if (instantUser && userRef.current?.uid !== sessionUser.id) {
        switchToAccountImmediate(instantUser, 'auth');
      }

      hydratedUidRef.current = sessionUser.id;
      hasHydratedCloudRef.current = false;
      setPendingSyncCount(countSyncTasksForUser(sessionUser.id));

      // 2. Run profile enrichment and full cloud hydration in PARALLEL (no sequential waiting!)
      const activeUser = userRef.current ?? instantUser;
      const hydratePromise = activeUser ? hydrateAndMergeUserData(activeUser, true) : Promise.resolve(false);
      const profilePromise = fetchAppUserWithProfile(sessionUser);

      const nextUser = await profilePromise;
      if (active && nextUser && userRef.current?.uid === nextUser.uid) {
        switchToAccountImmediate(nextUser, 'profile');
      }

      await hydratePromise;
      if (active && hydratedUidRef.current === sessionUser.id) {
        attachRealtimeListeners(sessionUser.id);
      }
    };

    const cleanAuthUrlParams = () => {
      try {
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch {
        // ignore history errors
      }
    };

    const enterResetPage = (emailHint?: string | null) => {
      setResetPageDone(false);
      setResetPageEmail(emailHint ?? null);
      setResetPageOpen(true);
      setAuthOpen(false);
      setAuthError('');
      setAuthSuccess('');
    };

    const openForgotWithError = (err: unknown) => {
      setResetPageOpen(false);
      setAuthModalMode('forgot');
      setAuthSuccess('');
      setAuthError(formatSupabaseAuthError(err));
      setAuthOpen(true);
    };

    const cb = INITIAL_AUTH_CALLBACK;
    const hasCallback = Boolean(
      cb.errorCode || cb.errorDescription || cb.tokenHash || cb.code || (cb.accessToken && cb.refreshToken)
    );

    if (hasCallback && !authCallbackStartedRef.current) {
      authCallbackStartedRef.current = true;
      // Clear query/hash immediately so tokens never stay in browser history/address bar
      cleanAuthUrlParams();

      if (cb.errorCode || cb.errorDescription) {
        openForgotWithError(cb.errorCode || cb.errorDescription);
      } else if (cb.tokenHash && cb.type === 'recovery') {
        void supabase.auth
          .verifyOtp({ token_hash: cb.tokenHash, type: 'recovery' })
          .then(({ data, error }) => {
            if (error || !data.session) {
              openForgotWithError(error || 'otp_expired');
              return;
            }
            enterResetPage(data.session.user.email);
            void handleSessionUser(data.session.user);
          });
      } else if (cb.accessToken && cb.refreshToken) {
        const isRecovery = cb.type === 'recovery';
        if (isRecovery) enterResetPage(null);
        void supabase.auth
          .setSession({ access_token: cb.accessToken, refresh_token: cb.refreshToken })
          .then(({ data, error }) => {
            if (error || !data.session) {
              if (isRecovery) openForgotWithError(error || 'otp_expired');
              return;
            }
            if (isRecovery) {
              enterResetPage(data.session.user.email);
            }
            void handleSessionUser(data.session.user);
          });
      } else if (cb.code) {
        const isRecoveryHint = cb.type === 'recovery';
        if (isRecoveryHint) enterResetPage(null);
        void supabase.auth.exchangeCodeForSession(cb.code).then(({ data, error }) => {
          if (error || !data.session) {
            openForgotWithError(error || 'code verifier');
            return;
          }
          const redirectType = (data as { redirectType?: string | null }).redirectType;
          if (redirectType === 'recovery' || isRecoveryHint) {
            enterResetPage(data.session.user.email);
          }
          void handleSessionUser(data.session.user);
        });
      } else if (cb.type === 'recovery') {
        openForgotWithError('otp_expired');
      }
    }

    // Initial session restore on page reload / browser reopen
    if (!hasCallback) {
      void supabase.auth.getSession().then(({ data }) => {
        if (!active) return;
        void handleSessionUser(data.session?.user ?? null);
      });
    }

    const { data: authSub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        enterResetPage(session?.user?.email ?? null);
        cleanAuthUrlParams();
      }
      // Pure synchronous UI switch ONLY when the UID actually changes (never clobber loaded name)
      if (session?.user) {
        if (userRef.current?.uid !== session.user.id) {
          const instantUser = mapSupabaseUserToAppUser(session.user);
          if (instantUser) switchToAccountImmediate(instantUser, 'auth');
        }
      } else if (event === 'SIGNED_OUT') {
        userRef.current = null;
        setUser(null);
      }
      if (event === 'TOKEN_REFRESHED' && session?.user && hydratedUidRef.current === session.user.id) {
        return;
      }
      // Defer async profile fetch slightly to avoid Supabase auth lock deadlocks
      window.setTimeout(() => {
        if (active) void handleSessionUser(session?.user ?? null);
      }, 0);
    });

    return () => {
      active = false;
      authSub.subscription.unsubscribe();
      cleanupRealtimeListeners();
    };
  }, [attachRealtimeListeners, cleanupRealtimeListeners, hydrateAndMergeUserData, switchToAccountImmediate]);

  // Debounced auto-save for platformState (Kanji, Kana, THCS lessons & exercises, SRS, settings)
  useEffect(() => {
    if (!firebaseEnabled || !user || !hasHydratedCloudRef.current || hydratedUidRef.current !== user.uid) {
      return;
    }
    if (applyingRemotePlatformRef.current) {
      applyingRemotePlatformRef.current = false;
      return;
    }
    const serialized = serializePlatformForCloud(platformState);
    if (serialized === lastRemotePlatformJsonRef.current) {
      return;
    }
    const timer = window.setTimeout(() => {
      const latestSerialized = serializePlatformForCloud(platformStateRef.current);
      if (latestSerialized === lastRemotePlatformJsonRef.current) return;
      const ts = Date.now();
      platformClientUpdatedAtRef.current = ts;
      savePlatformUpdatedAt(ts);
      void runCloudWrite(
        user.uid,
        {
          id: `platform_${ts}`,
          kind: 'platform',
          ownerId: user.uid,
          payload: { clientUpdatedAt: ts, stateJson: latestSerialized },
          createdAt: ts,
        },
        async () => {
          await savePlatformSettingsCloud(user.uid, latestSerialized, ts);
          lastRemotePlatformJsonRef.current = latestSerialized;
        }
      );
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [platformState, user, runCloudWrite]);

  const handleManualSync = useCallback(async () => {
    if (!user || !supabase) return;
    setSyncStatus('syncing');
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !sessionData.session) {
      const info = classifySyncFailure(
        sessionError ?? new Error('Auth session missing - vui lòng đăng xuất và đăng nhập lại')
      );
      setSyncError(info.message);
      setSyncStatus(info.offline ? 'offline' : 'error');
      return;
    }
    if (sessionData.session.user.id !== user.uid) {
      setSyncError('Không tìm thấy phiên Supabase hợp lệ. Hãy đăng xuất rồi đăng nhập lại.');
      setSyncStatus('error');
      return;
    }
    await flushSyncQueue(user.uid);
    const hydrated = await hydrateAndMergeUserData(user, false);
    if (!hydrated || countSyncTasksForUser(user.uid) > 0) return;
    showToast('Đã đồng bộ thủ công thành công!', 'success');
  }, [user, classifySyncFailure, flushSyncQueue, hydrateAndMergeUserData, showToast]);

  const stats = useMemo(
    () => computeUserStats(profile, vocab, grammar, quizzes, activities),
    [profile, vocab, grammar, quizzes, activities]
  );

  // Hydrate memberGrade from cloud leaderboard entry if not yet set locally
  useEffect(() => {
    if (!user || platformState.memberGrade !== null) return;
    const mine = leaderboard.find((e) => e.id === user.uid);
    if (mine && mine.grade) {
      setPlatformState((prev) => (prev.memberGrade === null ? { ...prev, memberGrade: mine.grade } : prev));
      setActiveThcsGrade(mine.grade);
      setGrammarGradeFilter(mine.grade);
    }
  }, [user, leaderboard, platformState.memberGrade]);

  // Debounced auto-sync of signed-in learner's stats to the public leaderboard
  useEffect(() => {
    if (!firebaseEnabled || !user || hydratedUidRef.current !== user.uid) return;
    const timer = window.setTimeout(() => {
      void syncMyLeaderboardEntry(user.uid, {
        displayName: profile.displayName || user.displayName || 'Học viên',
        avatarUrl: user.photoURL || profile.avatarUrl || '',
        xp: stats.xp,
        level: stats.level,
        streakDays: stats.streakDays,
        masteredCount: stats.masteredCount,
        grade: platformState.memberGrade,
      })
        .then((res) => {
          if (res !== 'skipped') {
            void refreshLeaderboard(true);
          }
        })
        .catch((e) => console.error('Leaderboard sync error:', e));
    }, 1600);
    return () => window.clearTimeout(timer);
  }, [
    user,
    profile.displayName,
    profile.avatarUrl,
    platformState.memberGrade,
    stats.xp,
    stats.level,
    stats.streakDays,
    stats.masteredCount,
    refreshLeaderboard,
  ]);

  // Idempotent XP award helper
  const awardXp = useCallback(
    (
      type: ActivityEvent['type'],
      title: string,
      xpAmount: number,
      dedupeKey: string
    ) => {
      if (awardedKeysRef.current.has(dedupeKey)) {
        return;
      }
      awardedKeysRef.current.add(dedupeKey);

      const todayKey = getDateKey();
      const safeXp = Math.max(0, Math.floor(xpAmount));
      const act: ActivityEvent = {
        id: dedupeKey,
        dedupeKey,
        type,
        title,
        xpEarned: safeXp,
        dateKey: todayKey,
        createdAt: Date.now(),
      };

      const streak = computeUpdatedStreak(profile, todayKey);
      const nextProf: UserProfile = {
        ...profile,
        xp: profile.xp + safeXp,
        streakDays: streak.streakDays,
        longestStreak: streak.longestStreak,
        lastStudyDate: streak.lastStudyDate,
        updatedAt: Date.now(),
      };

      setAwardedKeys((prevKeys) => [...prevKeys.slice(-499), dedupeKey]);
      setActivities((prevActs) => [act, ...prevActs.slice(0, 199)]);
      setProfile((prevProf) => {
        const s = computeUpdatedStreak(prevProf, todayKey);
        return {
          ...prevProf,
          xp: prevProf.xp + safeXp,
          streakDays: s.streakDays,
          longestStreak: s.longestStreak,
          lastStudyDate: s.lastStudyDate,
          updatedAt: Date.now(),
        };
      });

      if (user) {
        void runCloudWrite(
          user.uid,
          { id: `act_${act.dedupeKey}`, kind: 'activity', ownerId: user.uid, payload: act, createdAt: Date.now() },
          () => saveActivityCloud(user.uid, act)
        );
        void runCloudWrite(
          user.uid,
          { id: `profile_${Date.now()}`, kind: 'profile', ownerId: user.uid, payload: nextProf, createdAt: Date.now() },
          () => syncProfileToCloud(user.uid, nextProf)
        );
      }
    },
    [profile, user, runCloudWrite]
  );

  const requireAdmin = useCallback((): boolean => {
    if (!isAdmin || !user) {
      showToast(`Chỉ tài khoản Quản trị viên (${ADMIN_EMAIL}) mới có quyền chỉnh sửa file Excel.`, 'error');
      return false;
    }
    return true;
  }, [isAdmin, user, showToast]);

  const handleOpenImport = () => {
    if (!requireAdmin()) {
      setAuthOpen(true);
      return;
    }
    setImportDefaultGrade(6);
    setImportOpen(true);
  };

  const handleOpenImportForGrade = (grade: ThcsGrade) => {
    if (!requireAdmin()) {
      setAuthOpen(true);
      return;
    }
    setImportDefaultGrade(grade);
    setImportOpen(true);
  };

  const handleChangeDeckGrade = async (deckId: string, grade: ThcsGrade) => {
    if (!requireAdmin() || !user) return;
    const existing = decks.find((d) => d.id === deckId);
    if (!existing) return;
    const updatedDeck: VocabDeck = {
      ...existing,
      description: applyDeckGrade(existing.description, grade),
      updatedAt: Date.now(),
    };
    setSyncing(true);
    try {
      await publishDeckToPublic(user.uid, updatedDeck);
      setDecks((prev) => prev.map((d) => (d.id === deckId ? updatedDeck : d)));
      showToast(`Đã chuyển "${existing.title}" sang Lớp ${grade}!`, 'success');
    } catch (err) {
      console.error(err);
      showToast('Không thể cập nhật lớp cho bộ Excel. Vui lòng thử lại.', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleToggleTheme = () => {
    const next: UserProfile = {
      ...profile,
      theme: profile.theme === 'dark' ? 'light' : 'dark',
      updatedAt: Date.now(),
    };
    setProfile(next);
    if (user) {
      void runCloudWrite(
        user.uid,
        { id: `profile_${Date.now()}`, kind: 'profile', ownerId: user.uid, payload: next, createdAt: Date.now() },
        () => syncProfileToCloud(user.uid, next)
      );
    }
  };

  const handleUpdateProfile = (partial: Partial<UserProfile>) => {
    const next: UserProfile = { ...profile, ...partial, updatedAt: Date.now() };
    setProfile(next);
    profileRef.current = next;
    if (partial.displayName && partial.displayName.trim()) {
      const nextName = partial.displayName.trim();
      setUser((prev) => {
        if (!prev) return prev;
        const updated = { ...prev, displayName: nextName };
        userRef.current = updated;
        return updated;
      });
    }
    if (user) {
      void runCloudWrite(
        user.uid,
        { id: `profile_${Date.now()}`, kind: 'profile', ownerId: user.uid, payload: next, createdAt: Date.now() },
        () => syncProfileToCloud(user.uid, next)
      );
    }
  };

  const handleLoginPassword = async (identifier: string, password: string, rememberMe: boolean) => {
    setAuthError('');
    setAuthSuccess('');
    setAuthLoading(true);
    try {
      const signedInUser = await signInWithIdentifierPassword(
        identifier,
        password,
        rememberMe,
        (instantUser) => {
          switchToAccountImmediate(instantUser, 'auth');
          setAuthOpen(false);
        }
      );
      switchToAccountImmediate(signedInUser, 'profile');
      setAuthOpen(false);
    } catch (err) {
      setAuthError(formatSupabaseAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegister = async (payload: RegisterPayload) => {
    setAuthError('');
    setAuthSuccess('');
    setAuthLoading(true);
    try {
      const res = await registerWithSupabase(payload, (instantUser) => {
        switchToAccountImmediate(
          {
            ...instantUser,
            grade: payload.grade,
            username: instantUser.username || payload.username,
            displayName: instantUser.displayName || payload.username,
          },
          'auth'
        );
        setPlatformState((prev) => ({ ...prev, memberGrade: payload.grade }));
        setActiveThcsGrade(payload.grade);
        setGrammarGradeFilter(payload.grade);
        setAuthOpen(false);
      });
      if (res.needsEmailConfirmation) {
        setAuthError(
          'Tài khoản đã được lưu nhưng Supabase đang bật "Confirm email" nên chưa tự đăng nhập được. Hãy vào Supabase Dashboard → Authentication → Providers → Email và TẮT "Confirm email", sau đó thử đăng nhập lại.'
        );
        setAuthModalMode('login');
      } else {
        const createdUser: AppUser | null = res.user
          ? {
              ...res.user,
              grade: payload.grade,
              displayName: res.user.displayName || payload.username,
              username: res.user.username || payload.username,
            }
          : null;
        if (createdUser) {
          switchToAccountImmediate(createdUser, 'profile');
        }
        setPlatformState((prev) => ({ ...prev, memberGrade: payload.grade }));
        setActiveThcsGrade(payload.grade);
        setGrammarGradeFilter(payload.grade);
        setAuthOpen(false);
        showToast(`Đăng ký thành công (Lớp ${payload.grade})!`, 'success');
      }
    } catch (err) {
      setAuthError(formatSupabaseAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignInGoogle = async () => {
    setAuthError('');
    setAuthSuccess('');
    setAuthLoading(true);
    try {
      await signInWithGoogleSupabase();
    } catch (err) {
      setAuthError(formatSupabaseAuthError(err));
      setAuthLoading(false);
    }
  };

  const handleForgotPassword = async (email: string) => {
    setAuthError('');
    setAuthSuccess('');
    setAuthLoading(true);
    try {
      await sendPasswordResetEmail(email);
      setAuthSuccess(
        'Đã gửi liên kết đặt lại mật khẩu tới email của bạn. Vui lòng kiểm tra hộp thư (kể cả mục Spam).'
      );
    } catch (err) {
      setAuthError(formatSupabaseAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleResetPassword = async (newPassword: string) => {
    setAuthError('');
    setAuthSuccess('');
    setAuthLoading(true);
    try {
      await updateUserPassword(newPassword);
      setAuthSuccess('Đã cập nhật mật khẩu mới thành công!');
      setResetPageDone(true);
      setAuthModalMode('login');
      showToast('Đã đổi mật khẩu thành công!', 'success');
    } catch (err) {
      setAuthError(formatSupabaseAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutSupabase();
      cleanupRealtimeListeners();
      hydratedUidRef.current = null;
      inFlightHydrationUidRef.current = null;
      hasHydratedCloudRef.current = false;
      userRef.current = null;
      setUser(null);
      resetLocalPersonalState(null);
      setSyncStatus('idle');
      setSyncError('');
      setPendingSyncCount(0);
      setAuthModalMode('login');
      setAuthError('');
      setAuthSuccess('');
      setAuthOpen(false);
      showToast('Đã đăng xuất. Bạn vẫn có thể xem các bộ từ công khai.', 'info');
    } catch (err) {
      console.error(err);
    }
  };

  const handleMigrateLegacy = async () => {
    if (!requireAdmin() || !user || !legacyCatalog || legacyCatalog.decks.length === 0) return;
    setSyncing(true);
    try {
      for (const deck of legacyCatalog.decks) {
        await publishDeckToPublic(user.uid, deck);
      }
      if (legacyCatalog.vocab.length > 0) {
        await publishVocabBatchToPublic(user.uid, legacyCatalog.vocab);
      }
      if (legacyCatalog.grammar.length > 0) {
        await publishGrammarBatchToPublic(user.uid, legacyCatalog.grammar);
      }
      await refreshPublicCatalog(true);
      setLegacyCatalog(null);
      showToast(`Đã sao chép ${legacyCatalog.decks.length} bộ Excel từ Firebase cũ sang Supabase!`, 'success');
    } catch (err) {
      console.error(err);
      showToast('Không thể chuyển dữ liệu Firebase cũ sang Supabase. Vui lòng thử lại.', 'error');
    } finally {
      setSyncing(false);
    }
  };

  // Admin-only: Import Excel directly into public online catalog
  const handleExcelImport = async (payload: {
    deck: VocabDeck;
    isExistingDeck: boolean;
    vocabItems: VocabItem[];
    grammarSections: GrammarSection[];
  }) => {
    if (!requireAdmin() || !user) return;
    const { deck, isExistingDeck, vocabItems, grammarSections } = payload;

    setSyncing(true);
    try {
      await publishDeckToPublic(user.uid, deck);
      if (vocabItems.length > 0) await publishVocabBatchToPublic(user.uid, vocabItems);
      if (grammarSections.length > 0) await publishGrammarBatchToPublic(user.uid, grammarSections);

      setDecks((prev) =>
        isExistingDeck ? prev.map((d) => (d.id === deck.id ? deck : d)) : [deck, ...prev]
      );
      if (vocabItems.length > 0) {
        setRawVocab((prev) => [...prev, ...vocabItems]);
      }
      if (grammarSections.length > 0) {
        setGrammar((prev) => [...prev, ...grammarSections]);
      }

      awardXp(
        'import',
        `Đăng file Excel: ${deck.sourceFileName || deck.title}`,
        25,
        `import_${deck.id}_${vocabItems.length}_${grammarSections.length}`
      );

      showToast(
        `Đã đăng công khai ${vocabItems.length} từ vựng và ${grammarSections.length} mục ngữ pháp!`,
        'success'
      );
      if (vocabItems.length > 0) setActiveTab('vocabulary');
      else if (grammarSections.length > 0) setActiveTab('grammar');
    } catch (err) {
      console.error(err);
      showToast('Lỗi khi xuất bản file Excel lên máy chủ. Vui lòng kiểm tra quyền Admin.', 'error');
    } finally {
      setSyncing(false);
    }
  };

  // Personal progress updater (available to ALL learners & admin)
  const updateProgressForVocab = (
    vocabId: string,
    updater: (prev: VocabProgress) => VocabProgress
  ) => {
    const now = Date.now();
    const existingProg: VocabProgress = progressMap[vocabId] ?? {
      vocabId,
      isMastered: false,
      isFavorite: false,
      reviewCount: 0,
      correctCount: 0,
      wrongCount: 0,
      lastReviewedAt: null,
      updatedAt: now,
    };
    const nextProg = updater(existingProg);
    setProgressMap((prev) => ({ ...prev, [vocabId]: nextProg }));
    if (user) {
      void runCloudWrite(
        user.uid,
        { id: `prog_${vocabId}`, kind: 'progress', ownerId: user.uid, payload: nextProg, createdAt: Date.now() },
        () => saveUserProgressCloud(user.uid, nextProg)
      );
    }
  };

  const handleToggleMastered = (id: string) => {
    const item = vocab.find((v) => v.id === id);
    if (!item) return;
    const nextMastered = !item.isMastered;
    const now = Date.now();
    updateProgressForVocab(id, (prev) => ({
      ...prev,
      isMastered: nextMastered,
      reviewCount: prev.reviewCount + 1,
      lastReviewedAt: now,
      updatedAt: now,
    }));
    if (nextMastered) {
      awardXp(
        'vocab_master',
        `Thuộc từ: ${item.kanji || item.hiragana || item.meaning}`,
        10,
        `master_${item.id}`
      );
    }
  };

  const handleToggleFavorite = (id: string) => {
    const item = vocab.find((v) => v.id === id);
    if (!item) return;
    const now = Date.now();
    updateProgressForVocab(id, (prev) => ({
      ...prev,
      isFavorite: !prev.isFavorite,
      updatedAt: now,
    }));
  };

  const handleMarkReviewed = (id: string) => {
    const todayKey = getDateKey();
    const item = vocab.find((v) => v.id === id);
    if (!item) return;
    awardXp(
      'vocab_review',
      `Ôn từ: ${item.kanji || item.hiragana || item.meaning}`,
      2,
      `rev_${id}_${todayKey}`
    );
  };

  // Admin-only: Add or Edit shared vocabulary
  const handleAddOrEditVocab = async (input: Partial<VocabItem> & { deckId: string }) => {
    if (!requireAdmin() || !user) return;
    const now = Date.now();
    if (input.id) {
      const existingItem = rawVocab.find((v) => v.id === input.id);
      if (!existingItem) return;
      const updatedItem: VocabItem = {
        ...existingItem,
        kanji: input.kanji ?? existingItem.kanji,
        hiragana: input.hiragana ?? existingItem.hiragana,
        romaji: input.romaji ?? existingItem.romaji,
        meaning: input.meaning ?? existingItem.meaning,
        note: input.note ?? existingItem.note,
        category: input.category ?? existingItem.category,
        updatedAt: now,
      };
      try {
        await updatePublicVocabCloud(updatedItem);
        setRawVocab((prev) => prev.map((item) => (item.id === input.id ? updatedItem : item)));
        showToast('Đã cập nhật từ vựng công khai.', 'success');
      } catch (e) {
        console.error(e);
        showToast('Lỗi khi cập nhật từ vựng.', 'error');
      }
      return;
    }

    let deckId = input.deckId;
    let targetDeck = decks.find((d) => d.id === deckId);
    const isNewDeck = !targetDeck;
    if (!targetDeck) {
      targetDeck = {
        id: deckId || `deck_${now.toString(36)}`,
        title: 'Từ vựng tự thêm',
        description: 'Bộ từ vựng do Admin tạo',
        sourceFileName: 'Thủ công',
        vocabCount: 1,
        grammarCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      deckId = targetDeck.id;
    } else {
      targetDeck = {
        ...targetDeck,
        vocabCount: targetDeck.vocabCount + 1,
        updatedAt: now,
      };
    }

    const newItem: VocabItem = {
      id: `v_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      deckId,
      kanji: (input.kanji ?? '').trim(),
      hiragana: (input.hiragana ?? '').trim(),
      romaji: (input.romaji ?? '').trim(),
      meaning: (input.meaning ?? '').trim(),
      note: (input.note ?? '').trim(),
      category: (input.category ?? '').trim() || 'Chung',
      rawIndex: rawVocab.length + 1,
      isMastered: false,
      isFavorite: false,
      reviewCount: 0,
      correctCount: 0,
      wrongCount: 0,
      lastReviewedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await publishDeckToPublic(user.uid, targetDeck);
      await publishVocabBatchToPublic(user.uid, [newItem]);
      setDecks((prev) =>
        isNewDeck ? [targetDeck!, ...prev] : prev.map((d) => (d.id === deckId ? targetDeck! : d))
      );
      setRawVocab((prev) => [...prev, newItem]);
      showToast('Đã thêm từ vựng mới lên hệ thống công khai.', 'success');
    } catch (e) {
      console.error(e);
      showToast('Lỗi khi thêm từ vựng.', 'error');
    }
  };

  // Admin-only: Delete shared vocabulary
  const handleDeleteVocab = async (id: string) => {
    if (!requireAdmin()) return;
    const target = rawVocab.find((v) => v.id === id);
    if (!target) return;
    try {
      await deletePublicVocabCloud(id);
      setRawVocab((prev) => prev.filter((v) => v.id !== id));
      const nextDeck = decks.find((d) => d.id === target.deckId);
      if (nextDeck && user) {
        const updatedDeck: VocabDeck = {
          ...nextDeck,
          vocabCount: Math.max(0, nextDeck.vocabCount - 1),
          updatedAt: Date.now(),
        };
        setDecks((prev) => prev.map((d) => (d.id === updatedDeck.id ? updatedDeck : d)));
        void publishDeckToPublic(user.uid, updatedDeck).catch((e) => console.error(e));
      }
      showToast('Đã xóa từ vựng khỏi hệ thống công khai.', 'info');
    } catch (e) {
      console.error(e);
      showToast('Lỗi khi xóa từ vựng.', 'error');
    }
  };

  const handleRecordPracticeAnswer = (
    vocabId: string,
    correct: boolean,
    modeLabel: string,
    sessionId: string,
    qIndex: number
  ) => {
    const now = Date.now();
    updateProgressForVocab(vocabId, (prev) => ({
      ...prev,
      reviewCount: prev.reviewCount + 1,
      correctCount: prev.correctCount + (correct ? 1 : 0),
      wrongCount: prev.wrongCount + (correct ? 0 : 1),
      lastReviewedAt: now,
      updatedAt: now,
    }));
    if (correct) {
      awardXp('practice', `Luyện ${modeLabel}`, 5, `prac_${sessionId}_${qIndex}_${vocabId}`);
    }
  };

  const handleSaveQuizResult = async (result: QuizResult) => {
    setQuizzes((prev) => [result, ...prev]);
    if (result.wrongItems.length > 0) {
      const now = Date.now();
      const newMistakes: MistakeEntry[] = result.wrongItems.map((w, idx) => ({
        id: `m_quiz_${result.id}_${idx}`,
        source: 'quiz',
        prompt: w.question,
        userAnswer: w.userAnswer,
        correctAnswer: w.correctAnswer,
        explanation: w.explanation,
        createdAt: now,
        resolved: false,
      }));
      setPlatformState((prev) => ({
        ...prev,
        mistakes: [...newMistakes, ...prev.mistakes].slice(0, 200),
      }));
    }
    const xpReward = Math.max(10, Math.round(result.score * 0.5));
    const coinsReward = Math.max(5, Math.round(result.score * 0.2));
    setPlatformState((prev) => ({
      ...prev,
      coins: prev.coins + coinsReward,
      gems: prev.gems + (result.score >= 95 ? 1 : 0),
    }));
    playSfx(result.score >= 60 ? 'success' : 'click', platformState.soundMuted);
    awardXp('quiz', `${result.title} (${result.score}/100)`, xpReward, `quiz_${result.id}`);
    if (user) {
      await runCloudWrite(
        user.uid,
        { id: `quiz_${result.id}`, kind: 'quiz', ownerId: user.uid, payload: result, createdAt: Date.now() },
        () => saveQuizResultCloud(user.uid, result)
      );
    }
  };

  // Extended Platform handlers (persisted locally in localStorage)
  const handleSelectThemePreset = (preset: ThemePreset) => {
    setPlatformState((prev) => ({ ...prev, themePreset: preset }));
  };

  const handleSelectTargetJlpt = (level: JlptLevel) => {
    setPlatformState((prev) => ({ ...prev, targetJlpt: level }));
  };

  const handleClaimDailyReward = () => {
    const todayKey = getDateKey();
    if (platformState.dailyRewardDate === todayKey) return;
    setPlatformState((prev) => ({
      ...prev,
      dailyRewardDate: todayKey,
      coins: prev.coins + 20,
      gems: prev.gems + 1,
    }));
    playSfx('reward', platformState.soundMuted);
    awardXp('daily_goal', 'Phần thưởng điểm danh hằng ngày', 20, `daily_reward_${todayKey}`);
    showToast('Đã nhận +20 XP, +20 Xu và +1 Ngọc điểm danh!', 'success');
  };

  const handleRateSrs = (vocabId: string, rating: SrsRating) => {
    const now = Date.now();
    const todayKey = getDateKey(now);
    const item = vocab.find((v) => v.id === vocabId);
    setPlatformState((prev) => ({
      ...prev,
      srsMap: {
        ...prev.srsMap,
        [vocabId]: computeNextSrs(vocabId, prev.srsMap[vocabId], rating, now),
      },
    }));
    const isGood = rating === 'good' || rating === 'easy';
    updateProgressForVocab(vocabId, (prev) => ({
      ...prev,
      reviewCount: prev.reviewCount + 1,
      correctCount: prev.correctCount + (isGood ? 1 : 0),
      wrongCount: prev.wrongCount + (rating === 'again' ? 1 : 0),
      isMastered: rating === 'easy' ? true : prev.isMastered,
      lastReviewedAt: now,
      updatedAt: now,
    }));
    if (isGood && item) {
      awardXp('vocab_review', `Ôn SRS: ${item.kanji || item.hiragana}`, 3, `srs_${vocabId}_${todayKey}`);
    }
  };

  const handleToggleKanjiMastered = (char: string) => {
    setPlatformState((prev) => {
      const exists = prev.kanjiMastered.includes(char);
      const next = exists
        ? prev.kanjiMastered.filter((c) => c !== char)
        : [...prev.kanjiMastered, char];
      if (!exists) {
        awardXp('vocab_master', `Thuộc Kanji: ${char}`, 10, `kanji_master_${char}`);
      }
      return { ...prev, kanjiMastered: next };
    });
  };

  const handleToggleKanjiBookmark = (char: string) => {
    setPlatformState((prev) => ({
      ...prev,
      kanjiBookmarks: prev.kanjiBookmarks.includes(char)
        ? prev.kanjiBookmarks.filter((c) => c !== char)
        : [...prev.kanjiBookmarks, char],
    }));
  };

  const handleAddCustomKanji = (entry: KanjiEntry) => {
    if (!requireAdmin()) return;
    setPlatformState((prev) => ({
      ...prev,
      customKanji: [entry, ...prev.customKanji.filter((k) => k.char !== entry.char)],
    }));
    showToast(`Đã thêm chữ Kanji ${entry.char}.`, 'success');
  };

  const handleToggleGrammarBookmark = (id: string) => {
    setPlatformState((prev) => ({
      ...prev,
      grammarBookmarks: prev.grammarBookmarks.includes(id)
        ? prev.grammarBookmarks.filter((g) => g !== id)
        : [...prev.grammarBookmarks, id],
    }));
  };

  const handleRecordMistake = (mistake: Omit<MistakeEntry, 'id' | 'createdAt' | 'resolved'>) => {
    const entry: MistakeEntry = {
      ...mistake,
      id: `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
      resolved: false,
    };
    setPlatformState((prev) => ({
      ...prev,
      mistakes: [entry, ...prev.mistakes].slice(0, 200),
    }));
  };

  const handleSaveJlptExam = (record: JlptExamRecord) => {
    setPlatformState((prev) => ({
      ...prev,
      jlptHistory: [record, ...prev.jlptHistory].slice(0, 100),
    }));
  };

  const handleToggleMistakeResolved = (id: string) => {
    setPlatformState((prev) => ({
      ...prev,
      mistakes: prev.mistakes.map((m) => (m.id === id ? { ...m, resolved: !m.resolved } : m)),
    }));
  };

  const handleDeleteMistake = (id: string) => {
    setPlatformState((prev) => ({
      ...prev,
      mistakes: prev.mistakes.filter((m) => m.id !== id),
    }));
  };

  const handleClearResolvedMistakes = () => {
    setPlatformState((prev) => ({
      ...prev,
      mistakes: prev.mistakes.filter((m) => !m.resolved),
    }));
  };

  const handleAddSchedule = (item: Omit<StudyScheduleItem, 'id' | 'completed'>) => {
    const nextItem: StudyScheduleItem = {
      ...item,
      id: `sch_${Date.now().toString(36)}`,
      completed: false,
    };
    setPlatformState((prev) => ({ ...prev, schedule: [...prev.schedule, nextItem] }));
  };

  const handleToggleSchedule = (id: string) => {
    setPlatformState((prev) => ({
      ...prev,
      schedule: prev.schedule.map((s) => (s.id === id ? { ...s, completed: !s.completed } : s)),
    }));
  };

  const handleDeleteSchedule = (id: string) => {
    setPlatformState((prev) => ({
      ...prev,
      schedule: prev.schedule.filter((s) => s.id !== id),
    }));
  };

  const handleExportPlatformJson = () => {
    const blob = new Blob(
      [JSON.stringify({ platformState, exportedAt: Date.now() }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nihongo_notebook_backup_${getDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportPlatformJson = (jsonText: string): { ok: boolean; message: string } => {
    try {
      const parsed = JSON.parse(jsonText) as { platformState?: Partial<PlatformLocalState> };
      const incoming = parsed.platformState ?? (parsed as Partial<PlatformLocalState>);
      if (!incoming || typeof incoming !== 'object') {
        return { ok: false, message: 'Định dạng JSON không hợp lệ.' };
      }
      const defaults = createDefaultPlatformState();
      setPlatformState({
        ...defaults,
        ...incoming,
        srsMap: incoming.srsMap && typeof incoming.srsMap === 'object' ? incoming.srsMap : {},
        kanjiMastered: Array.isArray(incoming.kanjiMastered) ? incoming.kanjiMastered : [],
        kanjiBookmarks: Array.isArray(incoming.kanjiBookmarks) ? incoming.kanjiBookmarks : [],
        grammarBookmarks: Array.isArray(incoming.grammarBookmarks) ? incoming.grammarBookmarks : [],
        mistakes: Array.isArray(incoming.mistakes) ? incoming.mistakes : [],
        jlptHistory: Array.isArray(incoming.jlptHistory) ? incoming.jlptHistory : [],
        studyMinutesByDate:
          incoming.studyMinutesByDate && typeof incoming.studyMinutesByDate === 'object'
            ? incoming.studyMinutesByDate
            : {},
        schedule: Array.isArray(incoming.schedule) ? incoming.schedule : defaults.schedule,
        collections: Array.isArray(incoming.collections) ? incoming.collections : [],
        completedMissionsByDate:
          incoming.completedMissionsByDate && typeof incoming.completedMissionsByDate === 'object'
            ? incoming.completedMissionsByDate
            : {},
        customKanji: Array.isArray(incoming.customKanji) ? incoming.customKanji : [],
        customJlptQuestions: Array.isArray(incoming.customJlptQuestions) ? incoming.customJlptQuestions : [],
      });
      return { ok: true, message: 'Đã nhập dữ liệu học tập cá nhân thành công.' };
    } catch {
      return { ok: false, message: 'Không thể đọc tệp JSON. Vui lòng kiểm tra lại định dạng.' };
    }
  };

  // Admin-only: Delete shared deck
  const handleDeleteDeck = async (deckId: string) => {
    if (!requireAdmin()) return;
    try {
      await deletePublicDeckSupabase(deckId);
      setDecks((prev) => prev.filter((d) => d.id !== deckId));
      setRawVocab((prev) => prev.filter((v) => v.deckId !== deckId));
      setGrammar((prev) => prev.filter((g) => g.deckId !== deckId));
      showToast('Đã xóa bộ dữ liệu công khai.', 'info');
    } catch (e) {
      console.error(e);
      showToast('Lỗi khi xóa bộ dữ liệu.', 'error');
    }
  };

  const handleResetLocal = () => {
    clearPersonalLocalData();
    void deleteWallpaperBlob();
    if (wallpaperUrlRef.current) {
      URL.revokeObjectURL(wallpaperUrlRef.current);
      wallpaperUrlRef.current = null;
    }
    setCustomWallpaperUrl(null);
    awardedKeysRef.current.clear();
    setProfile(createDefaultProfile());
    setPlatformState(createDefaultPlatformState());
    setProgressMap({});
    setQuizzes([]);
    setActivities([]);
    setAwardedKeys([]);
    showToast('Đã đặt lại tiến độ học cá nhân trên trình duyệt này.', 'info');
  };

  // Avatar, Appearance, Music & THCS lesson handlers
  const handleUpdateCustomAvatar = (dataUrl: string | null, publicUrl?: string) => {
    setPlatformState((prev) => ({ ...prev, customAvatarUrl: dataUrl }));
    if (publicUrl !== undefined) {
      handleUpdateProfile({ avatarUrl: publicUrl });
    }
  };

  const handleUpdateAppearance = (partial: Partial<CustomAppearance>) => {
    setPlatformState((prev) => ({
      ...prev,
      appearance: { ...prev.appearance, ...partial },
    }));
  };

  const handleUploadWallpaper = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      showToast('Vui lòng chọn tệp hình ảnh hợp lệ.', 'error');
      return;
    }
    try {
      await saveWallpaperBlob(file);
      if (wallpaperUrlRef.current) {
        URL.revokeObjectURL(wallpaperUrlRef.current);
      }
      const url = URL.createObjectURL(file);
      wallpaperUrlRef.current = url;
      setCustomWallpaperUrl(url);
      setPlatformState((prev) => ({
        ...prev,
        appearance: { ...prev.appearance, hasCustomWallpaper: true, wallpaperPreset: null },
      }));
      showToast('Đã áp dụng hình nền riêng của bạn.', 'success');
    } catch {
      showToast('Không thể lưu hình nền trên trình duyệt này.', 'error');
    }
  };

  const handleClearWallpaper = async () => {
    await deleteWallpaperBlob();
    if (wallpaperUrlRef.current) {
      URL.revokeObjectURL(wallpaperUrlRef.current);
      wallpaperUrlRef.current = null;
    }
    setCustomWallpaperUrl(null);
    setPlatformState((prev) => ({
      ...prev,
      appearance: { ...prev.appearance, hasCustomWallpaper: false, wallpaperPreset: null },
    }));
    showToast('Đã bỏ hình nền.', 'info');
  };

  const handleCompleteThcsLesson = (lessonId: string, title: string) => {
    setPlatformState((prev) => {
      if (prev.completedThcsLessons.includes(lessonId)) return prev;
      return {
        ...prev,
        completedThcsLessons: [...prev.completedThcsLessons, lessonId],
      };
    });
    awardXp('practice', title, 15, `thcs_${lessonId}`);
    showToast(`Đã hoàn thành bài học: ${title} (+15 XP)`, 'success');
  };

  // Admin-only: Leaderboard moderation handlers (cannot modify member XP, mastered, streak, name, or avatar)
  const handleAdminUpdateLeaderboardModeration = async (
    entryId: string,
    moderation: { isHidden: boolean; note: string }
  ) => {
    if (!requireAdmin()) return;
    try {
      await adminUpdateLeaderboardModeration(entryId, moderation);
      await refreshLeaderboard(true);
      showToast('Đã cập nhật trạng thái hiển thị và ghi chú.', 'success');
    } catch (e) {
      console.error(e);
      showToast('Không thể cập nhật bảng xếp hạng.', 'error');
    }
  };

  const handleAdminToggleLeaderboardHidden = async (entry: LeaderboardEntry) => {
    if (!requireAdmin()) return;
    try {
      await adminUpdateLeaderboardModeration(entry.id, {
        isHidden: !entry.isHidden,
        note: entry.note,
      });
      await refreshLeaderboard(true);
      showToast(!entry.isHidden ? 'Đã ẩn học viên khỏi bảng xếp hạng.' : 'Đã hiển thị lại học viên.', 'info');
    } catch (e) {
      console.error(e);
      showToast('Không thể đổi trạng thái hiển thị.', 'error');
    }
  };

  const handleAdminDeleteLeaderboard = async (entryId: string) => {
    if (!requireAdmin()) return;
    try {
      await adminDeleteLeaderboardEntry(entryId);
      setLeaderboard((prev) => prev.filter((item) => item.id !== entryId));
      showToast('Đã xóa học viên khỏi bảng xếp hạng.', 'info');
    } catch (e) {
      console.error(e);
      showToast('Không thể xóa học viên khỏi bảng xếp hạng.', 'error');
    }
  };

  const handleChangeMemberGrade = async (grade: ThcsGrade) => {
    setPlatformState((prev) => ({ ...prev, memberGrade: grade }));
    if (!firebaseEnabled || !user) {
      showToast(`Đã chọn Lớp ${grade} trên thiết bị này.`, 'success');
      return;
    }
    try {
      await syncMyLeaderboardEntry(user.uid, {
        displayName: profile.displayName || user.displayName || 'Học viên',
        avatarUrl: user.photoURL || profile.avatarUrl || '',
        xp: stats.xp,
        level: stats.level,
        streakDays: stats.streakDays,
        masteredCount: stats.masteredCount,
        grade,
      });
      await refreshLeaderboard(true);
      showToast(`Đã cập nhật lớp của bạn thành Lớp ${grade}!`, 'success');
    } catch (e) {
      console.error(e);
      showToast('Không thể đồng bộ lớp lên bảng xếp hạng. Vui lòng thử lại.', 'error');
    }
  };

  const handleToggleMapNode = (nodeId: string, title: string) => {
    setPlatformState((prev) => {
      const done = prev.completedMapNodes.includes(nodeId);
      if (done) {
        return { ...prev, completedMapNodes: prev.completedMapNodes.filter((id) => id !== nodeId) };
      }
      playSfx('reward', prev.soundMuted);
      return {
        ...prev,
        completedMapNodes: [...prev.completedMapNodes, nodeId],
        coins: prev.coins + 15,
      };
    });
    if (!platformState.completedMapNodes.includes(nodeId)) {
      awardXp('practice', `Hoàn thành chặng: ${title}`, 20, `map_node_${nodeId}`);
      showToast(`Hoàn thành "${title}" (+20 XP · +15 Xu)!`, 'success');
    }
  };

  const handleRecordArenaSubmission = (
    submission: ArenaSubmission,
    rewardCoins: number,
    rewardXp: number
  ) => {
    const bonusGem = submission.verdict === 'Accepted' && submission.difficulty === 'Olympiad Challenge' ? 1 : 0;
    setPlatformState((prev) => ({
      ...prev,
      arenaSubmissions: [submission, ...prev.arenaSubmissions].slice(0, 200),
      coins: prev.coins + rewardCoins,
      gems: prev.gems + bonusGem,
    }));
    playSfx(
      submission.verdict === 'Accepted' ? 'success' : submission.verdict === 'Partially Correct' ? 'click' : 'error',
      platformState.soundMuted
    );
    if (rewardXp > 0) {
      awardXp(
        'practice',
        `LQDOJ ${submission.problemId}: ${submission.verdict}`,
        rewardXp,
        `arena_${submission.id}`
      );
    }
    showToast(
      submission.verdict === 'Accepted'
        ? `Accepted! +${rewardXp} XP · +${rewardCoins} Xu${bonusGem ? ' · +1 Ngọc' : ''}`
        : `${submission.verdict} (${submission.score}/${submission.maxScore} điểm)`,
      submission.verdict === 'Accepted' ? 'success' : 'info'
    );
  };

  const handleRecordCompetition = (record: CompetitionRecord) => {
    const bonusGem = record.score >= 80 ? 1 : 0;
    setPlatformState((prev) => ({
      ...prev,
      competitionHistory: [record, ...prev.competitionHistory].slice(0, 150),
      coins: prev.coins + record.coinsEarned,
      gems: prev.gems + bonusGem,
    }));
    playSfx(record.score >= 60 ? 'reward' : 'click', platformState.soundMuted);
    awardXp('quiz', `IOE: ${record.title} (${record.score}đ)`, record.xpEarned, `comp_${record.id}`);
    showToast(
      `Hoàn thành ${record.title}: ${record.score}/100 (+${record.xpEarned} XP · +${record.coinsEarned} Xu${bonusGem ? ' · +1 Ngọc' : ''})`,
      'success'
    );
  };

  const handleAddDictHistory = (term: string) => {
    setPlatformState((prev) => ({
      ...prev,
      dictHistory: [term, ...prev.dictHistory.filter((t) => t !== term)].slice(0, 20),
    }));
  };

  const handleToggleDictFavorite = (id: string) => {
    setPlatformState((prev) => ({
      ...prev,
      dictFavorites: prev.dictFavorites.includes(id)
        ? prev.dictFavorites.filter((x) => x !== id)
        : [...prev.dictFavorites, id],
    }));
  };

  const handleBuyShopItem = (item: ShopItem) => {
    setPlatformState((prev) => {
      if (prev.ownedShopItems.includes(item.id)) return prev;
      if (prev.coins < item.costCoins || prev.gems < item.costGems) return prev;
      playSfx('reward', prev.soundMuted);
      return {
        ...prev,
        coins: prev.coins - item.costCoins,
        gems: prev.gems - item.costGems,
        ownedShopItems: [...prev.ownedShopItems, item.id],
        equippedTitle: item.type === 'title' ? item.previewValue : prev.equippedTitle,
        equippedFrame: item.type === 'frame' ? item.previewValue : prev.equippedFrame,
        themePreset: item.type === 'theme' ? (item.previewValue as ThemePreset) : prev.themePreset,
      };
    });
    showToast(`Đã đổi "${item.name}" thành công!`, 'success');
  };

  const handleEquipShopItem = (item: ShopItem) => {
    setPlatformState((prev) => ({
      ...prev,
      equippedTitle: item.type === 'title' ? item.previewValue : prev.equippedTitle,
      equippedFrame: item.type === 'frame' ? item.previewValue : prev.equippedFrame,
      themePreset: item.type === 'theme' ? (item.previewValue as ThemePreset) : prev.themePreset,
    }));
    showToast(`Đã trang bị "${item.name}".`, 'info');
  };

  const handleToggleThcsWordLearned = (wordId: string) => {
    const wasLearned = platformState.thcsLearnedWords.includes(wordId);
    setPlatformState((prev) => ({
      ...prev,
      thcsLearnedWords: wasLearned
        ? prev.thcsLearnedWords.filter((id) => id !== wordId)
        : [...prev.thcsLearnedWords, wordId],
    }));
    if (!wasLearned) {
      awardXp('vocab_master', 'Thuộc từ vựng THCS', 5, `thcs_w_${wordId}`);
    }
  };

  const handleToggleThcsWordBookmark = (wordId: string) => {
    setPlatformState((prev) => ({
      ...prev,
      thcsBookmarkedWords: prev.thcsBookmarkedWords.includes(wordId)
        ? prev.thcsBookmarkedWords.filter((id) => id !== wordId)
        : [...prev.thcsBookmarkedWords, wordId],
    }));
  };

  const handleToggleThcsLessonComplete = (lessonId: string) => {
    const wasDone = platformState.completedThcsLessons.includes(lessonId);
    setPlatformState((prev) => ({
      ...prev,
      completedThcsLessons: wasDone
        ? prev.completedThcsLessons.filter((id) => id !== lessonId)
        : [...prev.completedThcsLessons, lessonId],
      coins: wasDone ? prev.coins : prev.coins + 10,
    }));
    if (!wasDone) {
      playSfx('success', platformState.soundMuted);
      awardXp('practice', 'Hoàn thành bài học THCS', 15, `thcs_lesson_${lessonId}`);
      showToast('Đã đánh dấu hoàn thành bài học (+15 XP · +10 Xu)!', 'success');
    }
  };

  const handleSaveThcsExercise = (record: ThcsExerciseRecord) => {
    setPlatformState((prev) => ({
      ...prev,
      thcsExerciseHistory: [record, ...prev.thcsExerciseHistory].slice(0, 100),
      coins: prev.coins + Math.max(5, Math.round(record.score * 0.15)),
    }));
    playSfx(record.score >= 60 ? 'success' : 'click', platformState.soundMuted);
    awardXp(
      'practice',
      `Bài tập Lớp ${record.grade} (${record.direction === 'jp-to-vi' ? 'Nhật→Việt' : 'Việt→Nhật'}: ${record.score}đ)`,
      Math.max(10, Math.round(record.score * 0.3)),
      `thcs_ex_${record.id}`
    );
  };

  const handleToggleKanaMastered = (char: string) => {
    const wasDone = platformState.kanaMastered.includes(char);
    setPlatformState((prev) => ({
      ...prev,
      kanaMastered: wasDone
        ? prev.kanaMastered.filter((c) => c !== char)
        : [...prev.kanaMastered, char],
    }));
    if (!wasDone) {
      awardXp('practice', `Thuộc chữ cái ${char}`, 3, `kana_${char}`);
    }
  };

  const handleAddThcsStudySeconds = useCallback((grade: ThcsGrade, seconds: number) => {
    setPlatformState((prev) => ({
      ...prev,
      thcsStudySecondsByGrade: {
        ...prev.thcsStudySecondsByGrade,
        [grade]: (prev.thcsStudySecondsByGrade?.[grade] ?? 0) + seconds,
      },
    }));
  }, []);

  const handleUnlockThcsGrade = useCallback(
    (grade: ThcsGrade, score: number) => {
      const alreadyUnlocked = (platformStateRef.current.unlockedThcsGrades ?? []).includes(grade);
      setPlatformState((prev) => {
        const current = prev.unlockedThcsGrades ?? [];
        if (current.includes(grade)) return prev;
        return {
          ...prev,
          unlockedThcsGrades: [...current, grade].sort((a, b) => a - b),
          coins: prev.coins + 20,
        };
      });
      if (!alreadyUnlocked) {
        playSfx('success', platformStateRef.current.soundMuted);
        awardXp(
          'quiz',
          `Thi lên Lớp ${grade} thành công (${score}%)`,
          50,
          `promote_grade_${grade}`
        );
        showToast(`Chúc mừng! Bạn đã mở khóa Lớp ${grade} (+50 XP · +20 Xu)!`, 'success');
      }
    },
    [awardXp, showToast]
  );

  const legacyPrivateCount = legacyCatalog?.decks.length ?? 0;

  if (resetPageOpen) {
    return (
      <ResetPasswordScreen
        email={resetPageEmail ?? user?.email ?? null}
        loading={authLoading}
        error={authError}
        done={resetPageDone}
        onSubmit={handleResetPassword}
        onContinueToApp={() => {
          setResetPageOpen(false);
          setResetPageDone(false);
          setAuthError('');
          setAuthSuccess('');
        }}
        onBackToForgot={() => {
          setResetPageOpen(false);
          setResetPageDone(false);
          setAuthError('');
          setAuthSuccess('');
          setAuthModalMode('forgot');
          setAuthOpen(true);
        }}
      />
    );
  }

  return (
    <LayoutShell
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      profile={profile}
      stats={stats}
      theme={profile.theme}
      themePreset={platformState.themePreset}
      customAvatarUrl={platformState.customAvatarUrl}
      appearance={platformState.appearance}
      customWallpaperUrl={customWallpaperUrl}
      musicPlaying={musicPlaying}
      soundMuted={platformState.soundMuted}
      equippedFrame={platformState.equippedFrame}
      equippedTitle={platformState.equippedTitle}
      onToggleMusicPanel={() => setMusicOpen((prev) => !prev)}
      onToggleSoundMuted={() => setPlatformState((prev) => ({ ...prev, soundMuted: !prev.soundMuted }))}
      onOpenCommandMenu={() => setCommandOpen(true)}
      onToggleTheme={handleToggleTheme}
      onSelectThemePreset={handleSelectThemePreset}
      onOpenImport={handleOpenImport}
      onOpenAuth={() => setAuthOpen(true)}
      onRefreshPublic={() => void refreshPublicCatalog(false)}
      isAdmin={isAdmin}
      user={user}
      syncing={syncing || syncStatus === 'loading' || syncStatus === 'syncing'}
    >
      {activeTab === 'dashboard' && (
        <DashboardView
          profile={profile}
          stats={stats}
          decks={decks}
          quizzes={quizzes}
          activities={activities}
          platformState={platformState}
          isAdmin={isAdmin}
          legacyPrivateCount={legacyPrivateCount}
          onMigrateLegacy={() => void handleMigrateLegacy()}
          onRefreshPublic={() => void refreshPublicCatalog(false)}
          onClaimDailyReward={handleClaimDailyReward}
          onNavigate={setActiveTab}
          onOpenImport={handleOpenImport}
        />
      )}

      {activeTab === 'learning_map' && (
        <LearningMapView
          vocab={vocab}
          quizzes={quizzes}
          activities={activities}
          stats={stats}
          platformState={platformState}
          onToggleNodeComplete={handleToggleMapNode}
          onNavigate={setActiveTab}
        />
      )}

      {activeTab === 'middle_school' && (
        <MiddleSchoolView
          decks={decks}
          vocab={vocab}
          grammar={grammar}
          platformState={platformState}
          isAdmin={isAdmin}
          selectedGrade={activeThcsGrade}
          onSelectGrade={(grade) => {
            setActiveThcsGrade(grade);
            setGrammarGradeFilter(grade);
          }}
          onRefreshPublic={() => void refreshPublicCatalog(false)}
          onOpenImportForGrade={handleOpenImportForGrade}
          onChangeDeckGrade={handleChangeDeckGrade}
          onToggleMastered={handleToggleMastered}
          onToggleFavorite={handleToggleFavorite}
          onToggleThcsWordLearned={handleToggleThcsWordLearned}
          onToggleThcsWordBookmark={handleToggleThcsWordBookmark}
          onToggleThcsLessonComplete={handleToggleThcsLessonComplete}
          onSaveThcsExercise={handleSaveThcsExercise}
          onToggleKanaMastered={handleToggleKanaMastered}
          onToggleKanjiMastered={handleToggleKanjiMastered}
          onAddThcsStudySeconds={handleAddThcsStudySeconds}
          onUnlockThcsGrade={handleUnlockThcsGrade}
        />
      )}

      {activeTab === 'vocabulary' && (
        <VocabularyView
          decks={decks}
          vocab={vocab}
          isAdmin={isAdmin}
          srsMap={platformState.srsMap}
          onRateSrs={handleRateSrs}
          onRefreshPublic={() => void refreshPublicCatalog(false)}
          onOpenImport={handleOpenImport}
          onToggleMastered={handleToggleMastered}
          onToggleFavorite={handleToggleFavorite}
          onMarkReviewed={handleMarkReviewed}
          onAddOrEditVocab={handleAddOrEditVocab}
          onDeleteVocab={handleDeleteVocab}
        />
      )}

      {activeTab === 'dictionary' && (
        <DictionaryView
          vocab={vocab}
          history={platformState.dictHistory}
          favorites={platformState.dictFavorites}
          onAddHistory={handleAddDictHistory}
          onToggleFavorite={handleToggleDictFavorite}
        />
      )}

      {activeTab === 'arena' && (
        <ExerciseArenaView
          vocab={vocab}
          submissions={platformState.arenaSubmissions}
          onRecordSubmission={handleRecordArenaSubmission}
        />
      )}

      {activeTab === 'competitions' && (
        <CompetitionView
          vocab={vocab}
          streakDays={stats.streakDays}
          platformState={platformState}
          onRecordCompetition={handleRecordCompetition}
        />
      )}

      {activeTab === 'analytics' && (
        <AnalyticsView
          vocab={vocab}
          quizzes={quizzes}
          activities={activities}
          stats={stats}
          platformState={platformState}
          onNavigate={setActiveTab}
        />
      )}

      {activeTab === 'shop' && (
        <RewardShopView
          platformState={platformState}
          onBuyItem={handleBuyShopItem}
          onEquipItem={handleEquipShopItem}
          onApplyTheme={handleSelectThemePreset}
        />
      )}

      {activeTab === 'kanji' && (
        <KanjiMasterView
          customKanji={platformState.customKanji}
          masteredChars={platformState.kanjiMastered}
          bookmarkedChars={platformState.kanjiBookmarks}
          isAdmin={isAdmin}
          onToggleMastered={handleToggleKanjiMastered}
          onToggleBookmark={handleToggleKanjiBookmark}
          onAddCustomKanji={handleAddCustomKanji}
          onRecordMistake={handleRecordMistake}
          onAwardXp={(dedupeKey, title, xp) => awardXp('practice', title, xp, dedupeKey)}
        />
      )}

      {activeTab === 'practice' && (
        <PracticeView
          vocab={vocab}
          isAdmin={isAdmin}
          onRefreshPublic={() => void refreshPublicCatalog(false)}
          onOpenImport={handleOpenImport}
          onRecordPracticeAnswer={handleRecordPracticeAnswer}
        />
      )}

      {activeTab === 'quiz' && (
        <QuizView
          decks={decks}
          vocab={vocab}
          quizzes={quizzes}
          isAdmin={isAdmin}
          onRefreshPublic={() => void refreshPublicCatalog(false)}
          onOpenImport={handleOpenImport}
          onSaveQuizResult={handleSaveQuizResult}
        />
      )}

      {activeTab === 'jlpt' && (
        <JlptExamView
          customQuestions={platformState.customJlptQuestions}
          history={platformState.jlptHistory}
          defaultLevel={platformState.targetJlpt}
          onSaveExam={handleSaveJlptExam}
          onRecordMistake={handleRecordMistake}
          onAwardXp={(dedupeKey, title, xp) => awardXp('quiz', title, xp, dedupeKey)}
        />
      )}

      {activeTab === 'listening' && (
        <ListeningStudioView
          onAwardXp={(dedupeKey, title, xp) => awardXp('practice', title, xp, dedupeKey)}
        />
      )}

      {activeTab === 'grammar' && (
        <GrammarView
          decks={decks}
          grammar={grammar}
          isAdmin={isAdmin}
          gradeFilter={grammarGradeFilter}
          onChangeGradeFilter={(next) => {
            setGrammarGradeFilter(next);
            if (next !== 'all') setActiveThcsGrade(next);
          }}
          bookmarkedIds={platformState.grammarBookmarks}
          onToggleBookmark={handleToggleGrammarBookmark}
          onRefreshPublic={() => void refreshPublicCatalog(false)}
          onOpenImport={handleOpenImport}
          onAwardGrammarXp={(dedupeKey, title, xp) => awardXp('practice', title, xp, dedupeKey)}
        />
      )}

      {activeTab === 'tutor' && <AiTutorView vocab={vocab} grammar={grammar} />}

      {activeTab === 'culture' && <CultureCornerView />}

      {activeTab === 'notebook' && (
        <NotebookView
          platformState={platformState}
          onToggleMistakeResolved={handleToggleMistakeResolved}
          onDeleteMistake={handleDeleteMistake}
          onClearResolvedMistakes={handleClearResolvedMistakes}
          onAddSchedule={handleAddSchedule}
          onToggleSchedule={handleToggleSchedule}
          onDeleteSchedule={handleDeleteSchedule}
          onExportPlatformJson={handleExportPlatformJson}
          onImportPlatformJson={handleImportPlatformJson}
        />
      )}

      {activeTab === 'leaderboard' && (
        <LeaderboardView
          entries={leaderboard}
          loading={leaderboardLoading}
          user={user}
          isAdmin={isAdmin}
          memberGrade={platformState.memberGrade}
          onChangeMemberGrade={handleChangeMemberGrade}
          onRefresh={() => void refreshLeaderboard(false)}
          onOpenAuth={() => setAuthOpen(true)}
          onAdminUpdateModeration={handleAdminUpdateLeaderboardModeration}
          onAdminToggleHidden={handleAdminToggleLeaderboardHidden}
          onAdminDelete={handleAdminDeleteLeaderboard}
        />
      )}

      {activeTab === 'achievements' && (
        <AchievementsView profile={profile} stats={stats} quizzes={quizzes} />
      )}

      {activeTab === 'profile' && (
        <ProfileView
          profile={profile}
          stats={stats}
          decks={decks}
          user={user}
          isAdmin={isAdmin}
          legacyPrivateCount={legacyPrivateCount}
          themePreset={platformState.themePreset}
          targetJlpt={platformState.targetJlpt}
          customAvatarUrl={platformState.customAvatarUrl}
          appearance={platformState.appearance}
          onSelectThemePreset={handleSelectThemePreset}
          onSelectTargetJlpt={handleSelectTargetJlpt}
          onUpdateCustomAvatar={handleUpdateCustomAvatar}
          onUpdateAppearance={handleUpdateAppearance}
          onUploadWallpaper={handleUploadWallpaper}
          onClearWallpaper={handleClearWallpaper}
          onOpenMusicPanel={() => setMusicOpen(true)}
          onMigrateLegacy={() => void handleMigrateLegacy()}
          onUpdateProfile={handleUpdateProfile}
          onOpenAuth={() => setAuthOpen(true)}
          onOpenImport={handleOpenImport}
          onDeleteDeck={handleDeleteDeck}
          onResetLocal={handleResetLocal}
        />
      )}

      <CommandMenu
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onNavigate={setActiveTab}
        vocab={vocab}
      />

      <MusicPlayerWidget
        open={musicOpen}
        onClose={() => setMusicOpen(false)}
        volume={platformState.musicVolume}
        loop={platformState.musicLoop}
        onChangeVolume={(vol) => setPlatformState((prev) => ({ ...prev, musicVolume: vol }))}
        onToggleLoop={() => setPlatformState((prev) => ({ ...prev, musicLoop: !prev.musicLoop }))}
        onPlayingChange={setMusicPlaying}
      />

      {isAdmin && (
        <ExcelImportModal
          open={importOpen}
          existingDecks={decks}
          defaultGrade={importDefaultGrade}
          onClose={() => setImportOpen(false)}
          onImport={handleExcelImport}
        />
      )}

      <AuthModal
        open={authOpen}
        initialMode={authModalMode}
        user={user}
        isAdmin={isAdmin}
        supabaseEnabled={firebaseEnabled}
        loading={authLoading}
        error={authError}
        successMessage={authSuccess}
        syncStatus={syncStatus}
        lastSyncedAt={lastSyncedAt}
        pendingSyncCount={pendingSyncCount}
        syncError={syncError}
        onManualSync={() => void handleManualSync()}
        onClearMessages={() => {
          setAuthError('');
          setAuthSuccess('');
        }}
        onClose={() => {
          setAuthOpen(false);
          setAuthError('');
          setAuthSuccess('');
        }}
        onLoginPassword={handleLoginPassword}
        onRegister={handleRegister}
        onSignInGoogle={handleSignInGoogle}
        onForgotPassword={handleForgotPassword}
        onResetPassword={handleResetPassword}
        onSignOut={handleSignOut}
      />

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg text-sm font-medium border transition-all ${
            toast.tone === 'success'
              ? 'bg-emerald-600 text-white border-emerald-500'
              : toast.tone === 'error'
              ? 'bg-rose-600 text-white border-rose-500'
              : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-700 dark:border-slate-200'
          }`}
        >
          {toast.text}
        </div>
      )}
    </LayoutShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
