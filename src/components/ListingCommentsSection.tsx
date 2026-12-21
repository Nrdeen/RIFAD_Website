import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AtSign,
  Check,
  CheckCircle2,
  ChevronDown,
  CornerDownLeft,
  Flag,
  Link2,
  Loader2,
  LogIn,
  MessageCircle,
  Pencil,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Listing,
  ListingComment,
  ListingCommentThread,
  User,
} from '../types/marketplace';
import { api } from '../lib/api';
import { formatRelativeArabicTime } from '../lib/format';
import { buildListingShareUrl } from '../lib/router';
import { VerifiedSellerBadge } from './VerifiedSellerBadge';

const PAGE_SIZE = 5;
const MAX_COMMENT_CHARS = 600;
const HELPFUL_STORAGE_KEY = 'mirbah_comment_helpful_v1';

type ThreadFilter = 'all' | 'answered' | 'unanswered';
type ThreadSort = 'newest' | 'oldest' | 'most_replies';

const BUYER_QUICK_QUESTIONS: ReadonlyArray<{ label: string; text: string }> = [
  { label: 'المعاينة والفحص', text: 'السلام عليكم، متى يمكن معاينة الحلال على الطبيعة؟' },
  { label: 'التحصين البيطري', text: 'هل الحلال محصّن ومطعم بالكامل، وما تاريخ آخر تحصين؟' },
  { label: 'الوزن والعمر', text: 'كم الأعمار والأوزان التقريبية للحلال المعروض؟' },
  { label: 'الشحن والتوصيل', text: 'هل يتوفر توصيل للمناطق الأخرى، وكم تكلفته تقريباً؟' },
];

const SELLER_QUICK_REPLIES: ReadonlyArray<{ label: string; text: string }> = [
  { label: 'المعاينة متاحة', text: 'حياك الله، المعاينة متاحة ويمكنك التواصل معي عبر الرسائل لتنسيق الموعد.' },
  { label: 'محصّن ومفحوص', text: 'نعم الحلال محصّن بالكامل وصحته ممتازة والبيع على الفحص والمعاينة.' },
  { label: 'التوصيل متاح', text: 'نعم التوصيل متاح حسب الاتفاق، تواصل معي بالرسائل لتحديد الموقع.' },
];

interface ListingCommentsSectionProps {
  listing: Listing;
  currentUser: User | null;
  refreshSignal?: number;
  targetCommentId?: string | null;
  onRequireAuth: () => void;
  onNotify?: (message: string) => void;
}

function getCommentInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'م';
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0].charAt(0)}${parts[1].charAt(0)}`;
}

function readHelpfulSet(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(HELPFUL_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((v) => typeof v === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function saveHelpfulSet(next: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HELPFUL_STORAGE_KEY, JSON.stringify([...next].slice(-300)));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function renderFormattedBody(text: string) {
  const segments = text.split(/(@[^\s،,.!?؛:()[\]]+)/g);
  return segments.map((part, idx) =>
    part.startsWith('@') && part.length > 1 ? (
      <span key={idx} className="font-semibold text-[var(--color-green-ink)]">
        {part}
      </span>
    ) : (
      <Fragment key={idx}>{part}</Fragment>
    )
  );
}

export function ListingCommentsSection({
  listing,
  currentUser,
  refreshSignal = 0,
  targetCommentId = null,
  onRequireAuth,
  onNotify,
}: ListingCommentsSectionProps) {
  const isPublished = listing.status === 'Published';
  const isListingOwner = Boolean(currentUser && currentUser.id === listing.sellerId);
  const isAdminUser = currentUser?.role === 'admin';

  const [threads, setThreads] = useState<ListingCommentThread[]>([]);
  const [totalThreads, setTotalThreads] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(isPublished);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [highlightedCommentId, setHighlightedCommentId] = useState<string | null>(null);

  // Pro UX state: search, filter, sort, helpful votes, copy feedback, expanded replies
  const [filterMode, setFilterMode] = useState<ThreadFilter>('all');
  const [sortMode, setSortMode] = useState<ThreadSort>('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [helpfulIds, setHelpfulIds] = useState<Set<string>>(() => readHelpfulSet());
  const [copiedCommentId, setCopiedCommentId] = useState<string | null>(null);
  const [expandedReplyThreads, setExpandedReplyThreads] = useState<Record<string, boolean>>({});

  const scrolledCommentKeyRef = useRef<string | null>(null);
  const autoPageFetchesRef = useRef(0);
  const questionTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const replyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Top-level question composer
  const [questionBody, setQuestionBody] = useState('');
  const [submittingQuestion, setSubmittingQuestion] = useState(false);
  const [questionError, setQuestionError] = useState('');

  // Reply composer (open to seller and participants)
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyToAuthor, setReplyToAuthor] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);
  const [replyError, setReplyError] = useState('');

  // Inline editing
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  // Inline deletion / admin moderation confirm
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [moderationReason, setModerationReason] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  // Inline comment report
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('محتوى مسيء أو غير لائق');
  const [reportDetails, setReportDetails] = useState('');
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportError, setReportError] = useState('');
  const [reportedIds, setReportedIds] = useState<string[]>([]);

  const activeListingIdRef = useRef(listing.id);
  activeListingIdRef.current = listing.id;
  const fetchSeqRef = useRef(0);

  const fetchFirstPage = useCallback(
    async (keepCount?: number) => {
      const targetListingId = listing.id;
      const seq = ++fetchSeqRef.current;
      if (!isPublished) {
        setThreads([]);
        setTotalThreads(0);
        setTotalCount(0);
        setHasMore(false);
        setNextOffset(null);
        setLoadingInitial(false);
        return;
      }

      const limit = Math.max(PAGE_SIZE, Math.min(50, keepCount || PAGE_SIZE));
      try {
        const res = await api.getListingComments(targetListingId, { limit, offset: 0 });
        if (activeListingIdRef.current !== targetListingId || fetchSeqRef.current !== seq) {
          return;
        }
        const safeThreads = Array.isArray(res?.threads) ? res.threads : [];
        setThreads(safeThreads);
        setTotalThreads(typeof res?.totalThreads === 'number' ? res.totalThreads : safeThreads.length);
        setTotalCount(typeof res?.totalCount === 'number' ? res.totalCount : safeThreads.length);
        setHasMore(Boolean(res?.hasMore));
        setNextOffset(typeof res?.nextOffset === 'number' ? res.nextOffset : null);
        setLoadError('');
      } catch (err: any) {
        if (activeListingIdRef.current !== targetListingId || fetchSeqRef.current !== seq) {
          return;
        }
        setLoadError(err?.message || 'تعذر تحميل الأسئلة والتعليقات');
      } finally {
        if (activeListingIdRef.current === targetListingId && fetchSeqRef.current === seq) {
          setLoadingInitial(false);
        }
      }
    },
    [isPublished, listing.id]
  );

  useEffect(() => {
    setLoadingInitial(isPublished);
    setLoadingMore(false);
    setThreads([]);
    setTotalThreads(0);
    setTotalCount(0);
    setHasMore(false);
    setNextOffset(null);
    setLoadError('');
    setHighlightedCommentId(null);
    setFilterMode('all');
    setSortMode('newest');
    setSearchQuery('');
    setExpandedReplyThreads({});
    setQuestionBody('');
    setSubmittingQuestion(false);
    setReplyTargetId(null);
    setReplyBody('');
    setSubmittingReply(false);
    setEditingId(null);
    setEditingBody('');
    setSavingEdit(false);
    setDeleteTargetId(null);
    setModerationReason('');
    setDeletingId(null);
    setReportTargetId(null);
    setReportReason('محتوى مسيء أو غير لائق');
    setReportDetails('');
    setReportingId(null);
    setReportedIds([]);
    setQuestionError('');
    setReplyError('');
    setEditError('');
    setActionError('');
    setReportError('');
    fetchFirstPage(PAGE_SIZE);
  }, [fetchFirstPage, isPublished, listing.id]);

  useEffect(() => {
    if (refreshSignal > 0 && isPublished) {
      fetchFirstPage(Math.max(PAGE_SIZE, threads.length));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshSignal]);

  const handleLoadMore = async () => {
    if (!hasMore || nextOffset === null || loadingMore) return;
    const targetListingId = listing.id;
    setLoadingMore(true);
    setLoadError('');
    try {
      const res = await api.getListingComments(targetListingId, {
        limit: PAGE_SIZE,
        offset: nextOffset,
      });
      if (activeListingIdRef.current !== targetListingId) return;
      const safeThreads = Array.isArray(res?.threads) ? res.threads : [];
      setThreads((prev) => {
        const seen = new Set(prev.map((t) => t.id));
        const appended = safeThreads.filter((t) => !seen.has(t.id));
        return [...prev, ...appended];
      });
      setTotalThreads(typeof res?.totalThreads === 'number' ? res.totalThreads : 0);
      setTotalCount(typeof res?.totalCount === 'number' ? res.totalCount : 0);
      setHasMore(Boolean(res?.hasMore));
      setNextOffset(typeof res?.nextOffset === 'number' ? res.nextOffset : null);
    } catch (err: any) {
      if (activeListingIdRef.current !== targetListingId) return;
      setLoadError(err?.message || 'تعذر تحميل المزيد من التعليقات');
    } finally {
      if (activeListingIdRef.current === targetListingId) {
        setLoadingMore(false);
      }
    }
  };

  useEffect(() => {
    autoPageFetchesRef.current = 0;
    scrolledCommentKeyRef.current = null;
  }, [listing.id, targetCommentId]);

  useEffect(() => {
    if (!targetCommentId || !isPublished || loadingInitial) return;
    const key = `${listing.id}:${targetCommentId}`;
    if (scrolledCommentKeyRef.current === key) return;

    const foundThread = threads.find(
      (t) => t.id === targetCommentId || t.replies.some((r) => r.id === targetCommentId)
    );

    if (foundThread) {
      scrolledCommentKeyRef.current = key;
      setFilterMode('all');
      setSearchQuery('');
      setExpandedReplyThreads((prev) => ({ ...prev, [foundThread.id]: true }));
      setHighlightedCommentId(targetCommentId);
      const timer = window.setTimeout(() => {
        document
          .getElementById(`comment-${targetCommentId}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
      const clearTimer = window.setTimeout(() => {
        setHighlightedCommentId((cur) => (cur === targetCommentId ? null : cur));
      }, 5000);
      return () => {
        window.clearTimeout(timer);
        window.clearTimeout(clearTimer);
      };
    }

    if (hasMore && !loadingMore && autoPageFetchesRef.current < 5) {
      autoPageFetchesRef.current += 1;
      handleLoadMore();
      return;
    }

    if (!hasMore) {
      scrolledCommentKeyRef.current = key;
      document
        .getElementById('listing-comments-section')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [targetCommentId, isPublished, loadingInitial, threads, hasMore, loadingMore, listing.id]);

  // Derived Q&A metrics + filtered & sorted threads
  const answeredLoadedCount = useMemo(
    () => threads.filter((t) => t.replies.some((r) => r.isSeller)).length,
    [threads]
  );
  const unansweredLoadedCount = Math.max(0, threads.length - answeredLoadedCount);

  const visibleThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = threads.filter((thread) => {
      const hasSellerReply = thread.replies.some((r) => r.isSeller);
      if (filterMode === 'answered' && !hasSellerReply) return false;
      if (filterMode === 'unanswered' && hasSellerReply) return false;
      if (!q) return true;
      const inThread =
        thread.body.toLowerCase().includes(q) || thread.authorName.toLowerCase().includes(q);
      const inReplies = thread.replies.some(
        (r) => r.body.toLowerCase().includes(q) || r.authorName.toLowerCase().includes(q)
      );
      return inThread || inReplies;
    });

    const sorted = [...filtered];
    if (sortMode === 'oldest') {
      sorted.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    } else if (sortMode === 'most_replies') {
      sorted.sort(
        (a, b) =>
          b.replies.length - a.replies.length ||
          Date.parse(b.createdAt) - Date.parse(a.createdAt)
      );
    } else {
      sorted.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    }
    return sorted;
  }, [threads, filterMode, sortMode, searchQuery]);

  const submitQuestion = async () => {
    setQuestionError('');
    const trimmed = questionBody.trim();
    if (trimmed.length < 2) {
      setQuestionError('يرجى كتابة سؤال أو تعليق لا يقل عن حرفين');
      return;
    }
    if (trimmed.length > MAX_COMMENT_CHARS) {
      setQuestionError(`الحد الأقصى للتعليق هو ${MAX_COMMENT_CHARS} حرف`);
      return;
    }

    const targetListingId = listing.id;
    setSubmittingQuestion(true);
    try {
      const res = await api.postListingComment(targetListingId, { body: trimmed });
      if (activeListingIdRef.current !== targetListingId) return;
      const newThread: ListingCommentThread = { ...res.comment, replies: [] };
      setThreads((prev) => [newThread, ...prev.filter((t) => t.id !== newThread.id)]);
      setTotalThreads((n) => n + 1);
      setTotalCount((n) => n + 1);
      setFilterMode('all');
      setSearchQuery('');
      setQuestionBody('');
      onNotify?.('تم نشر سؤالك في التعليقات العامة');
    } catch (err: any) {
      if (activeListingIdRef.current !== targetListingId) return;
      setQuestionError(err?.message || 'تعذر إرسال التعليق، حاول مرة أخرى');
    } finally {
      if (activeListingIdRef.current === targetListingId) {
        setSubmittingQuestion(false);
      }
    }
  };

  const handlePostQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitQuestion();
  };

  const submitReply = async (parentId: string) => {
    setReplyError('');
    const trimmed = replyBody.trim();
    if (trimmed.length < 2) {
      setReplyError('يرجى كتابة رد لا يقل عن حرفين');
      return;
    }
    if (trimmed.length > MAX_COMMENT_CHARS) {
      setReplyError(`الحد الأقصى للرد هو ${MAX_COMMENT_CHARS} حرف`);
      return;
    }

    const targetListingId = listing.id;
    setSubmittingReply(true);
    try {
      const res = await api.postListingComment(targetListingId, { body: trimmed, parentId });
      if (activeListingIdRef.current !== targetListingId) return;
      setThreads((prev) =>
        prev.map((thread) =>
          thread.id === parentId
            ? {
                ...thread,
                replies: [
                  ...thread.replies.filter((r) => r.id !== res.comment.id),
                  res.comment,
                ],
              }
            : thread
        )
      );
      setExpandedReplyThreads((prev) => ({ ...prev, [parentId]: true }));
      setTotalCount((n) => n + 1);
      setReplyTargetId(null);
      setReplyToAuthor(null);
      setReplyBody('');
      onNotify?.('تم نشر ردك وإشعار صاحب التعليق');
    } catch (err: any) {
      if (activeListingIdRef.current !== targetListingId) return;
      setReplyError(err?.message || 'تعذر إرسال الرد، حاول مرة أخرى');
    } finally {
      if (activeListingIdRef.current === targetListingId) {
        setSubmittingReply(false);
      }
    }
  };

  const handlePostReply = async (e: React.FormEvent, parentId: string) => {
    e.preventDefault();
    await submitReply(parentId);
  };

  const handleSaveEdit = async (e: React.FormEvent, commentId: string) => {
    e.preventDefault();
    setEditError('');
    const trimmed = editingBody.trim();
    if (trimmed.length < 2) {
      setEditError('يرجى كتابة نص لا يقل عن حرفين');
      return;
    }
    if (trimmed.length > MAX_COMMENT_CHARS) {
      setEditError(`الحد الأقصى للنص هو ${MAX_COMMENT_CHARS} حرف`);
      return;
    }

    const targetListingId = listing.id;
    setSavingEdit(true);
    try {
      const res = await api.updateListingComment(commentId, trimmed);
      if (activeListingIdRef.current !== targetListingId) return;
      setThreads((prev) =>
        prev.map((thread) => {
          if (thread.id === commentId) {
            return { ...thread, ...res.comment, replies: thread.replies };
          }
          return {
            ...thread,
            replies: thread.replies.map((rep) => (rep.id === commentId ? res.comment : rep)),
          };
        })
      );
      setEditingId(null);
      setEditingBody('');
      onNotify?.('تم تحديث التعليق');
    } catch (err: any) {
      if (activeListingIdRef.current !== targetListingId) return;
      setEditError(err?.message || 'تعذر تعديل التعليق');
    } finally {
      if (activeListingIdRef.current === targetListingId) {
        setSavingEdit(false);
      }
    }
  };

  const handleConfirmDelete = async (target: ListingComment) => {
    const targetListingId = listing.id;
    setDeletingId(target.id);
    setActionError('');
    try {
      const isModeratingOther = Boolean(isAdminUser && target.authorId !== currentUser?.id);
      const res = await api.deleteListingComment(
        target.id,
        isModeratingOther ? moderationReason.trim() || undefined : undefined
      );
      if (activeListingIdRef.current !== targetListingId) return;
      const removedCount = Math.max(1, res.deletedIds?.length || 1);
      if (target.parentId === null) {
        setThreads((prev) => prev.filter((t) => t.id !== target.id));
        setTotalThreads((n) => Math.max(0, n - 1));
      } else {
        setThreads((prev) =>
          prev.map((t) =>
            t.id === target.parentId
              ? { ...t, replies: t.replies.filter((r) => r.id !== target.id) }
              : t
          )
        );
      }
      setTotalCount((n) => Math.max(0, n - removedCount));
      setDeleteTargetId(null);
      setModerationReason('');
      onNotify?.(isModeratingOther ? 'تمت إزالة التعليق إدارياً' : 'تم حذف التعليق');
    } catch (err: any) {
      if (activeListingIdRef.current !== targetListingId) return;
      setActionError(err?.message || 'تعذر حذف التعليق');
    } finally {
      if (activeListingIdRef.current === targetListingId) {
        setDeletingId(null);
      }
    }
  };

  const handleSubmitCommentReport = async (e: React.FormEvent, target: ListingComment) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const targetListingId = listing.id;
    setReportingId(target.id);
    setReportError('');
    try {
      await api.createReport(targetListingId, reportReason, reportDetails.trim(), target.id);
      if (activeListingIdRef.current !== targetListingId) return;
      setReportedIds((prev) => (prev.includes(target.id) ? prev : [...prev, target.id]));
      setReportTargetId(null);
      setReportDetails('');
      onNotify?.('تم إرسال بلاغ التعليق إلى فريق الإشراف للمراجعة');
    } catch (err: any) {
      if (activeListingIdRef.current !== targetListingId) return;
      setReportError(err?.message || 'تعذر إرسال البلاغ، حاول مرة أخرى');
    } finally {
      if (activeListingIdRef.current === targetListingId) {
        setReportingId(null);
      }
    }
  };

  const handleToggleHelpful = (commentId: string) => {
    setHelpfulIds((prev) => {
      const next = new Set(prev);
      if (next.has(commentId)) {
        next.delete(commentId);
      } else {
        next.add(commentId);
      }
      saveHelpfulSet(next);
      return next;
    });
  };

  const handleOpenReply = (threadId: string, targetItem: ListingComment, isNestedReply: boolean) => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setReplyError('');
    if (!isNestedReply && replyTargetId === threadId && !replyToAuthor) {
      setReplyTargetId(null);
      setReplyToAuthor(null);
      setReplyBody('');
      return;
    }
    const mentionHandle = `@${targetItem.authorName.trim().replace(/\s+/g, '_')}`;
    const shouldPrefillMention = isNestedReply && targetItem.authorId !== currentUser.id;
    setReplyTargetId(threadId);
    setReplyToAuthor(targetItem.authorName);
    setReplyBody(shouldPrefillMention ? `${mentionHandle} ` : '');
    window.setTimeout(() => {
      replyTextareaRef.current?.focus();
    }, 60);
  };

  const handleMentionInComposer = (authorName: string) => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const handle = `@${authorName.trim().replace(/\s+/g, '_')}`;
    setQuestionBody((prev) => {
      const next = prev.trim() ? `${prev.trim()} ${handle} ` : `${handle} `;
      return next.slice(0, MAX_COMMENT_CHARS);
    });
    questionTextareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => {
      questionTextareaRef.current?.focus();
    }, 120);
  };

  const handleApplyQuickQuestion = (text: string) => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setQuestionError('');
    setQuestionBody(text.slice(0, MAX_COMMENT_CHARS));
    window.setTimeout(() => {
      questionTextareaRef.current?.focus();
    }, 30);
  };

  const handleCopyCommentLink = async (commentId: string) => {
    const base = buildListingShareUrl(
      listing.id,
      typeof window !== 'undefined' ? window.location.origin : ''
    );
    const sep = base.includes('?') ? '&' : '?';
    const url = `${base}${sep}comment=${encodeURIComponent(commentId)}`;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      setCopiedCommentId(commentId);
      onNotify?.('تم نسخ رابط التعليق للمشاركة');
      window.setTimeout(() => {
        setCopiedCommentId((cur) => (cur === commentId ? null : cur));
      }, 2200);
    } catch {
      onNotify?.('تعذر نسخ الرابط تلقائياً');
    }
  };

  const renderAuthorAvatar = (item: ListingComment, _size: 'md' | 'sm' = 'md') => (
    <span
      aria-hidden="true"
      className={`ld-av ${item.isSeller ? 'sel' : ''}`}
    >
      {getCommentInitials(item.authorName)}
    </span>
  );

  const renderCommentHeader = (
    item: ListingComment,
    options?: { threadIndex?: number; hasSellerReply?: boolean; repliesCount?: number }
  ) => (
    <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
      <div className="ld-ch min-w-0">
        <b>{item.authorName}</b>
        {item.isSeller && <span className="ld-tag">المربي</span>}
        {item.isVerifiedSeller && <VerifiedSellerBadge variant="compact" />}
        <small className="tabular-nums">
          {formatRelativeArabicTime(item.createdAt)}
          {item.isEdited ? ' · مُعدّل' : ''}
        </small>
      </div>

      {item.parentId === null && (
        <div className="flex items-center gap-1.5 text-[12px] font-semibold shrink-0">
          {options?.hasSellerReply ? (
            <span className="inline-flex items-center gap-1 text-[var(--ld-gold-ink)]">
              <CheckCircle2 size={13} aria-hidden="true" />
              <span>أجاب المربي</span>
            </span>
          ) : (options?.repliesCount || 0) > 0 ? (
            <span className="text-[var(--ld-muted)] tabular-nums">
              {(options?.repliesCount || 0).toLocaleString('en-US')} ردود
            </span>
          ) : null}
        </div>
      )}
    </div>
  );

  const renderCommentActions = (item: ListingComment, rootThreadId?: string) => {
    const isHelpful = helpfulIds.has(item.id);
    const isCopied = copiedCommentId === item.id;
    const threadId = rootThreadId || item.id;
    const isNestedReply = item.parentId !== null;

    return (
      <div className="ld-ca">
        <button
          type="button"
          aria-pressed={isHelpful}
          onClick={() => handleToggleHelpful(item.id)}
          className="ld-lk"
        >
          <ThumbsUp size={15} aria-hidden="true" />
          <span className="tabular-nums">{isHelpful ? '1' : 'إعجاب'}</span>
        </button>

        {!isNestedReply && (
          <button
            type="button"
            onClick={() => handleOpenReply(threadId, item, false)}
          >
            <CornerDownLeft size={15} aria-hidden="true" />
            <span>{replyTargetId === threadId ? 'إغلاق' : 'رد'}</span>
          </button>
        )}

        {isNestedReply && (
          <button
            type="button"
            onClick={() => handleOpenReply(threadId, item, true)}
          >
            <CornerDownLeft size={15} aria-hidden="true" />
            <span>رد</span>
          </button>
        )}

        {(!currentUser || currentUser.id !== item.authorId) && (
          <button
            type="button"
            onClick={() => handleMentionInComposer(item.authorName)}
          >
            <AtSign size={14} aria-hidden="true" />
            <span>إشارة</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => handleCopyCommentLink(item.id)}
        >
          {isCopied ? (
            <Check size={14} aria-hidden="true" />
          ) : (
            <Link2 size={14} aria-hidden="true" />
          )}
          <span>{isCopied ? 'تم النسخ' : 'رابط'}</span>
        </button>

        {currentUser && currentUser.id === item.authorId && (
          <button
            type="button"
            onClick={() => {
              setEditError('');
              setDeleteTargetId(null);
              if (editingId === item.id) {
                setEditingId(null);
                setEditingBody('');
              } else {
                setEditingId(item.id);
                setEditingBody(item.body);
              }
            }}
          >
            <Pencil size={13} aria-hidden="true" />
            <span>تعديل</span>
          </button>
        )}

        {currentUser && (currentUser.id === item.authorId || isAdminUser) && (
          <button
            type="button"
            onClick={() => {
              setActionError('');
              setEditingId(null);
              setModerationReason('');
              setDeleteTargetId(deleteTargetId === item.id ? null : item.id);
            }}
            className="hover:!text-red-600"
          >
            {isAdminUser && currentUser.id !== item.authorId ? (
              <>
                <ShieldAlert size={13} aria-hidden="true" />
                <span>إزالة إدارية</span>
              </>
            ) : (
              <>
                <Trash2 size={13} aria-hidden="true" />
                <span>حذف</span>
              </>
            )}
          </button>
        )}

        {(!currentUser || currentUser.id !== item.authorId) && (
          <button
            type="button"
            disabled={reportedIds.includes(item.id)}
            onClick={() => {
              if (!currentUser) {
                onRequireAuth();
                return;
              }
              setReportError('');
              setDeleteTargetId(null);
              setReportTargetId(reportTargetId === item.id ? null : item.id);
            }}
          >
            <Flag size={13} aria-hidden="true" />
            <span>{reportedIds.includes(item.id) ? 'تم الإبلاغ' : 'إبلاغ'}</span>
          </button>
        )}
      </div>
    );
  };

  const renderDeleteConfirm = (item: ListingComment) => {
    if (deleteTargetId !== item.id) return null;
    const isAdminAction = Boolean(isAdminUser && currentUser?.id !== item.authorId);

    return (
      <div className="mt-3 p-3.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/60 dark:bg-red-950/30 space-y-2.5">
        <p className="text-xs font-semibold text-red-800 dark:text-red-300">
          {isAdminAction
            ? 'إزالة التعليق إدارياً وتوثيقه في سجل التدقيق:'
            : item.parentId === null
            ? 'هل أنت متأكد من حذف هذا السؤال (سيتم حذف الردود المرتبطة به أيضاً)؟'
            : 'هل أنت متأكد من حذف هذا الرد؟'}
        </p>
        {isAdminAction && (
          <input
            type="text"
            value={moderationReason}
            onChange={(e) => setModerationReason(e.target.value)}
            placeholder="سبب الإزالة (اختياري، مثال: محتوى مخالف أو رسالة دعائية)"
            className="w-full h-10 px-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-[var(--ld-bg)] text-xs text-[var(--ld-ink)]"
          />
        )}
        {actionError && (
          <p role="alert" className="text-xs text-red-700 dark:text-red-300">
            {actionError}
          </p>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={deletingId === item.id}
            onClick={() => handleConfirmDelete(item)}
            className="min-h-[38px] px-4 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            {deletingId === item.id ? 'جاري الحذف...' : 'تأكيد الحذف'}
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteTargetId(null);
              setModerationReason('');
              setActionError('');
            }}
            className="ld-btn out text-xs !py-1.5 !px-3.5"
          >
            إلغاء
          </button>
        </div>
      </div>
    );
  };

  const renderReportForm = (item: ListingComment) => {
    if (reportTargetId !== item.id) return null;
    return (
      <form
        onSubmit={(e) => handleSubmitCommentReport(e, item)}
        className="mt-3 p-3.5 rounded-xl border border-[var(--ld-line)] bg-[var(--ld-surface)] space-y-2.5"
      >
        <p className="text-xs font-semibold text-[var(--ld-ink)]">
          الإبلاغ عن تعليق مخالف لمراجعته من قِبل المشرفين:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select
            aria-label="سبب الإبلاغ عن التعليق"
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            className="h-10 px-2.5 rounded-lg border border-[var(--ld-line)] bg-[var(--ld-bg)] text-xs text-[var(--ld-ink)]"
          >
            <option value="محتوى مسيء أو غير لائق">محتوى مسيء أو غير لائق</option>
            <option value="معلومات مضللة">معلومات مضللة</option>
            <option value="رسالة دعائية أو سبام">رسالة دعائية أو سبام</option>
            <option value="مخالفة شروط المنصة">مخالفة شروط المنصة</option>
          </select>
          <input
            type="text"
            value={reportDetails}
            onChange={(e) => setReportDetails(e.target.value)}
            placeholder="تفاصيل إضافية (اختياري)..."
            className="h-10 px-3 rounded-lg border border-[var(--ld-line)] bg-[var(--ld-bg)] text-xs text-[var(--ld-ink)]"
          />
        </div>
        {reportError && (
          <p role="alert" className="text-xs text-red-700 dark:text-red-300">
            {reportError}
          </p>
        )}
        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={reportingId === item.id}
            className="ld-btn pri text-xs !py-1.5 !px-4"
          >
            {reportingId === item.id ? 'جاري الإرسال...' : 'إرسال البلاغ'}
          </button>
          <button
            type="button"
            onClick={() => {
              setReportTargetId(null);
              setReportDetails('');
              setReportError('');
            }}
            className="ld-btn out text-xs !py-1.5 !px-3.5"
          >
            إلغاء
          </button>
        </div>
      </form>
    );
  };

  const renderBodyOrEditor = (item: ListingComment) => {
    if (editingId === item.id) {
      return (
        <form onSubmit={(e) => handleSaveEdit(e, item.id)} className="mt-2.5 space-y-2">
          <textarea
            rows={3}
            maxLength={MAX_COMMENT_CHARS}
            value={editingBody}
            onChange={(e) => {
              setEditingBody(e.target.value);
              if (editError) setEditError('');
            }}
            aria-label="تعديل نص التعليق"
            className="w-full p-3 rounded-xl border border-[var(--ld-line)] bg-[var(--ld-bg)] text-sm text-[var(--ld-ink)] focus:outline-none focus:border-[var(--ld-gold)]"
          />
          {editError && (
            <p role="alert" className="text-xs text-red-700 dark:text-red-300">
              {editError}
            </p>
          )}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--ld-muted)] tabular-nums">
              {editingBody.trim().length} / {MAX_COMMENT_CHARS}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setEditingBody('');
                  setEditError('');
                }}
                className="ld-btn out text-xs !py-1.5 !px-3"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="ld-btn pri text-xs !py-1.5 !px-4"
              >
                {savingEdit ? 'جاري الحفظ...' : 'حفظ التعديل'}
              </button>
            </div>
          </div>
        </form>
      );
    }

    return <p>{renderFormattedBody(item.body)}</p>;
  };

  const charLength = questionBody.length;
  const userInitial = currentUser ? getCommentInitials(currentUser.name).charAt(0) : 'أ';

  return (
    <section
      id="listing-comments-section"
      aria-labelledby="listing-comments-heading"
      className="ld-sec !border-b-0"
    >
      <div className="ld-cm-head">
        <h2 id="listing-comments-heading">
          التعليقات والأسئلة (<span className="tabular-nums">{totalCount.toLocaleString('en-US')}</span>)
        </h2>

        {isPublished && totalThreads > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                size={14}
                aria-hidden="true"
                className="absolute start-3 top-1/2 -translate-y-1/2 text-[var(--ld-muted)] pointer-events-none"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث في التعليقات..."
                aria-label="ابحث داخل الأسئلة والتعليقات"
                className="h-9 ps-8 pe-7 rounded-[10px] border border-[var(--ld-line)] bg-[var(--ld-bg)] text-[13px] text-[var(--ld-ink)] placeholder:text-[var(--ld-muted)] focus:outline-none focus:border-[var(--ld-gold)] w-44 sm:w-52"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="مسح البحث"
                  className="absolute end-1.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md flex items-center justify-center text-[var(--ld-muted)] hover:text-[var(--ld-ink)] cursor-pointer"
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>

            <select
              aria-label="تصفية الأسئلة"
              value={filterMode}
              onChange={(e) => setFilterMode(e.target.value as ThreadFilter)}
              className="ld-sort"
            >
              <option value="all">الكل ({threads.length})</option>
              <option value="answered">أجاب المربي ({answeredLoadedCount})</option>
              <option value="unanswered">بانتظار الرد ({unansweredLoadedCount})</option>
            </select>

            <select
              aria-label="ترتيب التعليقات"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as ThreadSort)}
              className="ld-sort"
            >
              <option value="newest">الأحدث</option>
              <option value="oldest">الأقدم</option>
              <option value="most_replies">الأكثر ردوداً</option>
            </select>
          </div>
        )}
      </div>

      {!isPublished ? (
        <div className="ld-empty">
          الأسئلة والتعليقات العامة غير مفعّلة لهذا الإعلان حالياً — تُفتح تلقائياً بعد اعتماد الإعلان ونشره في السوق.
        </div>
      ) : (
        <div>
          {/* Composer */}
          {currentUser ? (
            <form onSubmit={handlePostQuestion} className="ld-compose">
              <span className={`ld-av ${isListingOwner ? 'sel' : ''}`} aria-hidden="true">
                {userInitial}
              </span>
              <div className="ld-fld">
                {!isListingOwner && (
                  <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
                    <span className="text-[11.5px] text-[var(--ld-muted)] inline-flex items-center gap-1">
                      <Sparkles size={12} className="text-[var(--ld-gold)]" aria-hidden="true" />
                      <span>أسئلة سريعة:</span>
                    </span>
                    {BUYER_QUICK_QUESTIONS.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => handleApplyQuickQuestion(item.text)}
                        className="px-2.5 py-1 rounded-full border border-[var(--ld-line)] bg-[var(--ld-bg)] hover:border-[var(--ld-gold)] text-[12px] font-medium text-[var(--ld-ink)] transition-colors cursor-pointer"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}

                <textarea
                  ref={questionTextareaRef}
                  id="new-listing-comment"
                  maxLength={MAX_COMMENT_CHARS}
                  value={questionBody}
                  onChange={(e) => {
                    setQuestionBody(e.target.value);
                    if (questionError) setQuestionError('');
                  }}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !submittingQuestion) {
                      e.preventDefault();
                      void submitQuestion();
                    }
                  }}
                  placeholder={
                    isListingOwner
                      ? 'اكتب توضيحاً عاماً حول العرض أو مواعيد المعاينة…'
                      : 'اكتب تعليقاً أو اسأل المربي عن الإعلان…'
                  }
                  aria-label="اكتب تعليقك"
                />

                {questionError && (
                  <p
                    role="alert"
                    className="mt-2 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300"
                  >
                    {questionError}
                  </p>
                )}

                <div className="ld-cm-foot">
                  <span className="tabular-nums">
                    {charLength} / {MAX_COMMENT_CHARS} · لا تشارك أرقام الهواتف في التعليقات
                  </span>
                  <button
                    type="submit"
                    disabled={submittingQuestion || !questionBody.trim()}
                    className="ld-btn pri"
                  >
                    {submittingQuestion ? (
                      <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Send size={15} aria-hidden="true" />
                    )}
                    <span>{submittingQuestion ? 'جاري النشر...' : 'نشر التعليق'}</span>
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <div className="ld-compose items-center justify-between flex-wrap">
              <div className="flex items-center gap-3 min-w-0">
                <span className="ld-av" aria-hidden="true">أ</span>
                <div>
                  <p className="font-semibold text-[15px] text-[var(--ld-ink)] m-0">
                    لديك استفسار حول هذا العرض؟
                  </p>
                  <p className="text-[13px] text-[var(--ld-muted)] m-0">
                    سجّل دخولك لطرح سؤالك على المربي ومتابعة الإجابة مباشرة.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onRequireAuth}
                className="ld-btn pri !px-5 !py-2.5 text-sm"
              >
                <LogIn size={16} aria-hidden="true" />
                <span>تسجيل الدخول للمشاركة</span>
              </button>
            </div>
          )}

          {/* Error */}
          {loadError && (
            <p
              role="alert"
              className="mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300"
            >
              {loadError}
            </p>
          )}

          {/* List */}
          {loadingInitial ? (
            <div className="ld-empty flex items-center justify-center gap-2">
              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
              <span>جاري تحميل التعليقات...</span>
            </div>
          ) : threads.length === 0 ? (
            <div className="ld-empty">
              لا توجد تعليقات بعد. كن أول من يسأل المربي.
            </div>
          ) : visibleThreads.length === 0 ? (
            <div className="ld-empty space-y-3">
              <p className="m-0">لا توجد تعليقات مطابقة للتصفية الحالية</p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFilterMode('all');
                    setSearchQuery('');
                  }}
                  className="ld-btn out text-xs !py-2 !px-4"
                >
                  إظهار جميع التعليقات
                </button>
                {hasMore && (
                  <button
                    type="button"
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                    className="ld-btn pri text-xs !py-2 !px-4"
                  >
                    تحميل المزيد
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div>
              {visibleThreads.map((thread, idx) => {
                const hasSellerReply = thread.replies.some((r) => r.isSeller);
                const isExpandedReplies = Boolean(expandedReplyThreads[thread.id]);
                const displayedReplies =
                  thread.replies.length > 2 && !isExpandedReplies
                    ? thread.replies.slice(0, 2)
                    : thread.replies;
                const hiddenRepliesCount = Math.max(0, thread.replies.length - displayedReplies.length);

                return (
                  <div
                    key={thread.id}
                    id={`comment-${thread.id}`}
                    className={`ld-cm ${
                      highlightedCommentId === thread.id
                        ? 'ring-2 ring-[var(--ld-gold)] bg-[var(--ld-gold-bg)]/40 rounded-xl px-3 -mx-3'
                        : ''
                    }`}
                  >
                    {renderAuthorAvatar(thread, 'md')}
                    <div className="ld-cb">
                      {renderCommentHeader(thread, {
                        threadIndex: idx + 1,
                        hasSellerReply,
                        repliesCount: thread.replies.length,
                      })}
                      {renderBodyOrEditor(thread)}
                      {renderCommentActions(thread, thread.id)}
                      {renderDeleteConfirm(thread)}
                      {renderReportForm(thread)}

                      {/* Inline Reply Composer */}
                      {currentUser && replyTargetId === thread.id && (
                        <form
                          onSubmit={(e) => handlePostReply(e, thread.id)}
                          className="ld-rbox"
                        >
                          {isListingOwner && (
                            <div className="flex flex-wrap items-center gap-1.5 mb-2">
                              {SELLER_QUICK_REPLIES.map((preset) => (
                                <button
                                  key={preset.label}
                                  type="button"
                                  onClick={() => {
                                    setReplyError('');
                                    setReplyBody(preset.text);
                                  }}
                                  className="px-2.5 py-1 rounded-full border border-[var(--ld-line)] bg-[var(--ld-surface)] hover:border-[var(--ld-gold)] text-[11.5px] font-medium text-[var(--ld-ink)] cursor-pointer"
                                >
                                  {preset.label}
                                </button>
                              ))}
                            </div>
                          )}

                          <textarea
                            ref={replyTextareaRef}
                            id={`reply-input-${thread.id}`}
                            maxLength={MAX_COMMENT_CHARS}
                            value={replyBody}
                            onChange={(e) => {
                              setReplyBody(e.target.value);
                              if (replyError) setReplyError('');
                            }}
                            onKeyDown={(e) => {
                              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !submittingReply) {
                                e.preventDefault();
                                void submitReply(thread.id);
                              }
                            }}
                            placeholder={`اكتب ردك على ${replyToAuthor || thread.authorName}…`}
                            aria-label="اكتب ردك"
                          />

                          {replyError && (
                            <p role="alert" className="text-xs text-red-700 dark:text-red-300 mt-1">
                              {replyError}
                            </p>
                          )}

                          <div className="ld-acts2">
                            <button
                              type="submit"
                              disabled={submittingReply || !replyBody.trim()}
                              className="ld-btn pri text-sm"
                            >
                              {submittingReply ? 'جاري النشر...' : 'نشر الرد'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setReplyTargetId(null);
                                setReplyToAuthor(null);
                                setReplyBody('');
                                setReplyError('');
                              }}
                              className="ld-btn out text-sm"
                            >
                              إلغاء
                            </button>
                          </div>
                        </form>
                      )}

                      {/* Nested Replies */}
                      {thread.replies.length > 0 && (
                        <div className="ld-rep">
                          {displayedReplies.map((reply) => (
                            <div
                              key={reply.id}
                              id={`comment-${reply.id}`}
                              className={`ld-cm rp ${
                                highlightedCommentId === reply.id
                                  ? 'bg-[var(--ld-gold-bg)]/40 rounded-lg px-2'
                                  : ''
                              }`}
                            >
                              {renderAuthorAvatar(reply, 'sm')}
                              <div className="ld-cb">
                                {renderCommentHeader(reply)}
                                {renderBodyOrEditor(reply)}
                                {renderCommentActions(reply, thread.id)}
                                {renderDeleteConfirm(reply)}
                                {renderReportForm(reply)}
                              </div>
                            </div>
                          ))}

                          {hiddenRepliesCount > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedReplyThreads((prev) => ({ ...prev, [thread.id]: true }))
                              }
                              className="ld-link text-[13px] mt-2"
                            >
                              عرض {hiddenRepliesCount.toLocaleString('en-US')} ردود إضافية
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {hasMore && (
            <div className="pt-5 flex justify-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={handleLoadMore}
                className="ld-btn out text-sm"
              >
                {loadingMore ? (
                  <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                ) : (
                  <ChevronDown size={15} aria-hidden="true" />
                )}
                <span>
                  {loadingMore
                    ? 'جاري التحميل...'
                    : `عرض المزيد من التعليقات (${Math.max(0, totalThreads - threads.length).toLocaleString('en-US')})`}
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
