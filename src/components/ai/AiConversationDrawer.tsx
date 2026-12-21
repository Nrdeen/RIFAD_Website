import { useState } from 'react';
import {
  Check,
  Loader2,
  MessageSquare,
  Pencil,
  Search,
  SquarePen,
  Trash2,
  X,
} from 'lucide-react';
import type { AiConversationSummary } from '../../types/marketplace';
import { formatRelativeArabicTime } from '../../lib/format';

interface AiConversationDrawerProps {
  variant: 'sidebar' | 'overlay';
  open: boolean;
  isEn: boolean;
  conversations: AiConversationSummary[];
  loading: boolean;
  activeConversationId: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelect: (id: string) => void;
  onNewConversation: () => void;
  onRename: (id: string, title: string) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
  onClose: () => void;
}

export function AiConversationDrawer({
  variant,
  open,
  isEn,
  conversations,
  loading,
  activeConversationId,
  searchQuery,
  onSearchChange,
  onSelect,
  onNewConversation,
  onRename,
  onDelete,
  onClose,
}: AiConversationDrawerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!open) return null;

  const commitRename = async (id: string) => {
    const trimmed = editingTitle.trim();
    if (!trimmed || busyId) {
      setEditingId(null);
      return;
    }
    setBusyId(id);
    try {
      await onRename(id, trimmed);
      setEditingId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    try {
      await onDelete(id);
    } finally {
      setBusyId(null);
    }
  };

  const panelContent = (
    <div className="flex h-full flex-col bg-[#FBFAF8] dark:bg-[#19120B] text-[#1A140D] dark:text-[#F5EFE4]">
      <div className="flex items-center justify-between gap-2 px-3.5 py-3 border-b border-[#E7E2DB] dark:border-[#3E2E1E]">
        <span className="font-display text-xs font-extrabold text-[#1A140D] dark:text-[#F5EFE4]">
          {isEn ? 'Conversations' : 'سجل المحادثات'}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onNewConversation}
            title={isEn ? 'New conversation' : 'محادثة جديدة'}
            aria-label={isEn ? 'New conversation' : 'محادثة جديدة'}
            className="w-7 h-7 rounded-lg text-[#7A582B] dark:text-[#E6C891] hover:bg-[#F3ECE0] dark:hover:bg-[#2C2015] flex items-center justify-center cursor-pointer"
          >
            <SquarePen size={14} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close history' : 'إغلاق السجل'}
            className="w-7 h-7 rounded-lg text-[#5C5348] dark:text-[#CBBCA4] hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="p-2.5 border-b border-[#E7E2DB]/70 dark:border-[#3E2E1E]">
        <div className="relative">
          <Search
            size={13}
            className="absolute start-2.5 top-1/2 -translate-y-1/2 text-[#8A7A63] pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={isEn ? 'Search conversations...' : 'بحث في المحادثات...'}
            className="w-full h-8 ps-8 pe-2.5 rounded-lg border border-[#E7E2DB] dark:border-[#3E2E1E] bg-white dark:bg-[#16100A] text-xs focus:outline-none focus:border-[#C79A54]"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1.5 souq-thin-scrollbar">
        {loading && conversations.length === 0 ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-[#5C5348] dark:text-[#CBBCA4]">
            <Loader2 size={16} className="animate-spin text-[#C79A54]" />
            <span>{isEn ? 'Loading...' : 'جاري التحميل...'}</span>
          </div>
        ) : conversations.length === 0 ? (
          <div className="py-10 px-3 text-center space-y-1.5">
            <MessageSquare
              size={22}
              className="mx-auto text-[#C79A54]/70"
              aria-hidden="true"
            />
            <p className="text-xs font-semibold text-[#5C5348] dark:text-[#CBBCA4]">
              {isEn ? 'No saved conversations yet.' : 'لا توجد محادثات محفوظة بعد.'}
            </p>
          </div>
        ) : (
          conversations.map((conv) => {
            const isActive = conv.id === activeConversationId;
            const isEditing = editingId === conv.id;

            return (
              <div
                key={conv.id}
                className={`group rounded-xl border p-2.5 transition-colors ${
                  isActive
                    ? 'border-[#C79A54] bg-[#FAF5EB] dark:bg-[#2C2015]'
                    : 'border-transparent hover:border-[#E7E2DB] dark:hover:border-[#3E2E1E] hover:bg-white dark:hover:bg-[#211810]'
                }`}
              >
                {isEditing ? (
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void commitRename(conv.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      autoFocus
                      className="flex-1 min-w-0 h-7 px-2 rounded-md border border-[#C79A54] bg-white dark:bg-[#16100A] text-xs focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void commitRename(conv.id)}
                      className="w-7 h-7 rounded-md bg-[#3D2E20] text-white flex items-center justify-center cursor-pointer"
                    >
                      <Check size={12} />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(conv.id);
                        if (variant === 'overlay') onClose();
                      }}
                      className="flex-1 min-w-0 text-start cursor-pointer"
                    >
                      <p className="text-xs font-bold truncate text-[#1A140D] dark:text-[#F5EFE4]">
                        {conv.title}
                      </p>
                      {conv.lastMessagePreview && (
                        <p className="text-[11px] text-[#5C5348] dark:text-[#CBBCA4] truncate mt-0.5">
                          {conv.lastMessagePreview}
                        </p>
                      )}
                      <p className="text-[10px] text-[#8A7A63] dark:text-[#9A8A74] mt-1 tabular-nums">
                        {formatRelativeArabicTime(conv.updatedAt)}
                      </p>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(conv.id);
                          setEditingTitle(conv.title);
                        }}
                        aria-label={isEn ? 'Rename' : 'تعديل العنوان'}
                        className="w-6 h-6 rounded-md hover:bg-black/5 dark:hover:bg-white/10 text-[#5C5348] dark:text-[#CBBCA4] flex items-center justify-center cursor-pointer"
                      >
                        <Pencil size={11} />
                      </button>
                      <button
                        type="button"
                        disabled={busyId === conv.id}
                        onClick={() => void handleDelete(conv.id)}
                        aria-label={isEn ? 'Delete' : 'حذف'}
                        className="w-6 h-6 rounded-md hover:bg-red-100 dark:hover:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center cursor-pointer disabled:opacity-40"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  if (variant === 'sidebar') {
    return (
      <aside className="w-[260px] shrink-0 border-e border-[#E7E2DB] dark:border-[#3E2E1E] h-full overflow-hidden">
        {panelContent}
      </aside>
    );
  }

  return (
    <div className="absolute inset-0 z-20 flex bg-black/30 backdrop-blur-[1px]">
      <div className="w-[280px] max-w-[85%] h-full border-e border-[#E7E2DB] dark:border-[#3E2E1E] shadow-xl">
        {panelContent}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={isEn ? 'Close history backdrop' : 'إغلاق السجل'}
        className="flex-1 cursor-pointer"
      />
    </div>
  );
}
