import { useMemo, useState } from 'react';
import { Bookmark, BookOpen, CheckCircle2, GraduationCap, HelpCircle, RotateCcw, Search, Volume2, XCircle } from 'lucide-react';
import { GrammarSection, JlptLevel, ThcsGrade, VocabDeck } from '../types';
import { getDeckGrade, THCS_GRADES } from '../lib/deckGrade';
import { speakJapanese } from '../lib/tts';
import { EmptyDeckNotice } from '../components/EmptyDeckNotice';
import { GRAMMAR_ACADEMY } from '../data/grammarAcademy';

interface GrammarViewProps {
  decks?: VocabDeck[];
  grammar: GrammarSection[];
  isAdmin: boolean;
  gradeFilter?: ThcsGrade | 'all';
  onChangeGradeFilter?: (grade: ThcsGrade | 'all') => void;
  bookmarkedIds?: string[];
  onToggleBookmark?: (id: string) => void;
  onRefreshPublic: () => void;
  onOpenImport: () => void;
  onAwardGrammarXp: (dedupeKey: string, title: string, xp: number) => void;
}

const JAPANESE_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9faf]/;

interface GrammarQuestion {
  id: string;
  prompt: string;
  jpAudio?: string;
  correct: string;
  options: string[];
  sourceTitle: string;
}

function buildGrammarQuiz(sections: GrammarSection[]): GrammarQuestion[] {
  const pairs: Array<{ prompt: string; answer: string; jpAudio?: string; sourceTitle: string }> = [];

  for (const sec of sections) {
    if (sec.rows.length === 0) continue;
    for (const row of sec.rows) {
      const cells = row.map((c) => c.trim());
      const nonEmptyIndices = cells
        .map((c, idx) => (c ? idx : -1))
        .filter((i) => i >= 0);

      if (nonEmptyIndices.length >= 2) {
        const firstIdx = nonEmptyIndices[0];
        const secondIdx = nonEmptyIndices[1];
        const prompt = cells[firstIdx];
        const answer = cells[secondIdx];
        if (prompt && answer && prompt !== answer && prompt.length <= 80 && answer.length <= 120) {
          pairs.push({
            prompt,
            answer,
            jpAudio: JAPANESE_REGEX.test(prompt) ? prompt : JAPANESE_REGEX.test(answer) ? answer : undefined,
            sourceTitle: sec.title,
          });
        }
      }
    }
  }

  const uniqueAnswers = Array.from(new Set(pairs.map((p) => p.answer)));
  if (pairs.length < 2 || uniqueAnswers.length < 2) return [];

  const shuffled = [...pairs].sort(() => Math.random() - 0.5).slice(0, 10);
  return shuffled.map((item, idx) => {
    const distractors = uniqueAnswers
      .filter((a) => a !== item.answer)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    const options = [item.answer, ...distractors].sort(() => Math.random() - 0.5);
    return {
      id: `gq_${idx}_${item.prompt.slice(0, 8)}`,
      prompt: item.prompt,
      jpAudio: item.jpAudio,
      correct: item.answer,
      options,
      sourceTitle: item.sourceTitle,
    };
  });
}

const JLPT_LEVELS: Array<JlptLevel | 'ALL'> = ['ALL', 'N5', 'N4', 'N3', 'N2', 'N1'];

export function GrammarView({
  decks = [],
  grammar,
  isAdmin,
  gradeFilter,
  onChangeGradeFilter,
  bookmarkedIds = [],
  onToggleBookmark,
  onRefreshPublic,
  onOpenImport,
  onAwardGrammarXp,
}: GrammarViewProps) {
  const [subTab, setSubTab] = useState<'learn' | 'academy' | 'practice'>(
    grammar.length > 0 ? 'learn' : 'academy'
  );
  const [internalGradeFilter, setInternalGradeFilter] = useState<ThcsGrade | 'all'>('all');
  const activeGradeFilter = gradeFilter ?? internalGradeFilter;
  const setActiveGradeFilter = (next: ThcsGrade | 'all') => {
    if (onChangeGradeFilter) onChangeGradeFilter(next);
    else setInternalGradeFilter(next);
  };

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState<JlptLevel | 'ALL'>('ALL');
  const [search, setSearch] = useState('');

  // Practice state
  const [questions, setQuestions] = useState<GrammarQuestion[]>([]);
  const [qIdx, setQIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const deckGradeMap = useMemo(() => {
    const map = new Map<string, ThcsGrade>();
    decks.forEach((d) => map.set(d.id, getDeckGrade(d)));
    return map;
  }, [decks]);

  const getSectionGrade = (sec: GrammarSection): ThcsGrade => {
    return deckGradeMap.get(sec.deckId) ?? 6;
  };

  const gradeCounts = useMemo(() => {
    const counts: Record<ThcsGrade | 'all', number> = { all: grammar.length, 6: 0, 7: 0, 8: 0, 9: 0 };
    grammar.forEach((g) => {
      counts[deckGradeMap.get(g.deckId) ?? 6] += 1;
    });
    return counts;
  }, [grammar, deckGradeMap]);

  const gradeGrammar = useMemo(() => {
    if (activeGradeFilter === 'all') return grammar;
    return grammar.filter((sec) => (deckGradeMap.get(sec.deckId) ?? 6) === activeGradeFilter);
  }, [grammar, activeGradeFilter, deckGradeMap]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    gradeGrammar.forEach((g) => set.add(g.category || 'Ngữ pháp'));
    return Array.from(set);
  }, [gradeGrammar]);

  const effectiveCategory =
    categoryFilter === 'all' || categories.includes(categoryFilter) ? categoryFilter : 'all';

  const filteredSections = useMemo(() => {
    const q = search.trim().toLowerCase();
    return gradeGrammar.filter((sec) => {
      if (effectiveCategory !== 'all' && sec.category !== effectiveCategory) return false;
      if (!q) return true;
      const hay = `${sec.title} ${sec.category} ${sec.headers.join(' ')} ${sec.rows
        .map((r) => r.join(' '))
        .join(' ')} ${sec.notes.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [gradeGrammar, effectiveCategory, search]);

  const filteredAcademy = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GRAMMAR_ACADEMY.filter((lesson) => {
      if (levelFilter !== 'ALL' && lesson.jlpt !== levelFilter) return false;
      if (!q) return true;
      const hay = `${lesson.pattern} ${lesson.titleVi} ${lesson.titleEn} ${lesson.usageVi} ${lesson.usageEn} ${lesson.formation}`.toLowerCase();
      return hay.includes(q);
    });
  }, [levelFilter, search]);

  const startPractice = () => {
    const qs = buildGrammarQuiz(gradeGrammar);
    setQuestions(qs);
    setQIdx(0);
    setSelectedOpt(null);
    setScore(0);
    setFinished(false);
    setSubTab('practice');
  };

  const currentQ = questions[qIdx];

  const handleSelectAnswer = (opt: string) => {
    if (!currentQ || selectedOpt !== null) return;
    setSelectedOpt(opt);
    const isCorrect = opt === currentQ.correct;
    if (isCorrect) {
      setScore((s) => s + 1);
      onAwardGrammarXp(
        `grammar_q_${currentQ.prompt}_${new Date().toISOString().slice(0, 10)}`,
        `Luyện ngữ pháp: ${currentQ.sourceTitle}`,
        5
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="rounded-2xl border theme-surface p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--surface-muted)]">
          <button
            type="button"
            onClick={() => setSubTab('learn')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'learn'
                ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Bảng Excel Admin ({gradeGrammar.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('academy')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'academy'
                ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            Thư viện JLPT ({GRAMMAR_ACADEMY.length})
          </button>
          {gradeGrammar.length > 0 && (
            <button
              type="button"
              onClick={startPractice}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'practice'
                  ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              Luyện tập ngữ pháp
            </button>
          )}
        </div>

        {(subTab === 'learn' || subTab === 'academy') && (
          <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
            <div className="relative min-w-[200px] max-w-xs flex-1">
              <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={subTab === 'academy' ? 'Tìm mẫu câu, cách dùng...' : 'Tìm quy tắc, chữ cái, ví dụ...'}
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--canvas)] text-xs text-[var(--text-primary)]"
              />
            </div>
            {subTab === 'learn' ? (
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-muted)]">
                  <button
                    type="button"
                    onClick={() => setActiveGradeFilter('all')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      activeGradeFilter === 'all'
                        ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    Tất cả ({gradeCounts.all})
                  </button>
                  {THCS_GRADES.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setActiveGradeFilter(g)}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        activeGradeFilter === g
                          ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      Lớp {g} ({gradeCounts[g]})
                    </button>
                  ))}
                </div>
                {categories.length > 0 && (
                  <select
                    value={effectiveCategory}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)]"
                  >
                    <option value="all">Tất cả phân loại</option>
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-muted)]">
                {JLPT_LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLevelFilter(lvl)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      levelFilter === lvl
                        ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {lvl === 'ALL' ? 'Tất cả' : lvl}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {subTab === 'academy' ? (
        <div className="grid grid-cols-1 gap-5">
          {filteredAcademy.length === 0 ? (
            <div className="rounded-2xl border theme-surface p-8 text-center text-sm text-[var(--text-secondary)]">
              Không tìm thấy mẫu ngữ pháp phù hợp.
            </div>
          ) : (
            filteredAcademy.map((lesson) => {
              const saved = bookmarkedIds.includes(lesson.id);
              return (
                <article
                  key={lesson.id}
                  className="rounded-2xl border theme-surface p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs font-semibold theme-accent-text">
                        JLPT {lesson.jlpt} · {lesson.titleEn}
                      </div>
                      <h3 className="font-jp font-bold text-xl text-[var(--text-primary)]">
                        {lesson.pattern}
                      </h3>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {lesson.titleVi}
                      </p>
                    </div>
                    {onToggleBookmark && (
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(lesson.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                          saved
                            ? 'border-[var(--accent)] theme-accent-soft theme-accent-text'
                            : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]'
                        }`}
                      >
                        <Bookmark className="w-3.5 h-3.5" fill={saved ? 'currentColor' : 'none'} />
                        {saved ? 'Đã lưu' : 'Lưu mẫu câu'}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div className="p-4 rounded-xl bg-[var(--canvas)] border border-[var(--border-subtle)] space-y-1.5">
                      <div className="text-xs font-semibold text-[var(--text-secondary)]">Cấu trúc & Cách chia</div>
                      <div className="font-jp font-medium text-[var(--text-primary)]">{lesson.formation}</div>
                    </div>
                    <div className="p-4 rounded-xl bg-[var(--canvas)] border border-[var(--border-subtle)] space-y-1.5">
                      <div className="text-xs font-semibold text-[var(--text-secondary)]">Cách dùng (VI / EN)</div>
                      <p className="text-[var(--text-primary)] leading-relaxed">{lesson.usageVi}</p>
                      <p className="text-xs text-[var(--text-secondary)]">{lesson.usageEn}</p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold text-[var(--text-secondary)]">Ví dụ minh họa</div>
                    {lesson.examples.map((ex, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-[var(--surface-muted)] flex items-start justify-between gap-3"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="font-jp font-semibold text-[var(--text-primary)]">{ex.jp}</div>
                          <div className="font-jp text-xs text-[var(--text-secondary)]">{ex.reading}</div>
                          <div className="text-sm text-[var(--text-primary)] pt-0.5">{ex.vi}</div>
                          <div className="text-xs text-[var(--text-secondary)]">{ex.en}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => speakJapanese(ex.jp)}
                          aria-label={`Nghe ví dụ ${ex.jp}`}
                          className="p-2 rounded-xl bg-[var(--surface)] text-[var(--accent-secondary)] hover:bg-[var(--accent-soft)] shrink-0 cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1">
                    <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/20 text-amber-900 dark:text-amber-200 leading-relaxed">
                      <span className="font-semibold">Lỗi thường gặp: </span>
                      {lesson.commonMistake}
                    </div>
                    {lesson.compareSimilar && (
                      <div className="p-3 rounded-xl bg-[var(--accent-soft)] border border-[var(--border-subtle)] text-[var(--text-primary)] leading-relaxed">
                        <span className="font-semibold theme-accent-text">So sánh: </span>
                        {lesson.compareSimilar}
                      </div>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      ) : subTab === 'learn' ? (
        gradeGrammar.length === 0 ? (
          <EmptyDeckNotice
            title={
              activeGradeFilter === 'all'
                ? 'Chưa có dữ liệu sheet Ngữ pháp từ Admin'
                : `Chưa đẩy lên ngữ pháp cho Lớp ${activeGradeFilter}`
            }
            description={
              activeGradeFilter === 'all'
                ? 'Bạn có thể học ngay tại tab Thư viện JLPT phía trên, hoặc đăng nhập Admin để nhập file Excel bảng chữ cái & quy tắc ngữ pháp.'
                : `Quản trị viên chưa tải file Excel ngữ pháp nào cho Lớp ${activeGradeFilter}. Bạn có thể chọn lớp khác hoặc kiểm tra lại sau.`
            }
            isAdmin={isAdmin}
            onImportClick={onOpenImport}
            onRefreshClick={onRefreshPublic}
          />
        ) : (
        <div className="space-y-5">
          {filteredSections.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171A26] p-8 text-center text-sm text-slate-500">
              Không tìm thấy nội dung ngữ pháp khớp với từ khóa.
            </div>
          ) : (
            filteredSections.map((sec) => (
              <article
                key={sec.id}
                className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#171A26] overflow-hidden"
              >
                <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-violet-600 dark:text-violet-300 font-medium mb-0.5">
                      Lớp {getSectionGrade(sec)} · {sec.category} · Sheet {sec.sheetName}
                    </p>
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
                      {sec.title}
                    </h3>
                  </div>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {sec.rows.length} dòng dữ liệu
                  </span>
                </div>

                {sec.rows.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      {sec.headers.some((h) => h.trim() !== '') && (
                        <thead className="bg-slate-50/80 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                          <tr>
                            {sec.headers.map((h, i) => (
                              <th key={i} className="py-2.5 px-4 whitespace-nowrap">
                                {h || `Cột ${i + 1}`}
                              </th>
                            ))}
                          </tr>
                        </thead>
                      )}
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {sec.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-sky-50/40 dark:hover:bg-sky-500/5">
                            {row.map((cell, cIdx) => {
                              const hasJp = JAPANESE_REGEX.test(cell);
                              return (
                                <td
                                  key={cIdx}
                                  className={`py-2.5 px-4 text-slate-800 dark:text-slate-200 align-top ${
                                    hasJp ? 'font-jp font-medium' : ''
                                  }`}
                                >
                                  <div className="flex items-start gap-2">
                                    <span className="whitespace-pre-line">{cell || '—'}</span>
                                    {hasJp && cell.length <= 24 && (
                                      <button
                                        type="button"
                                        onClick={() => speakJapanese(cell)}
                                        aria-label={`Phát âm ${cell}`}
                                        className="p-1 rounded-md text-sky-600 dark:text-sky-400 hover:bg-sky-100 dark:hover:bg-sky-500/20 shrink-0 cursor-pointer"
                                      >
                                        <Volume2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {sec.notes.length > 0 && (
                  <div className="px-6 py-4 bg-slate-50/60 dark:bg-slate-900/30 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                    {sec.notes.map((n, idx) => (
                      <p key={idx} className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                        {n}
                      </p>
                    ))}
                  </div>
                )}
              </article>
            ))
          )}
        </div>
        )
      ) : questions.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171A26] p-8 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Sheet Ngữ pháp hiện chưa đủ các cặp dữ liệu 2 cột để tạo câu hỏi trắc nghiệm tự động.
          </p>
        </div>
      ) : finished ? (
        <div className="max-w-lg mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171A26] p-8 text-center space-y-4">
          <div className="font-display text-4xl font-bold text-violet-600 dark:text-violet-400 tabular-nums">
            {score} / {questions.length}
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Bạn đã hoàn thành bài luyện tập từ chính dữ liệu sheet Ngữ pháp.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={startPractice}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Luyện lại
            </button>
            <button
              type="button"
              onClick={() => setSubTab('learn')}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Xem lại bảng
            </button>
          </div>
        </div>
      ) : (
        <div className="max-w-2xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171A26] p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>
              Câu {qIdx + 1} / {questions.length} · {currentQ.sourceTitle}
            </span>
            <span>Điểm: {score}</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-violet-500 transition-all"
              style={{ width: `${Math.round(((qIdx + 1) / questions.length) * 100)}%` }}
            />
          </div>

          <div className="text-center py-4 space-y-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Chọn nội dung tương ứng theo sheet Ngữ pháp
            </div>
            <div className="font-jp text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50">
              {currentQ.prompt}
            </div>
            {currentQ.jpAudio && (
              <button
                type="button"
                onClick={() => speakJapanese(currentQ.jpAudio!)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 text-xs font-semibold cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Nghe phát âm
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {currentQ.options.map((opt) => {
              const isSelected = selectedOpt === opt;
              const isCorrect = opt === currentQ.correct;
              let cls =
                'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 hover:border-violet-400 text-slate-800 dark:text-slate-200';
              if (selectedOpt !== null) {
                if (isCorrect) {
                  cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-200';
                } else if (isSelected) {
                  cls = 'border-rose-500 bg-rose-50 dark:bg-rose-500/15 text-rose-900 dark:text-rose-200';
                } else {
                  cls = 'border-slate-200 dark:border-slate-800 opacity-50 text-slate-500';
                }
              }
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={selectedOpt !== null}
                  onClick={() => handleSelectAnswer(opt)}
                  className={`p-4 rounded-xl border text-left text-sm font-medium transition-colors flex items-center justify-between gap-2 cursor-pointer ${cls}`}
                >
                  <span className="font-jp">{opt}</span>
                  {selectedOpt !== null && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                  {selectedOpt !== null && isSelected && !isCorrect && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                </button>
              );
            })}
          </div>

          {selectedOpt !== null && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  if (qIdx + 1 >= questions.length) {
                    setFinished(true);
                  } else {
                    setQIdx((i) => i + 1);
                    setSelectedOpt(null);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold cursor-pointer"
              >
                {qIdx + 1 >= questions.length ? 'Xem kết quả' : 'Câu tiếp theo'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
