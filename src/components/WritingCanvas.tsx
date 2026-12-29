import { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser, Eye, EyeOff, Undo2 } from 'lucide-react';

interface Point {
  x: number;
  y: number;
}

interface Stroke {
  points: Point[];
  color: string;
  size: number;
}

interface WritingCanvasProps {
  character: string;
  strokeCount?: number;
  strokeTip?: string;
  size?: number;
}

const BRUSH_COLORS = [
  { label: 'Đen mực', value: '#1f1a1c' },
  { label: 'Đỏ son', value: '#c8372d' },
  { label: 'Xanh chàm', value: '#274c8c' },
];

export function WritingCanvas({
  character,
  strokeCount,
  strokeTip,
  size = 260,
}: WritingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const [strokeLen, setStrokeLen] = useState(0);
  const [showTemplate, setShowTemplate] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [brushColor, setBrushColor] = useState(BRUSH_COLORS[0].value);
  const [brushSize, setBrushSize] = useState(8);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = size;
    const h = size;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Paper background (consistent warm white ink surface so dark/light both look crisp)
    ctx.fillStyle = '#fffdf9';
    ctx.fillRect(0, 0, w, h);

    // Crosshair writing guide grid
    if (showGrid) {
      ctx.save();
      ctx.strokeStyle = 'rgba(200, 55, 45, 0.22)';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.setLineDash([3, 6]);
      ctx.strokeRect(12, 12, w - 24, h - 24);
      ctx.restore();
    }

    // Faint ghost template character
    if (showTemplate && character) {
      const charLen = Array.from(character).length;
      const fontSize = charLen >= 2 ? Math.round(w * 0.44) : Math.round(w * 0.68);
      ctx.save();
      ctx.fillStyle = 'rgba(100, 116, 139, 0.2)';
      ctx.font = `600 ${fontSize}px "Noto Sans JP", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(character, w / 2, h / 2 + 4);
      ctx.restore();
    }

    // Draw all user strokes
    const allStrokes = activeStrokeRef.current
      ? [...strokesRef.current, activeStrokeRef.current]
      : strokesRef.current;

    for (const s of allStrokes) {
      if (s.points.length === 0) continue;
      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.fillStyle = s.color;
      ctx.lineWidth = s.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (s.points.length === 1) {
        ctx.beginPath();
        ctx.arc(s.points[0].x, s.points[0].y, s.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(s.points[0].x, s.points[0].y);
        for (let i = 1; i < s.points.length; i++) {
          const prev = s.points[i - 1];
          const curr = s.points[i];
          const midX = (prev.x + curr.x) / 2;
          const midY = (prev.y + curr.y) / 2;
          ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
        }
        const last = s.points[s.points.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }, [character, showGrid, showTemplate, size]);

  // Reset canvas when switching character
  useEffect(() => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setStrokeLen(0);
    redraw();
  }, [character, redraw]);

  useEffect(() => {
    redraw();
  }, [redraw]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = size / rect.width;
    const scaleY = size / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = getPoint(e);
    activeStrokeRef.current = {
      points: [p],
      color: brushColor,
      size: brushSize,
    };
    redraw();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current) return;
    e.preventDefault();
    const p = getPoint(e);
    activeStrokeRef.current.points.push(p);
    redraw();
  };

  const handlePointerUp = () => {
    if (!activeStrokeRef.current) return;
    strokesRef.current = [...strokesRef.current, activeStrokeRef.current];
    activeStrokeRef.current = null;
    setStrokeLen(strokesRef.current.length);
    redraw();
  };

  const handleUndo = () => {
    if (strokesRef.current.length === 0) return;
    strokesRef.current = strokesRef.current.slice(0, -1);
    setStrokeLen(strokesRef.current.length);
    redraw();
  };

  const handleClear = () => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setStrokeLen(0);
    redraw();
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
        <span className="font-medium text-[var(--text-primary)]">
          Bảng tập viết tay (chuột / cảm ứng)
        </span>
        <span className="tabular-nums">
          Số nét đã vẽ: <strong className="text-[var(--accent)]">{strokeLen}</strong>
          {strokeCount ? ` / chuẩn ${strokeCount} nét` : ''}
        </span>
      </div>

      <div className="flex justify-center">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ width: size, height: size, touchAction: 'none' }}
          className="max-w-full rounded-2xl border-2 border-[var(--border-subtle)] shadow-inner cursor-crosshair select-none"
          aria-label={`Bảng tập viết chữ ${character}`}
        />
      </div>

      {strokeTip && (
        <p className="text-xs text-[var(--text-secondary)] bg-[var(--surface-muted)] rounded-xl px-3 py-2 leading-relaxed">
          <strong className="text-[var(--text-primary)]">Thứ tự nét gợi ý:</strong> {strokeTip}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-1.5">
          {BRUSH_COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => setBrushColor(c.value)}
              title={c.label}
              aria-label={`Màu bút ${c.label}`}
              className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                brushColor === c.value ? 'border-[var(--accent)] scale-110' : 'border-transparent opacity-80'
              }`}
              style={{ backgroundColor: c.value }}
            />
          ))}
          <select
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            aria-label="Cỡ nét bút"
            className="ml-1 px-2 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] text-xs text-[var(--text-primary)]"
          >
            <option value={5}>Nét nhỏ</option>
            <option value={8}>Nét vừa</option>
            <option value={12}>Nét đậm</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowTemplate((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
          >
            {showTemplate ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            Chữ mẫu
          </button>
          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
              showGrid
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-secondary)]'
            }`}
          >
            Ô ly
          </button>
          <button
            type="button"
            onClick={handleUndo}
            disabled={strokeLen === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs font-medium text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Hoàn tác
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs font-medium text-rose-600 dark:text-rose-400 cursor-pointer"
          >
            <Eraser className="w-3.5 h-3.5" />
            Xóa hết
          </button>
        </div>
      </div>
    </div>
  );
}
