import * as XLSX from 'xlsx';
import { GrammarSection, ParsedExcelSheet, VocabItem } from '../types';

function normalizeHeader(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cellToString(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val).replace(/\r\n/g, '\n').trim();
}

function isRowEmpty(row: string[]): boolean {
  return row.every((cell) => cell.trim() === '');
}

function trimTrailingEmptyCells(row: string[]): string[] {
  let end = row.length;
  while (end > 0 && row[end - 1].trim() === '') {
    end -= 1;
  }
  return row.slice(0, end);
}

function guessVocabColumnMapping(headers: string[]): ParsedExcelSheet['suggestedMapping'] {
  const mapping = {
    kanji: -1,
    hiragana: -1,
    romaji: -1,
    meaning: -1,
    note: -1,
    category: -1,
  };

  headers.forEach((raw, idx) => {
    const h = normalizeHeader(raw);
    if (!h) return;

    if (
      mapping.kanji === -1 &&
      (h.includes('kanji') ||
        h.includes('tieng nhat') ||
        h.includes('han tu') ||
        h.includes('tu vung') ||
        h === 'japanese' ||
        h === 'word' ||
        h === 'jp' ||
        raw.includes('漢字') ||
        raw.includes('日本語') ||
        raw.includes('単語'))
    ) {
      mapping.kanji = idx;
    } else if (
      mapping.hiragana === -1 &&
      (h.includes('hiragana') ||
        h.includes('katakana') ||
        h.includes('kana') ||
        h.includes('cach doc') ||
        h.includes('phien am nhat') ||
        raw.includes('ひらがな') ||
        raw.includes('仮名') ||
        raw.includes('読み'))
    ) {
      mapping.hiragana = idx;
    } else if (
      mapping.romaji === -1 &&
      (h.includes('romaji') ||
        h.includes('ro ma ji') ||
        h.includes('phien am') ||
        h.includes('latin') ||
        h.includes('phat am') ||
        raw.includes('ローマ字'))
    ) {
      mapping.romaji = idx;
    } else if (
      mapping.meaning === -1 &&
      (h.includes('nghia') ||
        h.includes('tieng viet') ||
        h.includes('meaning') ||
        h.includes('vietnamese') ||
        h.includes('dich') ||
        h.includes('y nghia') ||
        raw.includes('意味') ||
        raw.includes('ベトナム'))
    ) {
      mapping.meaning = idx;
    } else if (
      mapping.note === -1 &&
      (h.includes('ghi chu') ||
        h.includes('note') ||
        h.includes('vi du') ||
        h.includes('example') ||
        h.includes('giai thich') ||
        h.includes('chu thich') ||
        raw.includes('メモ') ||
        raw.includes('例'))
    ) {
      mapping.note = idx;
    } else if (
      mapping.category === -1 &&
      (h.includes('nhom') ||
        h.includes('chu de') ||
        h.includes('loai tu') ||
        h.includes('bai') ||
        h.includes('category') ||
        h.includes('topic') ||
        h.includes('lesson') ||
        h.includes('group'))
    ) {
      mapping.category = idx;
    }
  });

  // Fallback for combined "Ghi chú / Nghĩa" column
  if (mapping.meaning === -1 && mapping.note !== -1) {
    mapping.meaning = mapping.note;
    mapping.note = -1;
  }

  return mapping;
}

function findHeaderRowIndex(rows: string[][]): number {
  const limit = Math.min(rows.length, 10);
  let bestIdx = 0;
  let bestScore = -1;

  for (let i = 0; i < limit; i++) {
    const row = rows[i];
    const nonEmpty = row.filter((c) => c.trim() !== '').length;
    if (nonEmpty === 0) continue;

    const map = guessVocabColumnMapping(row);
    const matchedCols = Object.values(map).filter((v) => v >= 0).length;
    const score = matchedCols * 10 + Math.min(nonEmpty, 6);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function detectSheetType(sheetName: string, rows: string[][], headerRowIndex: number): 'vocab' | 'grammar' | 'unknown' {
  const normName = normalizeHeader(sheetName);
  if (
    normName.includes('tu vung') ||
    normName.includes('vocab') ||
    normName.includes('dictionary') ||
    normName.includes('tuvung') ||
    sheetName.includes('語彙') ||
    sheetName.includes('単語')
  ) {
    return 'vocab';
  }
  if (
    normName.includes('ngu phap') ||
    normName.includes('grammar') ||
    normName.includes('bang chu cai') ||
    normName.includes('phat am') ||
    normName.includes('kana') ||
    normName.includes('nguphap') ||
    sheetName.includes('文法')
  ) {
    return 'grammar';
  }

  const headerRow = rows[headerRowIndex] ?? [];
  const mapping = guessVocabColumnMapping(headerRow);
  const hits = [mapping.kanji, mapping.hiragana, mapping.romaji, mapping.meaning].filter((v) => v >= 0).length;
  if (hits >= 2) return 'vocab';

  return 'grammar';
}

export async function parseExcelFile(file: File): Promise<ParsedExcelSheet[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });

  const sheets: ParsedExcelSheet[] = [];

  for (const name of workbook.SheetNames) {
    const ws = workbook.Sheets[name];
    if (!ws) continue;

    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: '',
      blankrows: true,
      raw: false,
    });

    // Normalize width across rows
    let maxCols = 0;
    const rawRows: string[][] = matrix.map((r) => {
      const cells = Array.isArray(r) ? r.map(cellToString) : [];
      if (cells.length > maxCols) maxCols = cells.length;
      return cells;
    });

    const paddedRows = rawRows.map((r) => {
      const copy = [...r];
      while (copy.length < maxCols) copy.push('');
      return copy;
    });

    // Trim leading/trailing completely blank rows while preserving internal blank rows (useful for grammar blocks)
    let start = 0;
    while (start < paddedRows.length && isRowEmpty(paddedRows[start])) start += 1;
    let end = paddedRows.length;
    while (end > start && isRowEmpty(paddedRows[end - 1])) end -= 1;
    const cleanedRows = paddedRows.slice(start, end);

    if (cleanedRows.length === 0) continue;

    const headerRowIndex = findHeaderRowIndex(cleanedRows);
    const headers = (cleanedRows[headerRowIndex] ?? []).map((h, i) => h || `Cột ${i + 1}`);
    const suggestedMapping = guessVocabColumnMapping(headers);
    const detectedType = detectSheetType(name, cleanedRows, headerRowIndex);

    sheets.push({
      name,
      rawRows: cleanedRows,
      detectedType,
      headerRowIndex,
      headers,
      suggestedMapping,
    });
  }

  return sheets;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function extractVocabFromSheet(
  sheet: ParsedExcelSheet,
  deckId: string,
  mapping: ParsedExcelSheet['suggestedMapping'],
  headerRowIndex: number
): VocabItem[] {
  const now = Date.now();
  const items: VocabItem[] = [];
  let currentCategory = '';

  for (let i = headerRowIndex + 1; i < sheet.rawRows.length; i++) {
    const row = sheet.rawRows[i];
    if (isRowEmpty(row)) continue;

    const nonEmptyCells = row.filter((c) => c.trim() !== '');
    // Detect section divider row (only 1 non-empty cell and looks like a heading with no kana/romaji mapping values)
    const kanji = mapping.kanji >= 0 ? (row[mapping.kanji] ?? '').trim() : '';
    const hiragana = mapping.hiragana >= 0 ? (row[mapping.hiragana] ?? '').trim() : '';
    const romaji = mapping.romaji >= 0 ? (row[mapping.romaji] ?? '').trim() : '';
    const meaning = mapping.meaning >= 0 ? (row[mapping.meaning] ?? '').trim() : '';
    const note = mapping.note >= 0 ? (row[mapping.note] ?? '').trim() : '';
    const explicitCategory = mapping.category >= 0 ? (row[mapping.category] ?? '').trim() : '';

    if (nonEmptyCells.length === 1 && !hiragana && !romaji && !meaning && mapping.category === -1) {
      // If the single cell is in column 0, treat it as a category heading for subsequent rows
      if ((row[0] ?? '').trim() !== '') {
        currentCategory = row[0].trim();
        continue;
      }
    }

    // Preserve exact values; if a word has at least one Japanese or meaning field, keep it!
    const hasCoreData = Boolean(kanji || hiragana || romaji || meaning);
    if (!hasCoreData) continue;

    // Avoid duplicating header rows accidentally repeated in middle of spreadsheet
    const normKanji = normalizeHeader(kanji);
    const normHira = normalizeHeader(hiragana);
    const normRomaji = normalizeHeader(romaji);
    if (
      (normKanji === 'kanji' || normKanji === 'tieng nhat') &&
      (normHira === 'hiragana' || normRomaji === 'romaji')
    ) {
      continue;
    }

    // If user put STT/index column as Kanji, still preserve row honestly based on mapping
    items.push({
      id: makeId('v'),
      deckId,
      kanji,
      hiragana,
      romaji,
      meaning,
      note,
      category: explicitCategory || currentCategory || sheet.name,
      rawIndex: i + 1,
      isMastered: false,
      isFavorite: false,
      reviewCount: 0,
      correctCount: 0,
      wrongCount: 0,
      lastReviewedAt: null,
      createdAt: now + items.length,
      updatedAt: now + items.length,
    });
  }

  return items;
}

function classifyGrammarCategory(title: string, sheetName: string): string {
  const norm = normalizeHeader(`${title} ${sheetName}`);
  if (
    norm.includes('hiragana') ||
    norm.includes('katakana') ||
    norm.includes('bang chu') ||
    norm.includes('50 am') ||
    norm.includes('kana')
  ) {
    return 'Bảng chữ cái';
  }
  if (
    norm.includes('phat am') ||
    norm.includes('truong am') ||
    norm.includes('am ngat') ||
    norm.includes('am ghep') ||
    norm.includes('am duc') ||
    norm.includes('bien am') ||
    norm.includes('sokuon') ||
    norm.includes('yoon') ||
    norm.includes('dakuten')
  ) {
    return 'Quy tắc phát âm';
  }
  if (norm.includes('vi du') || norm.includes('mau cau') || norm.includes('example')) {
    return 'Ví dụ & Mẫu câu';
  }
  return 'Ngữ pháp';
}

export function extractGrammarFromSheet(sheet: ParsedExcelSheet, deckId: string): GrammarSection[] {
  const now = Date.now();
  const sections: GrammarSection[] = [];

  // Split sheet into contiguous non-empty row blocks separated by blank rows
  const blocks: { startRow: number; rows: string[][] }[] = [];
  let currentBlock: string[][] = [];
  let blockStart = 0;

  for (let i = 0; i < sheet.rawRows.length; i++) {
    const row = sheet.rawRows[i];
    if (isRowEmpty(row)) {
      if (currentBlock.length > 0) {
        blocks.push({ startRow: blockStart, rows: currentBlock });
        currentBlock = [];
      }
    } else {
      if (currentBlock.length === 0) {
        blockStart = i + 1;
      }
      currentBlock.push(trimTrailingEmptyCells(row));
    }
  }
  if (currentBlock.length > 0) {
    blocks.push({ startRow: blockStart, rows: currentBlock });
  }

  let sectionIdx = 0;
  for (let b = 0; b < blocks.length; b++) {
    const block = blocks[b];
    if (block.rows.length === 0) continue;

    // Further split inside a block if there is a single-cell heading row separating tables
    const subGroups: string[][][] = [];
    let currentGroup: string[][] = [];

    for (let r = 0; r < block.rows.length; r++) {
      const row = block.rows[r];
      const nonEmpty = row.filter((c) => c.trim() !== '');
      const isSingleHeading =
        nonEmpty.length === 1 &&
        row.length <= 2 &&
        currentGroup.length >= 2;

      if (isSingleHeading) {
        subGroups.push(currentGroup);
        currentGroup = [row];
      } else {
        currentGroup.push(row);
      }
    }
    if (currentGroup.length > 0) {
      subGroups.push(currentGroup);
    }

    for (const group of subGroups) {
      let title = '';
      let dataRows = group;
      const notes: string[] = [];

      // If first row has only 1 non-empty cell and there are more rows, use it as the section title
      const firstNonEmpty = group[0].filter((c) => c.trim() !== '');
      if (firstNonEmpty.length === 1 && group.length > 1) {
        title = firstNonEmpty[0];
        dataRows = group.slice(1);
      } else if (group.length === 1 && firstNonEmpty.length === 1) {
        // Standalone note or heading row — attach as a note section
        title = firstNonEmpty[0].length > 60 ? `${sheet.name} (Mục ${sectionIdx + 1})` : firstNonEmpty[0];
        notes.push(firstNonEmpty[0]);
        dataRows = [];
      } else {
        title = `${sheet.name} — Phần ${sectionIdx + 1}`;
      }

      // Check if remaining dataRows contain single-cell note lines at bottom
      while (dataRows.length > 1) {
        const lastRow = dataRows[dataRows.length - 1];
        const lastNonEmpty = lastRow.filter((c) => c.trim() !== '');
        if (lastNonEmpty.length === 1 && lastNonEmpty[0].length > 24) {
          notes.unshift(lastNonEmpty[0]);
          dataRows = dataRows.slice(0, -1);
        } else {
          break;
        }
      }

      const maxWidth = dataRows.reduce((m, r) => Math.max(m, r.length), 0);
      let headers: string[] = [];
      let rows: string[][] = [];

      if (dataRows.length >= 2 && maxWidth >= 2) {
        headers = Array.from({ length: maxWidth }, (_, idx) => dataRows[0][idx] ?? '');
        rows = dataRows.slice(1).map((r) => Array.from({ length: maxWidth }, (_, idx) => r[idx] ?? ''));
      } else if (dataRows.length >= 1 && maxWidth >= 1) {
        headers = Array.from({ length: maxWidth }, (_, idx) => (maxWidth === 1 ? 'Nội dung' : `Cột ${idx + 1}`));
        rows = dataRows.map((r) => Array.from({ length: maxWidth }, (_, idx) => r[idx] ?? ''));
      }

      sectionIdx += 1;
      sections.push({
        id: makeId('g'),
        deckId,
        sheetName: sheet.name,
        title: title || `${sheet.name} — Phần ${sectionIdx}`,
        category: classifyGrammarCategory(title, sheet.name),
        headers,
        rows,
        notes,
        rawIndex: block.startRow + sectionIdx,
        createdAt: now + sectionIdx,
      });
    }
  }

  return sections;
}

export function downloadExcelTemplate(): void {
  const wb = XLSX.utils.book_new();

  const vocabHeaders = [
    ['Tiếng Nhật (Kanji)', 'Hiragana', 'Romaji', 'Ghi chú / Nghĩa', 'Nhóm từ'],
  ];
  const wsVocab = XLSX.utils.aoa_to_sheet(vocabHeaders);
  wsVocab['!cols'] = [
    { wch: 24 },
    { wch: 24 },
    { wch: 22 },
    { wch: 36 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsVocab, 'Từ vựng');

  const grammarHeaders = [
    ['Chủ đề / Quy tắc', 'Ví dụ tiếng Nhật', 'Cách đọc / Romaji', 'Giải thích'],
  ];
  const wsGrammar = XLSX.utils.aoa_to_sheet(grammarHeaders);
  wsGrammar['!cols'] = [
    { wch: 28 },
    { wch: 24 },
    { wch: 24 },
    { wch: 40 },
  ];
  XLSX.utils.book_append_sheet(wb, wsGrammar, 'Ngữ pháp');

  XLSX.writeFile(wb, 'mau_tu_vung_tieng_nhat_nhat_viet.xlsx');
}
