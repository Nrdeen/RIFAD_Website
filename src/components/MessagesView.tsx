import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  CheckCheck,
  Lock,
  MessageCircle,
  Search,
  Send,
  Smile,
  Store,
  X,
} from 'lucide-react';
import type { Conversation, Listing, SellerProfile, User } from '../types/marketplace';
import { formatPriceSar, formatRelativeArabicTime } from '../lib/format';
import { useI18n } from '../lib/i18n';

interface MessagesViewProps {
  currentUser: User | null;
  conversations: Conversation[];
  allListings: Listing[];
  sellers: SellerProfile[];
  selectedConversationId: string | null;
  onSelectConversation: (conversationId: string | null) => void;
  onSendMessage: (conversationId: string, body: string) => Promise<void>;
  onMarkConversationRead: (conversationId: string) => Promise<void>;
  onSelectListing: (listing: Listing) => void;
  onSelectSeller: (sellerId: string) => void;
  onBrowseListings: () => void;
  onRequireLogin: () => void;
}

const QUICK_REPLIES_AR = [
  'هل الحلال ما زال متاحاً؟',
  'كم حدك النهائي؟',
  'متى يناسب للمعاينة (الشوف والحوف)؟',
  'هل يتوفر توصيل للمنطقة؟',
  'أرسل لي الموقع لو سمحت',
];

const QUICK_REPLIES_EN = [
  'Is this livestock still available?',
  'What is your final asking price?',
  'When can I come for in-person inspection?',
  'Is transport delivery available?',
  'Please share your location',
];

const QUICK_EMOJIS = ['🐪', '🐑', '🐐', '🐄', '🤝', '✅', '👍', '📍', '🌟', '🙏', '💬', '✨'];

function getDayKey(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

function formatDayLabel(iso: string, isEn: boolean): string {
  const target = new Date(iso);
  if (Number.isNaN(target.getTime())) return '';

  const now = new Date();
  const todayKey = getDayKey(now.toISOString());
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayKey = getDayKey(yesterday.toISOString());
  const targetKey = getDayKey(iso);

  if (targetKey === todayKey) return isEn ? 'Today' : 'اليوم';
  if (targetKey === yesterdayKey) return isEn ? 'Yesterday' : 'أمس';

  return new Intl.DateTimeFormat(isEn ? 'en-US' : 'ar-SA', {
    day: 'numeric',
    month: 'short',
    year: target.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  }).format(target);
}

function formatTimeOnly(iso: string, isEn: boolean): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(isEn ? 'en-US' : 'ar-SA', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function MessagesView({
  currentUser,
  conversations,
  allListings,
  sellers,
  selectedConversationId,
  onSelectConversation,
  onSendMessage,
  onMarkConversationRead,
  onSelectListing,
  onSelectSeller,
  onBrowseListings,
  onRequireLogin,
}: MessagesViewProps) {
  const { isEn, dir } = useI18n();
  const [searchTerm, setSearchTerm] = useState('');
  const [inboxFilter, setInboxFilter] = useState<'all' | 'unread'>('all');
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [showEmojiTray, setShowEmojiTray] = useState(false);

  const chatBodyRef = useRef<HTMLDivElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const sortedConversations = useMemo(
    () =>
      [...conversations].sort(
        (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
      ),
    [conversations]
  );

  const totalUnread = useMemo(
    () => sortedConversations.reduce((sum, conv) => sum + (conv.unreadCount || 0), 0),
    [sortedConversations]
  );

  const resolveMeta = (conv: Conversation) => {
    const listing = allListings.find((l) => l.id === conv.listingId) || null;
    const otherId =
      conv.otherParticipantId ||
      (currentUser ? (conv.buyerId === currentUser.id ? conv.sellerId : conv.buyerId) : conv.sellerId);
    const otherSeller = sellers.find((s) => s.userId === otherId) || null;

    const otherName =
      conv.otherParticipantName ||
      otherSeller?.displayName ||
      listing?.seller?.displayName ||
      (isEn ? 'Member' : 'مستخدم');
    const otherVerified =
      Boolean(conv.otherParticipantVerified) || otherSeller?.verificationStatus === 'Verified';
    const listingTitle = conv.listingTitle || listing?.title || (isEn ? 'Listing inquiry' : 'استفسار عن إعلان');
    const listingPrice =
      typeof conv.listingPriceAmount === 'number'
        ? conv.listingPriceAmount
        : listing?.priceAmount ?? null;
    const listingCity = conv.listingCity || listing?.city || otherSeller?.city || null;
    const listingImage =
      conv.listingImageUrl || (listing?.images && listing.images.length > 0 ? listing.images[0]?.url : null);

    return {
      listing,
      otherId,
      otherSeller,
      otherName,
      otherVerified,
      listingTitle,
      listingPrice,
      listingCity,
      listingImage,
      unreadCount: conv.unreadCount || 0,
    };
  };

  const filteredConversations = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return sortedConversations.filter((conv) => {
      if (inboxFilter === 'unread' && (conv.unreadCount || 0) === 0) return false;
      if (!q) return true;
      const meta = resolveMeta(conv);
      const lastMsg = conv.messages[conv.messages.length - 1]?.body || '';
      return (
        meta.otherName.toLowerCase().includes(q) ||
        meta.listingTitle.toLowerCase().includes(q) ||
        lastMsg.toLowerCase().includes(q)
      );
    });
  }, [sortedConversations, searchTerm, inboxFilter, allListings, sellers, currentUser]);

  // Active conversation: on desktop auto-select first if none explicitly chosen; on mobile stay in inbox until user selects or deep-linked
  const activeConversation = useMemo(() => {
    if (selectedConversationId) {
      return sortedConversations.find((c) => c.id === selectedConversationId) || null;
    }
    return null;
  }, [sortedConversations, selectedConversationId]);

  useEffect(() => {
    if (!currentUser || !selectedConversationId) return;
    const target = sortedConversations.find((c) => c.id === selectedConversationId);
    if (target && (target.unreadCount || 0) > 0) {
      void onMarkConversationRead(target.id);
    }
  }, [currentUser, selectedConversationId, sortedConversations, onMarkConversationRead]);

  // Auto-select first conversation on desktop viewports when landing on /messages without an ID
  useEffect(() => {
    if (!currentUser || selectedConversationId || sortedConversations.length === 0) return;
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      onSelectConversation(sortedConversations[0].id);
    }
  }, [currentUser, selectedConversationId, sortedConversations, onSelectConversation]);

  // Scroll to latest message when conversation opens or message count increases
  const activeMsgCount = activeConversation?.messages.length || 0;
  useEffect(() => {
    if (!activeConversation) return;
    const el = chatEndRef.current;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [activeConversation?.id, activeMsgCount]);

  // Auto-resize textarea smoothly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [replyText]);

  // Keep mobile fullscreen chat composer visible above the soft keyboard
  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    const root = chatBodyRef.current?.closest<HTMLElement>('.messages-shell');
    if (!root) return;

    const syncHeight = () => {
      if (window.innerWidth >= 768) {
        root.style.height = '';
        return;
      }
      const headerOffset = window.innerWidth <= 640 ? 56 : 64;
      const nextHeight = Math.max(260, Math.round(vv.height - headerOffset));
      root.style.height = `${nextHeight}px`;
      chatEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
    };

    syncHeight();
    vv.addEventListener('resize', syncHeight);
    vv.addEventListener('scroll', syncHeight);
    window.addEventListener('resize', syncHeight);
    return () => {
      vv.removeEventListener('resize', syncHeight);
      vv.removeEventListener('scroll', syncHeight);
      window.removeEventListener('resize', syncHeight);
      root.style.height = '';
    };
  }, [activeConversation?.id]);

  const handleOpenConversation = (conv: Conversation) => {
    setSendError('');
    setShowEmojiTray(false);
    onSelectConversation(conv.id);
    if ((conv.unreadCount || 0) > 0) {
      void onMarkConversationRead(conv.id);
    }
  };

  const handleSubmitMessage = async () => {
    if (!activeConversation || sending) return;
    const trimmed = replyText.trim();
    if (!trimmed) return;
    setSending(true);
    setSendError('');
    try {
      await onSendMessage(activeConversation.id, trimmed);
      setReplyText('');
      setShowEmojiTray(false);
    } catch (err: any) {
      setSendError(err?.message || (isEn ? 'Failed to send message' : 'تعذر إرسال الرسالة'));
    } finally {
      setSending(false);
    }
  };

  const handleTextareaKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void handleSubmitMessage();
    }
  };

  if (!currentUser) {
    return (
      <section
        dir={dir}
        className="messages-shell items-center justify-center px-4"
        aria-label={isEn ? 'Private Messages' : 'الرسائل الخاصة'}
      >
        <div className="max-w-md w-full rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center space-y-4 shadow-sm">
          <div className="inbox-empty-icon mx-auto">
            <MessageCircle size={28} aria-hidden="true" />
          </div>
          <h1 className="font-display text-xl font-extrabold text-[var(--color-ink)]">
            {isEn ? 'Sign in to open Private Messages' : 'سجّل الدخول لعرض الرسائل الخاصة'}
          </h1>
          <p className="text-sm text-[var(--color-muted)] leading-relaxed">
            {isEn
              ? 'Communicate directly and safely with breeders and buyers inside RIFAD.'
              : 'تواصل مباشرة بأمان وخصوصية مع المربين والمشترين داخل منصة رِفاد.'}
          </p>
          <button
            type="button"
            onClick={onRequireLogin}
            className="w-full min-h-[44px] rounded-xl bg-[#C9A84C] hover:bg-[#B89238] text-[#0D0A07] font-extrabold text-sm cursor-pointer transition-colors"
          >
            {isEn ? 'Sign In' : 'تسجيل الدخول'}
          </button>
        </div>
      </section>
    );
  }

  const BackArrow = isEn ? ArrowLeft : ArrowRight;
  const quickReplies = isEn ? QUICK_REPLIES_EN : QUICK_REPLIES_AR;
  const activeMeta = activeConversation ? resolveMeta(activeConversation) : null;
  const recipientReadMs = activeConversation?.otherParticipantLastReadAt
    ? Date.parse(activeConversation.otherParticipantLastReadAt)
    : 0;

  return (
    <section
      dir={dir}
      className="messages-shell"
      aria-label={isEn ? 'Private Messages' : 'الرسائل الخاصة'}
    >
      <div className="messages-split">
        {/* LEFT / START PANE — CONVERSATION INBOX */}
        <aside
          aria-label={isEn ? 'Conversations list' : 'قائمة المحادثات'}
          className={`inbox-pane ${activeConversation ? 'inbox-pane--hidden-mobile' : ''}`}
        >
          {/* Inbox Header & Search */}
          <div className="px-4 py-3.5 border-b border-[var(--color-border)] space-y-3 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="font-display text-lg font-extrabold text-[var(--color-ink)] truncate">
                  {isEn ? 'Private Messages' : 'الرسائل الخاصة'}
                </h1>
                {totalUnread > 0 && (
                  <span className="conv-unread-dot tabular-nums" aria-label={`${totalUnread} unread`}>
                    {totalUnread > 99 ? '99+' : totalUnread}
                  </span>
                )}
              </div>

              <div className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] p-0.5 bg-[var(--color-canvas)]">
                <button
                  type="button"
                  onClick={() => setInboxFilter('all')}
                  className={`min-h-[36px] sm:min-h-0 px-3 sm:px-2.5 py-1 rounded-md text-xs sm:text-[11px] font-bold cursor-pointer transition-colors ${
                    inboxFilter === 'all'
                      ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-2xs'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {isEn ? 'All' : 'الكل'}
                </button>
                <button
                  type="button"
                  onClick={() => setInboxFilter('unread')}
                  className={`min-h-[36px] sm:min-h-0 px-3 sm:px-2.5 py-1 rounded-md text-xs sm:text-[11px] font-bold cursor-pointer transition-colors ${
                    inboxFilter === 'unread'
                      ? 'bg-[var(--color-surface)] text-[#9A7426] dark:text-[var(--color-gold)] shadow-2xs'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {isEn ? 'Unread' : 'غير مقروءة'}
                </button>
              </div>
            </div>

            <div className="relative">
              <Search
                size={15}
                className="absolute start-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={
                  isEn
                    ? 'Search breeder, listing, or message...'
                    : 'ابحث باسم المربي أو الإعلان أو نص الرسالة...'
                }
                aria-label={isEn ? 'Search conversations' : 'بحث في المحادثات'}
                className="w-full h-10 sm:h-9 ps-9 pe-8 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] text-base sm:text-xs text-[var(--color-ink)] placeholder:text-[var(--color-muted)]/80 focus:outline-none focus:border-[#C9A84C]"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label={isEn ? 'Clear search' : 'مسح البحث'}
                  className="absolute end-2 top-1/2 -translate-y-1/2 text-[var(--color-muted)] hover:text-[var(--color-ink)] p-1 cursor-pointer"
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Conversations List */}
          <div className="flex-1 overflow-y-auto pb-[env(safe-area-inset-bottom)]">
            {sortedConversations.length === 0 ? (
              <div className="inbox-empty-state">
                <div className="inbox-empty-icon">
                  <MessageCircle size={28} aria-hidden="true" />
                </div>
                <p className="font-display text-base font-extrabold text-[var(--color-ink)]">
                  {isEn ? 'No messages yet' : 'صندوق الرسائل فارغ'}
                </p>
                <p className="text-xs text-[var(--color-muted)] leading-relaxed max-w-xs">
                  {isEn
                    ? 'Start a private conversation directly from any livestock listing page.'
                    : 'تواصل مباشرة مع ملاك الحلال والمربين من أي صفحة إعلان وستظهر محادثاتك هنا.'}
                </p>
                <button
                  type="button"
                  onClick={onBrowseListings}
                  className="mt-1 min-h-[40px] px-4 py-2 rounded-xl bg-[#C9A84C] hover:bg-[#B89238] text-[#0D0A07] text-xs font-extrabold cursor-pointer transition-colors inline-flex items-center gap-1.5"
                >
                  <Search size={14} aria-hidden="true" />
                  <span>{isEn ? 'Browse Marketplace' : 'تصفح الإعلانات'}</span>
                </button>
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="inbox-empty-state">
                <p className="text-sm font-bold text-[var(--color-ink)]">
                  {isEn ? 'No matching conversations' : 'لا توجد محادثات مطابقة'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setInboxFilter('all');
                  }}
                  className="text-xs font-bold text-[#9A7426] dark:text-[var(--color-gold)] hover:underline cursor-pointer"
                >
                  {isEn ? 'Reset filter' : 'عرض جميع المحادثات'}
                </button>
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const meta = resolveMeta(conv);
                const selected = activeConversation?.id === conv.id;
                const lastMsg = conv.messages[conv.messages.length - 1];
                const lastFromMe = lastMsg?.senderId === currentUser.id;
                const initialChar = meta.otherName.trim().charAt(0) || 'م';

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleOpenConversation(conv)}
                    aria-current={selected ? 'true' : undefined}
                    className={`conv-row ${meta.unreadCount > 0 ? 'conv-row--unread' : ''} ${
                      selected ? 'conv-row--selected' : ''
                    }`}
                  >
                    <div className="relative shrink-0">
                      {meta.listingImage ? (
                        <img
                          src={meta.listingImage}
                          alt=""
                          className="w-12 h-12 rounded-full object-cover border border-[var(--color-border)]"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#F7EFE0] to-[#EAD7B2] dark:from-[#2C2217] dark:to-[#1E1710] border border-[#DFC79A] dark:border-[#C9A84C]/35 flex items-center justify-center font-display font-extrabold text-base text-[#8A6228] dark:text-[#E2C16A]">
                          {initialChar}
                        </div>
                      )}
                      {meta.otherVerified && (
                        <span
                          title={isEn ? 'Verified Breeder' : 'مربي موثق'}
                          className="absolute -bottom-0.5 -end-0.5 w-4 h-4 rounded-full bg-[#16A34A] text-white flex items-center justify-center ring-2 ring-[var(--color-surface)]"
                        >
                          <BadgeCheck size={11} aria-hidden="true" />
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-extrabold text-[var(--color-ink)] truncate">
                          {meta.otherName}
                        </span>
                        <span className="text-[11px] text-[var(--color-muted)] whitespace-nowrap tabular-nums shrink-0">
                          {formatRelativeArabicTime(conv.updatedAt, undefined, isEn ? 'en' : 'ar')}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="chat-subtitle-dot" aria-hidden="true" />
                        <span className="text-[11.5px] font-bold text-[#9A7426] dark:text-[#E2C16A] truncate">
                          {meta.listingTitle}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`text-xs truncate ${
                            meta.unreadCount > 0
                              ? 'font-bold text-[var(--color-ink)]'
                              : 'text-[var(--color-muted)]'
                          }`}
                        >
                          {lastMsg
                            ? `${lastFromMe ? (isEn ? 'You: ' : 'أنت: ') : ''}${lastMsg.body}`
                            : isEn
                            ? 'Start conversation'
                            : 'ابدأ المحادثة'}
                        </p>
                        {meta.unreadCount > 0 && (
                          <span className="conv-unread-dot tabular-nums">
                            {meta.unreadCount > 99 ? '99+' : meta.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* RIGHT / END PANE — ACTIVE CHAT CONVERSATION */}
        <section
          aria-label={isEn ? 'Active conversation' : 'المحادثة النشطة'}
          className={`chat-pane ${!activeConversation ? 'chat-pane--hidden-mobile' : ''}`}
        >
          {activeConversation && activeMeta ? (
            <>
              {/* Sticky Chat Header */}
              <header className="chat-header">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onSelectConversation(null)}
                    aria-label={isEn ? 'Back to conversations' : 'العودة إلى المحادثات'}
                    className="chat-back-btn"
                  >
                    <BackArrow size={17} aria-hidden="true" />
                  </button>

                  {activeMeta.otherSeller ? (
                    <button
                      type="button"
                      onClick={() => onSelectSeller(activeMeta.otherId)}
                      className="w-10 h-10 rounded-full bg-gradient-to-br from-[#F7EFE0] to-[#EAD7B2] dark:from-[#2C2217] dark:to-[#1E1710] border border-[#DFC79A] dark:border-[#C9A84C]/35 flex items-center justify-center font-display font-extrabold text-sm text-[#8A6228] dark:text-[#E2C16A] shrink-0 cursor-pointer hover:border-[#C9A84C]"
                    >
                      {activeMeta.otherName.trim().charAt(0) || 'م'}
                    </button>
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#F7EFE0] to-[#EAD7B2] dark:from-[#2C2217] dark:to-[#1E1710] border border-[#DFC79A] dark:border-[#C9A84C]/35 flex items-center justify-center font-display font-extrabold text-sm text-[#8A6228] dark:text-[#E2C16A] shrink-0">
                      {activeMeta.otherName.trim().charAt(0) || 'م'}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {activeMeta.otherSeller ? (
                        <button
                          type="button"
                          onClick={() => onSelectSeller(activeMeta.otherId)}
                          className="font-display text-sm sm:text-base font-extrabold text-[var(--color-ink)] hover:text-[#9A7426] dark:hover:text-[#E2C16A] truncate cursor-pointer text-start"
                        >
                          {activeMeta.otherName}
                        </button>
                      ) : (
                        <h2 className="font-display text-sm sm:text-base font-extrabold text-[var(--color-ink)] truncate">
                          {activeMeta.otherName}
                        </h2>
                      )}
                      {activeMeta.otherVerified && (
                        <BadgeCheck
                          size={15}
                          className="text-[#16A34A] shrink-0"
                          aria-label={isEn ? 'Verified' : 'موثق'}
                        />
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs text-[var(--color-muted)] truncate mt-0.5">
                      <span className="chat-subtitle-dot" aria-hidden="true" />
                      {activeMeta.listing ? (
                        <button
                          type="button"
                          onClick={() => onSelectListing(activeMeta.listing!)}
                          className="font-bold text-[#9A7426] dark:text-[#E2C16A] hover:underline truncate cursor-pointer text-start"
                        >
                          {activeMeta.listingTitle}
                        </button>
                      ) : (
                        <span className="font-semibold truncate">{activeMeta.listingTitle}</span>
                      )}
                      {typeof activeMeta.listingPrice === 'number' && activeMeta.listingPrice > 0 && (
                        <span className="hidden sm:inline text-[11px] font-extrabold text-[var(--color-ink)] tabular-nums shrink-0">
                          · {formatPriceSar(activeMeta.listingPrice, isEn ? 'en' : 'ar')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {activeMeta.listing && (
                    <button
                      type="button"
                      onClick={() => onSelectListing(activeMeta.listing!)}
                      className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] hover:border-[#C9A84C] text-xs font-bold text-[var(--color-ink)] cursor-pointer transition-colors"
                    >
                      <Store size={13} className="text-[#C9A84C]" aria-hidden="true" />
                      <span>{isEn ? 'View Listing' : 'عرض الإعلان'}</span>
                    </button>
                  )}
                  <span
                    title={isEn ? 'Protected RIFAD Chat' : 'مراسلة آمنة ومحمية داخل رِفاد'}
                    className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] text-[11px] font-semibold text-[var(--color-muted)]"
                  >
                    <Lock size={12} className="text-[#16A34A]" aria-hidden="true" />
                    <span>{isEn ? 'Direct & Safe' : 'مباشر وآمن'}</span>
                  </span>
                </div>
              </header>

              {/* Scrollable Messages Body with Day Separators */}
              <div ref={chatBodyRef} className="chat-body">
                {activeConversation.messages.length === 0 ? (
                  <div className="m-auto text-center space-y-2 py-10 px-4">
                    <div className="inbox-empty-icon mx-auto">
                      <MessageCircle size={26} aria-hidden="true" />
                    </div>
                    <p className="font-display text-sm font-extrabold text-[var(--color-ink)]">
                      {isEn ? 'Start the conversation now' : 'ابدأ المحادثة الآن'}
                    </p>
                    <p className="text-xs text-[var(--color-muted)] max-w-xs mx-auto">
                      {isEn
                        ? 'Ask about age, health, price, or arrange an inspection.'
                        : 'استفسر عن العمر، الحالة الصحية، السوم أو موعد الشوف والحوف.'}
                    </p>
                  </div>
                ) : (
                  activeConversation.messages.map((msg, idx) => {
                    const isMine = msg.senderId === currentUser.id;
                    const prevMsg = idx > 0 ? activeConversation.messages[idx - 1] : null;
                    const showDaySeparator =
                      !prevMsg || getDayKey(prevMsg.createdAt) !== getDayKey(msg.createdAt);
                    const msgMs = Date.parse(msg.createdAt);
                    const isReadByRecipient =
                      isMine && Number.isFinite(recipientReadMs) && recipientReadMs >= msgMs && recipientReadMs > 0;

                    return (
                      <div key={msg.id} className="contents">
                        {showDaySeparator && (
                          <div className="chat-day-sep" role="separator">
                            <span className="chat-day-line" aria-hidden="true" />
                            <span className="chat-day-label">{formatDayLabel(msg.createdAt, isEn)}</span>
                            <span className="chat-day-line" aria-hidden="true" />
                          </div>
                        )}

                        <div className={`msg-row ${isMine ? 'msg-row--mine' : 'msg-row--theirs'}`}>
                          <div
                            className={`msg-bubble ${
                              isMine ? 'msg-bubble--mine' : 'msg-bubble--theirs'
                            }`}
                          >
                            {msg.body}
                          </div>
                          <div className="msg-meta tabular-nums">
                            <span>{formatTimeOnly(msg.createdAt, isEn)}</span>
                            {isMine && (
                              <span
                                aria-label={
                                  isReadByRecipient
                                    ? isEn
                                      ? 'Read'
                                      : 'مقروءة'
                                    : isEn
                                    ? 'Sent'
                                    : 'مرسلة'
                                }
                                className={isReadByRecipient ? 'msg-tick--read' : 'msg-tick'}
                              >
                                {isReadByRecipient ? (
                                  <CheckCheck size={13} aria-hidden="true" />
                                ) : (
                                  <Check size={13} aria-hidden="true" />
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={chatEndRef} aria-hidden="true" />
              </div>

              {/* Error banner if message delivery failed */}
              {sendError && (
                <div
                  role="alert"
                  className="px-4 py-2 text-xs font-bold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border-t border-red-200 dark:border-red-900/50 flex items-center justify-between gap-2 shrink-0"
                >
                  <span>{sendError}</span>
                  <button
                    type="button"
                    onClick={() => setSendError('')}
                    className="p-0.5 hover:opacity-75 cursor-pointer"
                    aria-label={isEn ? 'Dismiss' : 'إغلاق'}
                  >
                    <X size={13} />
                  </button>
                </div>
              )}

              {/* Quick Replies Strip */}
              <div className="quick-replies no-scrollbar" aria-label={isEn ? 'Quick replies' : 'ردود سريعة'}>
                {quickReplies.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => {
                      setReplyText((prev) => (prev.trim() ? `${prev.trim()} ${phrase}` : phrase));
                      textareaRef.current?.focus();
                    }}
                    className="quick-reply-btn"
                  >
                    {phrase}
                  </button>
                ))}
              </div>

              {/* Optional Emoji Tray */}
              {showEmojiTray && (
                <div className="emoji-tray" role="toolbar" aria-label={isEn ? 'Emojis' : 'رموز تعبيرية'}>
                  {QUICK_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        setReplyText((prev) => `${prev}${emoji}`);
                        textareaRef.current?.focus();
                      }}
                      className="emoji-btn"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}

              {/* Bottom Chat Composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSubmitMessage();
                }}
                className="chat-input-area"
              >
                <button
                  type="button"
                  onClick={() => setShowEmojiTray((prev) => !prev)}
                  aria-label={isEn ? 'Toggle emojis' : 'إظهار الرموز التعبيرية'}
                  aria-pressed={showEmojiTray}
                  className={`chat-emoji-toggle ${showEmojiTray ? 'is-active' : ''}`}
                >
                  <Smile size={19} aria-hidden="true" />
                </button>

                <label htmlFor="munaqiya-chat-textarea" className="sr-only">
                  {isEn ? 'Message text' : 'نص الرسالة'}
                </label>
                <textarea
                  id="munaqiya-chat-textarea"
                  ref={textareaRef}
                  rows={1}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={handleTextareaKeyDown}
                  placeholder={isEn ? 'Write a message...' : 'اكتب رسالتك هنا...'}
                  className="chat-textarea"
                />

                <button
                  type="submit"
                  disabled={sending || !replyText.trim()}
                  aria-label={isEn ? 'Send message' : 'إرسال الرسالة'}
                  className={`chat-send-btn ${
                    replyText.trim() && !sending
                      ? 'chat-send-btn--active'
                      : 'chat-send-btn--inactive'
                  }`}
                >
                  <Send size={17} aria-hidden="true" />
                </button>
              </form>
            </>
          ) : (
            <div className="inbox-empty-state">
              <div className="inbox-empty-icon">
                <MessageCircle size={30} aria-hidden="true" />
              </div>
              <p className="font-display text-lg font-extrabold text-[var(--color-ink)]">
                {isEn ? 'Select a conversation' : 'اختر محادثة للعرض'}
              </p>
              <p className="text-xs text-[var(--color-muted)] max-w-xs leading-relaxed">
                {isEn
                  ? 'Pick a conversation from the inbox to read messages and reply directly.'
                  : 'اختر إحدى المحادثات من القائمة لعرض سجل الرسائل والتواصل المباشر مع البائع أو المشتري.'}
              </p>
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
