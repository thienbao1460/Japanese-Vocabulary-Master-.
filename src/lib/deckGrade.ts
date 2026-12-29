import { ThcsGrade, VocabDeck } from '../types';

export const THCS_GRADES: ThcsGrade[] = [6, 7, 8, 9];

const GRADE_TAG_REGEX = /^\s*\[Lớp\s*(6|7|8|9)\]\s*/i;

/**
 * Determine which THCS grade (6–9) an Excel deck belongs to.
 * Uses the `[Lớp X]` prefix encoded in `deck.description` so it syncs online
 * through Firestore `publicDecks` with zero rule changes.
 * Any deck without an explicit tag defaults to Lớp 6 (all previously uploaded Excel files).
 */
export function getDeckGrade(deck: Pick<VocabDeck, 'description'>): ThcsGrade {
  const match = (deck.description || '').match(GRADE_TAG_REGEX);
  if (match) {
    const parsed = Number(match[1]);
    if (parsed === 6 || parsed === 7 || parsed === 8 || parsed === 9) {
      return parsed;
    }
  }
  return 6;
}

/**
 * Remove the `[Lớp X]` prefix for clean display in cards/tables.
 */
export function stripDeckGrade(description: string): string {
  return (description || '').replace(GRADE_TAG_REGEX, '').trim();
}

/**
 * Encode a THCS grade prefix into `deck.description`, staying safely within
 * Firestore's 300-character limit.
 */
export function applyDeckGrade(description: string, grade: ThcsGrade): string {
  const clean = stripDeckGrade(description);
  const prefix = `[Lớp ${grade}]`;
  const combined = clean ? `${prefix} ${clean}` : prefix;
  return combined.slice(0, 300);
}
