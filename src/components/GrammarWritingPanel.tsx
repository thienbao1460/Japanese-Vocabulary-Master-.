import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  HelpCircle,
  Library,
  PenTool,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { GrammarSection, JlptLevel, KanjiEntry, ThcsGrade } from '../types';
import { getKanaList, KanaEntry, KanaGroup, KanaScript } from '../data/kanaData';
import { KANJI_LIBRARY } from '../data/kanjiData';
import { speakJapanese } from '../lib/tts';
import { WritingCanvas } from './WritingCanvas';

interface GrammarWritingPanelProps {
  grade: ThcsGrade;
  gradeGrammar: GrammarSection[];
  kanaMastered: string[];
  kanjiMastered: string[];
  customKanji: KanjiEntry[];
  onToggleKanaMastered: (char: string) => void;
  onToggleKanjiMastered: (char: string) => void;
}

type PanelSubTab = 'excel' | 'hiragana' | 'katakana' | 'kanji';

const GRADE_KANJI_MAP: Record<ThcsGrade, JlptLevel[]> = {
  6: ['N5'],
  7: ['N5', 'N4'],
  8: ['N4', 'N3'],
  9: ['N3', 'N2', 'N1'],
};

interface QuizItem {
  prompt: string;
  sub?: string;
  correct: string;
  options: string[];
  audio?: string;
}

function buildKanaQuiz(items: KanaEntry[], count = 8): QuizItem[] {
  if (items.length < 4) return [];
  const shuffled = [...items].sort(() => Math.random() - 0.5).slice(0, Math.min(count, items.length));
  return shuffled.map((item) => {
    const distractors = items
      .filter((x) => x.char !== item.char)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map((x) => x.romaji);
    const options = [item.romaji, ...distractors].sort(() => Math.random() - 0.5);
    return {
      prompt: item.char,
      sub: item.viGuide,
      correct: item.romaji,
      options,
      audio: item.char,
    };
  });
}

function buildKanjiQuiz(items: KanjiEntry[], count = 6): QuizItem[] {
  if (items.length < 4) return [];
  const shuffled = [...items].sort(() => Math.random() - 0.5).slice(0, Math.min(count, items.length));
  return shuffled.map((k) => {
    const label = `${k.hanViet} — ${k.meaningVi}`;
    const distractors = items
      .filter((x) => x.char !== k.char)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map((x) => `${x.hanViet} — ${x.meaningVi}`);
    const options = [label, ...distractors].sort(() => Math.random() - 0.5);
    return {
      prompt: k.char,
      sub: `${k.strokeCount} nét · Bộ ${k.radical}`,
      correct: label,
      options,
      audio: k.examples[0]?.reading || k.kunyomi[0]?.replace('.', '') || k.char,
    };
  });
}

export function GrammarWritingPanel({
  grade,
  gradeGrammar,
  kanaMastered,
  kanjiMastered,
  customKanji,
  onToggleKanaMastered,
  onToggleKanjiMastered,
}: GrammarWritingPanelProps) {
  const [subTab, setSubTab] = useState<PanelSubTab>('excel');
  const [kanaGroup, setKanaGroup] = useState<KanaGroup>('basic');
  const [selectedKanaChar, setSelectedKanaChar] = useState<string>('あ');
  const [kanjiScope, setKanjiScope] = useState<'grade' | 'all'>('grade');
  const [selectedKanjiChar, setSelectedKanjiChar] = useState<string>('日');

  // Interactive Quiz State (shared across Hiragana, Katakana, Kanji)
  const [quizActive, setQuizActive] = useState(false);
  const [quizItems, setQuizItems] = useState<QuizItem[]>([]);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPicked, setQuizPicked] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  const currentScript: KanaScript = subTab === 'katakana' ? 'katakana' : 'hiragana';
  const kanaList = useMemo(
    () => getKanaList(currentScript, kanaGroup),
    [currentScript, kanaGroup]
  );

  const selectedKana = useMemo(() => {
    return kanaList.find((k) => k.char === selectedKanaChar) ?? kanaList[0];
  }, [kanaList, selectedKanaChar]);

  const allKanji = useMemo(
    () => [...KANJI_LIBRARY, ...customKanji],
    [customKanji]
  );

  const visibleKanji = useMemo(() => {
    if (kanjiScope === 'all') return allKanji;
    const levels = GRADE_KANJI_MAP[grade];
    return allKanji.filter((k) => levels.includes(k.jlpt));
  }, [allKanji, grade, kanjiScope]);

  const selectedKanji = useMemo(() => {
    return visibleKanji.find((k) => k.char === selectedKanjiChar) ?? visibleKanji[0];
  }, [visibleKanji, selectedKanjiChar]);

  const resetQuiz = () => {
    setQuizActive(false);
    setQuizItems([]);
    setQuizIdx(0);
    setQuizPicked(null);
    setQuizScore(0);
    setQuizDone(false);
  };

  const handleSwitchTab = (tab: PanelSubTab) => {
    setSubTab(tab);
    resetQuiz();
    if (tab === 'hiragana') {
      setSelectedKanaChar(getKanaList('hiragana', kanaGroup)[0].char);
    } else if (tab === 'katakana') {
      setSelectedKanaChar(getKanaList('katakana', kanaGroup)[0].char);
    }
  };

  const startKanaQuiz = () => {
    const qs = buildKanaQuiz(kanaList, 8);
    if (qs.length === 0) return;
    setQuizItems(qs);
    setQuizIdx(0);
    setQuizPicked(null);
    setQuizScore(0);
    setQuizDone(false);
    setQuizActive(true);
  };

  const startKanjiQuiz = () => {
    const source = visibleKanji.length >= 4 ? visibleKanji : allKanji;
    const qs = buildKanjiQuiz(source, 6);
    if (qs.length === 0) return;
    setQuizItems(qs);
    setQuizIdx(0);
    setQuizPicked(null);
    setQuizScore(0);
    setQuizDone(false);
    setQuizActive(true);
  };

  const handlePickQuizAnswer = (opt: string) => {
    if (quizPicked !== null) return;
    setQuizPicked(opt);
    const isCorrect = opt === quizItems[quizIdx].correct;
    if (isCorrect) setQuizScore((s) => s + 1);
    window.setTimeout(() => {
      if (quizIdx + 1 >= quizItems.length) {
        setQuizDone(true);
      } else {
        setQuizIdx((i) => i + 1);
        setQuizPicked(null);
      }
    }, 650);
  };

  const masteredInCurrentKana = kanaList.filter((k) => kanaMastered.includes(k.char)).length;

  return (
    <div className="space-y-5">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[var(--surface-muted)]">
          {[
            { id: 'excel', label: `Ngữ pháp Excel Lớp ${grade} (${gradeGrammar.length})` },
            { id: 'hiragana', label: 'Hiragana (ひらがな)' },
            { id: 'katakana', label: 'Katakana (カタカナ)' },
            { id: 'kanji', label: `Kanji (漢字 · ${visibleKanji.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSwitchTab(tab.id as PanelSubTab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                subTab === tab.id
                  ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {(subTab === 'hiragana' || subTab === 'katakana' || subTab === 'kanji') && (
          <button
            type="button"
            onClick={() => {
              if (quizActive) resetQuiz();
              else if (subTab === 'kanji') startKanjiQuiz();
              else startKanaQuiz();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            {quizActive ? <PenTool className="w-3.5 h-3.5" /> : <HelpCircle className="w-3.5 h-3.5" />}
            {quizActive ? 'Quay lại bảng chữ & tập viết' : 'Kiểm tra nhận diện nhanh'}
          </button>
        )}
      </div>

      {/* EXCEL GRAMMAR (STRICTLY BY GRADE) */}
      {subTab === 'excel' && (
        gradeGrammar.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 p-10 text-center space-y-2">
            <Library className="w-8 h-8 text-[var(--text-secondary)] mx-auto opacity-70" />
            <h4 className="font-bold text-base text-[var(--text-primary)]">
              Chưa đẩy lên ngữ pháp Excel cho Lớp {grade}
            </h4>
            <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
              Quản trị viên trường THCS Bình Thắng chưa tải file ngữ pháp Excel nào cho Lớp {grade}. Bạn vẫn có thể học đầy đủ bảng chữ cái Hiragana, Katakana, Kanji và luyện viết ở các mục bên cạnh.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {gradeGrammar.map((section) => (
              <article
                key={section.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/35 overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--surface-muted)]/70">
                  <h4 className="font-bold text-sm text-[var(--text-primary)]">{section.title}</h4>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {section.category || section.sheetName}
                  </p>
                </div>
                {section.rows.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      {section.headers.length > 0 && (
                        <thead>
                          <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface)]/70 text-[var(--text-secondary)]">
                            {section.headers.map((h, i) => (
                              <th key={i} className="px-3.5 py-2.5 font-semibold whitespace-nowrap">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                      )}
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {section.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-[var(--surface)]/60">
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className="px-3.5 py-2.5 font-jp text-[var(--text-primary)] whitespace-pre-wrap"
                              >
                                {cell || '—'}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {section.notes.length > 0 && (
                  <ul className="px-4 py-3 space-y-1 text-xs text-[var(--text-secondary)] border-t border-[var(--border-subtle)] list-disc list-inside">
                    {section.notes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                )}
              </article>
            ))}
          </div>
        )
      )}

      {/* QUIZ VIEW (SHARED FOR HIRAGANA, KATAKANA, KANJI) */}
      {subTab !== 'excel' && quizActive && (
        <div className="max-w-xl mx-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 space-y-5">
          {quizDone ? (
            <div className="text-center space-y-4 py-4">
              <div className="font-display text-4xl font-bold text-[var(--accent)] tabular-nums">
                {quizScore} / {quizItems.length}
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                Độ chính xác: <strong className="text-[var(--text-primary)]">{Math.round((quizScore / Math.max(1, quizItems.length)) * 100)}%</strong>
              </p>
              <div className="flex justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => (subTab === 'kanji' ? startKanjiQuiz() : startKanaQuiz())}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-text)] text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Làm đề mới
                </button>
                <button
                  type="button"
                  onClick={resetQuiz}
                  className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                >
                  Quay lại tập viết
                </button>
              </div>
            </div>
          ) : (
            (() => {
              const q = quizItems[quizIdx];
              return (
                <>
                  <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] tabular-nums">
                    <span>Câu {quizIdx + 1} / {quizItems.length}</span>
                    <span>Đúng: {quizScore}</span>
                  </div>
                  <div className="text-center py-4 space-y-2">
                    <div className="font-jp text-7xl font-bold text-[var(--text-primary)]">
                      {q.prompt}
                    </div>
                    {q.audio && (
                      <button
                        type="button"
                        onClick={() => speakJapanese(q.audio!)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        Nghe phát âm
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {q.options.map((opt) => {
                      let cls = 'border-[var(--border-subtle)] bg-[var(--surface-muted)]/50 text-[var(--text-primary)] hover:border-[var(--accent)]';
                      if (quizPicked !== null) {
                        if (opt === q.correct) cls = 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold';
                        else if (opt === quizPicked) cls = 'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300';
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={quizPicked !== null}
                          onClick={() => handlePickQuizAnswer(opt)}
                          className={`px-4 py-3 rounded-xl border text-sm text-left transition-colors cursor-pointer ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </>
              );
            })()
          )}
        </div>
      )}

      {/* HIRAGANA & KATAKANA TABLES + WRITING CANVAS */}
      {(subTab === 'hiragana' || subTab === 'katakana') && !quizActive && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'basic', label: 'Bảng cơ bản (46)' },
                  { id: 'dakuten', label: 'Biến âm (25)' },
                  { id: 'yoon', label: 'Âm ghép (33)' },
                ].map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      const next = g.id as KanaGroup;
                      setKanaGroup(next);
                      setSelectedKanaChar(getKanaList(currentScript, next)[0].char);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                      kanaGroup === g.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 text-[var(--text-secondary)]'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
              <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                Đã thuộc: <strong className="text-[var(--accent)]">{masteredInCurrentKana}/{kanaList.length}</strong>
              </span>
            </div>

            <div className="grid grid-cols-5 sm:grid-cols-6 gap-2">
              {kanaList.map((k) => {
                const isActive = selectedKana?.char === k.char;
                const isMastered = kanaMastered.includes(k.char);
                return (
                  <button
                    key={k.char}
                    type="button"
                    onClick={() => setSelectedKanaChar(k.char)}
                    className={`relative p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                      isActive
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-xs'
                        : isMastered
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 hover:border-[var(--accent)]/50'
                    }`}
                  >
                    <div className="font-jp text-2xl font-bold text-[var(--text-primary)] leading-none">
                      {k.char}
                    </div>
                    <div className="text-[11px] font-mono-num text-[var(--text-secondary)] mt-1">
                      {k.romaji}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Detail + Writing Canvas */}
          {selectedKana && (
            <div className="lg:col-span-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/35 p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] flex items-center justify-center font-jp text-4xl font-bold text-[var(--text-primary)] shrink-0">
                    {selectedKana.char}
                  </div>
                  <div>
                    <div className="font-mono-num text-lg font-bold text-[var(--accent)]">
                      {selectedKana.romaji}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] tabular-nums">
                      {selectedKana.strokes} nét viết · {selectedKana.viGuide}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => speakJapanese(selectedKana.char)}
                    title="Nghe phát âm"
                    aria-label="Nghe phát âm"
                    className="p-2 rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:text-[var(--accent)] cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleKanaMastered(selectedKana.char)}
                    title="Đánh dấu đã thuộc"
                    aria-label="Đánh dấu đã thuộc"
                    className={`p-2 rounded-xl border cursor-pointer ${
                      kanaMastered.includes(selectedKana.char)
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="text-xs bg-[var(--surface)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2.5 text-[var(--text-primary)]">
                <span className="text-[var(--text-secondary)]">Ví dụ: </span>
                <strong className="font-jp">{selectedKana.exampleWord}</strong> — {selectedKana.exampleMeaning}
              </div>

              <WritingCanvas
                character={selectedKana.char}
                strokeCount={selectedKana.strokes}
                strokeTip={selectedKana.strokeTip}
              />
            </div>
          )}
        </div>
      )}

      {/* KANJI LIBRARY + WRITING CANVAS */}
      {subTab === 'kanji' && !quizActive && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setKanjiScope('grade')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    kanjiScope === 'grade'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  Phù hợp Lớp {grade} ({GRADE_KANJI_MAP[grade].join('/')})
                </button>
                <button
                  type="button"
                  onClick={() => setKanjiScope('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    kanjiScope === 'all'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  Tất cả ({allKanji.length})
                </button>
              </div>
              <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                Đã thuộc: <strong className="text-[var(--accent)]">{visibleKanji.filter((k) => kanjiMastered.includes(k.char)).length}/{visibleKanji.length}</strong>
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {visibleKanji.map((k) => {
                const active = selectedKanji?.char === k.char;
                const mastered = kanjiMastered.includes(k.char);
                return (
                  <button
                    key={k.char}
                    type="button"
                    onClick={() => setSelectedKanjiChar(k.char)}
                    className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-xs'
                        : mastered
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 hover:border-[var(--accent)]/50'
                    }`}
                  >
                    <div className="font-jp text-3xl font-bold text-[var(--text-primary)]">
                      {k.char}
                    </div>
                    <div className="text-[11px] font-semibold text-[var(--accent)] mt-1">
                      {k.hanViet}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] truncate">
                      {k.meaningVi}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedKanji && (
            <div className="lg:col-span-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/35 p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-jp text-4xl font-bold text-[var(--text-primary)]">
                      {selectedKanji.char}
                    </span>
                    <span className="text-base font-bold text-[var(--accent)]">
                      {selectedKanji.hanViet}
                    </span>
                    <span className="text-xs text-[var(--text-secondary)]">{selectedKanji.jlpt}</span>
                  </div>
                  <p className="text-sm font-medium text-[var(--text-primary)] mt-1">
                    {selectedKanji.meaningVi} · <span className="text-[var(--text-secondary)] font-normal">{selectedKanji.meaningEn}</span>
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => speakJapanese(selectedKanji.examples[0]?.reading || selectedKanji.char)}
                    className="p-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-primary)] hover:text-[var(--accent)] cursor-pointer"
                    aria-label="Nghe phát âm"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleKanjiMastered(selectedKanji.char)}
                    className={`p-2 rounded-xl border cursor-pointer ${
                      kanjiMastered.includes(selectedKanji.char)
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-secondary)]'
                    }`}
                    aria-label="Đánh dấu đã thuộc Kanji"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-secondary)]">Onyomi (âm Hán)</div>
                  <div className="font-jp font-semibold text-[var(--text-primary)] mt-0.5">
                    {selectedKanji.onyomi.join('・') || '—'}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-secondary)]">Kunyomi (âm Nhật)</div>
                  <div className="font-jp font-semibold text-[var(--text-primary)] mt-0.5">
                    {selectedKanji.kunyomi.join('・') || '—'}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-secondary)]">Bộ thủ</div>
                  <div className="font-jp font-semibold text-[var(--text-primary)] mt-0.5">
                    {selectedKanji.radical} · {selectedKanji.radicalMeaning}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-secondary)]">Số nét</div>
                  <div className="font-semibold text-[var(--text-primary)] tabular-nums mt-0.5">
                    {selectedKanji.strokeCount} nét
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="font-semibold text-[var(--text-primary)]">Từ vựng ví dụ:</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedKanji.examples.map((ex) => (
                    <div
                      key={ex.word}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)]"
                    >
                      <div>
                        <span className="font-jp font-semibold text-[var(--text-primary)]">{ex.word}</span>
                        <span className="font-jp text-[var(--text-secondary)] ml-1.5">({ex.reading})</span>
                        <div className="text-[var(--text-secondary)]">{ex.meaning}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => speakJapanese(ex.reading)}
                        className="p-1 text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer shrink-0"
                        aria-label={`Nghe ${ex.word}`}
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <WritingCanvas
                character={selectedKanji.char}
                strokeCount={selectedKanji.strokeCount}
                strokeTip={`Viết theo quy tắc từ trên xuống dưới, từ trái sang phải (${selectedKanji.strokeCount} nét · ${selectedKanji.radicalMeaning}).`}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
