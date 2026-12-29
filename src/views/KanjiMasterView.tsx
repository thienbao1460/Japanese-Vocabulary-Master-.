import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Eraser,
  Eye,
  EyeOff,
  GraduationCap,
  PenTool,
  Plus,
  RotateCcw,
  Search,
  Volume2,
  X,
} from 'lucide-react';
import { JlptLevel, KanjiEntry } from '../types';
import { KANJI_LIBRARY } from '../data/kanjiData';
import { speakJapanese } from '../lib/tts';

interface KanjiMasterViewProps {
  customKanji: KanjiEntry[];
  masteredChars: string[];
  bookmarkedChars: string[];
  isAdmin: boolean;
  onToggleMastered: (char: string) => void;
  onToggleBookmark: (char: string) => void;
  onAddCustomKanji: (entry: KanjiEntry) => void;
  onRecordMistake: (mistake: {
    source: 'kanji';
    prompt: string;
    userAnswer: string;
    correctAnswer: string;
    explanation: string;
  }) => void;
  onAwardXp: (dedupeKey: string, title: string, xp: number) => void;
}

const LEVELS: Array<JlptLevel | 'ALL'> = ['ALL', 'N5', 'N4', 'N3', 'N2', 'N1'];

export function KanjiMasterView({
  customKanji,
  masteredChars,
  bookmarkedChars,
  isAdmin,
  onToggleMastered,
  onToggleBookmark,
  onAddCustomKanji,
  onRecordMistake,
  onAwardXp,
}: KanjiMasterViewProps) {
  const allKanji = useMemo(() => [...KANJI_LIBRARY, ...customKanji], [customKanji]);

  const [levelFilter, setLevelFilter] = useState<JlptLevel | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [selectedChar, setSelectedChar] = useState<string>(KANJI_LIBRARY[0].char);
  const [subTab, setSubTab] = useState<'study' | 'quiz'>('study');
  const [showGuide, setShowGuide] = useState(true);
  const [addOpen, setAddOpen] = useState(false);

  // Canvas Writing Pad
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const [strokeCountDrawn, setStrokeCountDrawn] = useState(0);

  // Quiz state
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);

  // Add Kanji form
  const [form, setForm] = useState({
    char: '',
    jlpt: 'N5' as JlptLevel,
    hanViet: '',
    meaningVi: '',
    meaningEn: '',
    onyomi: '',
    kunyomi: '',
    strokeCount: 4,
    radical: '',
    radicalMeaning: '',
    similar: '',
  });

  const filteredKanji = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allKanji.filter((k) => {
      if (levelFilter !== 'ALL' && k.jlpt !== levelFilter) return false;
      if (onlyBookmarked && !bookmarkedChars.includes(k.char)) return false;
      if (q) {
        const hay = `${k.char} ${k.hanViet} ${k.meaningVi} ${k.meaningEn} ${k.onyomi.join(' ')} ${k.kunyomi.join(' ')} ${k.radical}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allKanji, levelFilter, onlyBookmarked, bookmarkedChars, search]);

  const activeKanji = useMemo(
    () => allKanji.find((k) => k.char === selectedChar) ?? filteredKanji[0] ?? allKanji[0],
    [allKanji, selectedChar, filteredKanji]
  );

  // Clear canvas when selected Kanji changes
  useEffect(() => {
    clearCanvas();
  }, [activeKanji.char]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = document.documentElement.classList.contains('dark') ? '#f6f2f1' : '#1a1617';
    isDrawingRef.current = true;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (isDrawingRef.current) {
      isDrawingRef.current = false;
      setStrokeCountDrawn((c) => c + 1);
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setStrokeCountDrawn(0);
  };

  // Build deterministic quiz items from filtered list
  const quizQuestions = useMemo(() => {
    const pool = filteredKanji.length >= 4 ? filteredKanji : allKanji;
    return pool.slice(0, Math.min(8, pool.length)).map((item, idx) => {
      const distractors = allKanji
        .filter((k) => k.char !== item.char)
        .sort((a, b) => ((a.char.charCodeAt(0) + idx * 7) % 19) - ((b.char.charCodeAt(0) + idx * 7) % 19))
        .slice(0, 3);
      const opts = [item, ...distractors].sort((a, b) => (a.char.charCodeAt(0) % 5) - (b.char.charCodeAt(0) % 5));
      return {
        kanji: item,
        options: opts.map((o) => `${o.hanViet} — ${o.meaningVi}`),
        correctIndex: opts.findIndex((o) => o.char === item.char),
      };
    });
  }, [filteredKanji, allKanji]);

  const handleAnswerQuiz = (optIdx: number) => {
    if (selectedOpt !== null) return;
    setSelectedOpt(optIdx);
    const currentQ = quizQuestions[quizIndex];
    if (optIdx === currentQ.correctIndex) {
      setQuizScore((s) => s + 1);
      onAwardXp(`kanji_q_${currentQ.kanji.char}_${new Date().toISOString().slice(0, 10)}`, `Luyện Kanji: ${currentQ.kanji.char}`, 5);
    } else {
      onRecordMistake({
        source: 'kanji',
        prompt: `Nghĩa của chữ Kanji「${currentQ.kanji.char}」là gì?`,
        userAnswer: currentQ.options[optIdx],
        correctAnswer: currentQ.options[currentQ.correctIndex],
        explanation: `${currentQ.kanji.char} (${currentQ.kanji.hanViet}): ${currentQ.kanji.meaningVi}. On: ${currentQ.kanji.onyomi.join(', ')} | Kun: ${currentQ.kanji.kunyomi.join(', ')}.`,
      });
    }
  };

  const nextQuiz = () => {
    if (quizIndex + 1 >= quizQuestions.length) {
      setQuizDone(true);
    } else {
      setQuizIndex((i) => i + 1);
      setSelectedOpt(null);
    }
  };

  const restartQuiz = () => {
    setQuizIndex(0);
    setQuizScore(0);
    setQuizDone(false);
    setSelectedOpt(null);
  };

  const handleAddKanji = (e: React.FormEvent) => {
    e.preventDefault();
    const char = form.char.trim().charAt(0);
    if (!char || !form.meaningVi.trim()) return;
    onAddCustomKanji({
      char,
      jlpt: form.jlpt,
      hanViet: form.hanViet.trim().toUpperCase() || '—',
      meaningVi: form.meaningVi.trim(),
      meaningEn: form.meaningEn.trim(),
      onyomi: form.onyomi.split(',').map((s) => s.trim()).filter(Boolean),
      kunyomi: form.kunyomi.split(',').map((s) => s.trim()).filter(Boolean),
      strokeCount: Math.max(1, Math.min(40, Number(form.strokeCount) || 1)),
      radical: form.radical.trim() || char,
      radicalMeaning: form.radicalMeaning.trim() || 'Tự thêm',
      similar: form.similar.split(',').map((s) => s.trim()).filter(Boolean),
      examples: [],
    });
    setSelectedChar(char);
    setAddOpen(false);
    setForm({
      char: '', jlpt: 'N5', hanViet: '', meaningVi: '', meaningEn: '',
      onyomi: '', kunyomi: '', strokeCount: 4, radical: '', radicalMeaning: '', similar: '',
    });
  };

  const isMastered = masteredChars.includes(activeKanji.char);
  const isBookmarked = bookmarkedChars.includes(activeKanji.char);

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <section className="rounded-2xl border theme-surface p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
            Kanji Master · 漢字学習
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5 tabular-nums">
            Đã thuộc {masteredChars.length}/{allKanji.length} chữ · Đã lưu {bookmarkedChars.length} chữ · Phân cấp N5–N1
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 rounded-xl bg-[var(--surface-muted)]">
            <button
              type="button"
              onClick={() => setSubTab('study')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                subTab === 'study' ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs' : 'text-[var(--text-secondary)]'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              Học & Luyện viết
            </button>
            <button
              type="button"
              onClick={() => {
                setSubTab('quiz');
                restartQuiz();
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                subTab === 'quiz' ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs' : 'text-[var(--text-secondary)]'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              Kiểm tra Kanji
            </button>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl theme-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Thêm Kanji
            </button>
          )}
        </div>
      </section>

      {/* Filter Row */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm chữ Hán, âm Hán Việt, nghĩa..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border theme-surface text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
        </div>
        <div className="flex items-center p-1 rounded-xl bg-[var(--surface-muted)] overflow-x-auto">
          {LEVELS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                levelFilter === lvl ? 'bg-[var(--surface)] theme-accent-text shadow-xs' : 'text-[var(--text-secondary)]'
              }`}
            >
              {lvl === 'ALL' ? 'Tất cả' : lvl}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setOnlyBookmarked((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap ${
            onlyBookmarked ? 'theme-accent-soft border-[var(--accent)]' : 'theme-surface text-[var(--text-secondary)]'
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" fill={onlyBookmarked ? 'currentColor' : 'none'} />
          Đã lưu
        </button>
      </div>

      {subTab === 'study' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Kanji Selector Grid */}
          <div className="lg:col-span-5 rounded-2xl border theme-surface p-4">
            <div className="grid grid-cols-4 sm:grid-cols-5 lg:grid-cols-4 gap-2.5 max-h-[560px] overflow-y-auto pr-1">
              {filteredKanji.map((k) => {
                const selected = k.char === activeKanji.char;
                const done = masteredChars.includes(k.char);
                return (
                  <button
                    key={k.char}
                    type="button"
                    onClick={() => setSelectedChar(k.char)}
                    className={`rounded-xl border p-3 text-center transition-all cursor-pointer ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--surface)] hover:bg-[var(--surface-muted)]'
                    }`}
                  >
                    <div className="font-jp text-2xl font-bold text-[var(--text-primary)]">{k.char}</div>
                    <div className="text-[11px] font-medium text-[var(--text-secondary)] truncate mt-0.5">
                      {k.hanViet}
                    </div>
                    <div className="text-[10px] text-[var(--text-secondary)] tabular-nums">
                      {k.jlpt}{done ? ' · ✓' : ''}
                    </div>
                  </button>
                );
              })}
            </div>
            {filteredKanji.length === 0 && (
              <p className="text-center text-sm text-[var(--text-secondary)] py-8">
                Không có chữ Kanji nào khớp bộ lọc.
              </p>
            )}
          </div>

          {/* Right Detail + Interactive Writing Canvas */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl border theme-surface p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-5">
                  <div className="w-24 h-24 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] flex items-center justify-center font-jp text-6xl font-bold text-[var(--text-primary)]">
                    {activeKanji.char}
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-[var(--text-secondary)] tabular-nums">
                      {activeKanji.jlpt} · {activeKanji.strokeCount} nét · {activeKanji.radicalMeaning} ({activeKanji.radical})
                    </div>
                    <h3 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                      {activeKanji.hanViet} — {activeKanji.meaningVi}
                    </h3>
                    {activeKanji.meaningEn && (
                      <p className="text-sm text-[var(--text-secondary)]">{activeKanji.meaningEn}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(activeKanji.char)}
                    className={`p-2.5 rounded-xl border cursor-pointer ${
                      isBookmarked ? 'theme-accent-soft border-[var(--accent)]' : 'theme-surface text-[var(--text-secondary)]'
                    }`}
                    aria-label="Lưu Kanji"
                  >
                    <Bookmark className="w-4 h-4" fill={isBookmarked ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleMastered(activeKanji.char)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      isMastered
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'theme-btn-primary'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {isMastered ? 'Đã thuộc' : 'Đánh dấu thuộc'}
                  </button>
                </div>
              </div>

              {/* Readings & Similar Kanji */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[var(--border-subtle)]">
                <div>
                  <div className="text-xs text-[var(--text-secondary)] mb-1">Âm On (Onyomi)</div>
                  <div className="font-jp font-semibold text-sm text-[var(--text-primary)]">
                    {activeKanji.onyomi.length > 0 ? activeKanji.onyomi.join(' · ') : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--text-secondary)] mb-1">Âm Kun (Kunyomi)</div>
                  <div className="font-jp font-semibold text-sm text-[var(--text-primary)]">
                    {activeKanji.kunyomi.length > 0 ? activeKanji.kunyomi.join(' · ') : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--text-secondary)] mb-1">Kanji dễ nhầm</div>
                  <div className="flex items-center gap-2">
                    {activeKanji.similar.length > 0 ? (
                      activeKanji.similar.map((sim) => (
                        <button
                          key={sim}
                          type="button"
                          onClick={() => {
                            if (allKanji.some((k) => k.char === sim)) setSelectedChar(sim);
                          }}
                          className="font-jp text-lg font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                        >
                          {sim}
                        </button>
                      ))
                    ) : (
                      <span className="text-sm text-[var(--text-secondary)]">—</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Examples */}
              {activeKanji.examples.length > 0 && (
                <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
                  <div className="text-xs font-semibold text-[var(--text-secondary)]">Từ vựng ví dụ</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeKanji.examples.map((ex) => (
                      <div
                        key={ex.word}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--surface-muted)]"
                      >
                        <div className="min-w-0">
                          <div className="font-jp font-semibold text-sm text-[var(--text-primary)]">
                            {ex.word} <span className="font-normal text-[var(--text-secondary)]">({ex.reading})</span>
                          </div>
                          <div className="text-xs text-[var(--text-secondary)] truncate">{ex.meaning}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => speakJapanese(ex.reading || ex.word)}
                          aria-label={`Nghe ${ex.word}`}
                          className="p-1.5 rounded-lg text-[var(--accent)] hover:bg-[var(--surface)] cursor-pointer shrink-0"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeKanji.sentence && (
                <div className="p-3.5 rounded-xl bg-[var(--surface-muted)] flex items-start justify-between gap-3">
                  <div>
                    <div className="font-jp text-sm font-semibold text-[var(--text-primary)]">
                      {activeKanji.sentence.jp}
                    </div>
                    <div className="font-jp text-xs text-[var(--text-secondary)] mt-0.5">
                      {activeKanji.sentence.reading}
                    </div>
                    <div className="text-xs text-[var(--text-primary)] mt-1">
                      {activeKanji.sentence.vi}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakJapanese(activeKanji.sentence!.jp)}
                    className="p-2 rounded-lg text-[var(--accent)] hover:bg-[var(--surface)] cursor-pointer shrink-0"
                    aria-label="Nghe câu ví dụ"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Interactive Canvas Writing Pad */}
            <div className="rounded-2xl border theme-surface p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h4 className="font-display font-bold text-sm text-[var(--text-primary)]">
                    Bảng luyện viết tay
                  </h4>
                  <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                    Đã vẽ {strokeCountDrawn} nét · Chuẩn {activeKanji.strokeCount} nét (dùng chuột hoặc cảm ứng)
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowGuide((g) => !g)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border theme-surface text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer"
                  >
                    {showGuide ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {showGuide ? 'Ẩn mẫu' : 'Hiện mẫu'}
                  </button>
                  <button
                    type="button"
                    onClick={clearCanvas}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border theme-surface text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    Xóa nét
                  </button>
                </div>
              </div>

              <div className="relative mx-auto w-64 h-64 sm:w-72 sm:h-72 rounded-2xl border border-[var(--border-subtle)] bg-[var(--canvas)] overflow-hidden select-none touch-none">
                {/* Grid guide */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-40" viewBox="0 0 100 100">
                  <line x1="50" y1="0" x2="50" y2="100" stroke="currentColor" strokeWidth="0.6" strokeDasharray="3 3" />
                  <line x1="0" y1="50" x2="100" y2="50" stroke="currentColor" strokeWidth="0.6" strokeDasharray="3 3" />
                  <line x1="0" y1="0" x2="100" y2="100" stroke="currentColor" strokeWidth="0.3" strokeDasharray="2 4" />
                  <line x1="100" y1="0" x2="0" y2="100" stroke="currentColor" strokeWidth="0.3" strokeDasharray="2 4" />
                </svg>
                {showGuide && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none font-jp text-[168px] leading-none text-[var(--text-primary)] opacity-10">
                    {activeKanji.char}
                  </div>
                )}
                <canvas
                  ref={canvasRef}
                  width={288}
                  height={288}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="relative z-10 w-full h-full cursor-crosshair"
                />
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Kanji Quiz Tab */
        <div className="max-w-2xl mx-auto rounded-2xl border theme-surface p-6 sm:p-8 space-y-6">
          {quizDone ? (
            <div className="text-center space-y-4 py-4">
              <div className="text-xs text-[var(--text-secondary)]">Kết quả kiểm tra Kanji</div>
              <div className="font-display text-4xl font-bold theme-accent-text tabular-nums">
                {quizScore} / {quizQuestions.length}
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                Các câu làm sai đã được lưu tự động vào Sổ tay lỗi sai để bạn ôn lại sau.
              </p>
              <button
                type="button"
                onClick={restartQuiz}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl theme-btn-primary text-sm font-semibold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Làm lại
              </button>
            </div>
          ) : (
            (() => {
              const q = quizQuestions[quizIndex];
              return (
                <>
                  <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] tabular-nums">
                    <span>Câu {quizIndex + 1} / {quizQuestions.length} · {q.kanji.jlpt}</span>
                    <span>Điểm: {quizScore}</span>
                  </div>
                  <div className="text-center py-4 space-y-2">
                    <div className="font-jp text-7xl font-bold text-[var(--text-primary)]">{q.kanji.char}</div>
                    <div className="text-sm text-[var(--text-secondary)]">
                      Chọn âm Hán Việt và nghĩa tiếng Việt đúng
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {q.options.map((opt, idx) => {
                      const answered = selectedOpt !== null;
                      const isCorrect = idx === q.correctIndex;
                      const isPicked = idx === selectedOpt;
                      let cls = 'border-[var(--border-subtle)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-[var(--text-primary)]';
                      if (answered) {
                        if (isCorrect) cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200';
                        else if (isPicked) cls = 'border-rose-500 bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-200';
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleAnswerQuiz(idx)}
                          className={`p-3.5 rounded-xl border text-left text-sm font-medium transition-colors cursor-pointer ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {selectedOpt !== null && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
                      <div className="text-xs text-[var(--text-secondary)] font-jp">
                        On: {q.kanji.onyomi.join(', ')} · Kun: {q.kanji.kunyomi.join(', ')}
                      </div>
                      <button
                        type="button"
                        onClick={nextQuiz}
                        className="px-4 py-2 rounded-xl theme-btn-primary text-xs font-semibold cursor-pointer"
                      >
                        {quizIndex + 1 >= quizQuestions.length ? 'Xem kết quả' : 'Câu tiếp theo'}
                      </button>
                    </div>
                  )}
                </>
              );
            })()
          )}
        </div>
      )}

      {/* Admin Add Kanji Modal */}
      {isAdmin && addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm">
          <form
            onSubmit={handleAddKanji}
            className="w-full max-w-lg rounded-2xl border theme-surface shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)]">
              <h3 className="font-bold text-base text-[var(--text-primary)]">Thêm Kanji mới (Admin)</h3>
              <button type="button" onClick={() => setAddOpen(false)} className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <input required maxLength={2} placeholder="Chữ Hán" value={form.char} onChange={(e) => setForm((s) => ({ ...s, char: e.target.value }))} className="px-3 py-2 rounded-xl border theme-surface font-jp text-lg text-center" />
                <select value={form.jlpt} onChange={(e) => setForm((s) => ({ ...s, jlpt: e.target.value as JlptLevel }))} className="px-3 py-2 rounded-xl border theme-surface text-sm">
                  {(['N5', 'N4', 'N3', 'N2', 'N1'] as JlptLevel[]).map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
                <input type="number" min={1} max={40} placeholder="Số nét" value={form.strokeCount} onChange={(e) => setForm((s) => ({ ...s, strokeCount: Number(e.target.value) }))} className="px-3 py-2 rounded-xl border theme-surface text-sm tabular-nums" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="Âm Hán Việt" value={form.hanViet} onChange={(e) => setForm((s) => ({ ...s, hanViet: e.target.value }))} className="px-3 py-2 rounded-xl border theme-surface text-sm" />
                <input required placeholder="Nghĩa tiếng Việt" value={form.meaningVi} onChange={(e) => setForm((s) => ({ ...s, meaningVi: e.target.value }))} className="px-3 py-2 rounded-xl border theme-surface text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="Onyomi (phân cách dấu phẩy)" value={form.onyomi} onChange={(e) => setForm((s) => ({ ...s, onyomi: e.target.value }))} className="px-3 py-2 rounded-xl border theme-surface text-sm font-jp" />
                <input placeholder="Kunyomi (phân cách dấu phẩy)" value={form.kunyomi} onChange={(e) => setForm((s) => ({ ...s, kunyomi: e.target.value }))} className="px-3 py-2 rounded-xl border theme-surface text-sm font-jp" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="Bộ thủ" value={form.radical} onChange={(e) => setForm((s) => ({ ...s, radical: e.target.value }))} className="px-3 py-2 rounded-xl border theme-surface text-sm font-jp" />
                <input placeholder="Chữ dễ nhầm (phân cách phẩy)" value={form.similar} onChange={(e) => setForm((s) => ({ ...s, similar: e.target.value }))} className="px-3 py-2 rounded-xl border theme-surface text-sm font-jp" />
              </div>
            </div>
            <div className="flex justify-end gap-2 px-6 py-4 border-t border-[var(--border-subtle)]">
              <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2 rounded-xl text-sm text-[var(--text-secondary)] cursor-pointer">Hủy</button>
              <button type="submit" className="px-5 py-2 rounded-xl theme-btn-primary text-sm font-semibold cursor-pointer">Lưu Kanji</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
