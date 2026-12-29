import { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Download,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  MistakeEntry,
  PlatformLocalState,
  StudyScheduleItem,
} from '../types';
import { GRAMMAR_ACADEMY } from '../data/grammarAcademy';
import { KANJI_LIBRARY } from '../data/kanjiData';

interface NotebookViewProps {
  platformState: PlatformLocalState;
  onToggleMistakeResolved: (id: string) => void;
  onDeleteMistake: (id: string) => void;
  onClearResolvedMistakes: () => void;
  onAddSchedule: (item: Omit<StudyScheduleItem, 'id' | 'completed'>) => void;
  onToggleSchedule: (id: string) => void;
  onDeleteSchedule: (id: string) => void;
  onExportPlatformJson: () => void;
  onImportPlatformJson: (jsonText: string) => { ok: boolean; message: string };
}

export function NotebookView({
  platformState,
  onToggleMistakeResolved,
  onDeleteMistake,
  onClearResolvedMistakes,
  onAddSchedule,
  onToggleSchedule,
  onDeleteSchedule,
  onExportPlatformJson,
  onImportPlatformJson,
}: NotebookViewProps) {
  const [subTab, setSubTab] = useState<'mistakes' | 'bookmarks' | 'schedule'>('mistakes');
  const [showResolved, setShowResolved] = useState(false);
  const [importStatus, setImportStatus] = useState('');

  const [newDay, setNewDay] = useState('Thứ 2');
  const [newTime, setNewTime] = useState('20:00');
  const [newFocus, setNewFocus] = useState('');
  const [newMinutes, setNewMinutes] = useState(20);

  const visibleMistakes = platformState.mistakes.filter((m) =>
    showResolved ? true : !m.resolved
  );

  const bookmarkedGrammar = GRAMMAR_ACADEMY.filter((g) =>
    platformState.grammarBookmarks.includes(g.id)
  );
  const bookmarkedKanji = [...KANJI_LIBRARY, ...platformState.customKanji].filter((k) =>
    platformState.kanjiBookmarks.includes(k.char)
  );

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = onImportPlatformJson(String(reader.result ?? ''));
      setImportStatus(res.message);
      window.setTimeout(() => setImportStatus(''), 4000);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFocus.trim()) return;
    onAddSchedule({
      day: newDay,
      timeSlot: newTime,
      focus: newFocus.trim(),
      minutes: Math.max(5, Math.min(240, Number(newMinutes) || 20)),
    });
    setNewFocus('');
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border theme-surface p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
            Sổ tay học tập cá nhân
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5 tabular-nums">
            {platformState.mistakes.filter((m) => !m.resolved).length} lỗi cần ôn · {platformState.kanjiBookmarks.length + platformState.grammarBookmarks.length} mục đã lưu · {platformState.schedule.length} buổi học
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 rounded-xl bg-[var(--surface-muted)]">
            {[
              { id: 'mistakes', label: 'Lỗi sai' },
              { id: 'bookmarks', label: 'Đã đánh dấu' },
              { id: 'schedule', label: 'Lịch học' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id as typeof subTab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  subTab === t.id ? 'bg-[var(--surface)] theme-accent-text shadow-xs' : 'text-[var(--text-secondary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onExportPlatformJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border theme-surface text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-muted)] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Xuất JSON
          </button>
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border theme-surface text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-muted)] cursor-pointer whitespace-nowrap">
            <Upload className="w-3.5 h-3.5" />
            Nhập JSON
            <input type="file" accept=".json,application/json" onChange={handleFileImport} className="sr-only" />
          </label>
        </div>
      </section>

      {importStatus && (
        <div className="px-4 py-2.5 rounded-xl bg-[var(--accent-soft)] text-xs font-medium text-[var(--text-primary)]">
          {importStatus}
        </div>
      )}

      {subTab === 'mistakes' && (
        <section className="rounded-2xl border theme-surface p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
              Sổ tay lỗi sai ({visibleMistakes.length})
            </h3>
            <div className="flex items-center gap-3 text-xs">
              <label className="flex items-center gap-1.5 text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showResolved}
                  onChange={(e) => setShowResolved(e.target.checked)}
                />
                Hiện lỗi đã khắc phục
              </label>
              <button
                type="button"
                onClick={onClearResolvedMistakes}
                className="text-rose-600 dark:text-rose-400 font-semibold hover:underline cursor-pointer"
              >
                Dọn mục đã xong
              </button>
            </div>
          </div>

          {visibleMistakes.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] py-8 text-center">
              Không có lỗi sai nào cần ôn. Làm thêm bài kiểm tra JLPT hoặc Kanji để hệ thống tự động ghi lại các câu chưa đúng.
            </p>
          ) : (
            <div className="space-y-3">
              {visibleMistakes.map((m: MistakeEntry) => (
                <div key={m.id} className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--canvas)] space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wide">
                        {m.source} · {new Date(m.createdAt).toLocaleDateString('vi-VN')}
                      </div>
                      <div className="font-jp font-semibold text-sm text-[var(--text-primary)] mt-0.5">
                        {m.prompt}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleMistakeResolved(m.id)}
                        className={`p-1.5 rounded-lg cursor-pointer ${
                          m.resolved ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-secondary)] hover:text-emerald-600'
                        }`}
                        title={m.resolved ? 'Đánh dấu chưa xong' : 'Đánh dấu đã hiểu'}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMistake(m.id)}
                        className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-rose-600 cursor-pointer"
                        title="Xóa lỗi này"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Bạn chọn: <span className="text-rose-600 dark:text-rose-400 font-medium">{m.userAnswer}</span> · Đáp án đúng: <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{m.correctAnswer}</span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {m.explanation}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {subTab === 'bookmarks' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="rounded-2xl border theme-surface p-6 space-y-4">
            <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
              Kanji đã lưu ({bookmarkedKanji.length})
            </h3>
            {bookmarkedKanji.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)]">Chưa có chữ Kanji nào được lưu.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {bookmarkedKanji.map((k) => (
                  <div key={k.char} className="p-3 rounded-xl bg-[var(--surface-muted)]">
                    <div className="font-jp text-2xl font-bold text-[var(--text-primary)]">{k.char}</div>
                    <div className="text-xs font-semibold text-[var(--text-primary)]">{k.hanViet}</div>
                    <div className="text-[11px] text-[var(--text-secondary)] truncate">{k.meaningVi}</div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border theme-surface p-6 space-y-4">
            <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
              Ngữ pháp đã lưu ({bookmarkedGrammar.length})
            </h3>
            {bookmarkedGrammar.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)]">Chưa có mẫu ngữ pháp nào được lưu.</p>
            ) : (
              <div className="space-y-2.5">
                {bookmarkedGrammar.map((g) => (
                  <div key={g.id} className="p-3 rounded-xl bg-[var(--surface-muted)]">
                    <div className="font-jp font-semibold text-sm text-[var(--text-primary)]">
                      {g.jlpt} · {g.pattern}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">{g.titleVi}</div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {subTab === 'schedule' && (
        <section className="rounded-2xl border theme-surface p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 theme-accent-text" />
            <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
              Lịch học cá nhân hằng tuần
            </h3>
          </div>

          <form onSubmit={handleAddSlot} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <select
              value={newDay}
              onChange={(e) => setNewDay(e.target.value)}
              className="sm:col-span-2 px-3 py-2 rounded-xl border theme-surface text-sm"
            >
              {['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'].map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <input
              type="time"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              className="sm:col-span-2 px-3 py-2 rounded-xl border theme-surface text-sm tabular-nums"
            />
            <input
              type="text"
              required
              placeholder="Nội dung buổi học..."
              value={newFocus}
              onChange={(e) => setNewFocus(e.target.value)}
              className="sm:col-span-5 px-3 py-2 rounded-xl border theme-surface text-sm"
            />
            <input
              type="number"
              min={5}
              max={240}
              value={newMinutes}
              onChange={(e) => setNewMinutes(Number(e.target.value))}
              className="sm:col-span-1 px-2 py-2 rounded-xl border theme-surface text-sm text-center tabular-nums"
            />
            <button
              type="submit"
              className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl theme-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Thêm lịch
            </button>
          </form>

          <div className="divide-y divide-[var(--border-subtle)]">
            {platformState.schedule.map((slot) => (
              <div key={slot.id} className="py-3 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onToggleSchedule(slot.id)}
                  className="flex items-center gap-3 text-left min-w-0 flex-1 cursor-pointer"
                >
                  <CheckCircle2
                    className={`w-5 h-5 shrink-0 ${
                      slot.completed ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-secondary)] opacity-45'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className={`text-sm font-semibold truncate ${slot.completed ? 'line-through text-[var(--text-secondary)]' : 'text-[var(--text-primary)]'}`}>
                      {slot.day} ({slot.timeSlot}) — {slot.focus}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] tabular-nums">
                      Thời lượng dự kiến: {slot.minutes} phút
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteSchedule(slot.id)}
                  className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-rose-600 cursor-pointer"
                  aria-label="Xóa buổi học"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
