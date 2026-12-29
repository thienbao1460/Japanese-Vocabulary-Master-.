// Safe read-only Firebase -> Supabase migration bridge.
// Never deletes any Firebase data; merges legacy progress into the active Supabase user.
import { loadPublicCatalog, loadUserCloudData, UserCloudData } from './storage';
import {
  publishDeckSupabase,
  publishGrammarBatchSupabase,
  publishVocabBatchSupabase,
} from './supabaseStorage';
import { firebaseEnabled } from './firebase';

export async function exportLegacyFirebaseCatalogToSupabase(
  supabaseAdminUid: string
): Promise<{ decks: number; vocab: number; grammar: number }> {
  if (!firebaseEnabled) {
    throw new Error('Không tìm thấy cấu hình Firebase cũ để đọc dữ liệu.');
  }
  const catalog = await loadPublicCatalog();
  for (const deck of catalog.decks) {
    await publishDeckSupabase(supabaseAdminUid, deck);
  }
  if (catalog.vocab.length > 0) {
    await publishVocabBatchSupabase(supabaseAdminUid, catalog.vocab);
  }
  if (catalog.grammar.length > 0) {
    await publishGrammarBatchSupabase(supabaseAdminUid, catalog.grammar);
  }
  return {
    decks: catalog.decks.length,
    vocab: catalog.vocab.length,
    grammar: catalog.grammar.length,
  };
}

export async function readLegacyFirebaseUserBackup(
  legacyFirebaseUid: string
): Promise<UserCloudData | null> {
  if (!firebaseEnabled || !legacyFirebaseUid) return null;
  return loadUserCloudData(legacyFirebaseUid);
}
