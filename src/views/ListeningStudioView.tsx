import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Repeat,
  Square,
  Volume2,
} from 'lucide-react';
import { LISTENING_DRILLS, ListeningDrill } from '../data/listeningData';
import { speakJapanese, stopJapaneseSpeech } from '../lib/tts';

interface ListeningStudioViewProps {
  onAwardXp: (dedupeKey: string, title: string, xp: number) => void;
}

export function ListeningStudioView({ onAwardXp }: ListeningStudioViewProps) {
  const [levelFilter, setLevelFilter] = useState<'ALL' | 'N5' | 'N4' | 'N3' | 'N2'>('ALL');
  const [speed, setSpeed] = useState(0.9);
  const [loopingId, setLoopingId] = useState<string | null>(null);
  const [showTranslation, setShowTranslation] = useState<Record<string, boolean>>({});
  const [practicedIds, setPracticedIds] = useState<string[]>([]);

  useEffect(() => {
    return () => {
      stopJapaneseSpeech();
    };
  }, []);

  useEffect(() => {
    if (!loopingId) return;
    const item = LISTENING_DRILLS.find((d) => d.id === loopingId);
    if (!item) return;
    const interval = window.setInterval(() => {
      speakJapanese(item.jp, speed);
    }, 5200);
    return () => window.clearInterval(interval);
  }, [loopingId, speed]);

  const filtered = LISTENING_DRILLS.filter(
    (d) => levelFilter === 'ALL' || d.level === levelFilter
  );

  const handlePlay = (drill: ListeningDrill) => {
    speakJapanese(drill.jp, speed);
    if (!practicedIds.includes(drill.id)) {
      setPracticedIds((prev) => [...prev, drill.id]);
      onAwardXp(
        `listen_${drill.id}_${new Date().toISOString().slice(0, 10)}`,
        `Luyện nghe Shadowing: ${drill.topic}`,
        4
      );
    }
  };

  const toggleLoop = (drill: ListeningDrill) => {
    if (loopingId === drill.id) {
      setLoopingId(null);
      stopJapaneseSpeech();
    } else {
      setLoopingId(drill.id);
      handlePlay(drill);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border theme-surface p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
              Nghe & Luyện nói Shadowing
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-2xl">
              Âm thanh được tạo trực tiếp bằng công nghệ tổng hợp giọng nói của trình duyệt (Web Speech TTS), <strong>không phải bản ghi âm người bản xứ</strong>. Bạn có thể điều chỉnh tốc độ, lặp lại câu và xem gợi ý trọng âm để luyện Shadowing.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <label className="flex items-center gap-2 text-[var(--text-secondary)]">
              <span className="whitespace-nowrap">Tốc độ: <strong className="font-mono-num text-[var(--text-primary)]">{speed.toFixed(2)}×</strong></span>
              <input
                type="range"
                min={0.55}
                max={1.25}
                step={0.05}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="accent-[var(--accent)] w-28"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center p-1 rounded-xl bg-[var(--surface-muted)]">
            {(['ALL', 'N5', 'N4', 'N3', 'N2'] as const).map((lvl) => (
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
          <span className="text-xs text-[var(--text-secondary)] tabular-nums">
            Đã luyện phiên này: {practicedIds.length}/{LISTENING_DRILLS.length} câu
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filtered.map((drill) => {
          const isLooping = loopingId === drill.id;
          const showMean = showTranslation[drill.id] ?? true;
          const practiced = practicedIds.includes(drill.id);
          return (
            <div key={drill.id} className="rounded-2xl border theme-surface p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                  <span>{drill.level} · {drill.topic}</span>
                  {practiced && (
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Đã luyện
                    </span>
                  )}
                </div>

                <div className="font-jp text-lg font-bold text-[var(--text-primary)] leading-snug">
                  {drill.jp}
                </div>
                <div className="font-jp text-sm theme-accent-text">
                  {drill.hiragana}
                </div>
                <div className="font-mono-num text-xs text-[var(--text-secondary)]">
                  {drill.romaji}
                </div>

                {showMean && (
                  <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1">
                    <div className="text-sm font-medium text-[var(--text-primary)]">{drill.vi}</div>
                    <div className="text-xs text-[var(--text-secondary)]">{drill.en}</div>
                  </div>
                )}

                <div className="text-xs text-[var(--text-secondary)] bg-[var(--surface-muted)] rounded-xl p-3 space-y-1">
                  <div className="font-jp"><strong>Trọng âm tham khảo:</strong> {drill.pitchPattern}</div>
                  <div><strong>Gợi ý Shadowing:</strong> {drill.tip}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handlePlay(drill)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl theme-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Volume2 className="w-4 h-4" />
                    Phát (TTS)
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleLoop(drill)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      isLooping
                        ? 'theme-accent-soft border-[var(--accent)]'
                        : 'theme-surface text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]'
                    }`}
                  >
                    {isLooping ? <Square className="w-3.5 h-3.5" /> : <Repeat className="w-3.5 h-3.5" />}
                    {isLooping ? 'Dừng lặp' : 'Lặp lại'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowTranslation((prev) => ({ ...prev, [drill.id]: !showMean }))}
                  className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showMean ? 'Ẩn dịch nghĩa' : 'Hiện dịch nghĩa'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
