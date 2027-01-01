export interface SpeakResult {
  ok: boolean;
  message?: string;
}

let cachedJaVoice: SpeechSynthesisVoice | null = null;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let pendingSpeakTimer: number | null = null;
let fallbackAudioEl: HTMLAudioElement | null = null;
let speakGeneration = 0;

function sanitizeSpeechText(raw: string): string {
  let text = raw.trim().replace(/\s+/g, ' ');
  // Remove parenthetical Latin/Vietnamese glosses when Japanese characters are present outside
  if (/[\u3040-\u30ff\u4e00-\u9faf]/.test(text)) {
    text = text.replace(/\s*\([^)\u3040-\u30ff\u4e00-\u9faf]+\)\s*/g, ' ').trim();
  }
  return text;
}

function getAllVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  try {
    return window.speechSynthesis.getVoices() ?? [];
  } catch {
    return [];
  }
}

function pickJapaneseVoice(): SpeechSynthesisVoice | null {
  const voices = getAllVoices();
  if (!voices.length) return cachedJaVoice;

  const exact =
    voices.find(
      (v) =>
        v.lang.toLowerCase() === 'ja-jp' &&
        /google|kyoko|otoya|haruka|ayumi|sayaka|nanami|keita|ichiro|mizuki|takumi|siri/i.test(
          v.name
        )
    ) ||
    voices.find((v) => v.lang.toLowerCase() === 'ja-jp') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('ja'));

  cachedJaVoice = exact ?? null;
  return cachedJaVoice;
}

export function isTtsSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    (typeof Audio !== 'undefined' || 'speechSynthesis' in window)
  );
}

export function hasJapaneseVoice(): boolean {
  return Boolean(pickJapaneseVoice());
}

function getOrCreateAudioEl(): HTMLAudioElement | null {
  if (typeof document === 'undefined') return null;
  if (!fallbackAudioEl) {
    const el = document.createElement('audio');
    el.preload = 'auto';
    el.setAttribute('aria-hidden', 'true');
    el.style.display = 'none';
    // Note: HTML <audio> ignores `referrerpolicy` attribute in browsers; the global
    // <meta name="referrer" content="no-referrer" /> in index.html is what strips
    // the Referer header so Google Translate TTS returns 200 audio/mpeg on GitHub Pages.
    document.body?.appendChild(el);
    fallbackAudioEl = el;
  }
  return fallbackAudioEl;
}

function stopFallbackAudio(): void {
  if (!fallbackAudioEl) return;
  try {
    fallbackAudioEl.onended = null;
    fallbackAudioEl.onerror = null;
    fallbackAudioEl.pause();
    fallbackAudioEl.currentTime = 0;
  } catch {
    // Ignore audio stop errors
  }
}

function clearPendingTimer(): void {
  if (pendingSpeakTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(pendingSpeakTimer);
    pendingSpeakTimer = null;
  }
}

export function stopJapaneseSpeech(): void {
  speakGeneration += 1;
  clearPendingTimer();
  activeUtterance = null;
  stopFallbackAudio();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore browser speech cancel errors
    }
  }
}

function buildAudioCandidates(text: string): string[] {
  const clipped = text.slice(0, 180);
  if (!clipped) return [];
  const encoded = encodeURIComponent(clipped);
  const isGitHubPages =
    typeof window !== 'undefined' && window.location.hostname.endsWith('.github.io');

  const urls: string[] = [];
  // Same-origin Express proxy (works reliably inside AI Studio preview / Cloud Run / local dev
  // with zero Referer or CORS issues). Skip on static GitHub Pages where no backend runs.
  if (!isGitHubPages) {
    urls.push(`/api/tts?text=${encoded}`);
  }
  // Direct Google Translate TTS endpoints (require <meta name="referrer" content="no-referrer" /> in index.html)
  urls.push(
    `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=ja&q=${encoded}`,
    `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=ja&q=${encoded}`
  );
  return urls;
}

function playWebSpeechFallback(cleanText: string, rate: number, gen: number): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || gen !== speakGeneration) {
    return;
  }
  const synth = window.speechSynthesis;
  const run = () => {
    if (gen !== speakGeneration) return;
    try {
      if (synth.paused) synth.resume();
      const voice = pickJapaneseVoice();
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = voice?.lang || 'ja-JP';
      utterance.rate = Math.max(0.5, Math.min(1.5, rate));
      utterance.pitch = 1.0;
      utterance.volume = 1.0;
      if (voice) utterance.voice = voice;
      utterance.onend = () => {
        if (activeUtterance === utterance) activeUtterance = null;
      };
      utterance.onerror = () => {
        if (activeUtterance === utterance) activeUtterance = null;
      };
      activeUtterance = utterance;
      synth.speak(utterance);
    } catch {
      // ignore speech errors
    }
  };

  if (synth.speaking || synth.pending) {
    try {
      synth.cancel();
    } catch {
      // ignore
    }
    pendingSpeakTimer = window.setTimeout(() => {
      pendingSpeakTimer = null;
      run();
    }, 60);
    return;
  }
  run();
}

function playMp3Audio(cleanText: string, rate: number, gen: number): void {
  const candidates = buildAudioCandidates(cleanText);
  const audio = getOrCreateAudioEl();
  if (!audio || candidates.length === 0) {
    playWebSpeechFallback(cleanText, rate, gen);
    return;
  }

  const tryCandidate = (idx: number): void => {
    if (gen !== speakGeneration) return;
    if (idx >= candidates.length) {
      // All MP3 sources failed (e.g. offline) -> fall back to browser Web Speech TTS
      playWebSpeechFallback(cleanText, rate, gen);
      return;
    }

    try {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audio.src = candidates[idx];
      audio.load();
      audio.volume = 1.0;
      audio.playbackRate = Math.max(0.65, Math.min(1.35, rate));
      if ('preservesPitch' in audio) {
        (audio as HTMLAudioElement & { preservesPitch: boolean }).preservesPitch = true;
      }

      audio.onerror = () => {
        tryCandidate(idx + 1);
      };

      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          tryCandidate(idx + 1);
        });
      }
    } catch {
      tryCandidate(idx + 1);
    }
  };

  // Trigger first candidate synchronously inside the click gesture so iOS/Safari/Chrome play cleanly
  tryCandidate(0);
}

export function speakJapanese(text: string, rate = 0.92): SpeakResult {
  const cleanText = sanitizeSpeechText(text);
  if (!cleanText) {
    return { ok: false, message: 'Không có văn bản tiếng Nhật để phát âm.' };
  }
  if (!isTtsSupported()) {
    return { ok: false, message: 'Trình duyệt của bạn không hỗ trợ phát âm.' };
  }

  const gen = ++speakGeneration;
  clearPendingTimer();
  stopFallbackAudio();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
  }

  // Primary: real MP3 Japanese audio (/api/tts proxy or no-referrer Google TTS)
  // Consistent across Windows/Mac/Linux/Android/iOS/iframes with zero OS voice-pack dependency.
  // Automatically falls back to Web Speech API if offline or MP3 is unreachable.
  playMp3Audio(cleanText, rate, gen);
  return { ok: true };
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  getAllVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    pickJapaneseVoice();
  });
}
