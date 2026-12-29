import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { AppTab, VocabItem } from '../types';
import { KANJI_LIBRARY } from '../data/kanjiData';
import { ARENA_PROBLEMS } from '../data/arenaProblems';

interface CommandMenuProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: AppTab) => void;
  vocab: VocabItem[];
}

const COMMAND_PAGES: Array<{ tab: AppTab; label: string; group: string }> = [
  { tab: 'dashboard', label: 'Tổng quan', group: 'Trang' },
  { tab: 'learning_map', label: 'Bản đồ học tập N5–N1', group: 'Trang' },
  { tab: 'middle_school', label: 'THCS Bình Thắng (Lớp 6–9)', group: 'Trang' },
  { tab: 'vocabulary', label: 'Từ vựng & SRS', group: 'Trang' },
  { tab: 'dictionary', label: 'Từ điển Nhật – Việt – Anh', group: 'Trang' },
  { tab: 'kanji', label: 'Kanji Master', group: 'Trang' },
  { tab: 'grammar', label: 'Ngữ pháp', group: 'Trang' },
  { tab: 'listening', label: 'Nghe & Nói', group: 'Trang' },
  { tab: 'arena', label: 'Đấu trường bài tập (LQDOJ)', group: 'Trang' },
  { tab: 'competitions', label: 'Cuộc thi & Sự kiện (IOE)', group: 'Trang' },
  { tab: 'practice', label: 'Luyện tập', group: 'Trang' },
  { tab: 'quiz', label: 'Kiểm tra', group: 'Trang' },
  { tab: 'jlpt', label: 'Thi thử JLPT', group: 'Trang' },
  { tab: 'tutor', label: 'AI Tutor', group: 'Trang' },
  { tab: 'analytics', label: 'Phân tích học tập', group: 'Trang' },
  { tab: 'shop', label: 'Cửa hàng phần thưởng', group: 'Trang' },
  { tab: 'leaderboard', label: 'Bảng xếp hạng', group: 'Trang' },
  { tab: 'culture', label: 'Văn hóa Nhật', group: 'Trang' },
  { tab: 'notebook', label: 'Sổ tay & Lịch học', group: 'Trang' },
  { tab: 'achievements', label: 'Thành tích', group: 'Trang' },
  { tab: 'profile', label: 'Cá nhân & Giao diện', group: 'Trang' },
];

export function CommandMenu({ open, onClose, onNavigate, vocab }: CommandMenuProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: Array<{ id: string; title: string; subtitle: string; tab: AppTab }> = [];

    for (const p of COMMAND_PAGES) {
      if (!q || p.label.toLowerCase().includes(q)) {
        out.push({ id: `pg_${p.tab}`, title: p.label, subtitle: 'Điều hướng trang', tab: p.tab });
      }
    }

    if (q) {
      for (const prob of ARENA_PROBLEMS) {
        if (`${prob.id} ${prob.title} ${prob.topic}`.toLowerCase().includes(q)) {
          out.push({
            id: `ar_${prob.id}`,
            title: prob.title,
            subtitle: `Đấu trường · ${prob.id} · ${prob.difficulty}`,
            tab: 'arena',
          });
        }
      }
      for (const v of vocab.slice(0, 300)) {
        if (`${v.kanji} ${v.hiragana} ${v.romaji} ${v.meaning}`.toLowerCase().includes(q)) {
          out.push({
            id: `vb_${v.id}`,
            title: `${v.kanji || v.hiragana} — ${v.meaning}`,
            subtitle: `Từ vựng Excel · ${v.hiragana || v.romaji}`,
            tab: 'dictionary',
          });
        }
        if (out.length >= 24) break;
      }
      for (const k of KANJI_LIBRARY) {
        if (`${k.char} ${k.hanViet} ${k.meaningVi}`.toLowerCase().includes(q)) {
          out.push({
            id: `kj_${k.char}`,
            title: `${k.char} · ${k.hanViet} — ${k.meaningVi}`,
            subtitle: `Kanji ${k.jlpt}`,
            tab: 'kanji',
          });
        }
        if (out.length >= 30) break;
      }
    }

    return out.slice(0, 20);
  }, [query, vocab]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] p-4 bg-slate-950/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm nhanh trang, từ vựng, Kanji, bài tập..."
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng tìm kiếm"
            className="p-1 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border-subtle)]/60">
          {results.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--text-secondary)]">
              Không tìm thấy kết quả phù hợp.
            </div>
          ) : (
            results.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  onNavigate(r.tab);
                  onClose();
                }}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[var(--accent-soft)] transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {r.title}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] truncate">{r.subtitle}</div>
                </div>
                <ArrowRight className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
