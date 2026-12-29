import { useEffect, useRef, useState } from 'react';
import {
  Music,
  Pause,
  Play,
  Plus,
  Repeat,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AMBIENT_PRESETS, ambientAudio } from '../lib/ambientAudio';
import {
  deleteAudioTrack,
  listAudioTracks,
  saveAudioTrack,
  StoredAudioTrack,
} from '../lib/mediaStore';

interface MusicPlayerWidgetProps {
  open: boolean;
  onClose: () => void;
  volume: number;
  loop: boolean;
  onChangeVolume: (vol: number) => void;
  onToggleLoop: () => void;
  onPlayingChange: (playing: boolean) => void;
}

interface UnifiedTrack {
  id: string;
  name: string;
  subtitle: string;
  kind: 'builtin' | 'upload';
}

export function MusicPlayerWidget({
  open,
  onClose,
  volume,
  loop,
  onChangeVolume,
  onToggleLoop,
  onPlayingChange,
}: MusicPlayerWidgetProps) {
  const [uploadedTracks, setUploadedTracks] = useState<StoredAudioTrack[]>([]);
  const [activeId, setActiveId] = useState<string>(AMBIENT_PRESETS[0].id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allTracks: UnifiedTrack[] = [
    ...AMBIENT_PRESETS.map((p) => ({
      id: p.id,
      name: p.name,
      subtitle: p.subtitle,
      kind: 'builtin' as const,
    })),
    ...uploadedTracks.map((t) => ({
      id: t.id,
      name: t.name,
      subtitle: 'Tệp nhạc của bạn',
      kind: 'upload' as const,
    })),
  ];

  const activeTrack = allTracks.find((t) => t.id === activeId) ?? allTracks[0];

  useEffect(() => {
    void listAudioTracks().then((tracks) => setUploadedTracks(tracks));
    return () => {
      ambientAudio.stop();
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    ambientAudio.setVolume(volume);
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.loop = loop;
    }
  }, [volume, loop]);

  useEffect(() => {
    onPlayingChange(isPlaying);
  }, [isPlaying, onPlayingChange]);

  const stopAll = () => {
    ambientAudio.stop();
    if (audioRef.current) {
      audioRef.current.pause();
    }
  };

  const playTrack = (track: UnifiedTrack) => {
    stopAll();
    setActiveId(track.id);
    if (track.kind === 'builtin') {
      ambientAudio.setVolume(volume);
      ambientAudio.play(track.id);
      setIsPlaying(true);
      return;
    }

    const stored = uploadedTracks.find((t) => t.id === track.id);
    if (!stored || !audioRef.current) return;
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const url = URL.createObjectURL(stored.blob);
    objectUrlRef.current = url;
    audioRef.current.src = url;
    audioRef.current.volume = volume;
    audioRef.current.loop = loop;
    void audioRef.current
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => {
        setIsPlaying(false);
        setUploadError('Trình duyệt chặn phát tự động. Vui lòng nhấn nút Phát.');
      });
  };

  const togglePlay = () => {
    if (isPlaying) {
      stopAll();
      setIsPlaying(false);
    } else if (activeTrack) {
      playTrack(activeTrack);
    }
  };

  const stepTrack = (delta: number) => {
    if (allTracks.length === 0) return;
    const idx = allTracks.findIndex((t) => t.id === activeId);
    const nextIdx = (idx + delta + allTracks.length) % allTracks.length;
    playTrack(allTracks[nextIdx]);
  };

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadError('');
    try {
      let lastAdded: StoredAudioTrack | null = null;
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('audio/')) {
          setUploadError('Chỉ hỗ trợ tệp âm thanh (MP3, WAV, OGG, M4A).');
          continue;
        }
        lastAdded = await saveAudioTrack(file);
      }
      const next = await listAudioTracks();
      setUploadedTracks(next);
      if (lastAdded) {
        setActiveId(lastAdded.id);
      }
    } catch {
      setUploadError('Không thể lưu tệp nhạc trên trình duyệt này.');
    }
  };

  const handleDeleteTrack = async (id: string) => {
    await deleteAudioTrack(id);
    const next = await listAudioTracks();
    setUploadedTracks(next);
    if (activeId === id) {
      stopAll();
      setIsPlaying(false);
      setActiveId(AMBIENT_PRESETS[0].id);
    }
  };

  return (
    <>
      <audio
        ref={audioRef}
        onEnded={() => {
          if (!loop) {
            stepTrack(1);
          }
        }}
      />
      {open && (
        <aside
          aria-label="Trình phát nhạc nền"
          className="fixed bottom-4 right-4 z-40 w-[332px] max-w-[calc(100vw-2rem)] rounded-2xl border theme-surface shadow-2xl overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Music className="w-4 h-4 theme-accent-text shrink-0" />
              <span className="font-display font-bold text-sm text-[var(--text-primary)] truncate">
                Nhạc nền học tập
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Ẩn trình phát nhạc"
              className="p-1 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-4">
            {/* Active track */}
            <div className="p-3 rounded-xl bg-[var(--accent-soft)] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-sm text-[var(--text-primary)] truncate">
                  {activeTrack?.name}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] truncate">
                  {activeTrack?.subtitle}
                </div>
              </div>
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? 'Tạm dừng' : 'Phát nhạc'}
                className="w-9 h-9 rounded-full theme-btn-primary flex items-center justify-center shrink-0 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>
            </div>

            {/* Playback Controls */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => stepTrack(-1)}
                  aria-label="Bài trước"
                  className="p-2 rounded-lg hover:bg-[var(--surface-muted)] text-[var(--text-primary)] cursor-pointer"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => stepTrack(1)}
                  aria-label="Bài tiếp"
                  className="p-2 rounded-lg hover:bg-[var(--surface-muted)] text-[var(--text-primary)] cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onToggleLoop}
                  aria-label="Lặp lại"
                  className={`p-2 rounded-lg cursor-pointer ${
                    loop
                      ? 'theme-accent-soft theme-accent-text'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]'
                  }`}
                >
                  <Repeat className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2 flex-1 max-w-[140px]">
                <button
                  type="button"
                  onClick={() => onChangeVolume(volume > 0 ? 0 : 0.45)}
                  aria-label={volume === 0 ? 'Bật tiếng' : 'Tắt tiếng'}
                  className="text-[var(--text-secondary)] cursor-pointer"
                >
                  {volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => onChangeVolume(Number(e.target.value))}
                  aria-label="Âm lượng nhạc nền"
                  className="w-full accent-[var(--accent)] cursor-pointer"
                />
              </div>
            </div>

            {/* Track List */}
            <div className="space-y-1 max-h-44 overflow-y-auto pr-1">
              {allTracks.map((t) => {
                const active = t.id === activeId;
                return (
                  <div
                    key={t.id}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs transition-colors ${
                      active
                        ? 'bg-[var(--surface-muted)] font-semibold text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => playTrack(t)}
                      className="flex-1 text-left truncate cursor-pointer"
                    >
                      {t.name}
                    </button>
                    {t.kind === 'upload' && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteTrack(t.id)}
                        aria-label={`Xóa ${t.name}`}
                        className="p-1 text-[var(--text-secondary)] hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {uploadError && (
              <p className="text-[11px] text-rose-600 dark:text-rose-400">{uploadError}</p>
            )}

            {/* Add Music Button */}
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              multiple
              className="hidden"
              onChange={(e) => {
                void handleUploadFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--canvas)] hover:bg-[var(--surface-muted)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 theme-accent-text" />
              Thêm nhạc từ thiết bị (MP3/WAV)
            </button>

            <p className="text-[10px] text-[var(--text-secondary)] leading-snug">
              3 bản nhạc có sẵn được tổng hợp trực tiếp bằng trình duyệt. Nhạc bạn thêm lưu cục bộ trong thiết bị.
            </p>
          </div>
        </aside>
      )}
    </>
  );
}
