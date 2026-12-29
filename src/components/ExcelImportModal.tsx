import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import {
  downloadExcelTemplate,
  extractGrammarFromSheet,
  extractVocabFromSheet,
  parseExcelFile,
} from '../lib/excelParser';
import { applyDeckGrade, THCS_GRADES } from '../lib/deckGrade';
import { GrammarSection, ParsedExcelSheet, ThcsGrade, VocabDeck, VocabItem } from '../types';

interface ExcelImportModalProps {
  open: boolean;
  existingDecks: VocabDeck[];
  defaultGrade?: ThcsGrade;
  onClose: () => void;
  onImport: (payload: {
    deck: VocabDeck;
    isExistingDeck: boolean;
    vocabItems: VocabItem[];
    grammarSections: GrammarSection[];
  }) => Promise<void>;
}

const MAPPING_FIELDS: Array<{
  key: keyof ParsedExcelSheet['suggestedMapping'];
  label: string;
}> = [
  { key: 'kanji', label: 'Tiếng Nhật (Kanji)' },
  { key: 'hiragana', label: 'Hiragana / Kana' },
  { key: 'romaji', label: 'Romaji' },
  { key: 'meaning', label: 'Nghĩa / Ghi chú' },
  { key: 'note', label: 'Ghi chú phụ' },
  { key: 'category', label: 'Nhóm / Chủ đề' },
];

export function ExcelImportModal({
  open,
  existingDecks,
  defaultGrade = 6,
  onClose,
  onImport,
}: ExcelImportModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');
  const [sheets, setSheets] = useState<ParsedExcelSheet[]>([]);
  const [sheetTypes, setSheetTypes] = useState<Record<string, 'vocab' | 'grammar' | 'skip'>>({});
  const [mappings, setMappings] = useState<Record<string, ParsedExcelSheet['suggestedMapping']>>({});
  const [headerRows, setHeaderRows] = useState<Record<string, number>>({});
  const [deckMode, setDeckMode] = useState<'new' | 'existing'>('new');
  const [deckTitle, setDeckTitle] = useState('');
  const [selectedGrade, setSelectedGrade] = useState<ThcsGrade>(defaultGrade);
  const [targetDeckId, setTargetDeckId] = useState(existingDecks[0]?.id ?? '');
  const [activeSheetPreview, setActiveSheetPreview] = useState<string>('');

  useEffect(() => {
    if (open) {
      setSelectedGrade(defaultGrade);
    }
  }, [open, defaultGrade]);

  const resetState = () => {
    setError('');
    setFileName('');
    setSheets([]);
    setSheetTypes({});
    setMappings({});
    setHeaderRows({});
    setDeckTitle('');
    setActiveSheetPreview('');
    setLoading(false);
    setImporting(false);
  };

  const handleClose = () => {
    if (importing) return;
    resetState();
    onClose();
  };

  const handleFile = async (file: File) => {
    setError('');
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) {
      setError('Vui lòng chọn file Excel (.xlsx, .xls) hoặc .csv hợp lệ.');
      return;
    }

    setLoading(true);
    try {
      const parsed = await parseExcelFile(file);
      if (parsed.length === 0) {
        setError('Không tìm thấy dữ liệu trong file Excel này.');
        setLoading(false);
        return;
      }

      const nextTypes: Record<string, 'vocab' | 'grammar' | 'skip'> = {};
      const nextMappings: Record<string, ParsedExcelSheet['suggestedMapping']> = {};
      const nextHeaders: Record<string, number> = {};

      parsed.forEach((s) => {
        nextTypes[s.name] = s.detectedType === 'grammar' ? 'grammar' : 'vocab';
        nextMappings[s.name] = { ...s.suggestedMapping };
        nextHeaders[s.name] = s.headerRowIndex;
      });

      setFileName(file.name);
      setSheets(parsed);
      setSheetTypes(nextTypes);
      setMappings(nextMappings);
      setHeaderRows(nextHeaders);
      setActiveSheetPreview(parsed[0].name);

      const cleanTitle = file.name
        .replace(/\.(xlsx|xls|csv)$/i, '')
        .replace(/[_-]+/g, ' ')
        .trim();
      setDeckTitle(cleanTitle || 'Bộ từ vựng mới');
      setDeckMode('new');
      if (existingDecks.length > 0 && !targetDeckId) {
        setTargetDeckId(existingDecks[0].id);
      }
    } catch (err) {
      console.error(err);
      setError('Không thể đọc file Excel. Vui lòng kiểm tra định dạng file.');
    } finally {
      setLoading(false);
    }
  };

  const previewStats = useMemo(() => {
    let vocabCount = 0;
    let grammarCount = 0;
    const tempDeckId = 'preview';
    for (const sheet of sheets) {
      const t = sheetTypes[sheet.name];
      if (t === 'vocab') {
        const list = extractVocabFromSheet(
          sheet,
          tempDeckId,
          mappings[sheet.name] ?? sheet.suggestedMapping,
          headerRows[sheet.name] ?? sheet.headerRowIndex
        );
        vocabCount += list.length;
      } else if (t === 'grammar') {
        const sections = extractGrammarFromSheet(sheet, tempDeckId);
        grammarCount += sections.length;
      }
    }
    return { vocabCount, grammarCount };
  }, [sheets, sheetTypes, mappings, headerRows]);

  const activeSheet = sheets.find((s) => s.name === activeSheetPreview) ?? sheets[0];

  const handleConfirmImport = async () => {
    if (sheets.length === 0) return;
    setError('');
    setImporting(true);
    try {
      const now = Date.now();
      const isExistingDeck = deckMode === 'existing' && existingDecks.some((d) => d.id === targetDeckId);
      const deckId = isExistingDeck
        ? targetDeckId
        : `deck_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

      const allVocab: VocabItem[] = [];
      const allGrammar: GrammarSection[] = [];

      for (const sheet of sheets) {
        const t = sheetTypes[sheet.name];
        if (t === 'vocab') {
          allVocab.push(
            ...extractVocabFromSheet(
              sheet,
              deckId,
              mappings[sheet.name] ?? sheet.suggestedMapping,
              headerRows[sheet.name] ?? sheet.headerRowIndex
            )
          );
        } else if (t === 'grammar') {
          allGrammar.push(...extractGrammarFromSheet(sheet, deckId));
        }
      }

      if (allVocab.length === 0 && allGrammar.length === 0) {
        setError('Chưa có dòng dữ liệu nào được trích xuất. Vui lòng kiểm tra lại ánh xạ cột hoặc loại sheet.');
        setImporting(false);
        return;
      }

      const existingDeckObj = existingDecks.find((d) => d.id === deckId);
      const deck: VocabDeck = existingDeckObj
        ? {
            ...existingDeckObj,
            vocabCount: existingDeckObj.vocabCount + allVocab.length,
            grammarCount: existingDeckObj.grammarCount + allGrammar.length,
            sourceFileName: fileName || existingDeckObj.sourceFileName,
            updatedAt: now,
          }
        : {
            id: deckId,
            title: deckTitle.trim() || fileName || 'Bộ từ vựng mới',
            description: applyDeckGrade(`Nhập từ file ${fileName}`, selectedGrade),
            sourceFileName: fileName,
            vocabCount: allVocab.length,
            grammarCount: allGrammar.length,
            createdAt: now,
            updatedAt: now,
          };

      await onImport({
        deck,
        isExistingDeck,
        vocabItems: allVocab,
        grammarSections: allGrammar,
      });

      resetState();
      onClose();
    } catch (err) {
      console.error(err);
      setError('Có lỗi khi lưu dữ liệu đã nhập. Vui lòng thử lại.');
    } finally {
      setImporting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#171A26] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-300 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                Nhập dữ liệu từ Excel
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Hỗ trợ .xlsx, .xls, .csv · Tự động nhận diện sheet Từ vựng và Ngữ pháp
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-sm text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {sheets.length === 0 ? (
            <div className="space-y-5">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) void handleFile(file);
                }}
                onClick={() => inputRef.current?.click()}
                className={`rounded-2xl border-2 border-dashed p-10 text-center cursor-pointer transition-colors ${
                  dragging
                    ? 'border-violet-500 bg-violet-50/70 dark:bg-violet-500/10'
                    : 'border-slate-300 dark:border-slate-700 hover:border-violet-400 dark:hover:border-violet-500/70 bg-slate-50/60 dark:bg-slate-900/40'
                }`}
              >
                <input
                  ref={inputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFile(file);
                    e.target.value = '';
                  }}
                />
                {loading ? (
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 className="w-8 h-8 text-violet-600 animate-spin" />
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Đang phân tích cấu trúc các sheet...
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="w-12 h-12 mx-auto rounded-xl bg-violet-100 dark:bg-violet-500/20 text-violet-600 dark:text-violet-300 flex items-center justify-center mb-4">
                      <Upload className="w-6 h-6" />
                    </div>
                    <p className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
                      Kéo thả file tu_vung_tieng_nhat_nhat_viet.xlsx vào đây
                    </p>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                      Hoặc nhấn để chọn file từ máy tính. Dữ liệu gốc được giữ nguyên 100%.
                    </p>
                    <span className="inline-flex items-center px-4 py-2 rounded-xl bg-violet-600 text-white text-sm font-semibold">
                      Chọn file Excel
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Cần xem cấu trúc chuẩn gồm 2 sheet Từ vựng & Ngữ pháp?
                </p>
                <button
                  type="button"
                  onClick={downloadExcelTemplate}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Tải file mẫu Excel
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* File summary & Deck target */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800">
                <div className="space-y-2">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Đích lưu bộ dữ liệu
                  </div>
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 w-fit">
                    <button
                      type="button"
                      onClick={() => setDeckMode('new')}
                      className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        deckMode === 'new'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Tạo bộ mới
                    </button>
                    {existingDecks.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setDeckMode('existing')}
                        className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          deckMode === 'existing'
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Thêm vào bộ có sẵn
                      </button>
                    )}
                  </div>
                  {deckMode === 'new' ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={deckTitle}
                        onChange={(e) => setDeckTitle(e.target.value)}
                        placeholder="Tên bộ từ vựng"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#171A26] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
                      />
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          Phân loại lớp (THCS Bình Thắng):
                        </span>
                        <div className="flex items-center gap-1">
                          {THCS_GRADES.map((g) => (
                            <button
                              key={g}
                              type="button"
                              onClick={() => setSelectedGrade(g)}
                              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                selectedGrade === g
                                  ? 'bg-violet-600 text-white'
                                  : 'bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700'
                              }`}
                            >
                              Lớp {g}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <select
                      value={targetDeckId}
                      onChange={(e) => setTargetDeckId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#171A26] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
                    >
                      {existingDecks.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.title} ({d.vocabCount} từ)
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex flex-col justify-between gap-2">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Kết quả nhận diện từ <span className="font-semibold text-slate-800 dark:text-slate-200">{fileName}</span>
                  </div>
                  <div className="flex items-center gap-6 tabular-nums">
                    <div>
                      <div className="text-2xl font-bold text-violet-600 dark:text-violet-400">
                        {previewStats.vocabCount}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">từ vựng</div>
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-sky-600 dark:text-sky-400">
                        {previewStats.grammarCount}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">mục ngữ pháp</div>
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-slate-700 dark:text-slate-300">
                        {sheets.length}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">sheet</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={resetState}
                    className="self-start text-xs font-medium text-slate-500 hover:text-violet-600 dark:hover:text-violet-400 underline cursor-pointer"
                  >
                    Chọn file khác
                  </button>
                </div>
              </div>

              {/* Sheet Tabs */}
              <div>
                <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 mb-4">
                  {sheets.map((s) => (
                    <button
                      key={s.name}
                      type="button"
                      onClick={() => setActiveSheetPreview(s.name)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        activeSheet?.name === s.name
                          ? 'bg-violet-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {s.name} · {sheetTypes[s.name] === 'vocab' ? 'Từ vựng' : sheetTypes[s.name] === 'grammar' ? 'Ngữ pháp' : 'Bỏ qua'}
                    </button>
                  ))}
                </div>

                {activeSheet && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                        <span>Loại dữ liệu của sheet:</span>
                        <select
                          value={sheetTypes[activeSheet.name] ?? 'vocab'}
                          onChange={(e) =>
                            setSheetTypes((prev) => ({
                              ...prev,
                              [activeSheet.name]: e.target.value as 'vocab' | 'grammar' | 'skip',
                            }))
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#171A26] text-xs font-semibold text-slate-900 dark:text-slate-100"
                        >
                          <option value="vocab">Từ vựng</option>
                          <option value="grammar">Ngữ pháp / Bảng chữ cái</option>
                          <option value="skip">Bỏ qua sheet này</option>
                        </select>
                      </div>

                      {sheetTypes[activeSheet.name] === 'vocab' && (
                        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                          <span>Dòng tiêu đề:</span>
                          <select
                            value={headerRows[activeSheet.name] ?? 0}
                            onChange={(e) => {
                              const idx = Number(e.target.value);
                              setHeaderRows((prev) => ({ ...prev, [activeSheet.name]: idx }));
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#171A26] text-xs text-slate-900 dark:text-slate-100"
                          >
                            {activeSheet.rawRows.slice(0, 10).map((row, idx) => (
                              <option key={idx} value={idx}>
                                Dòng {idx + 1}: {row.filter(Boolean).slice(0, 3).join(' / ') || '(trống)'}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    {sheetTypes[activeSheet.name] === 'vocab' && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {MAPPING_FIELDS.map((field) => {
                          const currentHeaderRow =
                            activeSheet.rawRows[headerRows[activeSheet.name] ?? activeSheet.headerRowIndex] ??
                            activeSheet.headers;
                          const colMap = mappings[activeSheet.name] ?? activeSheet.suggestedMapping;
                          return (
                            <label key={field.key} className="block space-y-1">
                              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                                {field.label}
                              </span>
                              <select
                                value={colMap[field.key]}
                                onChange={(e) =>
                                  setMappings((prev) => ({
                                    ...prev,
                                    [activeSheet.name]: {
                                      ...colMap,
                                      [field.key]: Number(e.target.value),
                                    },
                                  }))
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#171A26] text-xs text-slate-900 dark:text-slate-100"
                              >
                                <option value={-1}>— Không dùng —</option>
                                {currentHeaderRow.map((h, idx) => (
                                  <option key={idx} value={idx}>
                                    Cột {idx + 1}: {h || '(trống)'}
                                  </option>
                                ))}
                              </select>
                            </label>
                          );
                        })}
                      </div>
                    )}

                    {/* Raw Preview Table */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                      <div className="overflow-x-auto max-h-56">
                        <table className="w-full text-left text-xs">
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {activeSheet.rawRows.slice(0, 12).map((row, rIdx) => (
                              <tr
                                key={rIdx}
                                className={
                                  sheetTypes[activeSheet.name] === 'vocab' &&
                                  rIdx === (headerRows[activeSheet.name] ?? activeSheet.headerRowIndex)
                                    ? 'bg-violet-50 dark:bg-violet-500/15 font-semibold text-violet-900 dark:text-violet-200'
                                    : 'text-slate-700 dark:text-slate-300'
                                }
                              >
                                <td className="px-2.5 py-2 font-mono-num text-slate-400 w-10 border-r border-slate-100 dark:border-slate-800">
                                  {rIdx + 1}
                                </td>
                                {row.slice(0, 8).map((cell, cIdx) => (
                                  <td key={cIdx} className="px-3 py-2 max-w-[200px] truncate font-jp">
                                    {cell || <span className="text-slate-300 dark:text-slate-600">—</span>}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={sheets.length === 0 || importing}
            onClick={() => void handleConfirmImport()}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            {importing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Đang nhập dữ liệu...
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                Xác nhận nhập ({previewStats.vocabCount} từ · {previewStats.grammarCount} mục ngữ pháp)
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
