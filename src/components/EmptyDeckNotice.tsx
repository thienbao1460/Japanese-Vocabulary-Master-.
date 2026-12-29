import { FileSpreadsheet, Download, Plus, RefreshCw, Upload } from 'lucide-react';
import { downloadExcelTemplate } from '../lib/excelParser';

interface EmptyDeckNoticeProps {
  title: string;
  description: string;
  isAdmin: boolean;
  onImportClick: () => void;
  onAddManualClick?: () => void;
  onRefreshClick?: () => void;
  showTemplate?: boolean;
}

export function EmptyDeckNotice({
  title,
  description,
  isAdmin,
  onImportClick,
  onAddManualClick,
  onRefreshClick,
  showTemplate = true,
}: EmptyDeckNoticeProps) {
  return (
    <div className="rounded-2xl border border-dashed border-violet-300 dark:border-violet-500/40 bg-white/80 dark:bg-[#171A26]/80 p-8 md:p-12 text-center max-w-2xl mx-auto">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-300 flex items-center justify-center mb-5">
        <FileSpreadsheet className="w-7 h-7" />
      </div>
      <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">
        {isAdmin ? title : 'Chưa có dữ liệu từ quản trị viên'}
      </h3>
      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-7 max-w-lg mx-auto">
        {isAdmin
          ? description
          : 'Quản trị viên chưa đăng tải bộ từ vựng hoặc ngữ pháp nào lên hệ thống online. Chỉ quản trị viên mới có quyền chỉnh sửa file Excel; vui lòng quay lại sau hoặc nhấn làm mới.'}
      </p>
      {isAdmin ? (
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onImportClick}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Nhập file Excel (.xlsx)
          </button>
          {onAddManualClick && (
            <button
              type="button"
              onClick={onAddManualClick}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Thêm từ thủ công
            </button>
          )}
          {showTemplate && (
            <button
              type="button"
              onClick={downloadExcelTemplate}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-500/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Tải file mẫu Excel
            </button>
          )}
        </div>
      ) : (
        onRefreshClick && (
          <button
            type="button"
            onClick={onRefreshClick}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Tải lại dữ liệu mới nhất
          </button>
        )
      )}
    </div>
  );
}
