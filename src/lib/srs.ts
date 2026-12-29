import { SrsState } from '../types';

export type SrsRating = 'again' | 'hard' | 'good' | 'easy';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Lightweight SM-2 spaced repetition scheduler.
 */
export function computeNextSrs(
  vocabId: string,
  prev: SrsState | undefined,
  rating: SrsRating,
  now = Date.now()
): SrsState {
  const ease = prev?.easeFactor ?? 2.5;
  const reps = prev?.reps ?? 0;
  const lapses = prev?.lapses ?? 0;
  const prevInterval = prev?.intervalDays ?? 0;

  if (rating === 'again') {
    return {
      vocabId,
      intervalDays: 0,
      easeFactor: Math.max(1.3, Number((ease - 0.2).toFixed(2))),
      reps: 0,
      lapses: lapses + 1,
      dueAt: now + 10 * 60 * 1000, // review again in 10 minutes
      lastRatedAt: now,
    };
  }

  if (rating === 'hard') {
    const nextInterval = reps === 0 ? 1 : Math.max(1, Math.round(prevInterval * 1.2));
    return {
      vocabId,
      intervalDays: nextInterval,
      easeFactor: Math.max(1.3, Number((ease - 0.15).toFixed(2))),
      reps: reps + 1,
      lapses,
      dueAt: now + nextInterval * DAY_MS,
      lastRatedAt: now,
    };
  }

  if (rating === 'good') {
    const nextInterval =
      reps === 0 ? 1 : reps === 1 ? 6 : Math.max(2, Math.round(prevInterval * ease));
    return {
      vocabId,
      intervalDays: nextInterval,
      easeFactor: Number(ease.toFixed(2)),
      reps: reps + 1,
      lapses,
      dueAt: now + nextInterval * DAY_MS,
      lastRatedAt: now,
    };
  }

  // easy
  const nextInterval =
    reps === 0 ? 4 : reps === 1 ? 10 : Math.max(4, Math.round(prevInterval * ease * 1.3));
  return {
    vocabId,
    intervalDays: nextInterval,
    easeFactor: Math.min(3.2, Number((ease + 0.15).toFixed(2))),
    reps: reps + 1,
    lapses,
    dueAt: now + nextInterval * DAY_MS,
    lastRatedAt: now,
  };
}

export function formatIntervalLabel(days: number): string {
  if (days <= 0) return '10 phút';
  if (days === 1) return '1 ngày';
  if (days < 30) return `${days} ngày`;
  const months = Math.round(days / 30);
  return `${months} tháng`;
}
