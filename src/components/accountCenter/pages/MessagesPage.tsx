import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  MessageSquare,
  Paperclip,
  Send,
} from 'lucide-react';
import { formatSar } from '../catalog/format';
import type { Conversation, Language, LivestockListing } from '../types/account';
import {
  Button,
  EmptyState,
  SafeImage,
  SearchInput,
} from '../ui/Primitives';

interface MessagesPageProps {
  lang: Language;
  conversations: Conversation[];
  listings: LivestockListing[];
  onSendMessage: (conversationId: string, text: string, attachmentName?: string) => void;
  onMarkRead: (conversationId: string) => void;
}

export function MessagesPage({
  lang,
  conversations,
  listings,
  onSendMessage,
  onMarkRead,
}: MessagesPageProps) {
  const [selectedId, setSelectedId] = useState<string>(conversations[0]?.id || '');
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [attachedFile, setAttachedFile] = useState<string | null>(null);

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.participantNameAr.toLowerCase().includes(q) ||
        c.participantNameEn.toLowerCase().includes(q) ||
        c.messages.some(
          (m) =>
            m.textAr.toLowerCase().includes(q) ||
            m.textEn.toLowerCase().includes(q)
        )
    );
  }, [conversations, search]);

  const activeConv =
    conversations.find((c) => c.id === selectedId) || conversations[0];
  const relatedListing = activeConv
    ? listings.find((l) => l.id === activeConv.relatedListingId)
    : undefined;

  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;

  const handleSelect = (conv: Conversation) => {
    setSelectedId(conv.id);
    setMobileShowThread(true);
    if (conv.unreadCount > 0) {
      onMarkRead(conv.id);
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || (!draft.trim() && !attachedFile)) return;
    onSendMessage(
      activeConv.id,
      draft.trim() ||
        (lang === 'ar' ? 'تم إرفاق ملف للمراجعة.' : 'Attached a file for review.'),
      attachedFile || undefined
    );
    setDraft('');
    setAttachedFile(null);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setAttachedFile(file.name);
  };

  return (
    <div className="bg-white border border-[#E5E0D6] rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-[310px_minmax(0,1fr)] min-h-[560px]">
      {/* Conversation List */}
      <div
        className={`border-[#E5E0D6] md:border-e flex flex-col bg-[#FAF9F6] ${
          mobileShowThread ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="p-3.5 border-b border-[#E5E0D6] bg-white">
          <SearchInput
            lang={lang}
            value={search}
            onChange={setSearch}
            placeholder={
              lang === 'ar' ? 'ابحث في المحادثات...' : 'Search conversations...'
            }
          />
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#ECE7DE] rifad-scroll">
          {filteredConversations.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#6E675C]">
              {lang === 'ar' ? 'لا توجد محادثات مطابقة.' : 'No matching conversations.'}
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const lastMsg = conv.messages[conv.messages.length - 1];
              const isSelected = activeConv?.id === conv.id;
              const unread = conv.unreadCount > 0;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => handleSelect(conv)}
                  className={`w-full p-3.5 text-start flex items-start gap-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#F3EBDD]/70'
                      : unread
                      ? 'bg-[#FBF8F1] hover:bg-[#F5EEE0]'
                      : 'bg-transparent hover:bg-white'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-full text-xs font-semibold flex items-center justify-center shrink-0 ${
                      isSelected || unread
                        ? 'bg-[#4E3B29] text-white'
                        : 'bg-[#EDE6D8] text-[#4E3B29]'
                    }`}
                  >
                    {conv.avatarInitials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[13.5px] truncate ${
                          unread || isSelected
                            ? 'font-semibold text-[#29251F]'
                            : 'font-medium text-[#29251F]'
                        }`}
                      >
                        {lang === 'ar' ? conv.participantNameAr : conv.participantNameEn}
                      </span>
                      <span className="text-[11px] text-[#756F65] whitespace-nowrap shrink-0">
                        {lang === 'ar' ? conv.lastActiveAr : conv.lastActiveEn}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1">
                      <p className="text-xs text-[#5E584F] truncate">
                        {lang === 'ar' ? lastMsg?.textAr : lastMsg?.textEn}
                      </p>
                      {unread && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-md bg-[#4E3B29] text-white text-[10.5px] font-semibold flex items-center justify-center tabular-nums shrink-0 leading-none">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Active Thread */}
      <div
        className={`flex flex-col min-w-0 bg-white ${
          !mobileShowThread ? 'hidden md:flex' : 'flex'
        }`}
      >
        {!activeConv ? (
          <div className="flex-1 flex items-center justify-center p-6">
            <EmptyState
              icon={<MessageSquare className="w-5 h-5" strokeWidth={1.75} />}
              title={lang === 'ar' ? 'اختر محادثة' : 'Select a conversation'}
              description={
                lang === 'ar'
                  ? 'اختر أحد الاستفسارات لعرض الرسائل وتفاصيل الإعلان المرتبط.'
                  : 'Choose a thread to view messages and its related listing.'
              }
            />
          </div>
        ) : (
          <>
            {/* Thread Header */}
            <div className="px-4 py-3 border-b border-[#E5E0D6] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileShowThread(false)}
                  aria-label={lang === 'ar' ? 'العودة إلى القائمة' : 'Back to conversations'}
                  className="md:hidden h-9 px-2.5 rounded-lg border border-[#E2DDD3] bg-[#FAF9F6] flex items-center gap-1.5 text-xs font-medium text-[#29251F] cursor-pointer shrink-0"
                >
                  <BackIcon className="w-4 h-4" strokeWidth={1.75} />
                  <span>{lang === 'ar' ? 'رجوع' : 'Back'}</span>
                </button>
                <div className="w-9 h-9 rounded-full bg-[#F3EBDD] text-[#4E3B29] text-xs font-semibold flex items-center justify-center shrink-0">
                  {activeConv.avatarInitials}
                </div>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-[#29251F] truncate">
                    {lang === 'ar' ? activeConv.participantNameAr : activeConv.participantNameEn}
                  </p>
                  <p className="text-[11px] text-[#6E675C]">
                    {lang === 'ar' ? activeConv.participantRoleAr : activeConv.participantRoleEn} ·{' '}
                    {lang === 'ar' ? activeConv.lastActiveAr : activeConv.lastActiveEn}
                  </p>
                </div>
              </div>
            </div>

            {/* Compact Linked Listing Context Strip */}
            {relatedListing && (
              <div className="px-4 py-2 bg-[#FAF9F6] border-b border-[#ECE7DE] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <SafeImage
                    src={relatedListing.imageUrl}
                    alt={lang === 'ar' ? relatedListing.titleAr : relatedListing.titleEn}
                    className="w-10 h-8 rounded-md border border-[#E2DDD3] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#29251F] truncate">
                      {lang === 'ar' ? relatedListing.titleAr : relatedListing.titleEn}
                    </p>
                    <p className="text-[11px] text-[#6E675C] flex items-center gap-1.5">
                      <span className="font-numeric">{relatedListing.code}</span>
                      <span aria-hidden="true">·</span>
                      <span>{lang === 'ar' ? relatedListing.cityAr : relatedListing.cityEn}</span>
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#4E3B29] tabular-nums whitespace-nowrap shrink-0">
                  {formatSar(relatedListing.priceSar, lang)}
                </span>
              </div>
            )}

            {/* Message Feed */}
            <div className="flex-1 overflow-y-auto px-4 py-5 space-y-4 max-h-[380px] rifad-scroll bg-white">
              {activeConv.messages.map((msg) => {
                const isMe = msg.sender === 'me';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[84%] sm:max-w-[78%] rounded-xl px-3.5 py-2.5 text-[13.5px] leading-relaxed ${
                        isMe
                          ? 'bg-[#4E3B29] text-white'
                          : 'bg-[#FAF9F6] text-[#29251F] border border-[#E5E0D6]'
                      }`}
                    >
                      <p>{lang === 'ar' ? msg.textAr : msg.textEn}</p>
                      {msg.attachment && (
                        <div
                          className={`mt-2 pt-2 border-t flex items-center gap-2 text-xs ${
                            isMe
                              ? 'border-white/15 text-white/90'
                              : 'border-[#E5E0D6] text-[#575148]'
                          }`}
                        >
                          <FileText className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                          <span className="truncate font-numeric text-[11px]">
                            {msg.attachment.name}
                          </span>
                          <span className="text-[10px] opacity-75 shrink-0">
                            {msg.attachment.size}
                          </span>
                        </div>
                      )}
                    </div>
                    <span className="text-[10.5px] text-[#7D766A] mt-1 font-numeric px-1">
                      {msg.timestamp}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSend}
              className="p-3.5 border-t border-[#E5E0D6] bg-[#FAF9F6] space-y-2"
            >
              {attachedFile && (
                <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#E2DDD3] text-xs text-[#29251F]">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <FileText className="w-3.5 h-3.5 text-[#785926]" strokeWidth={1.75} />
                    <span className="truncate font-numeric text-[11px]">{attachedFile}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setAttachedFile(null)}
                    className="text-[#8F2F28] text-[11px] font-medium hover:underline cursor-pointer shrink-0"
                  >
                    {lang === 'ar' ? 'إزالة' : 'Remove'}
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2">
                <label
                  className="w-10 h-10 rounded-lg bg-white border border-[#DED8CD] hover:border-[#C9C0B1] flex items-center justify-center text-[#575148] hover:text-[#29251F] cursor-pointer shrink-0 transition-colors"
                  title={lang === 'ar' ? 'إرفاق ملف' : 'Attach file'}
                  aria-label={lang === 'ar' ? 'إرفاق ملف' : 'Attach file'}
                >
                  <Paperclip className="w-4 h-4" strokeWidth={1.75} />
                  <input type="file" className="sr-only" onChange={handleFileSelect} />
                </label>
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={
                    lang === 'ar' ? 'اكتب رسالتك هنا...' : 'Write your message...'
                  }
                  className="flex-1 h-10 rounded-lg bg-white border border-[#DED8CD] px-3.5 text-sm text-[#29251F] placeholder:text-[#8F887C] focus:border-[#B5945D] focus:ring-2 focus:ring-[#F3EBDD] focus:outline-none min-w-0"
                />
                <Button type="submit" size="md" disabled={!draft.trim() && !attachedFile}>
                  <Send className="w-4 h-4" strokeWidth={1.75} />
                  <span className="hidden sm:inline">
                    {lang === 'ar' ? 'إرسال' : 'Send'}
                  </span>
                </Button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
