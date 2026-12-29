import { useMemo, useState } from 'react';
import { BookMarked, History, Search, Shuffle, Star, Volume2 } from 'lucide-react';
import { DictionaryEntry, VocabItem } from '../types';
import { CORE_DICTIONARY } from '../data/dictionaryData';
import { KANJI_LIBRARY } from '../data/kanjiData';
import { speakJapanese } from '../lib/tts';

interface DictionaryViewProps {
  vocab: VocabItem[];
  history: string[];
  favorites: string[];
  onAddHistory: (term: string) => void;
  onToggleFavorite: (id: string) => void;
}

const KANJI_CHAR_REGEX = /[\u4e00-\u9faf]/;

export function DictionaryView({
  vocab,
  history,
  favorites,
  onAddHistory,
  onToggleFavorite,
}: DictionaryViewProps) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'all' | 'favorites'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const allEntries: DictionaryEntry[] = useMemo(() => {
    const excelEntries: DictionaryEntry[] = vocab.map((v) => ({
      id: `xl_${v.id}`,
      word: v.kanji || v.hiragana,
      reading: v.hiragana || v.kanji,
      romaji: v.romaji || '',
      meaningVi: v.meaning,
      meaningEn: v.note || '',
      partOfSpeech: v.category || 'Từ vựng lớp học',
      jlpt: 'N5',
      exampleJp: '',
      exampleVi: v.note || '',
      source: 'excel',
    }));

    const kanjiEntries: DictionaryEntry[] = KANJI_LIBRARY.map((k) => ({
      id: `kj_${k.char}`,
      word: k.char,
      reading: [...k.onyomi, ...k.kunyomi].join(' / '),
      romaji: k.hanViet,
      meaningVi: `${k.hanViet} — ${k.meaningVi}`,
      meaningEn: k.meaningEn,
      partOfSpeech: `Kanji (${k.strokeCount} nét · Bộ ${k.radical})`,
      jlpt: k.jlpt,
      exampleJp: k.sentence?.jp ?? '',
      exampleVi: k.sentence?.vi ?? '',
      related: k.examples.map((e) => e.word),
      source: 'kanji',
    }));

    return [...CORE_DICTIONARY, ...excelEntries, ...kanjiEntries];
  }, [vocab]);

  const wordOfTheDay = useMemo(() => {
    const daySeed = Math.floor(Date.now() / 86400000);
    return CORE_DICTIONARY[daySeed % CORE_DICTIONARY.length];
  }, []);

  const filtered = useMemo(() => {
    const base = tab === 'favorites' ? allEntries.filter((e) => favorites.includes(e.id)) : allEntries;
    const q = query.trim().toLowerCase();
    if (!q) return base.slice(0, 60);
    return base
      .filter((e) =>
        `${e.word} ${e.reading} ${e.romaji} ${e.meaningVi} ${e.meaningEn}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 60);
  }, [allEntries, tab, favorites, query]);

  const activeEntry =
    allEntries.find((e) => e.id === selectedId) ?? filtered[0] ?? wordOfTheDay;

  const kanjiBreakdown = useMemo(() => {
    if (!activeEntry) return [];
    const chars = Array.from(new Set(Array.from(activeEntry.word).filter((c) => KANJI_CHAR_REGEX.test(c))));
    return chars
      .map((c) => KANJI_LIBRARY.find((k) => k.char === c))
      .filter((k): k is NonNullable<typeof k> => Boolean(k));
  }, [activeEntry]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) onAddHistory(trimmed);
  };

  const handleRandomWord = () => {
    const pick = allEntries[Math.floor(Math.random() * allEntries.length)];
    if (pick) setSelectedId(pick.id);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border theme-surface p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2">
              <BookMarked className="w-6 h-6 text-[var(--accent)]" />
              <span>Từ điển Nhật – Việt – Anh</span>
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Tra cứu đồng thời trên {CORE_DICTIONARY.length} từ cốt lõi, {vocab.length} từ Excel Admin và {KANJI_LIBRARY.length} chữ Kanji.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRandomWord}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] hover:bg-[var(--accent-soft)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Từ ngẫu nhiên
          </button>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm Kanji, Hiragana, Katakana, Romaji, nghĩa Việt/Anh..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
            <button
              type="button"
              onClick={() => setTab('all')}
              className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                tab === 'all' ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs' : 'text-[var(--text-secondary)]'
              }`}
            >
              Tất cả
            </button>
            <button
              type="button"
              onClick={() => setTab('favorites')}
              className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                tab === 'favorites' ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs' : 'text-[var(--text-secondary)]'
              }`}
            >
              Đã lưu ({favorites.length})
            </button>
          </div>
        </form>

        {history.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
            <History className="w-3.5 h-3.5 shrink-0" />
            <span>Gần đây:</span>
            {history.slice(0, 6).map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setQuery(term)}
                className="underline hover:text-[var(--accent)] cursor-pointer"
              >
                {term}
              </button>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
        <section className="lg:col-span-2 rounded-2xl border theme-surface overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
            Kết quả tra cứu ({filtered.length})
          </div>
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--text-secondary)]">
              Không tìm thấy từ khớp với từ khóa.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] max-h-[540px] overflow-y-auto">
              {filtered.map((entry) => {
                const active = activeEntry?.id === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(entry.id);
                      if (query.trim()) onAddHistory(query.trim());
                    }}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                      active ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--surface-muted)]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-jp font-bold text-sm text-[var(--text-primary)]">
                        {entry.word}
                      </span>
                      <span className="text-[11px] text-[var(--text-secondary)]">
                        {entry.source === 'excel' ? 'Excel' : entry.source === 'kanji' ? 'Kanji' : entry.jlpt}
                      </span>
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                      {entry.reading} · {entry.meaningVi}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-3 rounded-2xl border theme-surface p-6 space-y-5">
          {activeEntry && (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                <div className="space-y-1">
                  <div className="text-xs text-[var(--text-secondary)]">
                    {activeEntry.source === 'excel'
                      ? 'Từ file Excel của Admin'
                      : activeEntry.source === 'kanji'
                      ? 'Mục từ Kanji'
                      : `Từ điển cốt lõi · ${activeEntry.jlpt}`}{' '}
                    · {activeEntry.partOfSpeech}
                  </div>
                  <h3 className="font-jp font-bold text-3xl sm:text-4xl text-[var(--text-primary)]">
                    {activeEntry.word}
                  </h3>
                  <div className="text-sm text-[var(--accent)] font-jp">
                    {activeEntry.reading}
                    {activeEntry.romaji ? ` · ${activeEntry.romaji}` : ''}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => speakJapanese(activeEntry.reading.split('/')[0] || activeEntry.word)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                    Phát âm
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(activeEntry.id)}
                    aria-label="Lưu từ yêu thích"
                    className={`p-2 rounded-xl border cursor-pointer ${
                      favorites.includes(activeEntry.id)
                        ? 'border-amber-400 bg-amber-500/10 text-amber-500'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${favorites.includes(activeEntry.id) ? 'fill-current' : ''}`} />
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-base font-semibold text-[var(--text-primary)]">
                  {activeEntry.meaningVi}
                </div>
                {activeEntry.meaningEn && (
                  <div className="text-sm text-[var(--text-secondary)]">{activeEntry.meaningEn}</div>
                )}
              </div>

              {activeEntry.exampleJp && (
                <div className="p-4 rounded-xl bg-[var(--surface-muted)]/60 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-jp text-sm font-medium text-[var(--text-primary)]">
                      {activeEntry.exampleJp}
                    </span>
                    <button
                      type="button"
                      onClick={() => speakJapanese(activeEntry.exampleJp)}
                      className="p-1.5 rounded-lg text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer shrink-0"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                  {activeEntry.exampleVi && (
                    <div className="text-xs text-[var(--text-secondary)]">{activeEntry.exampleVi}</div>
                  )}
                </div>
              )}

              {(activeEntry.synonyms?.length || activeEntry.antonyms?.length || activeEntry.related?.length) ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  {activeEntry.synonyms && activeEntry.synonyms.length > 0 && (
                    <div>
                      <div className="text-[var(--text-secondary)] mb-1">Đồng nghĩa</div>
                      <div className="font-jp font-semibold text-[var(--text-primary)]">
                        {activeEntry.synonyms.join(' · ')}
                      </div>
                    </div>
                  )}
                  {activeEntry.antonyms && activeEntry.antonyms.length > 0 && (
                    <div>
                      <div className="text-[var(--text-secondary)] mb-1">Trái nghĩa</div>
                      <div className="font-jp font-semibold text-[var(--text-primary)]">
                        {activeEntry.antonyms.join(' · ')}
                      </div>
                    </div>
                  )}
                  {activeEntry.related && activeEntry.related.length > 0 && (
                    <div>
                      <div className="text-[var(--text-secondary)] mb-1">Liên quan</div>
                      <div className="font-jp font-semibold text-[var(--text-primary)]">
                        {activeEntry.related.join(' · ')}
                      </div>
                    </div>
                  )}
                </div>
              ) : null}

              {kanjiBreakdown.length > 0 && (
                <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
                  <h4 className="text-xs font-semibold text-[var(--text-secondary)]">
                    Phân tích chữ Kanji
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {kanjiBreakdown.map((k) => (
                      <div key={k.char} className="p-3 rounded-xl bg-[var(--surface-muted)]/50 flex items-center gap-3">
                        <span className="font-jp text-2xl font-bold text-[var(--accent)] w-10 text-center shrink-0">
                          {k.char}
                        </span>
                        <div className="min-w-0 text-xs">
                          <div className="font-semibold text-[var(--text-primary)]">
                            {k.hanViet} · {k.meaningVi}
                          </div>
                          <div className="text-[var(--text-secondary)] truncate">
                            On: {k.onyomi.join(', ')} · {k.strokeCount} nét
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>
                  Từ hôm nay: <strong className="font-jp text-[var(--text-primary)]">{wordOfTheDay.word}</strong> ({wordOfTheDay.meaningVi})
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedId(wordOfTheDay.id)}
                  className="text-[var(--accent)] font-semibold hover:underline cursor-pointer"
                >
                  Xem
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
