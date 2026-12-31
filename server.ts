import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '2mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface ContextVocabItem {
  kanji?: string;
  hiragana?: string;
  romaji?: string;
  meaning?: string;
  note?: string;
  category?: string;
}

interface ContextGrammarItem {
  title?: string;
  category?: string;
  headers?: string[];
  rows?: string[][];
  notes?: string[];
}

function prioritizeVocab(
  vocab: ContextVocabItem[],
  query: string,
  focusWord: ContextVocabItem | null,
  maxItems = 500
): ContextVocabItem[] {
  if (vocab.length <= maxItems) {
    if (!focusWord) return vocab;
    const focusKey = `${focusWord.kanji ?? ''}|${focusWord.hiragana ?? ''}|${focusWord.meaning ?? ''}`;
    const rest = vocab.filter(
      (v) => `${v.kanji ?? ''}|${v.hiragana ?? ''}|${v.meaning ?? ''}` !== focusKey
    );
    return [focusWord, ...rest].slice(0, maxItems);
  }

  const normalized = query.toLowerCase().trim();
  const tokens = normalized
    .split(/[\s,.;:!?()\[\]{}"'“”/\\]+/)
    .filter((t) => t.length >= 1);

  const scored = vocab.map((item, idx) => {
    const haystack = [item.kanji, item.hiragana, item.romaji, item.meaning, item.note, item.category]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    let score = 0;
    if (
      focusWord &&
      item.kanji === focusWord.kanji &&
      item.hiragana === focusWord.hiragana &&
      item.meaning === focusWord.meaning
    ) {
      score += 1000;
    }
    if (normalized && haystack.includes(normalized)) {
      score += 20;
    }
    for (const t of tokens) {
      if (haystack.includes(t)) score += 3;
    }
    return { item, score, idx };
  });

  scored.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx));
  return scored.slice(0, maxItems).map((s) => s.item);
}

function formatDeckContext(
  vocab: ContextVocabItem[] = [],
  grammar: ContextGrammarItem[] = [],
  query = '',
  focusWord: ContextVocabItem | null = null
): string {
  const parts: string[] = [];

  if (vocab.length > 0) {
    const selected = prioritizeVocab(vocab, query, focusWord, 500);
    const sample = selected.map((v, i) => {
      const jp = [v.kanji, v.hiragana, v.romaji].filter(Boolean).join(' | ');
      const mean = [v.meaning, v.note].filter(Boolean).join(' — ');
      return `${i + 1}. ${jp} : ${mean}${v.category ? ` [${v.category}]` : ''}`;
    });
    parts.push(
      `=== DỮ LIỆU TỪ VỰNG BÀI HỌC DO ADMIN CUNG CẤP (${sample.length}/${vocab.length} từ) ===\n${sample.join('\n')}`
    );
  } else {
    parts.push('=== DỮ LIỆU TỪ VỰNG BÀI HỌC: Hiện chưa có từ vựng nào ===');
  }

  if (grammar.length > 0) {
    const gSample = grammar.slice(0, 40).map((g, i) => {
      const lines: string[] = [`${i + 1}. ${g.title ?? 'Ngữ pháp'} (${g.category ?? 'Chung'})`];
      if (Array.isArray(g.headers) && g.headers.length > 0) {
        lines.push(`   Cột: ${g.headers.join(' | ')}`);
      }
      if (Array.isArray(g.rows)) {
        g.rows.slice(0, 30).forEach((r) => {
          lines.push(`   - ${r.join(' | ')}`);
        });
      }
      if (Array.isArray(g.notes) && g.notes.length > 0) {
        lines.push(`   Ghi chú: ${g.notes.slice(0, 8).join(' ')}`);
      }
      return lines.join('\n');
    });
    parts.push(
      `=== DỮ LIỆU NGỮ PHÁP BÀI HỌC DO ADMIN CUNG CẤP (${gSample.length}/${grammar.length} mục) ===\n${gSample.join('\n')}`
    );
  } else {
    parts.push('=== DỮ LIỆU NGỮ PHÁP BÀI HỌC: Hiện chưa có mục ngữ pháp nào ===');
  }

  return parts.join('\n\n');
}

type TutorMode =
  | 'general'
  | 'grammar'
  | 'vocabulary'
  | 'translation'
  | 'conversation'
  | 'jlpt'
  | 'correction';

const MODE_DESCRIPTIONS: Record<TutorMode, string> = {
  general: 'Gia sư tổng hợp tiếng Nhật Nhật–Việt–Anh.',
  grammar: 'Chuyên gia Ngữ pháp: giải thích cấu trúc, cách chia, cách dùng, lỗi sai thường gặp và so sánh mẫu tương tự.',
  vocabulary: 'Giáo viên Từ vựng: phân tích Kanji, Hiragana, Romaji, nghĩa, từ liên quan và ví dụ theo ngữ cảnh.',
  translation: 'Trợ lý Dịch thuật Nhật–Việt–Anh tự nhiên, giữ đúng sắc thái lịch sự/thân mật và giải thích từ khóa.',
  conversation: 'Bạn luyện hội thoại Kaiwa: đối đáp tiếng Nhật kèm phiên âm Hiragana và bản dịch tiếng Việt ngắn gọn, sửa nhẹ nếu học viên viết chưa tự nhiên.',
  jlpt: 'Huấn luyện viên thi JLPT: phân tích mẹo làm bài, tạo câu hỏi luyện tập kèm đáp án và giải thích chi tiết tại sao chọn/loại từng phương án.',
  correction: 'Trợ lý Sửa bài viết: chỉ ra lỗi ngữ pháp/từ vựng/trợ từ/chính tả, giải thích rõ lý do sai và đưa ra bản sửa tự nhiên hơn.',
};

app.get('/api/tts', async (req, res) => {
  try {
    const rawText = typeof req.query.text === 'string' ? req.query.text : '';
    const cleanText = rawText.trim().replace(/\s+/g, ' ').slice(0, 180);
    if (!cleanText) {
      res.status(400).json({ error: 'Thiếu văn bản cần phát âm.' });
      return;
    }

    const upstreamUrls = [
      `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=ja&q=${encodeURIComponent(cleanText)}`,
      `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=ja&q=${encodeURIComponent(cleanText)}`,
    ];

    let audioBuffer: Buffer | null = null;
    for (const url of upstreamUrls) {
      try {
        const upstream = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0',
          },
          referrerPolicy: 'no-referrer',
        });
        const contentType = upstream.headers.get('content-type') || '';
        if (upstream.ok && contentType.includes('audio')) {
          const arr = await upstream.arrayBuffer();
          if (arr.byteLength > 100) {
            audioBuffer = Buffer.from(arr);
            break;
          }
        }
      } catch {
        // try next upstream endpoint
      }
    }

    if (!audioBuffer) {
      res.status(502).json({ error: 'Không thể tải âm thanh tiếng Nhật lúc này.' });
      return;
    }

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Accept-Ranges', 'bytes');
    res.send(audioBuffer);
  } catch (err) {
    console.error('TTS proxy error:', err);
    res.status(500).json({ error: 'Lỗi máy chủ phát âm.' });
  }
});

app.post('/api/ai/tutor', async (req, res) => {
  try {
    const {
      message,
      history = [],
      vocabContext = [],
      grammarContext = [],
      focusWord = null,
      mode = 'general',
      strictLessonOnly = true,
    } = req.body ?? {};

    if (!message || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Vui lòng nhập câu hỏi cho AI Tutor.' });
      return;
    }

    const safeMode: TutorMode =
      typeof mode === 'string' && mode in MODE_DESCRIPTIONS ? (mode as TutorMode) : 'general';
    const isStrict = strictLessonOnly !== false;

    const safeVocab: ContextVocabItem[] = Array.isArray(vocabContext) ? vocabContext : [];
    const safeGrammar: ContextGrammarItem[] = Array.isArray(grammarContext) ? grammarContext : [];

    // Short-circuit in strict mode when admin hasn't uploaded any lesson data to guarantee zero hallucination.
    if (isStrict && safeVocab.length === 0 && safeGrammar.length === 0) {
      res.json({
        reply:
          'Hiện tại quản trị viên chưa đăng tải bài học (từ vựng hoặc ngữ pháp) nào. Ở chế độ "Chỉ bài học Admin", Sensei AI chỉ có thể trả lời dựa trên dữ liệu bài học do Admin cung cấp. Bạn có thể tắt công tắc "Chỉ bài học Admin" để chuyển sang chế độ mở rộng.',
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Chưa tìm thấy GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.',
      });
      return;
    }

    const safeFocusWord: ContextVocabItem | null =
      focusWord && typeof focusWord === 'object' ? (focusWord as ContextVocabItem) : null;

    const deckContext = formatDeckContext(safeVocab, safeGrammar, message.trim(), safeFocusWord);

    const focusBlock = safeFocusWord
      ? `\nTỪ ĐANG ĐƯỢC HỌC VIÊN CHỌN TRỌNG TÂM:\n- Kanji: ${safeFocusWord.kanji || '(không có)'}\n- Hiragana: ${safeFocusWord.hiragana || '(không có)'}\n- Romaji: ${safeFocusWord.romaji || '(không có)'}\n- Nghĩa: ${safeFocusWord.meaning || '(không có)'}\n- Ghi chú: ${safeFocusWord.note || '(không có)'}\n`
      : '';

    const formattingRules = `QUY TẮC ĐỊNH DẠNG (RẤT QUAN TRỌNG):
- Trình bày bằng tiếng Việt tự nhiên, súc tích, dễ đọc.
- Chỉ dùng tiêu đề ngắn (### Tiêu đề), gạch đầu dòng (- nội dung), danh sách số (1. nội dung), và in đậm (**từ khóa**) vừa phải.
- Không dùng bảng Markdown (|---|), không dùng thẻ HTML, không bọc toàn bộ câu dài trong dấu **.
- Không tự bịa quy tắc ngữ pháp tiếng Nhật sai sự thật; nếu có trường hợp ngoại lệ hoặc chưa chắc chắn, hãy nêu rõ.`;

    const systemInstruction = isStrict
      ? `Bạn là Sensei AI — gia sư tiếng Nhật Nhật–Việt.
CHẾ ĐỘ HIỆN TẠI: ${MODE_DESCRIPTIONS[safeMode]}
PHẠM VI BẮT BUỘC: CHỈ BÀI HỌC ADMIN.

NGUYÊN TẮC BẮT BUỘC (KHÔNG ĐƯỢC VI PHẠM):
1. CHỈ ĐƯỢC PHÉP trả lời, giải thích, dịch hoặc ra bài tập dựa trên đúng các từ vựng (Kanji, Hiragana, Romaji, nghĩa, ghi chú) và ngữ pháp xuất hiện rõ ràng trong phần DỮ LIỆU BÀI HỌC DO ADMIN CUNG CẤP bên dưới.
2. TUYỆT ĐỐI KHÔNG cung cấp kiến thức ngoài bài học. Nếu học viên hỏi về bất kỳ từ vựng, Kanji, cách đọc, mẫu ngữ pháp, câu tiếng Nhật hoặc chủ đề nào KHÔNG có trong dữ liệu bài học do Admin cung cấp (kể cả khi xuất hiện trong lịch sử hội thoại cũ), hãy từ chối lịch sự bằng tiếng Việt:
   "Xin lỗi, nội dung này hiện chưa có trong bài học do quản trị viên cung cấp. Sensei AI đang bật chế độ Chỉ bài học Admin. Bạn có thể hỏi về các từ trong bài hoặc chuyển sang Chế độ mở rộng."
   Sau đó gợi ý ngắn gọn 2–3 từ/mục thực sự có trong bài học để học viên hỏi tiếp.
3. KHÔNG tự ý thay đổi Kanji, Hiragana, Romaji hoặc nghĩa gốc do Admin nhập.
4. Khi tạo ví dụ hoặc bài tập: CHỈ được dùng các từ vựng và ngữ pháp có trong dữ liệu bài học. Nếu bài học chưa đủ từ để ghép thành câu ví dụ hoàn chỉnh mà không dùng từ bên ngoài, KHÔNG được tự thêm từ mới bên ngoài — hãy nói rõ và phân tích trực tiếp từng từ/cách đọc/nghĩa có sẵn trong bài học hoặc tạo câu hỏi trắc nghiệm hỏi trực tiếp nghĩa, Kanji, Hiragana, Romaji của các từ trong bài học.
5. ${formattingRules}

${deckContext}${focusBlock}`
      : `Bạn là Sensei AI — gia sư tiếng Nhật thông minh Nhật–Việt–Anh dành cho học viên từ N5 đến N1.
CHẾ ĐỘ HIỆN TẠI: ${MODE_DESCRIPTIONS[safeMode]}
PHẠM VI: Chế độ mở rộng (được phép giải thích kiến thức tiếng Nhật chính xác ngoài bài học, đồng thời ưu tiên liên hệ với bài học Admin khi phù hợp).

NGUYÊN TẮC GIẢNG DẠY:
1. Giải thích chính xác, rõ ràng, phù hợp trình độ học viên (ghi kèm Kanji, cách đọc Hiragana và nghĩa tiếng Việt; thêm tiếng Anh ngắn gọn nếu hữu ích).
2. Khi học viên viết sai tiếng Nhật hoặc chọn sai đáp án, chỉ ra cụ thể lý do sai và cách sửa đúng.
3. Không bịa đặt quy tắc ngữ pháp hay cách đọc Kanji không có thật.
4. ${formattingRules}

${deckContext}${focusBlock}`;

    const safeHistory = Array.isArray(history)
      ? history
          .slice(-8)
          .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      : [];

    const conversationText =
      safeHistory.length > 0
        ? `LỊCH SỬ HỘI THOẠI GẦN ĐÂY (${isStrict ? 'chỉ tham khảo ngữ cảnh, KHÔNG tiếp tục bất kỳ từ/nội dung nào ngoài bài học' : 'giữ mạch học tập tự nhiên'}):\n${safeHistory
            .map((m) => `${m.role === 'user' ? 'Học viên' : 'Sensei AI'}: ${m.content.slice(0, 1200)}`)
            .join('\n')}\n\nCÂU HỎI MỚI CỦA HỌC VIÊN:\n${message.trim().slice(0, 2000)}`
        : message.trim().slice(0, 2000);

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: conversationText,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'AI Tutor chưa trả về nội dung. Vui lòng thử lại.' });
      return;
    }

    res.json({ reply });
  } catch (err: unknown) {
    console.error('AI Tutor error:', err);
    const msg = err instanceof Error ? err.message : 'Lỗi kết nối Gemini API.';
    res.status(500).json({ error: `Không thể gọi AI Tutor: ${msg}` });
  }
});

app.post('/api/ai/generate-exercise', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Chưa tìm thấy GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.',
      });
      return;
    }

    const { vocabContext = [], count = 3 } = req.body ?? {};
    const sample = Array.isArray(vocabContext) ? vocabContext.slice(0, 60) : [];
    if (sample.length === 0) {
      res.status(400).json({ error: 'Cần có ít nhất 1 từ vựng từ bài học do Admin cung cấp để tạo bài tập.' });
      return;
    }

    const safeCount = Math.max(1, Math.min(5, Number(count) || 3));
    const listText = sample
      .map(
        (v: ContextVocabItem, i: number) =>
          `${i + 1}. ${v.kanji || v.hiragana} (${v.hiragana} / ${v.romaji}) = ${v.meaning}`
      )
      .join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'Bạn là giáo viên tiếng Nhật tạo bài tập trắc nghiệm bằng tiếng Việt. TUYỆT ĐỐI chỉ sử dụng đúng các từ vựng, cách đọc và nghĩa có trong danh sách bài học do Admin cung cấp. Không được thêm bất kỳ từ vựng tiếng Nhật, Kanji hoặc nghĩa nào nằm ngoài danh sách.',
      input: `Hãy tạo ${safeCount} câu hỏi trắc nghiệm (chọn nghĩa đúng, chọn cách đọc Hiragana/Romaji đúng, hoặc chọn Kanji đúng) CHỈ sử dụng các từ sau đây (cả câu hỏi, các phương án nhiễu và phần giải thích đều không được thêm từ tiếng Nhật mới ngoài danh sách):\n${listText}`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              question: { type: 'string' },
              options: { type: 'array', items: { type: 'string' } },
              correctIndex: { type: 'integer' },
              explanation: { type: 'string' },
            },
            required: ['question', 'options', 'correctIndex', 'explanation'],
          },
        },
      },
    });

    const raw = interaction.output_text?.trim() || '[]';
    const exercises = JSON.parse(raw);
    res.json({ exercises });
  } catch (err: unknown) {
    console.error('AI exercise error:', err);
    const msg = err instanceof Error ? err.message : 'Lỗi kết nối Gemini API.';
    res.status(500).json({ error: `Không thể tạo bài tập AI: ${msg}` });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();
