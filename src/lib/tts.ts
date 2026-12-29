export interface SpeakResult {
  ok: boolean;
  message?: string;
}

let cachedJaVoice: SpeechSynthesisVoice | null = null;

function pickJapaneseVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return cachedJaVoice;

  const exact =
    voices.find((v) => v.lang.toLowerCase() === 'ja-jp' && /google|kyoko|otoya|haruka|ayumi|sayaka|nanami/i.test(v.name)) ||
    voices.find((v) => v.lang.toLowerCase() === 'ja-jp') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('ja'));

  if (exact) {
    cachedJaVoice = exact;
  }
  return exact ?? null;
}

export function isTtsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopJapaneseSpeech(): void {
  if (!isTtsSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech cancel errors
  }
}

export function speakJapanese(text: string, rate = 0.92): SpeakResult {
  const cleanText = text.trim();
  if (!cleanText) {
    return { ok: false, message: 'Không có văn bản tiếng Nhật để phát âm.' };
  }
  if (!isTtsSupported()) {
    return { ok: false, message: 'Trình duyệt của bạn không hỗ trợ phát âm Text-to-Speech.' };
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'ja-JP';
    utterance.rate = Math.max(0.5, Math.min(1.5, rate));
    utterance.pitch = 1.0;

    const voice = pickJapaneseVoice();
    if (voice) {
      utterance.voice = voice;
    }

    window.speechSynthesis.speak(utterance);
    return { ok: true };
  } catch {
    return { ok: false, message: 'Không thể phát âm lúc này. Vui lòng thử lại.' };
  }
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    pickJapaneseVoice();
  };
}
