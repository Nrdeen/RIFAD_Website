import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  ImagePlus,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Square,
  TrendingUp,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatPriceSar } from '../lib/format';
import { useI18n } from '../lib/i18n';
import type { PageView } from '../lib/router';
import type {
  AiAttachmentMeta,
  AiChatHistoryItem,
  AiConversationSummary,
  AiFeedbackValue,
  AiBreederCard,
  AiListingCard,
  AiMarketStats,
  AiPageContext,
  AiStructuredLink,
  AiStructuredResponseV1,
  AiUsageSnapshot,
} from '../types/marketplace';
import { SafeImage } from './SafeImage';
import { AiCameraModal } from './ai/AiCameraModal';
import { AiConversationDrawer } from './ai/AiConversationDrawer';
import { SafeMarkdown } from './ai/SafeMarkdown';
import { formatDurationMmSs, useAiVoice, type AiVoiceLangSetting } from './ai/useAiVoice';

const AI_CHAT_ICON_SRC = '/assets/aistudio/Glossy_Gold_Chat_Badge_21f70cf7.png';
const AI_CHAT_ICON_FALLBACK = '/assets/ai-chat-icon.png';
const AI_SETTINGS_STORAGE_KEY = 'mirbah_ai_settings_v1';
const AI_WELCOME_TOOLTIP_KEY = 'mirbah_ai_welcome_tooltip_v1';

function readWelcomeTooltipSeen(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return sessionStorage.getItem(AI_WELCOME_TOOLTIP_KEY) === '1';
  } catch {
    return false;
  }
}

function markWelcomeTooltipSeen(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(AI_WELCOME_TOOLTIP_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

interface AiWidgetSettings {
  autoRead: boolean;
  voiceLang: AiVoiceLangSetting;
}

function readSavedSettings(): AiWidgetSettings {
  if (typeof window === 'undefined') return { autoRead: false, voiceLang: 'auto' };
  try {
    const raw = localStorage.getItem(AI_SETTINGS_STORAGE_KEY);
    if (!raw) return { autoRead: false, voiceLang: 'auto' };
    const parsed = JSON.parse(raw) as Partial<AiWidgetSettings>;
    return {
      autoRead: Boolean(parsed.autoRead),
      voiceLang:
        parsed.voiceLang === 'ar-SA' || parsed.voiceLang === 'en-US'
          ? parsed.voiceLang
          : 'auto',
    };
  } catch {
    return { autoRead: false, voiceLang: 'auto' };
  }
}

interface ChatMessageItem {
  id: string;
  serverId?: string;
  role: 'user' | 'assistant';
  content: string;
  attachments?: AiAttachmentMeta[];
  cards?: AiListingCard[];
  breederCards?: AiBreederCard[];
  stats?: AiMarketStats | null;
  structured?: AiStructuredResponseV1;
  suggestedFollowUps?: string[];
  feedback?: AiFeedbackValue;
  isError?: boolean;
  isStreaming?: boolean;
  interrupted?: boolean;
  retryPrompt?: string;
  retryAttachmentIds?: string[];
}

interface PendingAttachmentItem {
  meta: AiAttachmentMeta;
  localPreviewUrl?: string;
}

interface AiAssistantWidgetProps {
  onSelectListing: (listingId: string) => void;
  onNavigate?: (page: PageView) => void;
  userId?: string | null;
  offsetForBottomBar?: boolean | 'nav' | 'detail';
  pageContext?: AiPageContext | null;
}

function getStorageKey(userId?: string | null) {
  return `mirbah_ai_state_v2:${userId || 'guest'}`;
}

function readSavedWidgetState(userId?: string | null): {
  conversationId: string | null;
  draft: string;
} {
  if (typeof window === 'undefined') return { conversationId: null, draft: '' };
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return { conversationId: null, draft: '' };
    const parsed = JSON.parse(raw) as { conversationId?: string | null; draft?: string };
    return {
      conversationId: typeof parsed.conversationId === 'string' ? parsed.conversationId : null,
      draft: typeof parsed.draft === 'string' ? parsed.draft : '',
    };
  } catch {
    return { conversationId: null, draft: '' };
  }
}

function AiAssistantIcon({
  className = 'w-10 h-10',
  alt = '',
  animated = false,
}: {
  className?: string;
  alt?: string;
  animated?: boolean;
}) {
  const [src, setSrc] = useState(AI_CHAT_ICON_SRC);

  return (
    <span
      className={`ai-icon-badge relative inline-flex items-center justify-center shrink-0 rounded-full overflow-hidden ${className}`}
    >
      <img
        src={src}
        alt={alt}
        aria-hidden={alt === ''}
        referrerPolicy="no-referrer"
        decoding="async"
        onError={() => {
          if (src !== AI_CHAT_ICON_FALLBACK) {
            setSrc(AI_CHAT_ICON_FALLBACK);
          }
        }}
        className="w-full h-full object-cover scale-[1.02] select-none"
      />
      {animated && (
        <>
          {/* Glossy diagonal metallic-gold reflection sweep */}
          <span
            aria-hidden="true"
            className="ai-icon-sheen pointer-events-none absolute -inset-y-4 w-1/2 bg-[linear-gradient(115deg,transparent_15%,rgba(255,246,219,0.34)_48%,rgba(230,200,145,0.18)_58%,transparent_85%)]"
          />
          {/* Sequential warm gold pulse aligned to the three dots inside the speech bubble */}
          <span
            aria-hidden="true"
            className="ai-icon-dot ai-icon-dot-1 pointer-events-none absolute rounded-full bg-[radial-gradient(circle,#FCE9B5_0%,#C79A54_68%,#8C6229_100%)]"
            style={{ left: '37.05%', top: '48.53%', width: '9.4%', height: '9.4%' }}
          />
          <span
            aria-hidden="true"
            className="ai-icon-dot ai-icon-dot-2 pointer-events-none absolute rounded-full bg-[radial-gradient(circle,#FCE9B5_0%,#C79A54_68%,#8C6229_100%)]"
            style={{ left: '49.9%', top: '48.53%', width: '9.4%', height: '9.4%' }}
          />
          <span
            aria-hidden="true"
            className="ai-icon-dot ai-icon-dot-3 pointer-events-none absolute rounded-full bg-[radial-gradient(circle,#FCE9B5_0%,#C79A54_68%,#8C6229_100%)]"
            style={{ left: '62.75%', top: '48.53%', width: '9.4%', height: '9.4%' }}
          />
          {/* Twinkling highlight synced over the 4-point gold star */}
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="ai-icon-sparkle pointer-events-none absolute text-[#FFF6DC] drop-shadow-[0_0_6px_rgba(252,233,181,0.9)]"
            style={{ left: '74.17%', top: '33.48%', width: '24%', height: '24%' }}
            fill="currentColor"
          >
            <path d="M12 2L14 9.5L21.5 11.5L14 13.5L12 21L10 13.5L2.5 11.5L10 9.5L12 2Z" />
          </svg>
        </>
      )}
    </span>
  );
}

function AiwBotIcon() {
  return (
    <svg className="aiw-i" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 6h12a2 2 0 012 2v7a2 2 0 01-2 2h-6l-4 3v-3H5a2 2 0 01-2-2V8a2 2 0 012-2z" />
      <path d="M8 11.5h.01M11 11.5h.01M14 11.5h.01" />
    </svg>
  );
}

function AiwSparkleIcon() {
  return (
    <svg className="aiw-sp" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 1l2.2 6.8L21 10l-6.8 2.2L12 19l-2.2-6.8L3 10l6.8-2.2z" />
    </svg>
  );
}

function AiwHistIcon() {
  return (
    <svg className="aiw-i" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8" />
      <path d="M3 3v5h5M12 7v5l3 2" />
    </svg>
  );
}

function AiwPenIcon() {
  return (
    <svg className="aiw-i" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 20h4L19 9a2.1 2.1 0 00-3-3L5 17z" />
      <path d="M14 7l3 3" />
    </svg>
  );
}

function AiwExpIcon() {
  return (
    <svg className="aiw-i" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
    </svg>
  );
}

function AiwCloseIcon() {
  return (
    <svg className="aiw-i" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

function AiwClipIcon() {
  return (
    <svg className="aiw-i" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 11l-8.5 8.5a5 5 0 01-7-7L13 4a3.5 3.5 0 015 5l-8.5 8.5a2 2 0 01-3-3L14 7" />
    </svg>
  );
}

function AiwMicIcon() {
  return (
    <svg className="aiw-i" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0014 0M12 18v3" />
    </svg>
  );
}

function AiwSlidersIcon() {
  return (
    <svg className="aiw-i" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    </svg>
  );
}

function AiwUpIcon() {
  return (
    <svg className="aiw-i" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 19V5M6 11l6-6 6 6" />
    </svg>
  );
}

function AiwCopyIcon() {
  return (
    <svg className="aiw-i" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 012-2h9" />
    </svg>
  );
}

function AiwThumbIcon({ down = false }: { down?: boolean }) {
  return (
    <svg
      className="aiw-i"
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={down ? { transform: 'rotate(180deg)' } : undefined}
    >
      <path d="M7 11v9H4v-9zM7 11l4-7a2 2 0 012 2v4h6a2 2 0 012 2l-1 6a2 2 0 01-2 2H7" />
    </svg>
  );
}

function AiwRefreshIcon() {
  return (
    <svg className="aiw-i" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 11a8 8 0 10-2.3 5.7M20 5v6h-6" />
    </svg>
  );
}

function AiwStarterIcon({ kind }: { kind: 'plus' | 'chart' | 'cols' | 'tag' }) {
  if (kind === 'plus') {
    return (
      <svg className="aiw-i" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v8M8 12h8" />
      </svg>
    );
  }
  if (kind === 'chart') {
    return (
      <svg className="aiw-i" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 4v16h16" />
        <path d="M8 15l3-4 3 2 5-6" />
      </svg>
    );
  }
  if (kind === 'cols') {
    return (
      <svg className="aiw-i" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="4" y="11" width="4" height="9" rx="1" />
        <rect x="10" y="4" width="4" height="16" rx="1" />
        <rect x="16" y="14" width="4" height="6" rx="1" />
      </svg>
    );
  }
  return (
    <svg className="aiw-i" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 12V4h8l10 10-8 8z" />
      <circle cx="7.5" cy="8.5" r="1.3" />
    </svg>
  );
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AiAssistantWidget({
  onSelectListing,
  onNavigate,
  userId,
  offsetForBottomBar = false,
  pageContext = null,
}: AiAssistantWidgetProps) {
  const { dir, isEn } = useI18n();
  const isRtl = dir === 'rtl';
  const CardChevron = isRtl ? ChevronLeft : ChevronRight;
  const ListingArrow = isRtl ? ArrowLeft : ArrowRight;

  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);

  const [conversationId, setConversationId] = useState<string | null>(
    () => readSavedWidgetState(userId).conversationId
  );
  const [conversations, setConversations] = useState<AiConversationSummary[]>([]);
  const [conversationsLoading, setConversationsLoading] = useState(false);
  const [historySearch, setHistorySearch] = useState('');

  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState(() => readSavedWidgetState(userId).draft);
  const [sending, setSending] = useState(false);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachmentItem[]>([]);
  const [composerNotice, setComposerNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [showQuickPrompts, setShowQuickPrompts] = useState(false);
  const [aiSettings, setAiSettings] = useState<AiWidgetSettings>(() => readSavedSettings());
  const [maxMessageLength, setMaxMessageLength] = useState(600);
  const [maxAttachmentsPerMessage, setMaxAttachmentsPerMessage] = useState(4);
  const [maxImageBytes, setMaxImageBytes] = useState(5 * 1024 * 1024);
  const [maxPdfBytes, setMaxPdfBytes] = useState(10 * 1024 * 1024);
  const [serverSttEnabled, setServerSttEnabled] = useState(false);
  const [serverTtsEnabled, setServerTtsEnabled] = useState(false);

  const [usage, setUsage] = useState<AiUsageSnapshot | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [assistantMode, setAssistantMode] = useState<'gemini' | 'fallback' | 'unconfigured' | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [guestLoginRequired, setGuestLoginRequired] = useState(false);
  const [welcomeTooltipVisible, setWelcomeTooltipVisible] = useState(false);
  const [welcomeTooltipPaused, setWelcomeTooltipPaused] = useState(false);
  const [mobileViewportHeight, setMobileViewportHeight] = useState<number | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [isDesktopMd, setIsDesktopMd] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  const bodyRef = useRef<HTMLDivElement | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const isNearBottomRef = useRef(true);
  const lastOwnerScopeRef = useRef<string>(userId || 'guest');
  const restoredConvIdRef = useRef<string | null>(null);

  const appendTranscriptToInput = useCallback(
    (transcript: string) => {
      const clean = transcript.trim();
      if (!clean) return;
      setInput((prev) => {
        const next = prev.trim() ? `${prev.trim()} ${clean}` : clean;
        return next.slice(0, maxMessageLength);
      });
      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
    },
    [maxMessageLength]
  );

  const voice = useAiVoice({
    isEn,
    voiceLang: aiSettings.voiceLang,
    serverSttEnabled,
    serverTtsEnabled,
    onTranscript: appendTranscriptToInput,
  });

  useEffect(() => {
    try {
      localStorage.setItem(AI_SETTINGS_STORAGE_KEY, JSON.stringify(aiSettings));
    } catch {
      // ignore storage errors
    }
  }, [aiSettings]);

  // Persist active conversation & draft per owner scope (only when scope matches)
  useEffect(() => {
    const scope = userId || 'guest';
    if (lastOwnerScopeRef.current !== scope) return;
    try {
      localStorage.setItem(
        getStorageKey(userId),
        JSON.stringify({
          conversationId,
          draft: input,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [userId, conversationId, input]);

  // Reset & isolate state cleanly whenever user identity changes
  useEffect(() => {
    const scope = userId || 'guest';
    if (lastOwnerScopeRef.current === scope) return;
    lastOwnerScopeRef.current = scope;

    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    voice.cancelRecording();
    voice.stopSpeaking();

    setSending(false);
    setMessages([]);
    setPendingAttachments((prev) => {
      prev.forEach((p) => {
        if (p.localPreviewUrl) URL.revokeObjectURL(p.localPreviewUrl);
      });
      return [];
    });
    setHistoryOpen(false);
    setComposerNotice(null);

    const saved = readSavedWidgetState(userId);
    restoredConvIdRef.current = null;
    setConversationId(saved.conversationId);
    setInput(saved.draft);
  }, [userId, voice]);

  const fetchStatus = useCallback(async () => {
    try {
      const status = await api.getAiStatus();
      setEnabled(status.enabled);
      setAssistantMode(status.mode);
      setGuestLoginRequired(status.guestAccess === 'login_required');
      setStatusError(false);
      setMaxMessageLength(status.maxMessageLength || 600);
      setUsage(status.usage);
      if (status.limits) {
        setMaxAttachmentsPerMessage(status.limits.maxAttachmentsPerMessage);
        setMaxImageBytes(status.limits.maxImageBytes);
        setMaxPdfBytes(status.limits.maxPdfBytes);
      }
      if (status.features) {
        setServerSttEnabled(Boolean(status.features.stt));
        setServerTtsEnabled(Boolean(status.features.tts));
      }
    } catch {
      setStatusError(true);
    }
  }, []);

  // Check real assistant availability on mount and manage once-per-session welcome tooltip
  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  const dismissWelcomeTooltip = useCallback(() => {
    markWelcomeTooltipSeen();
    setWelcomeTooltipVisible(false);
    setWelcomeTooltipPaused(false);
  }, []);

  const openAssistantFromLauncher = useCallback(() => {
    markWelcomeTooltipSeen();
    setWelcomeTooltipVisible(false);
    setWelcomeTooltipPaused(false);
    setMinimized(false);
    setOpen(true);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    if (open) {
      markWelcomeTooltipSeen();
      setWelcomeTooltipVisible(false);
      return;
    }
    if (readWelcomeTooltipSeen()) return;
    const showTimer = window.setTimeout(() => {
      if (readWelcomeTooltipSeen()) return;
      markWelcomeTooltipSeen();
      setWelcomeTooltipVisible(true);
    }, 3200);
    return () => window.clearTimeout(showTimer);
  }, [enabled, open]);

  useEffect(() => {
    if (!welcomeTooltipVisible || welcomeTooltipPaused || open) return;
    const hideTimer = window.setTimeout(() => {
      setWelcomeTooltipVisible(false);
    }, 9000);
    return () => window.clearTimeout(hideTimer);
  }, [welcomeTooltipVisible, welcomeTooltipPaused, open]);

  useEffect(() => {
    if (!welcomeTooltipVisible || open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dismissWelcomeTooltip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [welcomeTooltipVisible, open, dismissWelcomeTooltip]);

  const loadConversations = useCallback(async (q?: string) => {
    setConversationsLoading(true);
    try {
      const res = await api.getAiConversations(q);
      setConversations(res.conversations || []);
    } catch {
      // Keep existing list on transient error
    } finally {
      setConversationsLoading(false);
    }
  }, []);

  const restoreConversation = useCallback(
    async (id: string) => {
      restoredConvIdRef.current = id;
      try {
        const res = await api.getAiConversation(id);
        const conv = res.conversation;
        setConversationId(conv.id);
        setMessages(
          conv.messages.map((m) => ({
            id: m.id,
            serverId: m.id,
            role: m.role,
            content: m.content,
            attachments: m.attachments,
            cards: m.cards,
            stats: m.stats ?? null,
            suggestedFollowUps: m.suggestedFollowUps,
            feedback: m.feedback ?? null,
            interrupted: m.interrupted,
          }))
        );
      } catch (err: unknown) {
        const status = Number((err as any)?.status || 0);
        if (status === 404) {
          restoredConvIdRef.current = null;
          setConversationId(null);
        }
      }
    },
    []
  );

  // When opening, sync status and restore saved conversation if empty
  useEffect(() => {
    if (!open || minimized) return;
    void fetchStatus();
    if (conversationId && messages.length === 0 && restoredConvIdRef.current !== conversationId) {
      void restoreConversation(conversationId);
    }
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [open, minimized, userId, conversationId, messages.length, fetchStatus, restoreConversation]);

  // Load history list when drawer is open or search changes
  useEffect(() => {
    if (!open || !historyOpen) return;
    const handle = window.setTimeout(() => {
      void loadConversations(historySearch);
    }, 160);
    return () => window.clearTimeout(handle);
  }, [open, historyOpen, historySearch, loadConversations]);

  // Smart auto-scroll
  const handleBodyScroll = () => {
    const el = bodyRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 96;
    isNearBottomRef.current = nearBottom;
    setShowScrollBottom(!nearBottom && messages.length > 0);
  };

  useEffect(() => {
    if (!open || minimized || messages.length === 0) return;
    if (isNearBottomRef.current) {
      listEndRef.current?.scrollIntoView({ behavior: sending ? 'auto' : 'smooth', block: 'end' });
    }
  }, [messages, open, minimized, sending]);

  // Escape handling
  useEffect(() => {
    if (!open || minimized) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (cameraOpen) {
          setCameraOpen(false);
          return;
        }
        if (historyOpen) {
          setHistoryOpen(false);
          return;
        }
        if (attachMenuOpen) {
          setAttachMenuOpen(false);
          return;
        }
        if (headerMenuOpen) {
          setHeaderMenuOpen(false);
          return;
        }
        if (showQuickPrompts) {
          setShowQuickPrompts(false);
          return;
        }
        setOpen(false);
        launcherRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, minimized, cameraOpen, historyOpen, attachMenuOpen, headerMenuOpen, showQuickPrompts]);

  // Lock page scroll on mobile while open
  useEffect(() => {
    if (!open || minimized || window.innerWidth >= 768) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open, minimized]);

  // Sync height with mobile soft keyboard
  useEffect(() => {
    if (!open || minimized || window.innerWidth >= 768 || !window.visualViewport) {
      setMobileViewportHeight(null);
      return;
    }
    const vv = window.visualViewport;
    const syncHeight = () => {
      setMobileViewportHeight(vv.height);
    };
    syncHeight();
    vv.addEventListener('resize', syncHeight);
    return () => {
      vv.removeEventListener('resize', syncHeight);
      setMobileViewportHeight(null);
    };
  }, [open, minimized]);

  // Track desktop breakpoint (md) for adaptive expanded sidebar layout
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const sync = () => setIsDesktopMd(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Auto-resize composer cleanly and show scrollbar only when content actually overflows
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = '26px';
    const nextHeight = Math.min(Math.max(el.scrollHeight, 26), 100);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > 100 ? 'auto' : 'hidden';
  }, [input, open, minimized, expanded]);

  const handleUploadFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;
    setComposerNotice(null);
    setAttachMenuOpen(false);

    if (pendingAttachments.length + fileArray.length > maxAttachmentsPerMessage) {
      setComposerNotice(
        isEn
          ? `Maximum ${maxAttachmentsPerMessage} attachments per message.`
          : `الحد الأقصى ${maxAttachmentsPerMessage} مرفقات في الرسالة الواحدة.`
      );
      return;
    }

    setUploadingAttachment(true);
    try {
      for (const file of fileArray) {
        const mime = file.type.toLowerCase();
        const isPdf = mime === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        const isImage =
          mime === 'image/jpeg' ||
          mime === 'image/png' ||
          mime === 'image/webp' ||
          /\.(jpe?g|png|webp)$/i.test(file.name);

        if (!isPdf && !isImage) {
          setComposerNotice(
            isEn
              ? `Unsupported file "${file.name}". Allowed: JPEG, PNG, WebP, or PDF.`
              : `نوع الملف "${file.name}" غير مدعوم. المسموح: JPEG أو PNG أو WebP أو PDF.`
          );
          continue;
        }

        const maxAllowed = isPdf ? maxPdfBytes : maxImageBytes;
        if (file.size > maxAllowed) {
          setComposerNotice(
            isEn
              ? `File "${file.name}" exceeds the ${Math.round(maxAllowed / (1024 * 1024))}MB limit.`
              : `حجم الملف "${file.name}" يتجاوز الحد المسموح (${Math.round(maxAllowed / (1024 * 1024))} ميجابايت).`
          );
          continue;
        }

        const res = await api.uploadAiAttachment(file);
        const localPreviewUrl =
          res.attachment.kind === 'image' ? URL.createObjectURL(file) : undefined;
        setPendingAttachments((prev) => [
          ...prev,
          { meta: res.attachment, localPreviewUrl },
        ]);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      setComposerNotice(
        msg ||
          (isEn ? 'Failed to upload attachment.' : 'تعذر رفع المرفق، حاول مرة أخرى.')
      );
    } finally {
      setUploadingAttachment(false);
    }
  };

  const removePendingAttachment = async (attachmentId: string) => {
    setPendingAttachments((prev) => {
      const target = prev.find((p) => p.meta.id === attachmentId);
      if (target?.localPreviewUrl) {
        URL.revokeObjectURL(target.localPreviewUrl);
      }
      return prev.filter((p) => p.meta.id !== attachmentId);
    });
    try {
      await api.deleteAiAttachment(attachmentId);
    } catch {
      // Ignore deletion errors for ephemeral files
    }
  };

  const stopGeneration = () => {
    abortControllerRef.current?.abort();
  };

  const sendMessage = async (
    rawText: string,
    options?: { regenerate?: boolean; overrideAttachmentIds?: string[] }
  ) => {
    const trimmed = rawText.trim();
    const attachmentIds = options?.overrideAttachmentIds
      ? options.overrideAttachmentIds
      : pendingAttachments.map((p) => p.meta.id);
    const attachedMetas = options?.overrideAttachmentIds
      ? []
      : pendingAttachments.map((p) => p.meta);

    if ((!trimmed && attachmentIds.length === 0) || sending || uploadingAttachment) return;

    const isRegenerate = Boolean(options?.regenerate);
    const userDisplayText = trimmed || (isEn ? 'Analyze attached file(s)' : 'تحليل المرفقات');
    const streamingMsgId = `ai_stream_${Date.now()}`;
    const userMsgId = `usr_${Date.now()}`;

    const history: AiChatHistoryItem[] = (
      isRegenerate
        ? messages.slice(0, Math.max(0, messages.length - 1))
        : messages
    )
      .filter((m) => !m.isError)
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));

    isNearBottomRef.current = true;
    setShowScrollBottom(false);
    setComposerNotice(null);
    setShowQuickPrompts(false);
    setAttachMenuOpen(false);

    if (isRegenerate) {
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        const base = last && last.role === 'assistant' ? prev.slice(0, -1) : prev;
        return [
          ...base,
          {
            id: streamingMsgId,
            role: 'assistant',
            content: '',
            isStreaming: true,
          },
        ];
      });
    } else {
      const userMsg: ChatMessageItem = {
        id: userMsgId,
        role: 'user',
        content: userDisplayText,
        attachments: attachedMetas.length > 0 ? attachedMetas : undefined,
      };
      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: streamingMsgId,
          role: 'assistant',
          content: '',
          isStreaming: true,
        },
      ]);
      setInput('');
      setPendingAttachments((prev) => {
        prev.forEach((p) => {
          if (p.localPreviewUrl) URL.revokeObjectURL(p.localPreviewUrl);
        });
        return [];
      });
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setSending(true);

    try {
      const res = await api.streamAiChat(
        {
          message: trimmed,
          history,
          conversationId,
          attachmentIds,
          pageContext: pageContext
            ? { ...pageContext, locale: isEn ? 'en' : 'ar' }
            : { locale: isEn ? 'en' : 'ar' },
          locale: isEn ? 'en' : 'ar',
          regenerate: isRegenerate,
        },
        {
          signal: controller.signal,
          onMeta: (meta) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamingMsgId
                  ? {
                      ...m,
                      cards: meta.cards ?? m.cards,
                      stats: meta.stats !== undefined ? meta.stats : m.stats,
                    }
                  : m
              )
            );
          },
          onDelta: (chunk) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamingMsgId ? { ...m, content: `${m.content}${chunk}` } : m
              )
            );
          },
        }
      );

      setUsage(res.usage);
      if (res.conversationId) {
        setConversationId(res.conversationId);
      }
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id === userMsgId && res.userMessageId) {
            return {
              ...m,
              serverId: res.userMessageId,
              attachments: res.attachments || m.attachments,
            };
          }
          if (m.id === streamingMsgId) {
            return {
              ...m,
              serverId: res.assistantMessageId,
              content: res.reply,
              cards: res.structured?.listingCards?.length ? res.structured.listingCards : res.cards,
              breederCards:
                res.structured?.breederCards?.length
                  ? res.structured.breederCards
                  : res.breederCards,
              stats: res.structured?.stats ?? res.stats ?? null,
              structured: res.structured,
              suggestedFollowUps:
                res.structured?.followUps?.length
                  ? res.structured.followUps
                  : res.suggestedFollowUps,
              isStreaming: false,
              interrupted: res.interrupted,
            };
          }
          return m;
        })
      );
      if (aiSettings.autoRead && !res.interrupted && res.reply.trim()) {
        void voice.toggleSpeak(streamingMsgId, res.reply);
      }
    } catch (err: unknown) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      if (isAbort) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === streamingMsgId
              ? {
                  ...m,
                  content:
                    m.content ||
                    (isEn ? 'Generation stopped.' : 'تم إيقاف الرد.'),
                  isStreaming: false,
                  interrupted: true,
                }
              : m
          )
        );
      } else {
        const msgText =
          err instanceof Error && err.message
            ? err.message
            : isEn
            ? 'Unable to respond right now. Please try again in a moment.'
            : 'تعذر الحصول على رد الآن، يرجى المحاولة بعد لحظات.';
        setMessages((prev) =>
          prev.map((m) =>
            m.id === streamingMsgId
              ? {
                  ...m,
                  content: msgText,
                  isStreaming: false,
                  isError: true,
                  retryPrompt: trimmed,
                  retryAttachmentIds: attachmentIds.length ? attachmentIds : undefined,
                }
              : m
          )
        );
      }
    } finally {
      abortControllerRef.current = null;
      setSending(false);
    }
  };

  const handleRegenerate = () => {
    if (sending) return;
    let lastUserMsg: ChatMessageItem | undefined;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'user') {
        lastUserMsg = messages[i];
        break;
      }
    }
    if (!lastUserMsg) return;
    void sendMessage(lastUserMsg.content, {
      regenerate: true,
      overrideAttachmentIds: lastUserMsg.attachments?.map((a) => a.id),
    });
  };

  const handleCopyMessage = async (msgId: string, content: string) => {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(content);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = content;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '0';
        ta.style.left = '0';
        ta.style.width = '1px';
        ta.style.height = '1px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus({ preventScroll: true });
        ta.select();
        ta.setSelectionRange(0, ta.value.length);
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setCopiedId(msgId);
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === msgId ? null : cur));
      }, 1800);
    }
  };

  const handleFeedback = async (msg: ChatMessageItem, nextVal: 'up' | 'down') => {
    const toggled: AiFeedbackValue = msg.feedback === nextVal ? null : nextVal;
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, feedback: toggled } : m))
    );
    const targetMsgId = msg.serverId || msg.id;
    if (conversationId && targetMsgId) {
      try {
        await api.sendAiFeedback(conversationId, targetMsgId, toggled);
      } catch {
        // Keep optimistic UI feedback even if server record missed
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleComposerChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setInput(val);
    if (val === '/') {
      setShowQuickPrompts(true);
    } else if (showQuickPrompts && !val.startsWith('/')) {
      setShowQuickPrompts(false);
    }
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(e.clipboardData?.files || []);
    if (files.length > 0) {
      e.preventDefault();
      void handleUploadFiles(files);
    }
  };

  const handleCardClick = (listingId: string) => {
    onSelectListing(listingId);
    if (window.innerWidth < 768) {
      setOpen(false);
    }
  };

  const handleRouteAction = (target: PageView, fallbackPrompt: string) => {
    if (onNavigate) {
      onNavigate(target);
      setOpen(false);
      return;
    }
    void sendMessage(fallbackPrompt);
  };

  const routeToPageView = (route: string): PageView | null => {
    const clean = route.split('?')[0]?.trim() || '';
    if (!clean || clean === '/' || clean === 'widget:ai') return 'home';
    if (clean.startsWith('policy:')) return 'help';
    const slug = clean.replace(/^\//, '').split('/')[0];
    const allowed: PageView[] = [
      'home',
      'listings',
      'add',
      'services',
      'breeds',
      'breeders',
      'commission',
      'weights',
      'feast',
      'transport',
      'rules',
      'how',
      'dashboard',
      'messages',
      'login',
      'help',
      'contact',
    ];
    return (allowed as string[]).includes(slug) ? (slug as PageView) : null;
  };

  const handleStructuredLink = (link: AiStructuredLink) => {
    const page = routeToPageView(link.route);
    if (page) {
      handleRouteAction(page, isEn ? link.labelEn : link.labelAr);
      return;
    }
    void sendMessage(isEn ? link.labelEn : link.labelAr);
  };

  const handleNewConversation = () => {
    abortControllerRef.current?.abort();
    voice.cancelRecording();
    voice.stopSpeaking();
    setSending(false);
    restoredConvIdRef.current = null;
    setConversationId(null);
    setMessages([]);
    setInput('');
    setPendingAttachments((prev) => {
      prev.forEach((p) => {
        if (p.localPreviewUrl) URL.revokeObjectURL(p.localPreviewUrl);
      });
      return [];
    });
    setShowQuickPrompts(false);
    setComposerNotice(null);
    setHistoryOpen(false);
    window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
  };

  const handleMinimize = () => {
    setMinimized(true);
    setHeaderMenuOpen(false);
    setAttachMenuOpen(false);
  };

  const handleRestoreFromMinimized = () => {
    setMinimized(false);
    setOpen(true);
  };

  const closeAssistant = () => {
    setMinimized(false);
    setOpen(false);
    setHeaderMenuOpen(false);
    setAttachMenuOpen(false);
    window.setTimeout(() => {
      launcherRef.current?.focus();
    }, 240);
  };

  const openCamera = () => {
    setAttachMenuOpen(false);
    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function'
    ) {
      setCameraOpen(true);
    } else {
      cameraInputRef.current?.click();
    }
  };

  if (!enabled) return null;

  const isQuotaExhausted = usage !== null && usage.remainingToday <= 0;
  const availabilityState: 'ready' | 'thinking' | 'unavailable' = sending
    ? 'thinking'
    : !enabled ||
      assistantMode === 'unconfigured' ||
      statusError ||
      isQuotaExhausted ||
      guestLoginRequired
    ? 'unavailable'
    : 'ready';

  const brandTitle = isEn ? 'RIFAD Assistant' : 'مساعد رِفاد';
  const brandSubtitle =
    availabilityState === 'thinking'
      ? isEn
        ? 'Analyzing & searching...'
        : 'جاري البحث والتحليل...'
      : availabilityState === 'unavailable'
      ? guestLoginRequired
        ? isEn
          ? 'Sign in to chat'
          : 'سجّل الدخول للمحادثة'
        : isQuotaExhausted
        ? isEn
          ? 'Daily limit reached'
          : 'تم بلوغ الحد اليومي'
        : isEn
        ? 'Temporarily unavailable'
        : 'غير متاح حالياً'
      : isEn
      ? 'Available to help'
      : 'متاح لمساعدتك';

  const quickSuggestionChips: Array<{
    key: string;
    icon: 'plus' | 'chart' | 'cols' | 'tag';
    label: string;
    onClick: () => void;
  }> = isEn
    ? [
        {
          key: 'post',
          icon: 'plus',
          label: 'How do I post a listing?',
          onClick: () =>
            void sendMessage(
              'Help me draft a clear livestock listing with breed, age, weight, price, and confirmation steps before publishing.'
            ),
        },
        {
          key: 'prices',
          icon: 'chart',
          label: "Today's market prices",
          onClick: () => void sendMessage('كم أسعار النعيمي والحري والنجدي الحالية؟'),
        },
        {
          key: 'compare',
          icon: 'cols',
          label: 'Compare breeds',
          onClick: () => void sendMessage('قارن لي بين النعيمي والحري والنجدي للذبح والتربية'),
        },
        {
          key: 'search',
          icon: 'tag',
          label: 'Naimi listings',
          onClick: () => void sendMessage('أبي إعلانات نعيمي بالرياض متوفرة حالياً'),
        },
        {
          key: 'camels',
          icon: 'tag',
          label: 'Camels, cattle & sires',
          onClick: () => void sendMessage('وش الإعلانات المتوفرة حالياً للإبل والفحول والأبقار؟'),
        },
        {
          key: 'feast',
          icon: 'chart',
          label: 'Feast budget calculator',
          onClick: () => handleRouteAction('feast', 'كيف أقدر عدد الذبائح للوليمة؟'),
        },
      ]
    : [
        {
          key: 'post',
          icon: 'plus',
          label: 'كيف أضيف إعلاني؟',
          onClick: () =>
            void sendMessage('ساعدني في صياغة إعلان مواشي جديد في رِفاد مع مراجعة التفاصيل قبل النشر'),
        },
        {
          key: 'prices',
          icon: 'chart',
          label: 'أسعار السوق اليوم',
          onClick: () => void sendMessage('كم أسعار النعيمي والحري والنجدي الحالية؟'),
        },
        {
          key: 'compare',
          icon: 'cols',
          label: 'مقارنة السلالات',
          onClick: () => void sendMessage('قارن لي بين النعيمي والحري والنجدي للذبح والتربية'),
        },
        {
          key: 'search',
          icon: 'tag',
          label: 'إعلانات النعيمي',
          onClick: () => void sendMessage('أبي إعلانات نعيمي بالرياض متوفرة حالياً'),
        },
        {
          key: 'camels',
          icon: 'tag',
          label: 'إبل وفحول وأبقار',
          onClick: () => void sendMessage('وش الإعلانات المتوفرة حالياً للإبل والفحول والأبقار؟'),
        },
        {
          key: 'feast',
          icon: 'chart',
          label: 'حاسبة الولائم',
          onClick: () => handleRouteAction('feast', 'كيف أقدر عدد الذبائح للوليمة؟'),
        },
      ];

  const promptShortcuts = isEn
    ? [
        { label: 'Naimi listings in Riyadh', prompt: 'أبي نعيمي بالرياض' },
        { label: 'Harri & Najdi prices', prompt: 'كم أسعار الحري والنجدي؟' },
        {
          label: 'Open add listing page',
          action: () => handleRouteAction('add', 'كيف أضيف إعلان جديد في رِفاد؟'),
        },
        {
          label: 'Feast budget calculator',
          action: () => handleRouteAction('feast', 'كيف أقدر عدد الذبائح للوليمة؟'),
        },
      ]
    : [
        { label: 'إعلانات النعيمي في الرياض', prompt: 'أبي نعيمي بالرياض' },
        { label: 'أسعار الحري والنجدي اليوم', prompt: 'كم أسعار الحري والنجدي؟' },
        {
          label: 'الانتقال لصفحة إضافة إعلان',
          action: () => handleRouteAction('add', 'كيف أضيف إعلان جديد في رِفاد؟'),
        },
        {
          label: 'حاسبة ميزانية الولائم والذبائح',
          action: () => handleRouteAction('feast', 'كيف أقدر عدد الذبائح للوليمة؟'),
        },
      ];

  const showCharCounter = input.length >= Math.floor(maxMessageLength * 0.7);
  const bottomLauncherOffset =
    offsetForBottomBar === 'detail'
      ? 'bottom-[calc(5.85rem+env(safe-area-inset-bottom))] lg:bottom-6'
      : offsetForBottomBar
      ? 'bottom-[calc(5.75rem+env(safe-area-inset-bottom))] md:bottom-6'
      : 'bottom-[max(1.35rem,env(safe-area-inset-bottom))] sm:bottom-6';

  const lastAssistantIndex = messages.reduce(
    (lastIdx, m, idx) => (m.role === 'assistant' ? idx : lastIdx),
    -1
  );
  const useExpandedSidebar = expanded && isDesktopMd;

  return (
    <MotionConfig reducedMotion="user">
      {/* Minimized Floating Pill */}
      <AnimatePresence>
        {open && minimized && (
          <motion.div
            key="ai-minimized-pill"
            dir={dir}
            data-testid="ai-minimized-pill"
            initial={{ opacity: 0, y: 14, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className={`fixed right-4 sm:right-6 z-40 flex items-center gap-2 rounded-full bg-[#3D2E20] text-white border border-[#C79A54]/45 shadow-[0_12px_30px_rgba(61,46,32,0.35)] px-3 py-1.5 ${bottomLauncherOffset}`}
          >
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={handleRestoreFromMinimized}
              data-testid="ai-minimized-restore"
              className="flex items-center gap-2 text-xs font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C79A54]"
            >
              <AiAssistantIcon animated className="w-7 h-7 shrink-0" />
              <span className="max-w-[140px] truncate">{brandTitle}</span>
              {sending && (
                <Loader2 size={13} className="animate-spin text-[#E4D1AB]" aria-hidden="true" />
              )}
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={closeAssistant}
              aria-label={isEn ? 'Close assistant' : 'إغلاق المساعد'}
              className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer"
            >
              <X size={13} aria-hidden="true" />
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating AI Assistant Launcher Button & Once-Per-Session Welcome Tooltip */}
      <AnimatePresence>
        {!open && (
          <motion.div
            key="ai-floating-launcher-wrap"
            dir={dir}
            initial={{ opacity: 0, y: 12, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.86 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className={`fixed right-4 sm:right-6 z-40 ${bottomLauncherOffset}`}
          >
            <AnimatePresence>
              {welcomeTooltipVisible && (
                <motion.div
                  key="ai-welcome-tooltip"
                  role="region"
                  aria-label={isEn ? 'Assistant welcome tip' : 'رسالة ترحيب مساعد رِفاد الذكي'}
                  data-testid="ai-welcome-tooltip"
                  initial={{ opacity: 0, y: 8, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.95 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                  style={{ transformOrigin: 'bottom right' }}
                  onMouseEnter={() => setWelcomeTooltipPaused(true)}
                  onMouseLeave={() => setWelcomeTooltipPaused(false)}
                  onFocusCapture={() => setWelcomeTooltipPaused(true)}
                  onBlurCapture={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                      setWelcomeTooltipPaused(false);
                    }
                  }}
                  className="absolute bottom-full right-0 mb-3 w-[min(272px,calc(100vw-2rem))] rounded-2xl border border-[#E7E2DB] dark:border-[#3E2E1E] bg-white dark:bg-[#211810] text-[#1A140D] dark:text-[#F5EFE4] shadow-[0_16px_38px_-10px_rgba(61,46,32,0.22)] dark:shadow-[0_18px_42px_-10px_rgba(0,0,0,0.65)]"
                >
                  <div className="flex items-start gap-2.5 p-3">
                    <button
                      type="button"
                      onClick={openAssistantFromLauncher}
                      className="flex-1 min-w-0 text-start cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C79A54] rounded-lg"
                    >
                      <p className="font-display text-[13px] font-extrabold text-[#1A140D] dark:text-[#F5EFE4] leading-snug">
                        {isEn ? 'RIFAD Smart Assistant' : 'مساعد رِفاد الذكي'}
                      </p>
                      <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#5C5348] dark:text-[#CBBCA4]">
                        {isEn
                          ? 'How can I help? Ask about breeds, prices, or listings.'
                          : 'كيف أقدر أساعدك؟ اسألني عن السلالات والأسعار والإعلانات.'}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={dismissWelcomeTooltip}
                      aria-label={isEn ? 'Dismiss tip' : 'إغلاق التلميح'}
                      data-testid="ai-welcome-tooltip-dismiss"
                      className="w-6 h-6 rounded-lg text-[#5C5348] dark:text-[#CBBCA4] hover:text-[#1A140D] dark:hover:text-[#F5EFE4] hover:bg-[#F3ECE0] dark:hover:bg-[#2C2015] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                    >
                      <X size={13} aria-hidden="true" />
                    </button>
                  </div>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-[5px] right-[20px] h-2.5 w-2.5 rotate-45 border-b border-r border-[#E7E2DB] dark:border-[#3E2E1E] bg-white dark:bg-[#211810]"
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button
              ref={launcherRef}
              type="button"
              onClick={openAssistantFromLauncher}
              whileTap={{ scale: 0.96 }}
              aria-label={
                isEn
                  ? 'RIFAD Smart Assistant — How can I help you?'
                  : 'مساعد رِفاد الذكي — كيف أقدر أساعدك؟'
              }
              aria-haspopup="dialog"
              aria-expanded={open}
              title={isEn ? 'RIFAD Smart Assistant' : 'مساعد رِفاد الذكي'}
              data-testid="ai-assistant-launcher"
              className="ai-launcher-shell group cursor-pointer focus-visible:outline-none"
            >
              {/* Pill backdrop revealed smoothly toward the left on hover/focus (leaves icon with ONLY ONE gold circle) */}
              <span aria-hidden="true" className="ai-launcher-pill-bg" />

              {/* Circular icon with ambient golden halo, pulse ring, and floating breath */}
              <span className="relative z-10 flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full">
                <span
                  aria-hidden="true"
                  className="ai-launcher-ring pointer-events-none absolute inset-0 rounded-full border-[1.5px] border-[#C79A54]/70"
                />
                <span
                  aria-hidden="true"
                  className="ai-launcher-halo pointer-events-none absolute -inset-2 rounded-full bg-[radial-gradient(circle,rgba(199,154,84,0.52)_0%,rgba(61,46,32,0.24)_46%,rgba(61,46,32,0)_72%)]"
                />
                <span className="ai-launcher-breathe relative z-10 flex h-[52px] w-[52px] items-center justify-center">
                  <AiAssistantIcon animated className="h-[52px] w-[52px] drop-shadow-[0_8px_18px_rgba(61,46,32,0.34)]" />
                </span>
              </span>

              {/* Smooth leftward pill text reveal on hover */}
              <span className="ai-launcher-label-wrap">
                <span className="ai-launcher-label-inner">
                  <span className="ai-launcher-label-copy flex flex-col justify-center text-start leading-tight">
                    <span className="font-display text-[13px] font-extrabold text-white">
                      {isEn ? 'RIFAD Smart Assistant' : 'مساعد رِفاد الذكي'}
                    </span>
                    <span className="text-[11px] font-medium text-[#E4D1AB]">
                      {isEn ? 'How can I help you?' : 'كيف أقدر أساعدك؟'}
                    </span>
                  </span>
                </span>
              </span>
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* AI Assistant Floating Chat Window */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && !minimized && (
              <>
                <motion.div
                  key="ai-dialog-backdrop"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="fixed inset-0 z-[110] bg-black/25 backdrop-blur-[1px]"
                  onClick={closeAssistant}
                  aria-hidden="true"
                />

                <motion.section
                  key="ai-assistant-dialog"
                  role="dialog"
                  aria-modal="true"
                  aria-label={brandTitle}
                  data-testid="ai-assistant-dialog"
                  dir={dir}
                  tabIndex={-1}
                  initial={{ opacity: 0, x: 32 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 32 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 32, mass: 0.85 }}
                  style={{
                    ...(!isDesktopMd && mobileViewportHeight
                      ? { height: `${mobileViewportHeight}px` }
                      : {}),
                  }}
                  className={`aiw-panel ${expanded ? 'aiw-panel--expanded' : ''}`}
                >
                  {/* Header matching assistant-chat.html */}
                  <header className="aiw-hd" data-testid="ai-assistant-header">
                    <div className="aiw-av" aria-hidden="true">
                      <AiwBotIcon />
                      <AiwSparkleIcon />
                    </div>
                    <div className="aiw-ttl">
                      <b>{brandTitle}</b>
                      <span
                        className="aiw-st"
                        data-state={availabilityState}
                        data-testid="ai-availability-indicator"
                      >
                        {brandSubtitle}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setHistoryOpen((prev) => !prev);
                        setHeaderMenuOpen(false);
                      }}
                      aria-label={isEn ? 'Previous conversations' : 'المحادثات السابقة'}
                      title={isEn ? 'Previous conversations' : 'المحادثات السابقة'}
                      aria-pressed={historyOpen}
                      data-testid="ai-header-history"
                      className={`aiw-ib ${historyOpen ? 'is-active' : ''}`}
                    >
                      <AiwHistIcon />
                    </button>
                    <button
                      type="button"
                      onClick={handleNewConversation}
                      disabled={sending && messages.length === 0}
                      aria-label={isEn ? 'New conversation' : 'محادثة جديدة'}
                      title={isEn ? 'New conversation' : 'محادثة جديدة'}
                      data-testid="ai-header-new"
                      className="aiw-ib"
                    >
                      <AiwPenIcon />
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpanded((prev) => !prev)}
                      aria-label={
                        expanded
                          ? isEn
                            ? 'Standard width'
                            : 'تصغير العرض'
                          : isEn
                          ? 'Expand'
                          : 'توسيع'
                      }
                      title={
                        expanded
                          ? isEn
                            ? 'Standard width'
                            : 'تصغير العرض'
                          : isEn
                          ? 'Expand'
                          : 'توسيع'
                      }
                      data-testid="ai-header-expand"
                      className="aiw-ib hidden md:grid"
                    >
                      <AiwExpIcon />
                    </button>
                    <button
                      type="button"
                      onClick={closeAssistant}
                      aria-label={isEn ? 'Close' : 'إغلاق'}
                      title={isEn ? 'Close' : 'إغلاق'}
                      data-testid="ai-header-close"
                      className="aiw-ib"
                    >
                      <AiwCloseIcon />
                    </button>
                  </header>

                  {/* Main Workspace: Optional Collapsible History Sidebar + Chat Column */}
                  <div className="relative flex-1 min-h-0 flex overflow-hidden">
                    {useExpandedSidebar && (
                      <AiConversationDrawer
                        variant="sidebar"
                        open={historyOpen}
                        isEn={isEn}
                        conversations={conversations}
                        loading={conversationsLoading}
                        activeConversationId={conversationId}
                        searchQuery={historySearch}
                        onSearchChange={setHistorySearch}
                        onSelect={(id) => void restoreConversation(id)}
                        onNewConversation={handleNewConversation}
                        onRename={async (id, title) => {
                          const res = await api.renameAiConversation(id, title);
                          setConversations((prev) =>
                            prev.map((c) => (c.id === id ? res.conversation : c))
                          );
                        }}
                        onDelete={async (id) => {
                          await api.deleteAiConversation(id);
                          setConversations((prev) => prev.filter((c) => c.id !== id));
                          if (conversationId === id) {
                            handleNewConversation();
                          }
                        }}
                        onClose={() => setHistoryOpen(false)}
                      />
                    )}

                    {/* Main Chat Column */}
                    <div className="relative flex-1 min-w-0 min-h-0 flex flex-col">
                      <div className="relative flex-1 min-h-0 flex flex-col">
                        {/* Scrollable Messages / Welcome Area */}
                        <div
                          ref={bodyRef}
                          onScroll={handleBodyScroll}
                          data-testid="ai-assistant-body"
                          className="aiw-sc souq-thin-scrollbar"
                          aria-live="polite"
                        >
                          <div className="aiw-sc-inner">
                            {/* Always-present greeting assistant message matching assistant-chat.html */}
                            <div
                              className="aiw-m a"
                              style={{ marginBottom: messages.length === 0 ? 8 : 16 }}
                              data-testid="ai-welcome-bubble"
                            >
                              <div className="aiw-av" aria-hidden="true">
                                <AiwBotIcon />
                              </div>
                              <div className="aiw-col">
                                <div className="aiw-bb">
                                  {isEn ? (
                                    <>
                                      <h4>Welcome to RIFAD 👋</h4>
                                      <p>
                                        I&apos;m your smart assistant for livestock markets and breeds, answering from real market data.
                                      </p>
                                      <p>
                                        <b>How can I help you today?</b>
                                      </p>
                                    </>
                                  ) : (
                                    <>
                                      <h4>حيّاك الله في رِفاد 👋</h4>
                                      <p>
                                        أنا مساعدك الذكي لأسواق المواشي والسلالات، أجاوبك من بيانات السوق الفعلية.
                                      </p>
                                      <p>
                                        <b>كيف أقدر أساعدك اليوم؟</b>
                                      </p>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Quick Starter Pills (shown before first user message) */}
                            {messages.length === 0 && (
                              <div id="aiw-wel">
                                <div className="aiw-lab">
                                  {isEn ? 'Start with a quick question' : 'ابدأ بسؤال سريع'}
                                </div>
                                <div
                                  className="aiw-gr"
                                  role="group"
                                  aria-label={isEn ? 'Quick assistant suggestions' : 'اقتراحات سريعة'}
                                  data-testid="ai-quick-actions-grid"
                                >
                                  {quickSuggestionChips.map(({ key, icon, label, onClick }) => (
                                    <button
                                      key={key}
                                      type="button"
                                      disabled={sending}
                                      onClick={onClick}
                                      data-testid={`ai-quick-card-${key}`}
                                      className="aiw-sg"
                                    >
                                      <div className="aiw-ic">
                                        <AiwStarterIcon kind={icon} />
                                      </div>
                                      <div>
                                        <b>{label}</b>
                                      </div>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Active Conversation Messages */}
                            {messages.length > 0 && (
                              <div>
                                {messages.map((msg, idx) => {
                                  const isLastAssistant = idx === lastAssistantIndex;
                                  const isSpeakingThis = voice.playingMessageId === msg.id;
                                  const isLoadingSpeechThis = voice.ttsLoadingId === msg.id;

                                  if (msg.role === 'user') {
                                    return (
                                      <div key={msg.id} className="aiw-m u">
                                        {msg.attachments && msg.attachments.length > 0 && (
                                          <div className="flex flex-wrap justify-end gap-1.5 max-w-[85%]">
                                            {msg.attachments.map((att) =>
                                              att.kind === 'image' ? (
                                                <div
                                                  key={att.id}
                                                  className="w-20 h-20 rounded-xl overflow-hidden border border-[#eee3d5] dark:border-[#3e2e1e] bg-white dark:bg-[#211810]"
                                                >
                                                  <img
                                                    src={att.url}
                                                    alt={att.name}
                                                    className="w-full h-full object-cover"
                                                  />
                                                </div>
                                              ) : (
                                                <div
                                                  key={att.id}
                                                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#eee3d5] dark:border-[#3e2e1e] bg-white dark:bg-[#211810] px-2.5 py-1.5 text-[11px] font-semibold"
                                                >
                                                  <FileText
                                                    size={13}
                                                    className="text-[#c19a4b]"
                                                    aria-hidden="true"
                                                  />
                                                  <span className="max-w-[140px] truncate">{att.name}</span>
                                                </div>
                                              )
                                            )}
                                          </div>
                                        )}
                                        <div className="aiw-bb">{msg.content}</div>
                                      </div>
                                    );
                                  }

                                  return (
                                    <div key={msg.id} className="aiw-m a">
                                      <div className="aiw-av" aria-hidden="true">
                                        <AiwBotIcon />
                                      </div>
                                      <div className="aiw-col">
                                        <div
                                          className={`aiw-bb ${msg.isError ? 'aiw-bb--error' : ''}`}
                                        >
                                          {msg.isStreaming && !msg.content ? (
                                            <span
                                              className="aiw-dots"
                                              data-testid="ai-thinking-indicator"
                                              aria-label={isEn ? 'Thinking' : 'جاري التفكير'}
                                            >
                                              <i />
                                              <i />
                                              <i />
                                            </span>
                                          ) : msg.isError ? (
                                            <p className="whitespace-pre-wrap">{msg.content}</p>
                                          ) : (
                                            <div>
                                              <SafeMarkdown content={msg.content} />
                                              {msg.isStreaming && (
                                                <span
                                                  aria-hidden="true"
                                                  className="inline-block w-1.5 h-3.5 ms-1 align-middle bg-[#c19a4b] animate-pulse"
                                                />
                                              )}
                                            </div>
                                          )}

                                          {msg.interrupted && !msg.isError && (
                                            <p className="mt-1.5 text-[11px] font-medium text-[#7a695d] dark:text-[#cbbca4]">
                                              {isEn ? 'Stopped by user' : 'تم إيقاف التوليد'}
                                            </p>
                                          )}

                                          {msg.isError && msg.retryPrompt !== undefined && (
                                            <div className="mt-2">
                                              <button
                                                type="button"
                                                disabled={sending}
                                                onClick={() =>
                                                  void sendMessage(msg.retryPrompt!, {
                                                    overrideAttachmentIds: msg.retryAttachmentIds,
                                                  })
                                                }
                                                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white dark:bg-[#241A11] border border-red-200 dark:border-red-800 text-xs font-semibold text-red-800 dark:text-red-200 hover:bg-red-100/70 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                                              >
                                                <RotateCcw size={12} aria-hidden="true" />
                                                <span>{isEn ? 'Try again' : 'إعادة المحاولة'}</span>
                                              </button>
                                            </div>
                                          )}
                                        </div>

                                        {/* Real Marketplace Stats Summary Card */}
                                        {msg.stats && msg.stats.count > 0 && (
                                          <div
                                            data-testid="ai-market-stats-card"
                                            className="aiw-stat"
                                          >
                                            <div className="flex items-center justify-between gap-2 mb-1.5">
                                              <small className="flex items-center gap-1.5 font-semibold">
                                                <TrendingUp
                                                  size={13}
                                                  className="text-[#c19a4b]"
                                                  aria-hidden="true"
                                                />
                                                <span>
                                                  {isEn ? 'Live Market Stats' : 'إحصائيات السوق الفعلية'}
                                                  {msg.stats.breedName ? ` · ${msg.stats.breedName}` : ''}
                                                  {msg.stats.regionName ? ` (${msg.stats.regionName})` : ''}
                                                </span>
                                              </small>
                                              <small className="font-semibold">
                                                {isEn ? `${msg.stats.count} listings` : `${msg.stats.count} إعلان`}
                                              </small>
                                            </div>
                                            <div className="grid grid-cols-3 gap-2 text-center pt-1">
                                              <div className="rounded-lg bg-[#fbf8f4] dark:bg-[#18110b] px-2 py-1 border border-[#eee3d5] dark:border-[#3e2e1e]">
                                                <small className="block">{isEn ? 'Min' : 'الأدنى'}</small>
                                                <b className="!text-[14px] tabular-nums">
                                                  {formatPriceSar(msg.stats.minPrice)}
                                                </b>
                                              </div>
                                              <div className="rounded-lg bg-[#fbf8f4] dark:bg-[#18110b] px-2 py-1 border border-[#eee3d5] dark:border-[#3e2e1e]">
                                                <small className="block">{isEn ? 'Avg' : 'المتوسط'}</small>
                                                <b className="!text-[14px] tabular-nums">
                                                  {formatPriceSar(msg.stats.avgPrice)}
                                                </b>
                                              </div>
                                              <div className="rounded-lg bg-[#fbf8f4] dark:bg-[#18110b] px-2 py-1 border border-[#eee3d5] dark:border-[#3e2e1e]">
                                                <small className="block">{isEn ? 'Max' : 'الأعلى'}</small>
                                                <b className="!text-[14px] tabular-nums">
                                                  {formatPriceSar(msg.stats.maxPrice)}
                                                </b>
                                              </div>
                                            </div>
                                          </div>
                                        )}

                                        {msg.structured?.calculator?.route && (
                                          <div
                                            className="mt-2 rounded-xl border border-dashed border-[#d4b87a] dark:border-[#5c4528] bg-[#fffaf3] dark:bg-[#1a120c] px-3 py-2 text-start"
                                            data-testid="ai-structured-calculator"
                                          >
                                            <p className="text-[12px] text-[#6b4b2a] dark:text-[#e8dcc8] mb-1.5">
                                              {isEn ? 'Suggested calculator' : 'حاسبة مقترحة'}
                                            </p>
                                            <button
                                              type="button"
                                              className="text-[13px] font-bold text-[#8a6424] dark:text-[#e6c891] underline-offset-2 hover:underline"
                                              onClick={() =>
                                                handleStructuredLink({
                                                  route: msg.structured!.calculator!.route,
                                                  labelAr: msg.structured!.calculator!.labelAr,
                                                  labelEn: msg.structured!.calculator!.labelEn,
                                                })
                                              }
                                            >
                                              {isEn
                                                ? msg.structured.calculator.labelEn
                                                : msg.structured.calculator.labelAr}
                                            </button>
                                          </div>
                                        )}

                                        {msg.structured?.links && msg.structured.links.length > 0 && (
                                          <div
                                            className="mt-2 flex flex-wrap gap-1.5"
                                            data-testid="ai-structured-links"
                                          >
                                            {msg.structured.links.map((link) => (
                                              <button
                                                key={`${link.route}-${link.labelAr}`}
                                                type="button"
                                                className="text-[12px] rounded-full border border-[#e5d7c3] dark:border-[#3e2e1e] px-2.5 py-1 bg-white dark:bg-[#18110b] text-[#6b4b2a] dark:text-[#e8dcc8] hover:border-[#c19a4b]"
                                                onClick={() => handleStructuredLink(link)}
                                              >
                                                {isEn ? link.labelEn : link.labelAr}
                                              </button>
                                            ))}
                                          </div>
                                        )}

                                        {msg.breederCards && msg.breederCards.length > 0 && (
                                          <div
                                            className="mt-2 space-y-2"
                                            data-testid="ai-breeder-cards"
                                          >
                                            {msg.breederCards.map((b) => (
                                              <button
                                                key={b.userId}
                                                type="button"
                                                data-testid={`ai-breeder-card-${b.userId}`}
                                                onClick={() => handleRouteAction('breeders', b.displayName)}
                                                className="w-full flex items-center gap-3 rounded-xl border border-[#eee3d5] dark:border-[#3e2e1e] bg-white dark:bg-[#18110b] hover:border-[#c19a4b] p-2.5 text-start"
                                              >
                                                <ShieldCheck
                                                  size={18}
                                                  className="text-emerald-700 dark:text-emerald-400 shrink-0"
                                                  aria-hidden
                                                />
                                                <div className="min-w-0 flex-1">
                                                  <p className="text-[13px] font-bold truncate text-[#4a2c1b] dark:text-[#f5efe4]">
                                                    {b.displayName}
                                                  </p>
                                                  <p className="text-[11px] text-[#7a6552] dark:text-[#c4b5a3] truncate">
                                                    {[b.city, b.specialty].filter(Boolean).join(' · ')}
                                                    {b.ratingCount > 0 && b.rating != null
                                                      ? ` · ${b.rating.toFixed(1)} (${b.ratingCount})`
                                                      : isEn
                                                        ? ' · No reviews yet'
                                                        : ' · لا توجد تقييمات بعد'}
                                                  </p>
                                                </div>
                                              </button>
                                            ))}
                                          </div>
                                        )}

                                        {/* Real Marketplace Listing Cards */}
                                        {msg.cards && msg.cards.length > 0 && (
                                          <div
                                            className="mt-2 space-y-2"
                                            data-testid="ai-listing-cards"
                                          >
                                            {msg.cards.map((card) => {
                                              const metaParts = [
                                                card.categoryName,
                                                card.breedName,
                                                card.city,
                                              ]
                                                .filter(Boolean)
                                                .join(' · ');
                                              return (
                                                <button
                                                  key={card.id}
                                                  type="button"
                                                  onClick={() => handleCardClick(card.id)}
                                                  data-testid={`ai-listing-card-${card.id}`}
                                                  className="group w-full flex items-center gap-3 rounded-xl border border-[#eee3d5] dark:border-[#3e2e1e] bg-white dark:bg-[#18110b] hover:border-[#c19a4b] hover:shadow-[0_6px_16px_-8px_rgba(74,44,27,0.18)] p-2.5 transition-[border-color,box-shadow] duration-150 cursor-pointer text-start"
                                                >
                                                  {card.imageUrl && (
                                                    <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[#f5ede3] dark:bg-[#2c2015]">
                                                      <SafeImage
                                                        src={card.imageUrl}
                                                        alt={card.title}
                                                        width={48}
                                                        height={48}
                                                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                                                      />
                                                    </div>
                                                  )}

                                                  <div className="flex-1 min-w-0 space-y-0.5">
                                                    <div className="flex items-center gap-1">
                                                      <p className="text-[13px] font-bold text-[#4a2c1b] dark:text-[#f5efe4] truncate">
                                                        {card.title}
                                                      </p>
                                                      {card.sellerVerified && (
                                                        <ShieldCheck
                                                          size={13}
                                                          className="text-emerald-700 dark:text-emerald-400 shrink-0"
                                                          aria-label={
                                                            isEn ? 'Verified breeder' : 'مربي موثق'
                                                          }
                                                        />
                                                      )}
                                                    </div>

                                                    {metaParts && (
                                                      <p className="text-[11px] text-[#7a695d] dark:text-[#cbbca4] truncate">
                                                        {metaParts}
                                                      </p>
                                                    )}

                                                    <p className="text-xs font-extrabold text-[#7a5a1c] dark:text-[#e6c891] tabular-nums">
                                                      {formatPriceSar(card.priceAmount)}
                                                    </p>
                                                  </div>

                                                  <span className="shrink-0 inline-flex items-center gap-0.5 text-xs font-bold text-[#7a5a1c] dark:text-[#e6c891] whitespace-nowrap">
                                                    <span className="group-hover:underline">
                                                      {isEn ? 'View' : 'عرض'}
                                                    </span>
                                                    <ListingArrow size={12} aria-hidden="true" />
                                                  </span>
                                                </button>
                                              );
                                            })}
                                          </div>
                                        )}

                                        {/* Action Bar (.aiw-act) */}
                                        {!msg.isStreaming && !msg.isError && msg.content && (
                                          <div className="aiw-act">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                void handleCopyMessage(msg.id, msg.content)
                                              }
                                              aria-label={isEn ? 'Copy response' : 'نسخ'}
                                              title={isEn ? 'Copy' : 'نسخ'}
                                              data-testid={`ai-msg-copy-${msg.id}`}
                                              className={copiedId === msg.id ? 'is-active' : ''}
                                            >
                                              {copiedId === msg.id ? (
                                                <Check size={15} aria-hidden="true" />
                                              ) : (
                                                <AiwCopyIcon />
                                              )}
                                            </button>

                                            <button
                                              type="button"
                                              onClick={() => void handleFeedback(msg, 'up')}
                                              aria-label={isEn ? 'Helpful response' : 'مفيد'}
                                              aria-pressed={msg.feedback === 'up'}
                                              title={isEn ? 'Helpful' : 'مفيد'}
                                              data-testid={`ai-msg-like-${msg.id}`}
                                              className={msg.feedback === 'up' ? 'is-active' : ''}
                                            >
                                              <AiwThumbIcon />
                                            </button>

                                            <button
                                              type="button"
                                              onClick={() => void handleFeedback(msg, 'down')}
                                              aria-label={isEn ? 'Unhelpful response' : 'غير مفيد'}
                                              aria-pressed={msg.feedback === 'down'}
                                              title={isEn ? 'Not helpful' : 'غير مفيد'}
                                              data-testid={`ai-msg-dislike-${msg.id}`}
                                              className={
                                                msg.feedback === 'down'
                                                  ? 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30'
                                                  : ''
                                              }
                                            >
                                              <AiwThumbIcon down />
                                            </button>

                                            {isLastAssistant && (
                                              <button
                                                type="button"
                                                disabled={sending}
                                                onClick={handleRegenerate}
                                                aria-label={isEn ? 'Regenerate response' : 'إعادة'}
                                                title={isEn ? 'Regenerate' : 'إعادة'}
                                                data-testid="ai-msg-regenerate"
                                              >
                                                <AiwRefreshIcon />
                                              </button>
                                            )}

                                            <button
                                              type="button"
                                              onClick={() =>
                                                void voice.toggleSpeak(msg.id, msg.content)
                                              }
                                              aria-label={
                                                isSpeakingThis
                                                  ? isEn
                                                    ? 'Stop reading aloud'
                                                    : 'إيقاف القراءة'
                                                  : isEn
                                                  ? 'Read response aloud'
                                                  : 'قراءة صوتية'
                                              }
                                              title={
                                                isSpeakingThis
                                                  ? isEn
                                                    ? 'Stop'
                                                    : 'إيقاف'
                                                  : isEn
                                                  ? 'Listen'
                                                  : 'استماع'
                                              }
                                              data-testid={`ai-msg-tts-${msg.id}`}
                                              className={isSpeakingThis ? 'is-active' : ''}
                                            >
                                              {isLoadingSpeechThis ? (
                                                <Loader2
                                                  size={14}
                                                  className="animate-spin"
                                                  aria-hidden="true"
                                                />
                                              ) : isSpeakingThis ? (
                                                <VolumeX size={15} aria-hidden="true" />
                                              ) : (
                                                <Volume2 size={15} aria-hidden="true" />
                                              )}
                                            </button>
                                          </div>
                                        )}

                                        {/* Dynamic Follow-up Pills (.aiw-fu) */}
                                        {!msg.isStreaming &&
                                          msg.suggestedFollowUps &&
                                          msg.suggestedFollowUps.length > 0 && (
                                            <div className="aiw-fu">
                                              {msg.suggestedFollowUps.map((promptText) => (
                                                <button
                                                  key={promptText}
                                                  type="button"
                                                  disabled={sending}
                                                  onClick={() => void sendMessage(promptText)}
                                                >
                                                  {promptText}
                                                </button>
                                              ))}
                                            </div>
                                          )}
                                      </div>
                                    </div>
                                  );
                                })}

                                <div ref={listEndRef} />
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Smart Scroll-to-Bottom Pill */}
                        <AnimatePresence>
                          {showScrollBottom && (!historyOpen || useExpandedSidebar) && (
                            <motion.button
                              type="button"
                              initial={{ opacity: 0, y: 8, scale: 0.85 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: 8, scale: 0.85 }}
                              transition={{ duration: 0.16 }}
                              whileTap={{ scale: 0.9 }}
                              onClick={() => {
                                isNearBottomRef.current = true;
                                setShowScrollBottom(false);
                                listEndRef.current?.scrollIntoView({
                                  behavior: 'smooth',
                                  block: 'end',
                                });
                              }}
                              aria-label={isEn ? 'Scroll to latest messages' : 'النزول لآخر الرسائل'}
                              className="absolute bottom-3 end-4 md:end-6 z-10 w-8 h-8 rounded-full bg-white dark:bg-[#211810] border border-[#eee3d5] dark:border-[#3e2e1e] shadow-md text-[#7a5a1c] dark:text-[#e6c891] flex items-center justify-center hover:border-[#c19a4b] cursor-pointer"
                            >
                              <ArrowDown size={15} aria-hidden="true" />
                            </motion.button>
                          )}
                        </AnimatePresence>

                        {/* Conversation History Overlay Drawer (Default View & Mobile) */}
                        {!useExpandedSidebar && (
                          <AiConversationDrawer
                            variant="overlay"
                            open={historyOpen}
                            isEn={isEn}
                            conversations={conversations}
                            loading={conversationsLoading}
                            activeConversationId={conversationId}
                            searchQuery={historySearch}
                            onSearchChange={setHistorySearch}
                            onSelect={(id) => void restoreConversation(id)}
                            onNewConversation={handleNewConversation}
                            onRename={async (id, title) => {
                              const res = await api.renameAiConversation(id, title);
                              setConversations((prev) =>
                                prev.map((c) => (c.id === id ? res.conversation : c))
                              );
                            }}
                            onDelete={async (id) => {
                              await api.deleteAiConversation(id);
                              setConversations((prev) => prev.filter((c) => c.id !== id));
                              if (conversationId === id) {
                                handleNewConversation();
                              }
                            }}
                            onClose={() => setHistoryOpen(false)}
                          />
                        )}
                      </div>

                      {/* Fixed Bottom Composer & Footer matching assistant-chat.html */}
                      <form
                        onSubmit={handleSubmit}
                        data-testid="ai-assistant-footer"
                        className="aiw-ft"
                      >
                        <div className="aiw-ft-inner">
                          {/* Hidden File Inputs */}
                          <input
                            ref={imageInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            multiple
                            className="hidden"
                            data-testid="ai-file-input-image"
                            onChange={(e) => {
                              if (e.target.files) void handleUploadFiles(e.target.files);
                              e.target.value = '';
                            }}
                          />
                          <input
                            ref={cameraInputRef}
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="hidden"
                            data-testid="ai-file-input-camera"
                            onChange={(e) => {
                              if (e.target.files) void handleUploadFiles(e.target.files);
                              e.target.value = '';
                            }}
                          />
                          <input
                            ref={pdfInputRef}
                            type="file"
                            accept="application/pdf,.pdf"
                            multiple
                            className="hidden"
                            data-testid="ai-file-input-pdf"
                            onChange={(e) => {
                              if (e.target.files) void handleUploadFiles(e.target.files);
                              e.target.value = '';
                            }}
                          />

                          {/* Settings & Quick Prompts Popover */}
                          <AnimatePresence>
                            {showQuickPrompts && (
                              <motion.div
                                initial={{ opacity: 0, y: 8, scale: 0.97 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 6, scale: 0.97 }}
                                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                                data-testid="ai-settings-popover"
                                className="absolute bottom-full inset-x-0 mb-2 rounded-2xl border border-[#eee3d5] dark:border-[#3e2e1e] bg-white dark:bg-[#211810] shadow-xl overflow-hidden z-20"
                              >
                                <div className="px-4 py-2.5 bg-[#fbf8f4] dark:bg-[#18110b] border-b border-[#eee3d5] dark:border-[#3e2e1e] space-y-2.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-[#4a2c1b] dark:text-[#f5efe4]">
                                      {isEn ? 'Assistant Settings' : 'إعدادات المساعد'}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setShowQuickPrompts(false)}
                                      aria-label={isEn ? 'Close settings' : 'إغلاق الإعدادات'}
                                      className="w-6 h-6 rounded-lg text-[#7a695d] dark:text-[#cbbca4] hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
                                    >
                                      <X size={13} aria-hidden="true" />
                                    </button>
                                  </div>

                                  <div className="flex items-center justify-between gap-3">
                                    <span className="text-xs font-semibold text-[#2a1c14] dark:text-[#f5efe4]">
                                      {isEn ? 'Auto-read responses' : 'قراءة الردود تلقائياً'}
                                    </span>
                                    <button
                                      type="button"
                                      role="switch"
                                      aria-checked={aiSettings.autoRead}
                                      data-testid="ai-setting-autoread"
                                      onClick={() =>
                                        setAiSettings((prev) => ({
                                          ...prev,
                                          autoRead: !prev.autoRead,
                                        }))
                                      }
                                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                                        aiSettings.autoRead
                                          ? 'bg-[#4a2c1b] dark:bg-[#c79a54]'
                                          : 'bg-[#eee3d5] dark:bg-[#3e2e1e]'
                                      }`}
                                    >
                                      <span
                                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                          aiSettings.autoRead
                                            ? isRtl
                                              ? '-translate-x-4.5'
                                              : 'translate-x-4.5'
                                            : isRtl
                                            ? '-translate-x-1'
                                            : 'translate-x-1'
                                        }`}
                                      />
                                    </button>
                                  </div>

                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-[#2a1c14] dark:text-[#f5efe4]">
                                      {isEn ? 'Voice language' : 'لغة الإدخال الصوتي'}
                                    </span>
                                    <div className="inline-flex rounded-lg border border-[#eee3d5] dark:border-[#3e2e1e] bg-white dark:bg-[#16100A] p-0.5 text-[11px] font-semibold">
                                      {(
                                        [
                                          {
                                            id: 'auto',
                                            label: isEn ? 'Auto' : 'تلقائي',
                                            testId: 'ai-setting-voicelang-auto',
                                          },
                                          {
                                            id: 'ar-SA',
                                            label: 'العربية',
                                            testId: 'ai-setting-voicelang-ar',
                                          },
                                          {
                                            id: 'en-US',
                                            label: 'EN',
                                            testId: 'ai-setting-voicelang-en',
                                          },
                                        ] as const
                                      ).map((opt) => (
                                        <button
                                          key={opt.id}
                                          type="button"
                                          data-testid={opt.testId}
                                          aria-pressed={aiSettings.voiceLang === opt.id}
                                          onClick={() =>
                                            setAiSettings((prev) => ({
                                              ...prev,
                                              voiceLang: opt.id,
                                            }))
                                          }
                                          className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
                                            aiSettings.voiceLang === opt.id
                                              ? 'bg-[#4a2c1b] text-white dark:bg-[#c79a54] dark:text-[#1a140d]'
                                              : 'text-[#7a695d] dark:text-[#cbbca4] hover:text-[#2a1c14] dark:hover:text-white'
                                          }`}
                                        >
                                          {opt.label}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                </div>

                                <div className="px-4 pt-2 pb-1 text-[10.5px] font-bold text-[#7a5a1c] dark:text-[#e6c891]">
                                  {isEn ? 'Quick prompts' : 'اختصارات سريعة'}
                                </div>
                                {promptShortcuts.map((item) => (
                                  <button
                                    key={item.label}
                                    type="button"
                                    onClick={() => {
                                      setShowQuickPrompts(false);
                                      if (item.action) {
                                        item.action();
                                      } else if (item.prompt) {
                                        void sendMessage(item.prompt);
                                      }
                                    }}
                                    className="flex w-full items-center justify-between gap-2 px-4 py-2 text-start text-xs font-semibold text-[#2a1c14] dark:text-[#f5efe4] hover:bg-[#fbf5e6] dark:hover:bg-[#2c2015] transition-colors cursor-pointer border-t border-[#eee3d5]/70 dark:border-[#3e2e1e]"
                                  >
                                    <span>{item.label}</span>
                                    <CardChevron
                                      size={14}
                                      className="text-[#c19a4b] shrink-0"
                                      aria-hidden="true"
                                    />
                                  </button>
                                ))}
                              </motion.div>
                            )}
                          </AnimatePresence>

                          {/* Attachment Picker Popover */}
                          <AnimatePresence>
                            {attachMenuOpen && (
                              <motion.div
                                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 6, scale: 0.96 }}
                                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                                data-testid="ai-attach-popover"
                                className="absolute bottom-full start-0 mb-2 w-52 rounded-2xl border border-[#eee3d5] dark:border-[#3e2e1e] bg-white dark:bg-[#211810] shadow-xl overflow-hidden z-20"
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAttachMenuOpen(false);
                                    imageInputRef.current?.click();
                                  }}
                                  data-testid="ai-attach-image"
                                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold text-[#2a1c14] dark:text-[#f5efe4] hover:bg-[#fbf5e6] dark:hover:bg-[#2c2015] border-b border-[#eee3d5]/70 dark:border-[#3e2e1e] transition-colors cursor-pointer"
                                >
                                  <ImagePlus size={15} className="text-[#c19a4b]" aria-hidden="true" />
                                  <span>{isEn ? 'Upload image' : 'إرفاق صورة'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={openCamera}
                                  data-testid="ai-attach-camera"
                                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold text-[#2a1c14] dark:text-[#f5efe4] hover:bg-[#fbf5e6] dark:hover:bg-[#2c2015] border-b border-[#eee3d5]/70 dark:border-[#3e2e1e] transition-colors cursor-pointer"
                                >
                                  <Camera size={15} className="text-[#c19a4b]" aria-hidden="true" />
                                  <span>{isEn ? 'Take photo' : 'التقاط بالكاميرا'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAttachMenuOpen(false);
                                    pdfInputRef.current?.click();
                                  }}
                                  data-testid="ai-attach-pdf"
                                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold text-[#2a1c14] dark:text-[#f5efe4] hover:bg-[#fbf5e6] dark:hover:bg-[#2c2015] transition-colors cursor-pointer"
                                >
                                  <FileText size={15} className="text-[#c19a4b]" aria-hidden="true" />
                                  <span>{isEn ? 'Upload PDF document' : 'إرفاق ملف PDF'}</span>
                                </button>
                              </motion.div>
                            )}
                          </AnimatePresence>

                          {/* Inline Notice / Voice Permission / Upload Error */}
                          <AnimatePresence>
                            {(composerNotice || voice.voiceError) && (
                              <motion.div
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: 4 }}
                                transition={{ duration: 0.16 }}
                                role="alert"
                                data-testid="ai-composer-notice"
                                className="mb-1.5 flex items-center justify-between gap-2 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-1.5 text-[11px] font-medium text-amber-900 dark:text-amber-200"
                              >
                                <span className="truncate">
                                  {voice.voiceError || composerNotice}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setComposerNotice(null);
                                    voice.clearVoiceError();
                                  }}
                                  aria-label={isEn ? 'Dismiss notice' : 'إغلاق التنبيه'}
                                  className="shrink-0 hover:opacity-75 cursor-pointer"
                                >
                                  <X size={13} aria-hidden="true" />
                                </button>
                              </motion.div>
                            )}
                          </AnimatePresence>

                          {/* Pending Attachment Preview Strip */}
                          <AnimatePresence>
                            {pendingAttachments.length > 0 && (
                              <motion.div
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: 4 }}
                                transition={{ duration: 0.18 }}
                                data-testid="ai-attachment-preview-strip"
                                className="mb-1.5 flex items-center gap-2 overflow-x-auto pb-0.5 souq-thin-scrollbar"
                              >
                                {pendingAttachments.map(({ meta, localPreviewUrl }) => (
                                  <div
                                    key={meta.id}
                                    data-testid={`ai-pending-attachment-${meta.id}`}
                                    className="relative shrink-0 flex items-center gap-2 rounded-xl border border-[#eee3d5] dark:border-[#3e2e1e] bg-[#fbf8f4] dark:bg-[#18110b] p-1 pe-6"
                                  >
                                    {meta.kind === 'image' ? (
                                      <img
                                        src={localPreviewUrl || meta.url}
                                        alt={meta.name}
                                        className="w-9 h-9 rounded-lg object-cover"
                                      />
                                    ) : (
                                      <span className="w-9 h-9 rounded-lg bg-[#f5ede3] dark:bg-[#2c2015] text-[#7a5a1c] dark:text-[#e6c891] flex items-center justify-center">
                                        <FileText size={16} aria-hidden="true" />
                                      </span>
                                    )}
                                    <div className="max-w-[110px] min-w-0">
                                      <p className="text-[11px] font-semibold truncate">
                                        {meta.name}
                                      </p>
                                      <p
                                        dir="ltr"
                                        className="text-[9.5px] text-[#7a695d] dark:text-[#cbbca4] text-start tabular-nums"
                                      >
                                        {formatFileSize(meta.sizeBytes)}
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => void removePendingAttachment(meta.id)}
                                      aria-label={isEn ? 'Remove attachment' : 'حذف المرفق'}
                                      data-testid={`ai-remove-attachment-${meta.id}`}
                                      className="absolute top-1 end-1 w-4 h-4 rounded-full bg-[#4a2c1b]/85 text-white flex items-center justify-center hover:bg-red-600 transition-colors cursor-pointer"
                                    >
                                      <X size={10} aria-hidden="true" />
                                    </button>
                                  </div>
                                ))}
                              </motion.div>
                            )}
                          </AnimatePresence>

                          {/* Live Voice Recording & Transcribing Strip */}
                          <AnimatePresence>
                            {(voice.recording || voice.transcribing) && (
                              <motion.div
                                key="ai-recording-bar"
                                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 6, scale: 0.98 }}
                                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                                data-testid="ai-recording-bar"
                                className={`mb-1.5 flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-xs transition-colors duration-200 ${
                                  voice.transcribing
                                    ? 'border-[#eee3d5] dark:border-[#3e2e1e] bg-[#fbf5e6] dark:bg-[#1b130c]'
                                    : 'border-red-200 dark:border-red-900 bg-red-50/85 dark:bg-red-950/35'
                                }`}
                              >
                                {voice.transcribing ? (
                                  <div className="flex items-center gap-2 min-w-0">
                                    <Loader2
                                      size={14}
                                      className="animate-spin text-[#c19a4b] shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span className="text-[11.5px] font-semibold truncate">
                                      {isEn ? 'Transcribing speech...' : 'جاري تحويل الصوت لنص...'}
                                    </span>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span
                                      aria-hidden="true"
                                      data-testid="ai-voice-waveform"
                                      className="flex items-end gap-[2.5px] h-4 shrink-0"
                                    >
                                      {[0, 1, 2, 3, 4, 5, 6].map((barIdx) => (
                                        <span
                                          key={barIdx}
                                          className="ai-voice-bar w-[2.5px] h-full rounded-full bg-gradient-to-t from-[#4a2c1b] to-red-600 dark:to-red-400"
                                          style={{
                                            animationDelay: `${barIdx * 110}ms`,
                                            animationDuration: voice.interimText ? '620ms' : '920ms',
                                          }}
                                        />
                                      ))}
                                    </span>
                                    <span className="font-mono font-bold text-red-700 dark:text-red-300 tabular-nums shrink-0">
                                      {formatDurationMmSs(voice.durationSeconds)}
                                    </span>
                                    <span className="text-[11px] text-red-900/80 dark:text-red-200 truncate">
                                      {voice.interimText ||
                                        (isEn
                                          ? 'Listening... speak clearly'
                                          : 'جاري الاستماع... تحدث بوضوح')}
                                    </span>
                                  </div>
                                )}

                                {voice.recording && (
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={voice.cancelRecording}
                                      aria-label={isEn ? 'Cancel recording' : 'إلغاء التسجيل'}
                                      data-testid="ai-recording-cancel"
                                      className="h-6 px-2 rounded-md text-[11px] font-semibold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors cursor-pointer"
                                    >
                                      {isEn ? 'Cancel' : 'إلغاء'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={voice.stopRecording}
                                      aria-label={isEn ? 'Done recording' : 'إنهاء التسجيل'}
                                      data-testid="ai-recording-stop"
                                      className="h-6 px-2 rounded-md bg-[#4a2c1b] text-white text-[11px] font-semibold hover:bg-[#2f1a10] transition-colors cursor-pointer"
                                    >
                                      {isEn ? 'Insert' : 'إدراج'}
                                    </button>
                                  </div>
                                )}
                              </motion.div>
                            )}
                          </AnimatePresence>

                          {/* Composer Pill (.aiw-cp) matching assistant-chat.html */}
                          <div className="aiw-cp" data-testid="ai-composer-box">
                            <textarea
                              ref={inputRef}
                              rows={1}
                              value={input}
                              maxLength={maxMessageLength}
                              onChange={handleComposerChange}
                              onKeyDown={handleComposerKeyDown}
                              onPaste={handlePaste}
                              placeholder={
                                isEn ? 'Type your question here...' : 'اكتب سؤالك هنا...'
                              }
                              aria-label={
                                isEn ? 'Type your question' : 'اكتب سؤالك'
                              }
                              data-testid="ai-assistant-input"
                              disabled={sending}
                            />

                            <div className="aiw-tb">
                              <button
                                type="button"
                                disabled={sending || uploadingAttachment}
                                onClick={() => {
                                  setAttachMenuOpen((prev) => !prev);
                                  setShowQuickPrompts(false);
                                }}
                                aria-expanded={attachMenuOpen}
                                aria-label={isEn ? 'Attach file' : 'إرفاق ملف'}
                                title={isEn ? 'Attach file' : 'إرفاق ملف'}
                                data-testid="ai-attach-trigger"
                                className={`aiw-t ${attachMenuOpen ? 'is-active' : ''}`}
                              >
                                {uploadingAttachment ? (
                                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                                ) : (
                                  <AiwClipIcon />
                                )}
                              </button>

                              <button
                                type="button"
                                disabled={sending || voice.transcribing}
                                onClick={() =>
                                  voice.recording
                                    ? voice.stopRecording()
                                    : void voice.startRecording()
                                }
                                aria-label={
                                  voice.recording
                                    ? isEn
                                      ? 'Stop recording'
                                      : 'إيقاف التسجيل'
                                    : isEn
                                    ? 'Voice input'
                                    : 'إدخال صوتي'
                                }
                                title={
                                  voice.recording
                                    ? isEn
                                      ? 'Stop recording'
                                      : 'إيقاف التسجيل'
                                    : isEn
                                    ? 'Voice input'
                                    : 'إدخال صوتي'
                                }
                                data-testid="ai-mic-button"
                                className={`aiw-t ${
                                  voice.recording
                                    ? 'is-recording'
                                    : voice.transcribing
                                    ? 'is-active'
                                    : ''
                                }`}
                              >
                                <AiwMicIcon />
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setShowQuickPrompts((prev) => !prev);
                                  setAttachMenuOpen(false);
                                }}
                                aria-expanded={showQuickPrompts}
                                aria-label={isEn ? 'Settings' : 'الإعدادات'}
                                title={isEn ? 'Settings' : 'الإعدادات'}
                                data-testid="ai-settings-trigger"
                                className={`aiw-t ${showQuickPrompts ? 'is-active' : ''}`}
                              >
                                <AiwSlidersIcon />
                              </button>

                              <span className="aiw-sp1" />

                              {showCharCounter && (
                                <span className="aiw-cn">
                                  {input.length}/{maxMessageLength}
                                </span>
                              )}

                              {usage && (
                                <>
                                  <span className="aiw-bar" aria-hidden="true">
                                    <i
                                      style={{
                                        width: `${Math.max(
                                          0,
                                          Math.min(
                                            100,
                                            (usage.remainingToday /
                                              Math.max(1, usage.dailyLimit)) *
                                              100
                                          )
                                        )}%`,
                                      }}
                                    />
                                  </span>
                                  <span className="aiw-cn">
                                    {isEn
                                      ? `${usage.remainingToday} / ${usage.dailyLimit}`
                                      : `${usage.remainingToday} / ${usage.dailyLimit} رسالة`}
                                  </span>
                                </>
                              )}

                              {sending ? (
                                <button
                                  type="button"
                                  onClick={stopGeneration}
                                  aria-label={isEn ? 'Stop response' : 'إيقاف الرد'}
                                  title={isEn ? 'Stop' : 'إيقاف'}
                                  data-testid="ai-assistant-stop"
                                  className="aiw-snd aiw-snd--stop"
                                >
                                  <Square size={14} fill="currentColor" aria-hidden="true" />
                                </button>
                              ) : (
                                <button
                                  type="submit"
                                  disabled={
                                    uploadingAttachment ||
                                    (!input.trim() && pendingAttachments.length === 0)
                                  }
                                  aria-label={isEn ? 'Send' : 'إرسال'}
                                  data-testid="ai-assistant-send"
                                  className="aiw-snd"
                                >
                                  <AiwUpIcon />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="aiw-meta">
                            {isEn
                              ? 'Assistant may make mistakes; verify important details.'
                              : 'قد يخطئ المساعد، تحقق من المعلومات المهمة.'}
                          </div>
                        </div>
                      </form>
                    </div>

                    {/* Live Camera Capture Overlay */}
                    <AiCameraModal
                      open={cameraOpen}
                      isEn={isEn}
                      onClose={() => setCameraOpen(false)}
                      onCapture={(file) => void handleUploadFiles([file])}
                      onFallbackFilePicker={() => cameraInputRef.current?.click()}
                    />
                  </div>
                </motion.section>
              </>
            )}
          </AnimatePresence>,
          document.body
        )}
    </MotionConfig>
  );
}
