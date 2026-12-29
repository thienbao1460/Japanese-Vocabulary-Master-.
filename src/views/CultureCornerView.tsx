import { useState } from 'react';
import { Volume2 } from 'lucide-react';
import { CULTURE_TOPICS } from '../data/cultureData';
import { speakJapanese } from '../lib/tts';

export function CultureCornerView() {
  const [selectedCategory, setSelectedCategory] = useState<string>('Tất cả');
  const categories = ['Tất cả', ...Array.from(new Set(CULTURE_TOPICS.map((t) => t.category)))];

  const visible = selectedCategory === 'Tất cả'
    ? CULTURE_TOPICS
    : CULTURE_TOPICS.filter((t) => t.category === selectedCategory);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border theme-surface p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            Góc văn hóa Nhật Bản · 日本文化
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Khám phá lễ hội, ẩm thực, phép tắc ứng xử, lịch sử và đời sống thường nhật gắn liền với từ vựng tiếng Nhật hữu ích.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--surface-muted)]">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                selectedCategory === cat
                  ? 'bg-[var(--surface)] theme-accent-text shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {visible.map((topic) => (
          <article key={topic.id} className="rounded-2xl border theme-surface overflow-hidden flex flex-col">
            {topic.image ? (
              <div className="h-52 w-full bg-[var(--surface-muted)] overflow-hidden">
                <img
                  src={topic.image}
                  alt={topic.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            ) : null}
            <div className="p-6 flex-1 flex flex-col gap-4">
              <div>
                <div className="text-xs font-medium text-[var(--text-secondary)] mb-1">
                  {topic.category} · <span className="font-jp">{topic.jpTitle}</span>
                </div>
                <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                  {topic.title}
                </h3>
                <p className="text-sm text-[var(--text-secondary)] mt-2 leading-relaxed">
                  {topic.summary}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--surface-muted)] text-xs text-[var(--text-primary)] leading-relaxed">
                <strong>Góc thú vị:</strong> {topic.fact}
              </div>

              <div className="space-y-2 mt-auto pt-2 border-t border-[var(--border-subtle)]">
                <div className="text-xs font-semibold text-[var(--text-secondary)]">
                  Từ vựng chủ đề
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {topic.vocab.map((v) => (
                    <button
                      key={v.word}
                      type="button"
                      onClick={() => speakJapanese(v.reading || v.word)}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--canvas)] hover:bg-[var(--accent-soft)] text-left transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="font-jp text-xs font-semibold text-[var(--text-primary)] truncate">
                          {v.word} ({v.reading})
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] truncate">
                          {v.meaning}
                        </div>
                      </div>
                      <Volume2 className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
