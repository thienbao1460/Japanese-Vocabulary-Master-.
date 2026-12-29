import { useEffect, useMemo, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Heart,
  Layers,
  List,
  Plus,
  RotateCw,
  Search,
  Shuffle,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { SrsState, VocabDeck, VocabItem } from '../types';
import { speakJapanese } from '../lib/tts';
import { formatIntervalLabel, SrsRating } from '../lib/srs';
import { EmptyDeckNotice } from '../components/EmptyDeckNotice';

interface VocabularyViewProps {
  decks: VocabDeck[];
  vocab: VocabItem[];
  isAdmin: boolean;
  srsMap?: Record<string, SrsState>;
  onRateSrs?: (vocabId: string, rating: SrsRating) => void;
  onRefreshPublic: () => void;
  onOpenImport: () => void;
  onToggleMastered: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onMarkReviewed: (id: string) => void;
  onAddOrEditVocab: (item: Partial<VocabItem> & { deckId: string }) => Promise<void>;
  onDeleteVocab: (id: string) => Promise<void>;
}

const HIRAGANA_GROUPS: Array<{ key: string; label: string; chars: string }> = [
  { key: 'a', label: 'あ', chars: 'あいうえおぁぃぅぇぉアイウエオ' },
  { key: 'k', label: 'か', chars: 'かきくけこがぎぐげごカキクケコガギグゲゴ' },
  { key: 's', label: 'さ', chars: 'さしすせそざじずぜぞサシスセソザジズゼゾ' },
  { key: 't', label: 'た', chars: 'たちつてとだぢづでどタチツテトダヂヅデド' },
  { key: 'n', label: 'な', chars: 'なにぬねのナニヌネノ' },
  { key: 'h', label: 'は', chars: 'はひふへほばびぶべぼぱぴぷぺぽハヒフヘホバビブベボパピプペポ' },
  { key: 'm', label: 'ま', chars: 'まみむめもマミムメモ' },
  { key: 'y', label: 'や', chars: 'やゆよゃゅょヤユヨ' },
  { key: 'r', label: 'ら', chars: 'らりるれろラリルレロ' },
  { key: 'w', label: 'わ', chars: 'わをんワヲン' },
];

export function VocabularyView({
  decks,
  vocab,
  isAdmin,
  srsMap = {},
  onRateSrs,
  onRefreshPublic,
  onOpenImport,
  onToggleMastered,
  onToggleFavorite,
  onMarkReviewed,
  onAddOrEditVocab,
  onDeleteVocab,
}: VocabularyViewProps) {
  const [viewMode, setViewMode] = useState<'flashcard' | 'srs' | 'list'>('flashcard');
  const [selectedDeckId, setSelectedDeckId] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedKanaRow, setSelectedKanaRow] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unmastered' | 'mastered' | 'favorite'>('all');
  const [search, setSearch] = useState('');
  const [shuffled, setShuffled] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [ttsWarning, setTtsWarning] = useState('');

  // Manual Add/Edit Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<VocabItem | null>(null);
  const [formState, setFormState] = useState({
    deckId: decks[0]?.id ?? '',
    kanji: '',
    hiragana: '',
    romaji: '',
    meaning: '',
    note: '',
    category: '',
  });

  const categories = useMemo(() => {
    const set = new Set<string>();
    vocab.forEach((v) => {
      if (v.category) set.add(v.category);
    });
    return Array.from(set);
  }, [vocab]);

  const filteredVocab = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = vocab.filter((item) => {
      if (selectedDeckId !== 'all' && item.deckId !== selectedDeckId) return false;
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (statusFilter === 'unmastered' && item.isMastered) return false;
      if (statusFilter === 'mastered' && !item.isMastered) return false;
      if (statusFilter === 'favorite' && !item.isFavorite) return false;

      if (selectedKanaRow !== 'all') {
        const grp = HIRAGANA_GROUPS.find((g) => g.key === selectedKanaRow);
        const firstChar = (item.hiragana || item.kanji || '').trim().charAt(0);
        if (!grp || !grp.chars.includes(firstChar)) return false;
      }

      if (q) {
        const haystack = `${item.kanji} ${item.hiragana} ${item.romaji} ${item.meaning} ${item.note} ${item.category}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (shuffled) {
      // Deterministic Fisher-Yates using shuffleSeed
      const copy = [...list];
      let seed = shuffleSeed + 1337;
      const rand = () => {
        seed = (seed * 9301 + 49297) % 233280;
        return seed / 233280;
      };
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      list = copy;
    }

    return list;
  }, [vocab, selectedDeckId, selectedCategory, statusFilter, selectedKanaRow, search, shuffled, shuffleSeed]);

  useEffect(() => {
    setCurrentIndex(0);
    setIsFlipped(false);
  }, [selectedDeckId, selectedCategory, statusFilter, selectedKanaRow, search, shuffled, shuffleSeed]);

  const currentCard = filteredVocab[currentIndex] ?? null;

  const goPrev = () => {
    if (filteredVocab.length === 0) return;
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev - 1 + filteredVocab.length) % filteredVocab.length);
  };

  const goNext = () => {
    if (filteredVocab.length === 0) return;
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1) % filteredVocab.length);
  };

  const handleFlip = () => {
    const next = !isFlipped;
    setIsFlipped(next);
    if (next && currentCard) {
      onMarkReviewed(currentCard.id);
    }
  };

  const handleSpeak = (text: string, rate = 0.92) => {
    const res = speakJapanese(text, rate);
    if (!res.ok && res.message) {
      setTtsWarning(res.message);
      window.setTimeout(() => setTtsWarning(''), 3500);
    } else {
      setTtsWarning('');
    }
  };

  // Keyboard shortcuts for flashcards
  useEffect(() => {
    if (viewMode !== 'flashcard' || editorOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleFlip();
      } else if (e.code === 'ArrowRight') {
        goNext();
      } else if (e.code === 'ArrowLeft') {
        goPrev();
      } else if (e.key.toLowerCase() === 'a' && currentCard) {
        handleSpeak(currentCard.hiragana || currentCard.kanji);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const openAddModal = () => {
    setEditingItem(null);
    setFormState({
      deckId: decks[0]?.id ?? 'manual_deck',
      kanji: '',
      hiragana: '',
      romaji: '',
      meaning: '',
      note: '',
      category: '',
    });
    setEditorOpen(true);
  };

  const openEditModal = (item: VocabItem) => {
    setEditingItem(item);
    setFormState({
      deckId: item.deckId,
      kanji: item.kanji,
      hiragana: item.hiragana,
      romaji: item.romaji,
      meaning: item.meaning,
      note: item.note,
      category: item.category,
    });
    setEditorOpen(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.kanji.trim() && !formState.hiragana.trim() && !formState.meaning.trim()) {
      return;
    }
    await onAddOrEditVocab({
      ...(editingItem ? { id: editingItem.id } : {}),
      ...formState,
    });
    setEditorOpen(false);
  };

  if (vocab.length === 0) {
    return (
      <div className="space-y-6">
        <EmptyDeckNotice
          title="Chưa có từ vựng nào trong kho học tập"
          description="Hãy nhập file tu_vung_tieng_nhat_nhat_viet.xlsx để tự động tạo bộ Flashcard kèm phát âm tiếng Nhật, bộ lọc và theo dõi tiến độ — hoặc thêm từng từ thủ công."
          isAdmin={isAdmin}
          onImportClick={onOpenImport}
          onAddManualClick={isAdmin ? openAddModal : undefined}
          onRefreshClick={onRefreshPublic}
        />
        {isAdmin && editorOpen && (
          <VocabEditorModal
            editingItem={editingItem}
            decks={decks}
            formState={formState}
            setFormState={setFormState}
            onClose={() => setEditorOpen(false)}
            onSubmit={handleSaveForm}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#171A26] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo Kanji, Hiragana, Romaji hoặc nghĩa..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Segmented Mode */}
            <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('flashcard')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'flashcard'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Flashcard
              </button>
              {onRateSrs && (
                <button
                  type="button"
                  onClick={() => {
                    setViewMode('srs');
                    setIsFlipped(false);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    viewMode === 'srs'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Brain className="w-3.5 h-3.5" />
                  Ôn SRS ({vocab.filter((v) => !srsMap[v.id] || srsMap[v.id].dueAt <= Date.now()).length})
                </button>
              )}
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                Danh sách
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setShuffled((prev) => !prev);
                setShuffleSeed((s) => s + 1);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                shuffled
                  ? 'border-violet-500 bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" />
              Ngẫu nhiên
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm từ
              </button>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {[
              { id: 'all', label: 'Tất cả' },
              { id: 'unmastered', label: 'Chưa thuộc' },
              { id: 'mastered', label: 'Đã thuộc' },
              { id: 'favorite', label: 'Yêu thích' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id as typeof statusFilter)}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === f.id
                    ? 'bg-white dark:bg-slate-700 text-violet-700 dark:text-violet-200 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {decks.length > 1 && (
            <select
              value={selectedDeckId}
              onChange={(e) => setSelectedDeckId(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
            >
              <option value="all">Tất cả bộ từ ({vocab.length})</option>
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title} ({d.vocabCount})
                </option>
              ))}
            </select>
          )}

          {categories.length > 1 && (
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
            >
              <option value="all">Tất cả nhóm từ</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          )}

          <select
            value={selectedKanaRow}
            onChange={(e) => setSelectedKanaRow(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
          >
            <option value="all">Tất cả chữ cái</option>
            {HIRAGANA_GROUPS.map((g) => (
              <option key={g.key} value={g.key}>
                Hàng {g.label}
              </option>
            ))}
          </select>

          <span className="ml-auto text-slate-500 dark:text-slate-400 tabular-nums">
            Hiển thị {filteredVocab.length} / {vocab.length} từ
          </span>
        </div>
      </section>

      {ttsWarning && (
        <div className="px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200">
          {ttsWarning}
        </div>
      )}

      {filteredVocab.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171A26] p-10 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">
            Không tìm thấy từ vựng phù hợp với bộ lọc hiện tại.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSelectedDeckId('all');
              setSelectedCategory('all');
              setSelectedKanaRow('all');
              setStatusFilter('all');
            }}
            className="text-xs font-semibold text-violet-600 dark:text-violet-300 hover:underline cursor-pointer"
          >
            Xóa bộ lọc
          </button>
        </div>
      ) : viewMode === 'flashcard' && currentCard ? (
        <div className="max-w-2xl mx-auto space-y-5">
          {/* Progress */}
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>
              Thẻ {currentIndex + 1} / {filteredVocab.length}
              {currentCard.category ? ` · ${currentCard.category}` : ''}
            </span>
            <span>Phím tắt: Space lật thẻ · ← / → chuyển thẻ · A phát âm</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400 transition-all duration-300"
              style={{ width: `${Math.round(((currentIndex + 1) / filteredVocab.length) * 100)}%` }}
            />
          </div>

          {/* 3D Flashcard */}
          <div
            className="flashcard-scene h-[340px] sm:h-[380px] cursor-pointer"
            onClick={handleFlip}
            role="button"
            tabIndex={0}
            aria-label="Lật thẻ flashcard"
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleFlip();
            }}
          >
            <div className={`flashcard-inner ${isFlipped ? 'is-flipped' : ''}`}>
              {/* Front */}
              <div className="flashcard-face rounded-3xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-[#171A26] shadow-md p-6 sm:p-8 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {currentCard.isMastered ? 'Đã thuộc' : 'Đang học'}
                    {currentCard.reviewCount > 0 ? ` · Đã ôn ${currentCard.reviewCount} lần` : ''}
                  </span>
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => handleSpeak(currentCard.hiragana || currentCard.kanji, 0.92)}
                      title="Phát âm tiếng Nhật"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-500/25 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                      Nghe
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSpeak(currentCard.hiragana || currentCard.kanji, 0.65)}
                      title="Phát âm chậm"
                      className="px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      0.65×
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(currentCard.id)}
                      aria-label={currentCard.isFavorite ? 'Bỏ yêu thích' : 'Yêu thích'}
                      className={`p-2 rounded-xl transition-colors cursor-pointer ${
                        currentCard.isFavorite
                          ? 'text-rose-500 bg-rose-50 dark:bg-rose-500/15'
                          : 'text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Heart className="w-4 h-4" fill={currentCard.isFavorite ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                </div>

                <div className="text-center space-y-3 my-auto py-4">
                  <div className="font-jp text-4xl sm:text-5xl font-bold text-slate-900 dark:text-slate-50 tracking-wide">
                    {currentCard.kanji || currentCard.hiragana || currentCard.romaji}
                  </div>
                  {currentCard.kanji && currentCard.hiragana && (
                    <div className="font-jp text-lg sm:text-xl text-violet-600 dark:text-violet-300 font-medium">
                      {currentCard.hiragana}
                    </div>
                  )}
                  {currentCard.romaji && (
                    <div className="font-mono-num text-sm text-slate-500 dark:text-slate-400">
                      {currentCard.romaji}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-center gap-1.5 text-xs text-slate-400 dark:text-slate-500">
                  <RotateCw className="w-3.5 h-3.5" />
                  Nhấn vào thẻ để xem nghĩa tiếng Việt
                </div>
              </div>

              {/* Back */}
              <div className="flashcard-face flashcard-back rounded-3xl border border-violet-200 dark:border-violet-500/40 bg-gradient-to-br from-violet-50 via-white to-sky-50 dark:from-[#211E3A] dark:via-[#171A26] dark:to-[#132538] shadow-md p-6 sm:p-8 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-jp text-xs font-medium text-violet-700 dark:text-violet-300">
                    {currentCard.kanji || currentCard.hiragana}
                    {currentCard.kanji && currentCard.hiragana ? ` · ${currentCard.hiragana}` : ''}
                  </span>
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => handleSpeak(currentCard.hiragana || currentCard.kanji, 0.9)}
                      className="p-2 rounded-xl bg-white/80 dark:bg-slate-800/80 text-sky-600 dark:text-sky-300 hover:bg-sky-50 cursor-pointer"
                      aria-label="Phát âm"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => openEditModal(currentCard)}
                        className="p-2 rounded-xl bg-white/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
                        aria-label="Chỉnh sửa"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="text-center space-y-3 my-auto py-4">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Nghĩa tiếng Việt
                  </div>
                  <div className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 leading-snug">
                    {currentCard.meaning || '(Chưa có nghĩa)'}
                  </div>
                  {currentCard.romaji && (
                    <div className="font-mono-num text-sm text-sky-700 dark:text-sky-300">
                      {currentCard.romaji}
                    </div>
                  )}
                  {currentCard.note && (
                    <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto pt-2 leading-relaxed">
                      {currentCard.note}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <RotateCw className="w-3.5 h-3.5" />
                  Nhấn để quay lại mặt trước
                </div>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={goPrev}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#171A26] hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              Từ trước
            </button>

            <button
              type="button"
              onClick={() => onToggleMastered(currentCard.id)}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                currentCard.isMastered
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-violet-600 hover:bg-violet-700 text-white'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {currentCard.isMastered ? 'Đã thuộc (Nhấn để học lại)' : 'Đánh dấu đã thuộc (+10 XP)'}
            </button>

            <button
              type="button"
              onClick={goNext}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#171A26] hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              Từ tiếp
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : viewMode === 'srs' && onRateSrs ? (
        (() => {
          const now = Date.now();
          const dueQueue = filteredVocab.filter((item) => {
            const st = srsMap[item.id];
            return !st || st.dueAt <= now;
          });
          const activeCard = dueQueue[0] ?? null;

          if (!activeCard) {
            return (
              <div className="max-w-xl mx-auto rounded-2xl border theme-surface p-10 text-center space-y-3">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                  Hoàn thành toàn bộ thẻ SRS đến hạn!
                </h3>
                <p className="text-sm text-[var(--text-secondary)]">
                  Bạn đã ôn hết các thẻ lặp lại ngắt quãng trong bộ lọc hiện tại. Quay lại khi có thẻ đến hạn tiếp theo nhé.
                </p>
                <button
                  type="button"
                  onClick={() => setViewMode('flashcard')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl theme-btn-primary text-sm font-semibold cursor-pointer"
                >
                  Chuyển sang Flashcard tự do
                </button>
              </div>
            );
          }

          const cardState = srsMap[activeCard.id];
          const ratings: Array<{ id: SrsRating; label: string; hint: string; cls: string }> = [
            { id: 'again', label: 'Học lại', hint: '10 phút', cls: 'border-rose-300 dark:border-rose-500/40 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/10' },
            { id: 'hard', label: 'Khó', hint: formatIntervalLabel((cardState?.reps ?? 0) === 0 ? 1 : Math.max(1, Math.round((cardState?.intervalDays ?? 1) * 1.2))), cls: 'border-amber-300 dark:border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/10' },
            { id: 'good', label: 'Ổn', hint: formatIntervalLabel((cardState?.reps ?? 0) === 0 ? 1 : (cardState?.reps ?? 0) === 1 ? 6 : Math.max(2, Math.round((cardState?.intervalDays ?? 1) * (cardState?.easeFactor ?? 2.5)))), cls: 'border-emerald-300 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/10' },
            { id: 'easy', label: 'Dễ', hint: formatIntervalLabel((cardState?.reps ?? 0) === 0 ? 4 : (cardState?.reps ?? 0) === 1 ? 10 : Math.max(4, Math.round((cardState?.intervalDays ?? 1) * (cardState?.easeFactor ?? 2.5) * 1.3))), cls: 'border-sky-300 dark:border-sky-500/40 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-500/10' },
          ];

          return (
            <div className="max-w-2xl mx-auto space-y-5">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] tabular-nums">
                <span>Ôn tập lặp lại ngắt quãng (SM-2) · Còn {dueQueue.length} thẻ đến hạn</span>
                <span>{cardState ? `Đã lặp ${cardState.reps} lần · Ease ${cardState.easeFactor}` : 'Thẻ mới'}</span>
              </div>

              <div
                className="rounded-3xl border theme-surface p-8 min-h-[290px] flex flex-col justify-between text-center cursor-pointer"
                onClick={() => setIsFlipped((prev) => !prev)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.code === 'Space') {
                    e.preventDefault();
                    setIsFlipped((prev) => !prev);
                  }
                }}
              >
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <span>{activeCard.category || 'Từ vựng'}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSpeak(activeCard.hiragana || activeCard.kanji);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] theme-accent-text font-semibold cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Nghe
                  </button>
                </div>

                <div className="space-y-2.5 my-auto py-4">
                  <div className="font-jp text-4xl sm:text-5xl font-bold text-[var(--text-primary)]">
                    {activeCard.kanji || activeCard.hiragana || activeCard.romaji}
                  </div>
                  {isFlipped && (
                    <>
                      {activeCard.kanji && activeCard.hiragana && (
                        <div className="font-jp text-lg theme-accent-text font-medium">{activeCard.hiragana}</div>
                      )}
                      {activeCard.romaji && (
                        <div className="font-mono-num text-sm text-[var(--text-secondary)]">{activeCard.romaji}</div>
                      )}
                      <div className="font-display text-2xl font-bold text-[var(--text-primary)] pt-2">
                        {activeCard.meaning}
                      </div>
                      {activeCard.note && (
                        <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">{activeCard.note}</p>
                      )}
                    </>
                  )}
                </div>

                <div className="text-xs text-[var(--text-secondary)]">
                  {isFlipped ? 'Chọn mức độ nhớ của bạn bên dưới' : 'Nhấn vào thẻ để hiện đáp án'}
                </div>
              </div>

              {isFlipped ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {ratings.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        onRateSrs(activeCard.id, r.id);
                        setIsFlipped(false);
                      }}
                      className={`p-3 rounded-xl border bg-[var(--surface)] transition-colors text-center cursor-pointer ${r.cls}`}
                    >
                      <div className="font-semibold text-sm">{r.label}</div>
                      <div className="text-[11px] opacity-80 tabular-nums mt-0.5">{r.hint}</div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setIsFlipped(true)}
                    className="px-6 py-2.5 rounded-xl theme-btn-primary text-sm font-semibold cursor-pointer"
                  >
                    Hiện đáp án
                  </button>
                </div>
              )}
            </div>
          );
        })()
      ) : (
        /* Compact List Table View */
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#171A26] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-4 w-10">#</th>
                  <th className="py-3 px-4">Kanji</th>
                  <th className="py-3 px-4">Hiragana</th>
                  <th className="py-3 px-4">Romaji</th>
                  <th className="py-3 px-4">Nghĩa / Ghi chú</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredVocab.map((item, idx) => (
                  <tr
                    key={item.id}
                    className="hover:bg-violet-50/40 dark:hover:bg-violet-500/5 transition-colors"
                  >
                    <td className="py-2.5 px-4 font-mono-num text-xs text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-4 font-jp font-semibold text-slate-900 dark:text-slate-100">
                      {item.kanji || '—'}
                    </td>
                    <td className="py-2.5 px-4 font-jp text-violet-700 dark:text-violet-300">
                      {item.hiragana || '—'}
                    </td>
                    <td className="py-2.5 px-4 font-mono-num text-xs text-slate-600 dark:text-slate-400">
                      {item.romaji || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300 max-w-xs">
                      <div className="truncate">{item.meaning || '—'}</div>
                      {item.note && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {item.note}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleSpeak(item.hiragana || item.kanji)}
                          aria-label="Phát âm"
                          className="p-1.5 rounded-lg text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-500/10 cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(item.id)}
                          aria-label="Yêu thích"
                          className={`p-1.5 rounded-lg cursor-pointer ${
                            item.isFavorite
                              ? 'text-rose-500'
                              : 'text-slate-400 hover:text-rose-500'
                          }`}
                        >
                          <Heart className="w-4 h-4" fill={item.isFavorite ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleMastered(item.id)}
                          aria-label="Đánh dấu thuộc"
                          className={`p-1.5 rounded-lg cursor-pointer ${
                            item.isMastered
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400 hover:text-emerald-600'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              aria-label="Sửa từ"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeleteVocab(item.id)}
                              aria-label="Xóa từ"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isAdmin && editorOpen && (
        <VocabEditorModal
          editingItem={editingItem}
          decks={decks}
          formState={formState}
          setFormState={setFormState}
          onClose={() => setEditorOpen(false)}
          onSubmit={handleSaveForm}
        />
      )}
    </div>
  );
}

interface VocabEditorModalProps {
  editingItem: VocabItem | null;
  decks: VocabDeck[];
  formState: {
    deckId: string;
    kanji: string;
    hiragana: string;
    romaji: string;
    meaning: string;
    note: string;
    category: string;
  };
  setFormState: React.Dispatch<
    React.SetStateAction<{
      deckId: string;
      kanji: string;
      hiragana: string;
      romaji: string;
      meaning: string;
      note: string;
      category: string;
    }>
  >;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => Promise<void>;
}

function VocabEditorModal({
  editingItem,
  decks,
  formState,
  setFormState,
  onClose,
  onSubmit,
}: VocabEditorModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm">
      <form
        onSubmit={(e) => void onSubmit(e)}
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#171A26] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
            {editingItem ? 'Chỉnh sửa từ vựng' : 'Thêm từ vựng mới'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {decks.length > 0 && !editingItem && (
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Bộ từ vựng</span>
              <select
                value={formState.deckId}
                onChange={(e) => setFormState((s) => ({ ...s, deckId: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
              >
                {decks.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Kanji / Tiếng Nhật</span>
              <input
                type="text"
                value={formState.kanji}
                onChange={(e) => setFormState((s) => ({ ...s, kanji: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-jp text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Hiragana</span>
              <input
                type="text"
                value={formState.hiragana}
                onChange={(e) => setFormState((s) => ({ ...s, hiragana: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-jp text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Romaji</span>
              <input
                type="text"
                value={formState.romaji}
                onChange={(e) => setFormState((s) => ({ ...s, romaji: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Nhóm từ</span>
              <input
                type="text"
                value={formState.category}
                onChange={(e) => setFormState((s) => ({ ...s, category: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Nghĩa tiếng Việt</span>
            <input
              type="text"
              required
              value={formState.meaning}
              onChange={(e) => setFormState((s) => ({ ...s, meaning: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Ghi chú</span>
            <textarea
              rows={2}
              value={formState.note}
              onChange={(e) => setFormState((s) => ({ ...s, note: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 resize-none"
            />
          </label>
        </div>

        <div className="flex justify-end gap-2 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold cursor-pointer"
          >
            Lưu từ vựng
          </button>
        </div>
      </form>
    </div>
  );
}
