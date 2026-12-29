import { ReactNode, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  GraduationCap,
  Languages,
  Loader2,
  Lock,
  MessageCircle,
  PenTool,
  Send,
  Sparkles,
  Trash2,
  Unlock,
} from 'lucide-react';
import { GrammarSection, TutorMessage, TutorMode, VocabItem } from '../types';

interface AiTutorViewProps {
  vocab: VocabItem[];
  grammar: GrammarSection[];
}

const TUTOR_MODES: Array<{
  id: TutorMode;
  label: string;
  desc: string;
  icon: typeof Bot;
}> = [
  { id: 'grammar', label: 'Ngữ pháp', desc: 'Giải thích cấu trúc & lỗi thường gặp', icon: BookOpen },
  { id: 'vocabulary', label: 'Từ vựng', desc: 'Kanji, cách đọc & ngữ cảnh', icon: Sparkles },
  { id: 'translation', label: 'Dịch thuật', desc: 'Nhật – Việt – Anh tự nhiên', icon: Languages },
  { id: 'conversation', label: 'Hội thoại', desc: 'Luyện Kaiwa song ngữ', icon: MessageCircle },
  { id: 'jlpt', label: 'Thi JLPT', desc: 'Mẹo làm bài & luyện câu hỏi', icon: GraduationCap },
  { id: 'correction', label: 'Sửa bài viết', desc: 'Chữa lỗi & giải thích lý do', icon: PenTool },
];

const QUICK_PROMPTS_BY_MODE: Record<TutorMode, string[]> = {
  general: [
    'Giải thích nghĩa, Kanji và cách đọc của từ đang chọn.',
    'Tạo 3 câu hỏi trắc nghiệm ôn tập từ bài học hiện tại.',
    'So sánh cách đọc Hiragana và Romaji các từ dễ nhầm trong bài.',
    'Tóm tắt các điểm ngữ pháp chính có trong bài học của Admin.',
  ],
  grammar: [
    'Giải thích cấu trúc ngữ pháp có trong bài học kèm ví dụ.',
    'Phân biệt trợ từ は và が bằng ví dụ dễ hiểu.',
    'Tóm tắt các lỗi ngữ pháp người mới hay mắc.',
    'So sánh mẫu ように và ために kèm câu minh họa.',
  ],
  vocabulary: [
    'Giải thích nghĩa, Kanji và cách đọc của từ đang chọn.',
    'Gợi ý cách nhớ nhanh các từ dễ nhầm trong bài học.',
    'So sánh cách đọc Hiragana và Romaji các từ trong bài.',
    'Tạo 3 câu hỏi trắc nghiệm kiểm tra từ vựng đang học.',
  ],
  translation: [
    'Dịch câu sau sang tiếng Nhật lịch sự: "Hôm nay tôi học tiếng Nhật."',
    'Dịch các từ vựng trọng tâm sang tiếng Việt và tiếng Anh.',
    'Giải thích sắc thái lịch sự giữa thể です/ます và thể thường.',
    'Phân tích từng thành phần của câu: 私は学生です。',
  ],
  conversation: [
    'Hãy bắt đầu đoạn hội thoại chào hỏi ngắn ở trình độ N5.',
    'Luyện hội thoại hỏi đường đơn giản bằng tiếng Nhật.',
    'Tập giới thiệu bản thân trong lớp học tiếng Nhật.',
    'Hỏi đáp ngắn bằng các từ có trong bài học hiện tại.',
  ],
  jlpt: [
    'Tạo 3 câu hỏi trắc nghiệm JLPT N5 kèm giải thích đáp án.',
    'Cho mình mẹo phân biệt các đáp án nhiễu trong phần từ vựng.',
    'Ôn tập 3 câu trắc nghiệm chỉ từ dữ liệu bài học hiện tại.',
    'Gợi ý chiến lược phân bổ thời gian làm bài đọc hiểu JLPT.',
  ],
  correction: [
    'Kiểm tra giúp mình câu: 私は日本語が勉強します。',
    'Sửa lỗi tự nhiên hơn cho câu: 昨日、学校に行きます。',
    'Kiểm tra trợ từ và cách chia động từ trong câu mình viết.',
    'Giải thích vì sao dùng sai trợ từ に / で trong câu mẫu.',
  ],
};

const INLINE_TOKEN_RE = /(\*\*[^*\n]+?\*\*|__[^_\n]+?__|`[^`\n]+?`|\*[^*\s][^*\n]*?\*)/g;

function renderInlineMarkdown(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let matchIndex = 0;

  INLINE_TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = INLINE_TOKEN_RE.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const plain = text.slice(lastIndex, match.index).replace(/\*\*|__/g, '');
      if (plain) nodes.push(plain);
    }

    const token = match[0];
    const key = `${keyPrefix}_${matchIndex++}`;
    if ((token.startsWith('**') && token.endsWith('**')) || (token.startsWith('__') && token.endsWith('__'))) {
      nodes.push(
        <strong key={key} className="font-semibold text-slate-900 dark:text-slate-50">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="px-1.5 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-700/80 text-violet-700 dark:text-violet-200 text-[0.88em] font-mono"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    const tail = text.slice(lastIndex).replace(/\*\*|__/g, '');
    if (tail) nodes.push(tail);
  }

  return nodes;
}

function FormattedAiText({ content }: { content: string }) {
  const blocks = useMemo(() => {
    const lines = content.replace(/\r\n/g, '\n').split('\n');
    const elements: ReactNode[] = [];
    let i = 0;
    let blockKey = 0;

    while (i < lines.length) {
      const rawLine = lines[i];
      const trimmed = rawLine.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      // Horizontal divider
      if (/^([-*_])\1{2,}$/.test(trimmed)) {
        elements.push(
          <hr
            key={`hr_${blockKey++}`}
            className="my-2 border-slate-200 dark:border-slate-700"
          />
        );
        i++;
        continue;
      }

      // Headings (#, ##, ###)
      const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (headingMatch) {
        elements.push(
          <h4
            key={`h_${blockKey++}`}
            className="font-display font-bold text-sm text-slate-900 dark:text-slate-50 pt-1.5 first:pt-0"
          >
            {renderInlineMarkdown(headingMatch[2], `h_${blockKey}`)}
          </h4>
        );
        i++;
        continue;
      }

      // Unordered list (-, *, •)
      if (/^[-*•]\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
          i++;
        }
        const ulKey = blockKey++;
        elements.push(
          <ul key={`ul_${ulKey}`} className="list-disc pl-5 space-y-1">
            {items.map((item, idx) => (
              <li key={`li_${ulKey}_${idx}`} className="leading-relaxed">
                {renderInlineMarkdown(item, `ul_${ulKey}_${idx}`)}
              </li>
            ))}
          </ul>
        );
        continue;
      }

      // Ordered list (1. , 2. )
      if (/^\d+[.)]\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
          i++;
        }
        const olKey = blockKey++;
        elements.push(
          <ol key={`ol_${olKey}`} className="list-decimal pl-5 space-y-1">
            {items.map((item, idx) => (
              <li key={`oli_${olKey}_${idx}`} className="leading-relaxed">
                {renderInlineMarkdown(item, `ol_${olKey}_${idx}`)}
              </li>
            ))}
          </ol>
        );
        continue;
      }

      // Regular paragraph (combine contiguous plain lines)
      const paraLines: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim() !== '' &&
        !/^(#{1,4})\s+/.test(lines[i].trim()) &&
        !/^[-*•]\s+/.test(lines[i].trim()) &&
        !/^\d+[.)]\s+/.test(lines[i].trim()) &&
        !/^([-*_])\1{2,}$/.test(lines[i].trim())
      ) {
        paraLines.push(lines[i].trim());
        i++;
      }

      const pKey = blockKey++;
      elements.push(
        <p key={`p_${pKey}`} className="leading-relaxed">
          {paraLines.map((line, idx) => (
            <span key={`pl_${pKey}_${idx}`}>
              {renderInlineMarkdown(line, `p_${pKey}_${idx}`)}
              {idx < paraLines.length - 1 ? <br /> : null}
            </span>
          ))}
        </p>
      );
    }

    return elements;
  }, [content]);

  return <div className="space-y-2 font-jp">{blocks}</div>;
}

export function AiTutorView({ vocab, grammar }: AiTutorViewProps) {
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [input, setInput] = useState('');
  const [focusWordId, setFocusWordId] = useState<string>('');
  const [mode, setMode] = useState<TutorMode>('grammar');
  const [strictLessonOnly, setStrictLessonOnly] = useState(true);
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const hasLessonData = vocab.length > 0 || grammar.length > 0;
  const focusWord = vocab.find((v) => v.id === focusWordId) ?? null;
  const activeModeMeta = TUTOR_MODES.find((m) => m.id === mode) ?? TUTOR_MODES[0];
  const quickPrompts = QUICK_PROMPTS_BY_MODE[mode] ?? QUICK_PROMPTS_BY_MODE.general;

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || loading) return;

    const userMsg: TutorMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content,
      mode,
      createdAt: Date.now(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);

    try {
      const orderedVocab = focusWord
        ? [focusWord, ...vocab.filter((v) => v.id !== focusWord.id)]
        : vocab;

      const response = await fetch('/api/ai/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: content,
          mode,
          strictLessonOnly,
          history: messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          vocabContext: orderedVocab.slice(0, 500).map((v) => ({
            kanji: v.kanji,
            hiragana: v.hiragana,
            romaji: v.romaji,
            meaning: v.meaning,
            note: v.note,
            category: v.category,
          })),
          grammarContext: grammar.slice(0, 40).map((g) => ({
            title: g.title,
            category: g.category,
            headers: g.headers,
            rows: g.rows.slice(0, 30),
            notes: g.notes.slice(0, 8),
          })),
          focusWord: focusWord
            ? {
                kanji: focusWord.kanji,
                hiragana: focusWord.hiragana,
                romaji: focusWord.romaji,
                meaning: focusWord.meaning,
                note: focusWord.note,
              }
            : null,
        }),
      });

      const data = (await response.json()) as { reply?: string; error?: string };
      if (!response.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            role: 'assistant',
            content: data.error || 'AI Tutor gặp lỗi khi phản hồi. Vui lòng thử lại.',
            mode,
            createdAt: Date.now(),
            error: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            content: data.reply!,
            mode,
            createdAt: Date.now(),
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          content: 'Không thể kết nối tới máy chủ AI Tutor. Vui lòng kiểm tra kết nối mạng.',
          mode,
          createdAt: Date.now(),
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
      window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
    }
  };

  return (
    <div className="max-w-5xl mx-auto h-[calc(100vh-8.5rem)] min-h-[580px] flex flex-col rounded-2xl border theme-surface overflow-hidden">
      {/* Header Toolbar */}
      <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl theme-btn-primary flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-sm sm:text-base text-[var(--text-primary)] truncate">
                Sensei AI Tutor · {activeModeMeta.label}
              </h2>
              <p className="text-xs text-[var(--text-secondary)] truncate tabular-nums">
                {strictLessonOnly
                  ? `Chỉ bài học Admin (${vocab.length} từ · ${grammar.length} mục ngữ pháp)`
                  : `Chế độ mở rộng (kèm tham khảo ${vocab.length} từ · ${grammar.length} mục ngữ pháp)`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setStrictLessonOnly((prev) => !prev)}
              title="Bật để AI chỉ trả lời từ bài học do Admin tải lên; tắt để AI giảng dạy mở rộng N5–N1"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                strictLessonOnly
                  ? 'border-[var(--accent)] theme-accent-soft theme-accent-text'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]'
              }`}
            >
              {strictLessonOnly ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              {strictLessonOnly ? 'Chỉ bài học Admin' : 'Chế độ mở rộng'}
            </button>

            {vocab.length > 0 && (
              <select
                value={focusWordId}
                onChange={(e) => setFocusWordId(e.target.value)}
                className="max-w-[190px] px-2.5 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--canvas)] text-xs text-[var(--text-primary)] font-jp"
              >
                <option value="">Chọn từ trọng tâm...</option>
                {vocab.slice(0, 500).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.kanji || v.hiragana} — {v.meaning.slice(0, 22)}
                  </option>
                ))}
              </select>
            )}

            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                aria-label="Xóa hội thoại"
                className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* 6 AI Tutor Modes */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {TUTOR_MODES.map((m) => {
            const Icon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'theme-btn-primary'
                    : 'bg-[var(--surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-xl mx-auto space-y-5 py-6">
            <div className="w-12 h-12 rounded-2xl theme-accent-soft theme-accent-text flex items-center justify-center">
              <activeModeMeta.icon className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-display font-bold text-lg text-[var(--text-primary)] mb-1">
                {activeModeMeta.label} — {activeModeMeta.desc}
              </h3>
              <p className="text-sm text-[var(--text-secondary)]">
                {strictLessonOnly
                  ? hasLessonData
                    ? 'Đang bật "Chỉ bài học Admin": AI chỉ trả lời và tạo ví dụ từ đúng dữ liệu bài học do quản trị viên cung cấp.'
                    : 'Hiện chưa có bài học từ Admin. Chuyển sang "Chế độ mở rộng" ở góc trên để hỏi đáp tiếng Nhật N5–N1 ngay.'
                  : 'Đang ở Chế độ mở rộng: AI giải đáp ngữ pháp, từ vựng, dịch thuật, hội thoại Kaiwa, luyện thi JLPT và sửa bài viết.'}
              </p>
            </div>
            {(hasLessonData || !strictLessonOnly) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
                {quickPrompts.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => void sendMessage(p)}
                    className="text-left p-3 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--accent)] bg-[var(--canvas)] text-xs text-[var(--text-primary)] transition-colors cursor-pointer"
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'theme-btn-primary whitespace-pre-wrap font-jp'
                      : m.error
                      ? 'bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 whitespace-pre-wrap'
                      : 'bg-[var(--surface-muted)] text-[var(--text-primary)]'
                  }`}
                >
                  {m.role === 'assistant' && !m.error ? (
                    <FormattedAiText content={m.content} />
                  ) : (
                    m.content
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl px-4 py-3 bg-[var(--surface-muted)] text-sm text-[var(--text-secondary)] flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin theme-accent-text" />
                  Sensei đang soạn lời giải thích...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="p-4 border-t border-[var(--border-subtle)] flex items-end gap-2 bg-[var(--canvas)]"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            strictLessonOnly && !hasLessonData
              ? 'Bật "Chế độ mở rộng" hoặc chờ Admin đăng bài học...'
              : `Hỏi Sensei AI ở chế độ ${activeModeMeta.label}...`
          }
          className="flex-1 px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl theme-btn-primary disabled:opacity-50 text-sm font-semibold transition-colors shrink-0 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Gửi</span>
        </button>
      </form>
    </div>
  );
}
