import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Crown,
  Gavel,
  Info,
  Loader2,
  LogIn,
  MessageSquare,
  Pencil,
  Phone,
  Sparkles,
  ThumbsUp,
  X,
} from 'lucide-react';
import type {
  CommissionEligibility,
  CommissionSettings,
} from '../lib/commission';
import type {
  Breed,
  Category,
  Listing,
  PublicListingBid,
  Region,
  SellerProfile,
  User,
} from '../types/marketplace';
import { formatPriceSar, formatRelativeArabicTime, formatStatusLabel } from '../lib/format';
import {
  buildListingSharePayload,
  canUseNativeShare,
  copyTextWithFallback,
  triggerNativeShareWithFallback,
} from '../lib/share';
import { SafeImage } from './SafeImage';
import { Modal } from './Modal';
import { MarkSoldModal } from './MarkSoldModal';
import { ImageLightbox } from './ImageLightbox';
import { ListingCard } from './ListingCard';
import { ListingCommentsSection } from './ListingCommentsSection';
import { isSellerVerified } from './VerifiedSellerBadge';
import { buildSellerContactLinks, resolveListingStatusBadge } from '../lib/marketplace-helpers';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import type { AuthMode } from '../lib/router';

interface ListingDetailViewProps {
  listing: Listing;
  /** null for visitors who are not signed in. */
  currentUser: User | null;
  category?: Category;
  subCategory?: Category;
  breed?: Breed;
  region?: Region;
  seller?: SellerProfile;
  isFavorite: boolean;
  isLiked?: boolean;
  favoriteIds?: string[];
  likedListingIds?: string[];
  onBack: () => void;
  onGoHome?: () => void;
  onToggleFavorite: (listingId: string) => void;
  onToggleLike?: (listingId: string) => void;
  onStartConversation: (listingId: string, initialMessage: string) => Promise<void>;
  onReportListing: (listingId: string, reason: string, details: string) => Promise<void>;
  onOpenSellerProfile: (sellerId: string) => void;
  onNotify?: (message: string) => void;
  comparableListings: Listing[];
  allCategories: Category[];
  allBreeds: Breed[];
  allRegions: Region[];
  allSellers: SellerProfile[];
  onSelectListing: (listing: Listing) => void;
  onEditListing?: (listing: Listing) => void;
  onMarkSold?: (listingId: string) => Promise<void>;
  commissionSettings?: CommissionSettings | null;
  commissionEligibility?: CommissionEligibility | null;
  onRefreshData?: () => Promise<void>;
  commentRefreshSignal?: number;
  offerRefreshSignal?: number;
  targetCommentId?: string | null;
  onRequireAuth?: (mode?: AuthMode) => void;
  onOfferSummaryChange?: (
    listingId: string,
    summary: { highestBid: number | null; bidsCount: number; acceptedBidId: string | null }
  ) => void;
}

function normalizeBidDigits(raw: string): string {
  return raw
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
    .replace(/[^\d]/g, '');
}

interface SvgProps {
  size?: number;
  className?: string;
}

function PinSvg({ size = 20, className = '' }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0116 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function ClockSvg({ size = 16, className = '' }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function EyeSvg({ size = 16, className = '' }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function HeartSvg({ size = 20, className = '' }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M20.8 5.6a5.5 5.5 0 00-7.8 0L12 6.7l-1-1.1a5.5 5.5 0 10-7.8 7.8L12 22l8.8-8.6a5.5 5.5 0 000-7.8z" />
    </svg>
  );
}

function ShareSvg({ size = 20, className = '' }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6" />
    </svg>
  );
}

function CheckSvg({ size = 20, className = '' }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

function ShieldSvg({ size = 20, className = '' }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  );
}

function PhoneSvg({ size = 20, className = '' }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7c.1 1 .4 1.9.7 2.8a2 2 0 01-.5 2.1L8.1 9.9a16 16 0 006 6l1.3-1.3a2 2 0 012.1-.4c.9.3 1.8.6 2.8.7a2 2 0 011.7 2z" />
    </svg>
  );
}

function ChatSvg({ size = 20, className = '' }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
    </svg>
  );
}

function WaSvg({ size = 20, className = '' }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 21l1.6-4.8A9 9 0 1112 21a9 9 0 01-4.3-1.1z" />
      <path d="M9 8.5c0 3.3 2.7 6 6 6l1-1.5-2-1-1 .8a4 4 0 01-2-2l.8-1-1-2z" />
    </svg>
  );
}

function StarSvg({ size = 15, className = '' }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
    </svg>
  );
}

function ChevronLeftSvg({ size = 20 }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15 6l-6 6 6 6" />
    </svg>
  );
}

function ChevronRightSvg({ size = 20 }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

function GridSvg({ size = 20 }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  );
}

function CalSvg({ size = 20 }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 11h18" />
    </svg>
  );
}

function ScaleSvg({ size = 20 }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 8h12l2 12H4zM9 8a3 3 0 116 0" />
    </svg>
  );
}

function GenderSvg({ size = 20 }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="10" cy="14" r="5" />
      <path d="M14 10l6-6M15 4h5v5" />
    </svg>
  );
}

type AnimalIconKind = 'sheep' | 'goat' | 'camel' | 'cattle';

function resolveAnimalIconKind(
  categoryId?: string,
  categoryName?: string,
  breedName?: string
): AnimalIconKind {
  const id = (categoryId || '').toLowerCase();
  if (id === 'cat_goats' || id.includes('goat')) return 'goat';
  if (id === 'cat_camels' || id.includes('camel')) return 'camel';
  if (id === 'cat_cattle' || id.includes('cattle') || id.includes('cow')) return 'cattle';
  if (id === 'cat_sheep' || id.includes('sheep')) return 'sheep';

  const text = `${categoryName || ''} ${breedName || ''}`.toLowerCase();
  if (/ماعز|عارضي|شامي|حجازي|goat|ardhi|shami|hijazi/.test(text)) return 'goat';
  if (/إبل|ابل|مغاتير|مجاهيم|حيران|حاشي|قعود|camel|maghateer|majaheem/.test(text)) return 'camel';
  if (/أبقار|ابقار|بقر|عجل|عجول|cattle|cow|calf|calves|beef|dairy/.test(text)) return 'cattle';
  return 'sheep';
}

function SheepSvg({ size = 20, kind = 'sheep' }: SvgProps & { kind?: AnimalIconKind }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {kind === 'goat' ? (
        <>
          <path d="M10.2 7.8C9.3 5.5 8.1 4.2 6.8 3.8" />
          <path d="M12.2 7.5C11.9 5.3 11.1 4.0 10.1 3.4" />
          <path d="M9.4 9.7C6.8 9.8 5.0 11.6 4.4 13.7C6.1 13.9 8.1 13.0 9.6 11.4" />
          <path d="M11.6 7.8C14.1 8.2 16.5 10.1 19.6 14.1C20.2 14.9 19.8 16.0 18.6 16.1C17.8 16.2 17.2 15.8 16.7 15.4" />
          <path d="M18.9 16.1C18.8 17.4 17.9 18.3 16.8 18.5L16.1 20.1C15.7 19.0 15.0 18.2 14.1 17.8C12.7 17.4 11.7 16.8 10.9 15.9" />
          <path d="M13.2 17.7C12.2 18.9 11.5 20.1 10.1 21.2" />
          <circle cx="14.2" cy="11.3" r="0.65" fill="currentColor" stroke="none" />
        </>
      ) : kind === 'camel' ? (
        <>
          <path d="M8.8 7.5C8.3 5.9 6.6 5.8 6.4 7.1C6.2 8.0 7.1 8.8 8.3 8.9" />
          <path d="M8.8 7.5C11.4 6.8 13.8 7.3 16.4 8.5C18.2 9.4 20.0 10.6 20.5 12.1C20.8 13.0 20.2 13.8 19.2 13.9C19.8 14.8 19.1 15.7 17.8 15.4C16.3 15.1 14.9 14.7 13.4 14.8C11.8 14.9 10.8 15.9 10.2 17.6C9.7 18.9 9.5 20.1 9.4 21.3" />
          <path d="M6.6 8.6C5.4 11.5 4.8 15.5 4.9 21.2" />
          <circle cx="12.6" cy="9.9" r="0.65" fill="currentColor" stroke="none" />
        </>
      ) : kind === 'cattle' ? (
        <>
          <path d="M10.4 7.0C9.1 5.0 7.2 4.3 5.8 4.9C6.7 6.3 7.9 7.3 9.4 7.9" />
          <path d="M13.6 6.9C14.6 5.2 16.1 4.5 17.4 4.9" />
          <path d="M9.4 8.9C6.9 8.8 4.7 10.0 4.2 11.7C5.8 12.5 8.0 12.2 9.9 10.9" />
          <path d="M13.1 7.1C15.1 7.7 17.1 9.8 18.8 12.2C20.0 13.6 20.4 15.4 19.4 16.9C18.5 18.2 16.5 18.5 14.8 17.9C13.2 17.4 11.8 16.5 10.8 15.0" />
          <path d="M17.2 15.6C17.6 15.9 18.2 15.9 18.5 15.5" />
          <path d="M13.0 17.5C12.0 18.8 11.3 20.1 10.0 21.3" />
          <circle cx="13.8" cy="10.8" r="0.65" fill="currentColor" stroke="none" />
        </>
      ) : (
        <>
          {/* Back wool curl behind ear */}
          <path d="M5.7 9.9C3.9 10.3 3.0 11.8 3.4 13.1" />
          {/* Scalloped fluffy wool crown */}
          <path d="M5.7 9.9C4.9 8.0 6.3 6.2 8.1 6.3C8.4 4.3 10.4 3.4 11.9 4.5C13.1 3.3 15.3 3.8 15.8 5.6C17.6 5.4 18.7 7.1 17.8 8.7C17.6 9.3 17.1 9.6 16.6 9.8C15.5 10.2 14.2 9.9 13.5 9.1C12.7 9.9 11.2 10.1 10.2 9.4C9.5 9.9 8.5 10.1 7.6 9.8" />
          {/* Floppy leaf-shaped ear with inner fold */}
          <path d="M8.5 9.8C6.0 9.9 4.2 12.6 4.2 15.0C4.2 16.5 5.6 16.9 7.5 15.7C9.3 14.6 10.4 12.4 10.4 10.9" />
          <path d="M5.9 14.7C7.2 13.9 8.4 12.6 9.2 11.3" />
          {/* Nose bridge, muzzle & nostril */}
          <path d="M16.6 9.8C17.9 11.4 19.3 13.1 20.1 14.2C20.8 15.2 20.2 16.4 18.9 16.2" />
          {/* Chin, subtle smile & jawline */}
          <path d="M19.8 16.1C19.9 17.6 18.6 18.8 17.1 18.3C15.9 17.9 14.9 18.0 13.8 17.9C12.6 17.7 11.7 17.0 11.1 16.0" />
          <path d="M17.0 16.8C17.6 17.3 18.4 17.5 19.2 17.2" />
          {/* Graceful neck curve */}
          <path d="M13.4 18.0C12.4 19.1 11.9 20.5 10.2 21.3" />
          {/* Calm eye */}
          <path d="M12.9 11.5C13.4 11.1 14.1 11.1 14.5 11.6" />
          <circle cx="13.7" cy="11.7" r="0.55" fill="currentColor" stroke="none" />
        </>
      )}
    </svg>
  );
}

function SparkSvg({ size = 18 }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
    </svg>
  );
}

function VerifiedSvg({ size = 20 }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="var(--ld-gold-bg)"
      stroke="var(--ld-gold)"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 2l2.4 2 3.1-.2 1 3 2.6 1.7-.9 3 .9 3-2.6 1.7-1 3-3.1-.2L12 22l-2.4-2-3.1.2-1-3L2.9 15.5l.9-3-.9-3 2.6-1.7 1-3 3.1.2z" />
      <path d="M8.5 12l2.5 2.5 4.5-5" fill="none" />
    </svg>
  );
}

export function ListingDetailView({
  listing,
  currentUser,
  category,
  subCategory,
  breed,
  region,
  seller,
  isFavorite,
  isLiked = false,
  favoriteIds = [],
  likedListingIds = [],
  onBack,
  onGoHome,
  onToggleFavorite,
  onToggleLike,
  onStartConversation,
  onReportListing,
  onOpenSellerProfile,
  onNotify,
  comparableListings,
  allCategories,
  allBreeds,
  allRegions,
  allSellers,
  onSelectListing,
  onEditListing,
  onMarkSold: _onMarkSold,
  commissionSettings = null,
  commissionEligibility = null,
  onRefreshData,
  commentRefreshSignal = 0,
  offerRefreshSignal = 0,
  targetCommentId = null,
  onRequireAuth,
  onOfferSummaryChange,
}: ListingDetailViewProps) {
  const { lang, isEn } = useI18n();
  const [activeMediaIdx, setActiveMediaIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const zoomBtnRef = useRef<HTMLButtonElement | null>(null);
  const similarRowRef = useRef<HTMLDivElement | null>(null);

  // Direct inquiry state
  const [messageOpen, setMessageOpen] = useState(false);
  const [messageText, setMessageText] = useState(
    isEn
      ? `Peace be upon you, I am inquiring about listing: ${listing.title}`
      : `السلام عليكم، أستفسر عن إعلان: ${listing.title}`
  );
  const [sendingMsg, setSendingMsg] = useState(false);
  const [msgSuccess, setMsgSuccess] = useState(false);
  const [msgError, setMsgError] = useState('');

  // Report Modal State
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('بيانات غير مطابقة');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSent, setReportSent] = useState(false);
  const [reportError, setReportError] = useState('');

  // Seller Contact Reveal State
  const [showPhone, setShowPhone] = useState(false);
  const [revealedContact, setRevealedContact] = useState<{
    phone?: string;
    whatsapp?: string;
  } | null>(null);
  const [revealingContact, setRevealingContact] = useState(false);
  const [contactError, setContactError] = useState('');
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [markingSold, setMarkingSold] = useState(false);
  const [markSoldOpen, setMarkSoldOpen] = useState(false);
  const [requestingFeature, setRequestingFeature] = useState(false);

  // Sowm (Open Bidding) State
  const [offers, setOffers] = useState<PublicListingBid[]>([]);
  const [offersLoading, setOffersLoading] = useState(false);
  const [highestBid, setHighestBid] = useState<number | null>(listing.highestBid ?? null);
  const [bidsCount, setBidsCount] = useState<number>(listing.bidsCount ?? 0);
  const [acceptedBidId, setAcceptedBidId] = useState<string | null>(
    listing.acceptedBidId ?? null
  );
  const [showAllBids, setShowAllBids] = useState(false);
  const [bidAmountInput, setBidAmountInput] = useState('');
  const [bidQuantity, setBidQuantity] = useState(1);
  const [bidNote, setBidNote] = useState('');
  const [showBidExtras, setShowBidExtras] = useState(false);
  const [submittingBid, setSubmittingBid] = useState(false);
  const [bidError, setBidError] = useState('');
  const [respondingOfferId, setRespondingOfferId] = useState<string | null>(null);
  const bidInputRef = useRef<HTMLInputElement | null>(null);
  const onOfferSummaryChangeRef = useRef(onOfferSummaryChange);
  onOfferSummaryChangeRef.current = onOfferSummaryChange;

  // Share Listing State
  const [copiedLink, setCopiedLink] = useState(false);
  const [manualShareUrlVisible, setManualShareUrlVisible] = useState(false);
  const [localToast, setLocalToast] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const copyPhoneTimerRef = useRef<number | null>(null);
  const localToastTimerRef = useRef<number | null>(null);

  const directMsgRef = useRef<HTMLTextAreaElement | null>(null);
  const actionPanelRef = useRef<HTMLDivElement | null>(null);
  const galleryTouchRef = useRef<{ x: number; y: number } | null>(null);
  const activeListingIdRef = useRef(listing.id);
  activeListingIdRef.current = listing.id;
  const reportCloseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (copyPhoneTimerRef.current !== null) window.clearTimeout(copyPhoneTimerRef.current);
      if (localToastTimerRef.current !== null) window.clearTimeout(localToastTimerRef.current);
      if (reportCloseTimerRef.current !== null) window.clearTimeout(reportCloseTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (reportCloseTimerRef.current !== null) {
      window.clearTimeout(reportCloseTimerRef.current);
      reportCloseTimerRef.current = null;
    }
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    if (copyPhoneTimerRef.current !== null) {
      window.clearTimeout(copyPhoneTimerRef.current);
      copyPhoneTimerRef.current = null;
    }
    if (localToastTimerRef.current !== null) {
      window.clearTimeout(localToastTimerRef.current);
      localToastTimerRef.current = null;
    }
    setActiveMediaIdx(0);
    setLightboxOpen(false);
    setDescExpanded(false);
    setManualShareUrlVisible(false);
    setCopiedLink(false);
    setCopiedPhone(false);
    setLocalToast(null);
    setShowPhone(false);
    setRevealedContact(null);
    setRevealingContact(false);
    setContactError('');
    setMessageOpen(false);
    setMessageText(
      isEn
        ? `Peace be upon you, I am inquiring about listing: ${listing.title}`
        : `السلام عليكم، أستفسر عن إعلان: ${listing.title}`
    );
    setSendingMsg(false);
    setMsgSuccess(false);
    setMsgError('');
    setShowReportModal(false);
    setReportReason('بيانات غير مطابقة');
    setReportDetails('');
    setReportSent(false);
    setReportError('');
    setMarkingSold(false);
    setMarkSoldOpen(false);
    setRequestingFeature(false);
    setOffers([]);
    setOffersLoading(false);
    setHighestBid(listing.highestBid ?? null);
    setBidsCount(listing.bidsCount ?? 0);
    setAcceptedBidId(listing.acceptedBidId ?? null);
    setShowAllBids(false);
    setBidAmountInput('');
    setBidQuantity(1);
    setBidNote('');
    setShowBidExtras(false);
    setSubmittingBid(false);
    setBidError('');
    setRespondingOfferId(null);
  }, [listing.id, listing.title, isEn]);

  const isOpenBid = Boolean(listing.allowPriceOffers || listing.isNegotiable);

  useEffect(() => {
    setHighestBid(listing.highestBid ?? null);
    setBidsCount(listing.bidsCount ?? 0);
    setAcceptedBidId(listing.acceptedBidId ?? null);
  }, [listing.id, listing.highestBid, listing.bidsCount, listing.acceptedBidId]);

  useEffect(() => {
    if (!isOpenBid) return;
    let cancelled = false;
    const targetListingId = listing.id;
    setOffersLoading(true);
    api
      .getListingOffers(targetListingId)
      .then((res) => {
        if (cancelled || activeListingIdRef.current !== targetListingId) return;
        setOffers(res.offers || []);
        setHighestBid(res.highestBid ?? null);
        setBidsCount(res.bidsCount ?? 0);
        setAcceptedBidId(res.acceptedBidId ?? null);
        onOfferSummaryChangeRef.current?.(targetListingId, {
          highestBid: res.highestBid ?? null,
          bidsCount: res.bidsCount ?? 0,
          acceptedBidId: res.acceptedBidId ?? null,
        });
      })
      .catch(() => {
        // Keep initial listing summary cleanly when transient fetch fails
      })
      .finally(() => {
        if (!cancelled && activeListingIdRef.current === targetListingId) {
          setOffersLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [listing.id, isOpenBid, offerRefreshSignal, currentUser?.id]);

  const images = useMemo(
    () =>
      listing.images.length > 0
        ? [...listing.images].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
        : [{ id: 'default', url: breed?.imageUrl || '', position: 1 }],
    [listing.images, breed?.imageUrl]
  );

  const galleryItems = useMemo(() => {
    const items: Array<
      | { id: string; kind: 'image'; url: string }
      | { id: string; kind: 'video'; url: string; mimeType?: string }
    > = images.map((img) => ({ id: img.id, kind: 'image', url: img.url }));
    if (listing.video?.url) {
      items.push({
        id: listing.video.id || 'listing-video',
        kind: 'video',
        url: listing.video.url,
        mimeType: listing.video.mimeType,
      });
    }
    return items;
  }, [images, listing.video]);

  const safeMediaIdx = activeMediaIdx < galleryItems.length ? activeMediaIdx : 0;
  const activeMedia = galleryItems[safeMediaIdx] || galleryItems[0];
  const activeBackdropUrl =
    activeMedia?.kind === 'image' ? activeMedia.url : images[0]?.url || '';
  const activeImageIndex = useMemo(() => {
    if (activeMedia?.kind !== 'image') return 0;
    const found = images.findIndex((img) => img.url === activeMedia.url);
    return found >= 0 ? found : 0;
  }, [activeMedia, images]);

  const isOwner = !!currentUser && currentUser.id === listing.sellerId;
  const activeBidAmount = highestBid && highestBid > 0 ? highestBid : listing.priceAmount;
  const displayHeadPrice = isOpenBid ? activeBidAmount : listing.priceAmount;
  const totalHerdValue =
    listing.quantity > 1 ? displayHeadPrice * listing.quantity : null;
  const isPublished = listing.status === 'Published';
  const statusBadge = resolveListingStatusBadge(listing, { lang });
  const isNewListing = statusBadge?.kind === 'new';

  const activeOffers = useMemo(
    () => offers.filter((offer) => offer.status !== 'rejected'),
    [offers]
  );
  const myRejectedOffers = useMemo(
    () => offers.filter((offer) => offer.status === 'rejected' && offer.isMine),
    [offers]
  );
  const displayedOffers = useMemo(
    () => (showAllBids ? activeOffers : activeOffers.slice(0, 3)),
    [activeOffers, showAllBids]
  );
  const acceptedBid = useMemo(
    () =>
      activeOffers.find(
        (offer) => offer.id === acceptedBidId || offer.status === 'accepted'
      ) || null,
    [activeOffers, acceptedBidId]
  );
  const quickBidSteps = useMemo(() => {
    const base = highestBid && highestBid > 0 ? highestBid : listing.priceAmount;
    if (base < 2000) return [50, 100, 250];
    if (base < 10000) return [100, 250, 500];
    return [500, 1000, 2500];
  }, [highestBid, listing.priceAmount]);

  const handleSubmitBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth?.('login');
      return;
    }
    const normalized = normalizeBidDigits(bidAmountInput);
    const parsedPrice = Number(normalized);
    if (!normalized || !Number.isFinite(parsedPrice) || parsedPrice < 100 || parsedPrice > 50_000_000) {
      setBidError('أدخل مبلغ سومة صحيح لا يقل عن ١٠٠ ر.س');
      return;
    }
    if (highestBid && highestBid > 0 && parsedPrice <= highestBid) {
      setBidError(`يجب أن تكون سومتك أعلى من السوم الحالي (${formatPriceSar(highestBid)})`);
      return;
    }
    const clampedQty = Math.min(Math.max(1, Math.round(bidQuantity || 1)), Math.max(1, listing.quantity));
    const targetListingId = listing.id;
    setSubmittingBid(true);
    setBidError('');
    try {
      const res = await api.createOffer(targetListingId, {
        offeredPrice: Math.round(parsedPrice),
        quantity: clampedQty,
        note: bidNote.trim() || undefined,
      });
      if (activeListingIdRef.current !== targetListingId) return;
      setHighestBid(res.summary.highestBid ?? null);
      setBidsCount(res.summary.bidsCount ?? 0);
      setAcceptedBidId(res.summary.acceptedBidId ?? null);
      onOfferSummaryChangeRef.current?.(targetListingId, res.summary);
      setBidAmountInput('');
      setBidNote('');
      setShowBidExtras(false);
      const refreshed = await api.getListingOffers(targetListingId);
      if (activeListingIdRef.current === targetListingId) {
        setOffers(refreshed.offers || []);
      }
      showToastNotification('تم تسجيل سومتك بنجاح وإشعار المربي');
    } catch (err: unknown) {
      if (activeListingIdRef.current !== targetListingId) return;
      setBidError(
        err instanceof Error ? err.message : 'تعذر تقديم السومة حالياً، حاول مرة أخرى'
      );
    } finally {
      if (activeListingIdRef.current === targetListingId) {
        setSubmittingBid(false);
      }
    }
  };

  const handleRespondOffer = async (offerId: string, status: 'accepted' | 'rejected') => {
    const targetListingId = listing.id;
    setRespondingOfferId(offerId);
    setBidError('');
    try {
      const res = await api.respondToOffer(offerId, status);
      if (activeListingIdRef.current !== targetListingId) return;
      setHighestBid(res.summary.highestBid ?? null);
      setBidsCount(res.summary.bidsCount ?? 0);
      setAcceptedBidId(res.summary.acceptedBidId ?? null);
      onOfferSummaryChangeRef.current?.(targetListingId, res.summary);
      const refreshed = await api.getListingOffers(targetListingId);
      if (activeListingIdRef.current === targetListingId) {
        setOffers(refreshed.offers || []);
      }
      showToastNotification(
        status === 'accepted' ? 'تم قبول السومة وإشعار المزايد' : 'تم الاعتذار عن السومة'
      );
    } catch (err: unknown) {
      if (activeListingIdRef.current !== targetListingId) return;
      showToastNotification(
        err instanceof Error ? err.message : 'تعذر تحديث حالة السومة'
      );
    } finally {
      if (activeListingIdRef.current === targetListingId) {
        setRespondingOfferId(null);
      }
    }
  };

  const relatedListings = useMemo(() => {
    const candidates = comparableListings.filter(
      (item) => item.id !== listing.id && item.status === 'Published'
    );
    if (candidates.length === 0) return [];
    const scored = candidates.map((item) => {
      let score = 0;
      if (item.breedId === listing.breedId) score += 4;
      if (item.categoryId === listing.categoryId) score += 2;
      if (item.regionId === listing.regionId) score += 1;
      return { item, score };
    });
    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const bDate = b.item.publishedAt || b.item.createdAt || '';
      const aDate = a.item.publishedAt || a.item.createdAt || '';
      return bDate.localeCompare(aDate);
    });
    return scored.slice(0, 8).map((entry) => entry.item);
  }, [comparableListings, listing.id, listing.breedId, listing.categoryId, listing.regionId]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) return;
    const targetListingId = listing.id;
    setSendingMsg(true);
    setMsgError('');
    setMsgSuccess(false);
    try {
      await onStartConversation(targetListingId, messageText.trim());
      if (activeListingIdRef.current !== targetListingId) return;
      setMsgSuccess(true);
    } catch (err: unknown) {
      if (activeListingIdRef.current !== targetListingId) return;
      setMsgError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Unable to send message, please try again'
            : 'تعذر إرسال رسالتك، حاول مرة أخرى'
      );
    } finally {
      if (activeListingIdRef.current === targetListingId) {
        setSendingMsg(false);
      }
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportError('');
    const targetListingId = listing.id;
    try {
      await onReportListing(targetListingId, reportReason, reportDetails);
    } catch (err: unknown) {
      if (activeListingIdRef.current !== targetListingId) return;
      setReportError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Unable to submit report, please try again'
            : 'تعذر إرسال البلاغ، حاول مرة أخرى'
      );
      return;
    }
    if (activeListingIdRef.current !== targetListingId) return;
    setReportSent(true);
    if (reportCloseTimerRef.current !== null) {
      window.clearTimeout(reportCloseTimerRef.current);
    }
    reportCloseTimerRef.current = window.setTimeout(() => {
      reportCloseTimerRef.current = null;
      if (activeListingIdRef.current !== targetListingId) return;
      setShowReportModal(false);
      setReportSent(false);
      setReportDetails('');
    }, 1200);
  };

  const sharePayload = useMemo(
    () =>
      buildListingSharePayload({
        listing,
        breedName: breed?.name,
        regionName: region?.name,
      }),
    [listing, breed?.name, region?.name]
  );
  const supportsNativeShare = canUseNativeShare();
  const likesCount = listing.likesCount ?? 0;
  const viewsCount = listing.viewsCount ?? 0;
  const likesEnabled = listing.status === 'Published';

  const contactLinks = useMemo(
    () =>
      buildSellerContactLinks({
        isSignedIn: Boolean(currentUser),
        isOwner,
        seller: revealedContact,
        listingTitle: listing.title,
      }),
    [currentUser, isOwner, revealedContact, listing.title]
  );

  const handleRevealContact = async () => {
    if (!currentUser) {
      onRequireAuth?.('login');
      return;
    }
    if (isOwner || revealingContact) return;
    if (listing.status !== 'Published') {
      setContactError('بيانات الاتصال المباشر متاحة فقط للإعلانات المنشورة');
      return;
    }
    const targetListingId = listing.id;
    setRevealingContact(true);
    setContactError('');
    try {
      const res = await api.revealListingContact(targetListingId);
      if (activeListingIdRef.current !== targetListingId) return;
      const nextContact = {
        phone: res.phone || undefined,
        whatsapp: res.whatsapp || undefined,
      };
      if (!nextContact.phone && !nextContact.whatsapp) {
        setContactError('لا تتوفر أرقام اتصال مباشر لهذا المربي، يمكنك المراسلة عبر المنصة أدناه.');
      } else {
        setRevealedContact(nextContact);
        setShowPhone(true);
      }
    } catch (err: unknown) {
      if (activeListingIdRef.current !== targetListingId) return;
      setContactError(
        err instanceof Error ? err.message : 'تعذر إظهار بيانات التواصل حالياً، حاول مرة أخرى'
      );
    } finally {
      if (activeListingIdRef.current === targetListingId) {
        setRevealingContact(false);
      }
    }
  };

  const handleCopyPhone = async () => {
    const rawPhone = contactLinks.phoneDisplay || revealedContact?.phone;
    if (!rawPhone) return;
    const copied = await copyTextWithFallback(rawPhone);
    if (copied) {
      setCopiedPhone(true);
      if (copyPhoneTimerRef.current !== null) window.clearTimeout(copyPhoneTimerRef.current);
      copyPhoneTimerRef.current = window.setTimeout(() => {
        setCopiedPhone(false);
        copyPhoneTimerRef.current = null;
      }, 2200);
      showToastNotification('تم نسخ رقم الجوال');
    }
  };

  const handleConfirmMarkSold = async () => {
    if (markingSold) return;
    setMarkSoldOpen(true);
  };

  const handleRequestFeatured = async () => {
    if (requestingFeature) return;
    setRequestingFeature(true);
    try {
      await api.requestListingFeatured(listing.id);
      await onRefreshData?.();
      onNotify?.('تم تسجيل طلب تمييز الإعلان؛ يمكنك تأكيد الحوالة من سجل العمولة في لوحة حسابي');
    } catch (err: unknown) {
      onNotify?.(err instanceof Error ? err.message : 'تعذر تسجيل طلب التمييز');
    } finally {
      setRequestingFeature(false);
    }
  };

  const showToastNotification = (message: string) => {
    if (onNotify) {
      onNotify(message);
      return;
    }
    setLocalToast(message);
    if (localToastTimerRef.current !== null) {
      window.clearTimeout(localToastTimerRef.current);
    }
    localToastTimerRef.current = window.setTimeout(() => {
      setLocalToast(null);
      localToastTimerRef.current = null;
    }, 3200);
  };

  const handleCopyShareLink = async () => {
    const copied = await copyTextWithFallback(sharePayload.url);
    if (copied) {
      setCopiedLink(true);
      setManualShareUrlVisible(false);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedLink(false);
        copyTimerRef.current = null;
      }, 2500);
      showToastNotification('تم نسخ رابط الإعلان إلى الحافظة');
    } else {
      setManualShareUrlVisible(true);
      showToastNotification('تعذر النسخ التلقائي، يمكنك نسخ الرابط الظاهر يدوياً');
    }
  };

  const handleNativeShare = async () => {
    await triggerNativeShareWithFallback({
      title: sharePayload.title,
      text: sharePayload.summary,
      url: sharePayload.url,
      onFallbackCopy: handleCopyShareLink,
    });
  };

  const focusDirectMessageForm = () => {
    setMessageOpen(true);
    window.setTimeout(() => {
      directMsgRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      directMsgRef.current?.focus();
    }, 120);
  };

  const scrollSimilarRow = (direction: number) => {
    const container = similarRowRef.current;
    if (!container) return;
    container.scrollBy({
      left: direction * Math.max(260, container.clientWidth * 0.8),
      behavior: 'smooth',
    });
  };

  const sellerInitials = (seller?.displayName || 'م')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase();

  const locationSummary = [listing.city, region?.name].filter(Boolean).join('، ');
  const animalIconKind = resolveAnimalIconKind(
    listing.categoryId || category?.id,
    category?.name,
    breed?.name
  );
  const mapsSearchUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    [listing.city, region?.name, 'السعودية'].filter(Boolean).join(', ')
  )}`;

  const specRows: Array<{ label: string; value: string; highlight?: boolean }> = [
    {
      label: isEn ? 'Breed' : 'السلالة',
      value: `${breed?.name || category?.name || 'أغنام'}${subCategory ? ` · ${subCategory.name}` : ''}`,
    },
    {
      label: isEn ? 'Gender' : 'الجنس',
      value: listing.sex || 'غير محدد',
    },
    {
      label: isEn ? 'Age' : 'العمر',
      value: isEn ? `${listing.ageMonths} mo` : `${listing.ageMonths} شهراً`,
    },
    {
      label: isEn ? 'Approx Weight' : 'الوزن التقريبي',
      value: listing.weightKg > 0 ? `${listing.weightKg} كجم` : 'حسب المعاينة',
    },
    {
      label: isEn ? 'Available Count' : 'العدد المتاح',
      value: String(listing.quantity),
    },
    {
      label: isEn ? 'Vaccination' : 'التحصين البيطري',
      value: listing.vaccinated ? 'محصّن (دموي ومعوي)' : 'حسب المعاينة',
      highlight: listing.vaccinated,
    },
    {
      label: isEn ? 'Category' : 'الفئة',
      value: category?.name || 'الأغنام',
    },
    {
      label: isEn ? 'Location' : 'الموقع',
      value: locationSummary || 'المملكة العربية السعودية',
    },
  ];

  const isLongDescription =
    listing.description.trim().length > 140 || listing.description.split('\n').length > 3;

  const formattedHeadPrice = formatPriceSar(displayHeadPrice).replace(/\s*ر\.س\s*$/, '');

  const handleOpenReport = () => {
    if (!currentUser) {
      onRequireAuth?.('login');
      return;
    }
    setReportError('');
    setShowReportModal(true);
  };

  return (
    <section className="listing-detail overflow-x-clip">
      <div className="ld-wrap">
        {/* Breadcrumbs */}
        <nav className="ld-crumbs" aria-label={isEn ? 'Breadcrumb' : 'مسار التصفح'}>
          <button type="button" onClick={onGoHome || onBack}>
            {isEn ? 'Home' : 'الرئيسية'}
          </button>
          <span aria-hidden="true">‹</span>
          <button type="button" onClick={onBack}>
            {category?.name || 'الأغنام'}
          </button>
          <span aria-hidden="true">‹</span>
          <button type="button" onClick={onBack}>
            {breed?.name || subCategory?.name || 'الكل'}
          </button>
          <span aria-hidden="true">‹</span>
          <span>{region?.name || listing.city || 'السعودية'}</span>
        </nav>

        {/* Non-published Status Notice */}
        {!isPublished && (
          <div className="mb-5 flex items-start gap-3 rounded-[14px] border border-[var(--ld-gold)]/50 bg-[var(--ld-surface)] p-4 text-[var(--ld-ink)]">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ld-gold-ink)]" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-bold m-0">
                حالة هذا الإعلان: {formatStatusLabel(listing.status)}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ld-muted)]">
                {listing.status === 'Sold'
                  ? 'تم إتمام بيع هذا العرض، لذلك تم إيقاف أزرار التواصل المباشر.'
                  : 'أزرار التواصل المباشر متاحة فقط للإعلانات المنشورة والنشطة في السوق.'}
              </p>
            </div>
          </div>
        )}

        {/* Top Title + Meta + Tools */}
        <div className="ld-top">
          <div>
            {listing.status === 'Sold' ? (
              <span className="ld-badge">
                <CheckCircle2 size={15} aria-hidden="true" />
                <span>تم البيع</span>
              </span>
            ) : !isPublished ? (
              <span className="ld-badge">
                <Info size={15} aria-hidden="true" />
                <span>{formatStatusLabel(listing.status)}</span>
              </span>
            ) : listing.isFeatured ? (
              <span className="ld-badge">
                <SparkSvg size={15} />
                <span>إعلان مميز</span>
              </span>
            ) : isNewListing ? (
              <span className="ld-badge">
                <SparkSvg size={15} />
                <span>جديد</span>
              </span>
            ) : isOpenBid ? (
              <span className="ld-badge">
                <Gavel size={14} aria-hidden="true" />
                <span>مفتوح للسوم</span>
              </span>
            ) : (
              <span className="ld-badge">
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>إعلان نشط</span>
              </span>
            )}

            <h1>{listing.title}</h1>

            <div className="ld-meta">
              <span>
                <PinSvg size={16} />
                <span>{locationSummary || 'المملكة العربية السعودية'}</span>
              </span>
              <span>
                <ClockSvg size={16} />
                <span>نُشر {formatRelativeArabicTime(listing.publishedAt || listing.createdAt)}</span>
              </span>
              <span>
                <EyeSvg size={16} />
                <span className="tabular-nums">{viewsCount.toLocaleString('en-US')} مشاهدة</span>
              </span>
            </div>
          </div>

          <div className="ld-tools">
            <button
              type="button"
              className="ld-tl"
              onClick={supportsNativeShare ? handleNativeShare : handleCopyShareLink}
            >
              <ShareSvg size={20} />
              <span>{copiedLink ? 'تم النسخ ✓' : isEn ? 'Share' : 'مشاركة'}</span>
            </button>

            <button
              type="button"
              className="ld-tl"
              aria-pressed={isFavorite}
              aria-label={isFavorite ? 'إزالة من المفضلة' : 'حفظ'}
              onClick={() => onToggleFavorite(listing.id)}
            >
              <HeartSvg size={20} className="ld-heart-svg" />
              <span>{isFavorite ? 'محفوظ' : isEn ? 'Save' : 'حفظ'}</span>
            </button>

            {likesEnabled && onToggleLike && (
              <button
                type="button"
                className="ld-tl"
                aria-pressed={isLiked}
                aria-label="إعجاب بالإعلان"
                onClick={() => onToggleLike(listing.id)}
              >
                <ThumbsUp size={18} className="ld-like-svg" aria-hidden="true" />
                <span className="tabular-nums">
                  {likesCount > 0 ? likesCount : 'إعجاب'}
                </span>
              </button>
            )}
          </div>
        </div>

        {manualShareUrlVisible && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-[var(--ld-line)] bg-[var(--ld-surface)] p-2.5">
            <input
              type="text"
              readOnly
              value={sharePayload.url}
              aria-label="رابط الإعلان للنسخ اليدوي"
              onFocus={(e) => e.currentTarget.select()}
              dir="ltr"
              className="flex-1 h-9 px-2.5 rounded-lg border border-[var(--ld-line)] bg-[var(--ld-bg)] text-xs text-[var(--ld-ink)] tabular-nums"
            />
            <button
              type="button"
              onClick={() => setManualShareUrlVisible(false)}
              className="h-9 px-3 rounded-lg border border-[var(--ld-line)] text-xs text-[var(--ld-muted)] hover:text-[var(--ld-ink)] cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        )}

        {/* Main 2-Column Editorial Layout (.ld-cols) */}
        <div className="ld-cols">
          {/* Column 1 Row 1: Gallery */}
          <div className="ld-gallery" aria-roledescription="carousel" aria-label="صور الإعلان">
            <div
              className="ld-stage"
              tabIndex={galleryItems.length > 1 ? 0 : undefined}
              onTouchStart={(e) => {
                if (galleryItems.length <= 1 || !e.touches[0]) return;
                galleryTouchRef.current = {
                  x: e.touches[0].clientX,
                  y: e.touches[0].clientY,
                };
              }}
              onTouchEnd={(e) => {
                if (galleryItems.length <= 1 || !galleryTouchRef.current || !e.changedTouches[0]) {
                  galleryTouchRef.current = null;
                  return;
                }
                const dx = e.changedTouches[0].clientX - galleryTouchRef.current.x;
                const dy = e.changedTouches[0].clientY - galleryTouchRef.current.y;
                galleryTouchRef.current = null;
                if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
                const moveNext = isEn ? dx < 0 : dx > 0;
                setActiveMediaIdx((prev) =>
                  moveNext
                    ? (prev + 1) % galleryItems.length
                    : (prev - 1 + galleryItems.length) % galleryItems.length
                );
              }}
              onKeyDown={(e) => {
                if (galleryItems.length <= 1) return;
                if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  setActiveMediaIdx((prev) =>
                    isEn
                      ? (prev - 1 + galleryItems.length) % galleryItems.length
                      : (prev + 1) % galleryItems.length
                  );
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  setActiveMediaIdx((prev) =>
                    isEn
                      ? (prev + 1) % galleryItems.length
                      : (prev - 1 + galleryItems.length) % galleryItems.length
                  );
                }
              }}
            >
              <div
                className="ld-bg"
                style={
                  activeBackdropUrl
                    ? { backgroundImage: `url("${activeBackdropUrl}")` }
                    : undefined
                }
              />

              {activeMedia?.kind === 'video' ? (
                <video
                  key={activeMedia.url}
                  src={activeMedia.url}
                  poster={images[0]?.url || undefined}
                  controls
                  playsInline
                  preload="metadata"
                  className="ld-cur"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="تكبير الصورة"
                  className="block w-full h-full p-0 border-0 bg-transparent cursor-zoom-in"
                >
                  <SafeImage
                    src={activeMedia?.url}
                    alt={`${listing.title} - صورة ${safeMediaIdx + 1}`}
                    width={1080}
                    height={680}
                    loading="eager"
                    className="ld-cur"
                  />
                </button>
              )}

              {galleryItems.length > 1 && (
                <>
                  <button
                    type="button"
                    className="ld-nav prev"
                    aria-label="الصورة السابقة"
                    onClick={() =>
                      setActiveMediaIdx(
                        (prev) => (prev - 1 + galleryItems.length) % galleryItems.length
                      )
                    }
                  >
                    {isEn ? <ChevronLeftSvg /> : <ChevronRightSvg />}
                  </button>
                  <button
                    type="button"
                    className="ld-nav next"
                    aria-label="الصورة التالية"
                    onClick={() =>
                      setActiveMediaIdx((prev) => (prev + 1) % galleryItems.length)
                    }
                  >
                    {isEn ? <ChevronRightSvg /> : <ChevronLeftSvg />}
                  </button>
                  <span className="ld-cnt">
                    {safeMediaIdx + 1} / {galleryItems.length}
                  </span>
                </>
              )}

              {activeMedia?.kind === 'image' && (
                <button
                  ref={zoomBtnRef}
                  type="button"
                  className="ld-zoom"
                  aria-label="تكبير الصورة"
                  onClick={() => setLightboxOpen(true)}
                >
                  <GridSvg size={18} />
                </button>
              )}
            </div>

            {galleryItems.length > 1 && (
              <div className="ld-thumbs">
                {galleryItems.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    className={item.kind === 'video' ? 'v' : undefined}
                    aria-label={
                      item.kind === 'video' ? 'فيديو المعاينة' : `صورة ${idx + 1}`
                    }
                    aria-current={idx === safeMediaIdx ? 'true' : undefined}
                    onClick={() => setActiveMediaIdx(idx)}
                  >
                    {item.kind === 'video' ? (
                      <video
                        src={`${item.url}#t=0.1`}
                        poster={images[0]?.url || undefined}
                        muted
                        playsInline
                        preload="metadata"
                        aria-hidden="true"
                      />
                    ) : (
                      <SafeImage
                        src={item.url}
                        alt={`صورة مصغرة ${idx + 1}`}
                        width={240}
                        height={160}
                      />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Column 2 Span 2: Sticky Buy Box Aside */}
          <aside ref={actionPanelRef} id="action-panel" className="ld-aside">
            <div className="ld-buy">
              <span className="ld-nego">
                {!isPublished
                  ? formatStatusLabel(listing.status)
                  : isOpenBid && listing.isNegotiable
                    ? 'مفتوح للسوم · قابل للتفاوض'
                    : isOpenBid
                      ? 'مفتوح للسوم'
                      : listing.isNegotiable
                        ? 'قابل للتفاوض'
                        : 'سعر ثابت (بالحد)'}
              </span>

              <div className="ld-price">
                <b>{formattedHeadPrice}</b>
                <span>ر.س</span>
              </div>

              <p className="ld-sub">
                {isOpenBid
                  ? highestBid && highestBid > 0
                    ? 'أعلى سوم حالي'
                    : 'بداية السوم الاسترشادية'
                  : 'السعر الحالي'}{' '}
                · {listing.quantity}{' '}
                {listing.quantity === 1 ? 'رأس متاح' : 'رؤوس متاحة'}
                {totalHerdValue ? ` · الإجمالي ${formatPriceSar(totalHerdValue)}` : ''}
              </p>

              {/* Open Bidding (السوم) Panel */}
              {isOpenBid && (
                <div className="mb-4 rounded-[14px] border border-[var(--ld-line)] bg-[var(--ld-surface)] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[var(--ld-ink)] inline-flex items-center gap-1.5">
                      <Gavel size={14} className="text-[var(--ld-brand)]" aria-hidden="true" />
                      <span>سجل السومات ({bidsCount})</span>
                    </span>
                    {activeOffers.length > 0 && (
                      <span className="font-semibold text-[var(--ld-gold-ink)] bg-[var(--ld-gold-bg)] px-2 py-0.5 rounded-full text-[11px]">
                        مباشر الآن
                      </span>
                    )}
                  </div>

                  {acceptedBid && (
                    <div className="rounded-xl border border-emerald-600/30 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 size={14} className="shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        تم قبول سومة {acceptedBid.bidderDisplayName} ({formatPriceSar(acceptedBid.offeredPrice)})
                      </span>
                    </div>
                  )}

                  {offersLoading && activeOffers.length === 0 ? (
                    <div className="py-2 flex items-center justify-center gap-1.5 text-xs text-[var(--ld-muted)]">
                      <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                      <span>جاري تحميل السومات...</span>
                    </div>
                  ) : activeOffers.length === 0 ? (
                    <p className="text-xs text-[var(--ld-muted)] text-center py-1 m-0">
                      لا توجد سومات بعد — كن أول من يفتح السوم
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {displayedOffers.map((bid, idx) => {
                        const isTop = idx === 0;
                        const canSellerAct =
                          (isOwner || bid.canRespond) &&
                          bid.status === 'pending' &&
                          isPublished;
                        const isBusy = respondingOfferId === bid.id;

                        return (
                          <div
                            key={bid.id}
                            className="rounded-xl border border-[var(--ld-line)] bg-[var(--ld-bg)] px-3 py-2 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`w-5 h-5 rounded text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums ${
                                    isTop
                                      ? 'bg-[var(--ld-brand)] text-[var(--ld-on-brand)]'
                                      : 'bg-[var(--ld-surface)] text-[var(--ld-muted)]'
                                  }`}
                                >
                                  {isTop ? <Crown size={12} aria-hidden="true" /> : idx + 1}
                                </span>
                                <div className="min-w-0">
                                  <div className="font-bold text-[var(--ld-ink)] truncate">
                                    {bid.bidderDisplayName}
                                    {bid.isMine && (
                                      <span className="ms-1.5 text-[10px] text-[var(--ld-gold-ink)]">
                                        (سومتك)
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-[var(--ld-muted)]">
                                    {formatRelativeArabicTime(bid.createdAt)}
                                    {bid.quantity > 1 && ` · ${bid.quantity} رأس`}
                                  </div>
                                </div>
                              </div>
                              <strong className="font-bold text-[var(--ld-brand)] tabular-nums shrink-0">
                                {formatPriceSar(bid.offeredPrice)}
                              </strong>
                            </div>

                            {bid.note && (
                              <p className="mt-1.5 text-[11px] text-[var(--ld-muted)] bg-[var(--ld-surface)] rounded-lg px-2 py-1 m-0 break-words">
                                {bid.note}
                              </p>
                            )}

                            {canSellerAct && (
                              <div className="mt-2 pt-2 border-t border-[var(--ld-line)] flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleRespondOffer(bid.id, 'accepted')}
                                  className="flex-1 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                                >
                                  {isBusy ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                                  <span>قبول</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleRespondOffer(bid.id, 'rejected')}
                                  className="flex-1 h-8 rounded-lg border border-[var(--ld-line)] bg-[var(--ld-bg)] text-[var(--ld-muted)] hover:text-red-600 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                                >
                                  <X size={12} />
                                  <span>اعتذار</span>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {activeOffers.length > 3 && (
                        <button
                          type="button"
                          onClick={() => setShowAllBids((prev) => !prev)}
                          className="w-full py-1 text-xs font-bold text-[var(--ld-brand)] hover:underline inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          {showAllBids ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          <span>
                            {showAllBids
                              ? 'عرض أعلى ٣ سومات'
                              : `عرض جميع السومات (${activeOffers.length})`}
                          </span>
                        </button>
                      )}
                    </div>
                  )}

                  {myRejectedOffers.length > 0 && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-2.5 py-1.5 m-0">
                      اعتذر المربي عن سومتك السابقة ({formatPriceSar(myRejectedOffers[0].offeredPrice)}) — يمكنك المزايدة بمبلغ أعلى.
                    </p>
                  )}

                  {!isOwner && isPublished && (
                    !currentUser ? (
                      <button
                        type="button"
                        onClick={() => onRequireAuth?.('login')}
                        className="w-full h-10 rounded-xl border border-[var(--ld-brand)] bg-[var(--ld-bg)] text-[var(--ld-brand)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--ld-tint)]"
                      >
                        <LogIn size={14} aria-hidden="true" />
                        <span>سجّل دخولك لتقديم سومة</span>
                      </button>
                    ) : (
                      <form onSubmit={handleSubmitBid} className="space-y-2 pt-1 border-t border-[var(--ld-line)]">
                        <div className="flex flex-wrap gap-1.5">
                          {!(highestBid && highestBid > 0) && (
                            <button
                              type="button"
                              onClick={() => {
                                setBidAmountInput(String(listing.priceAmount));
                                if (bidError) setBidError('');
                              }}
                              className="h-7 px-2 rounded-lg border border-[var(--ld-line)] bg-[var(--ld-bg)] text-[11px] font-bold text-[var(--ld-ink)] tabular-nums cursor-pointer"
                            >
                              {listing.priceAmount.toLocaleString('en-US')}
                            </button>
                          )}
                          {quickBidSteps.map((step) => {
                            const baseForStep =
                              highestBid && highestBid > 0 ? highestBid : listing.priceAmount;
                            const nextTarget = baseForStep + step;
                            return (
                              <button
                                key={step}
                                type="button"
                                onClick={() => {
                                  setBidAmountInput(String(nextTarget));
                                  if (bidError) setBidError('');
                                }}
                                className="h-7 px-2 rounded-lg border border-[var(--ld-line)] bg-[var(--ld-bg)] hover:border-[var(--ld-brand)] text-[11px] font-bold text-[var(--ld-ink)] tabular-nums cursor-pointer"
                              >
                                +{step.toLocaleString('en-US')}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-stretch gap-2">
                          <div className="relative flex-1 min-w-0">
                            <input
                              ref={bidInputRef}
                              id="open-bid-amount"
                              type="text"
                              inputMode="numeric"
                              dir="ltr"
                              value={bidAmountInput}
                              onChange={(e) => {
                                setBidAmountInput(normalizeBidDigits(e.target.value));
                                if (bidError) setBidError('');
                              }}
                              placeholder={
                                highestBid && highestBid > 0
                                  ? String(highestBid + quickBidSteps[0])
                                  : String(listing.priceAmount)
                              }
                              aria-label="مبلغ السومة بالريال"
                              className="w-full h-10 pe-10 ps-3 rounded-xl border border-[var(--ld-line)] bg-[var(--ld-bg)] text-sm font-bold text-[var(--ld-ink)] tabular-nums focus:outline-none focus:border-[var(--ld-brand)]"
                            />
                            <span className="absolute inset-y-0 end-2.5 flex items-center text-[11px] font-bold text-[var(--ld-muted)] pointer-events-none">
                              ر.س
                            </span>
                          </div>
                          <button
                            type="submit"
                            disabled={submittingBid}
                            className="h-10 px-3.5 rounded-xl bg-[var(--ld-brand)] hover:bg-[var(--ld-brand-2)] text-[var(--ld-on-brand)] text-xs font-bold inline-flex items-center justify-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                          >
                            {submittingBid ? <Loader2 size={14} className="animate-spin" /> : <Gavel size={14} />}
                            <span>{submittingBid ? 'جاري...' : 'سُم'}</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setShowBidExtras((prev) => !prev)}
                          className="text-[11px] font-semibold text-[var(--ld-muted)] hover:text-[var(--ld-ink)] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {showBidExtras ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                          <span>
                            {listing.quantity > 1 ? 'تحديد العدد أو ملاحظة' : 'إضافة ملاحظة (اختياري)'}
                          </span>
                        </button>

                        {showBidExtras && (
                          <div className="rounded-xl border border-[var(--ld-line)] bg-[var(--ld-bg)] p-2.5 space-y-2">
                            {listing.quantity > 1 && (
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <label htmlFor="open-bid-qty" className="font-semibold text-[var(--ld-ink)]">
                                  العدد المطلوب (من {listing.quantity})
                                </label>
                                <input
                                  id="open-bid-qty"
                                  type="number"
                                  min={1}
                                  max={listing.quantity}
                                  value={bidQuantity}
                                  onChange={(e) =>
                                    setBidQuantity(
                                      Math.min(
                                        Math.max(1, Number(e.target.value) || 1),
                                        listing.quantity
                                      )
                                    )
                                  }
                                  className="w-20 h-8 px-2 rounded-lg border border-[var(--ld-line)] bg-[var(--ld-surface)] text-center text-xs font-bold tabular-nums"
                                />
                              </div>
                            )}
                            <input
                              type="text"
                              maxLength={220}
                              value={bidNote}
                              onChange={(e) => setBidNote(e.target.value)}
                              placeholder="مثال: صامل والمعاينة اليوم"
                              className="w-full h-9 px-2.5 rounded-lg border border-[var(--ld-line)] bg-[var(--ld-surface)] text-xs text-[var(--ld-ink)] focus:outline-none focus:border-[var(--ld-brand)]"
                            />
                          </div>
                        )}

                        {bidError && (
                          <p role="alert" className="p-2 rounded-lg bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300 m-0">
                            {bidError}
                          </p>
                        )}
                      </form>
                    )
                  )}
                </div>
              )}

              {/* Primary Buyer Contact Stack (hidden <=640px where .ld-mbar appears) */}
              {!isOwner && isPublished && (
                <div className="ld-contact-btns">
                  {!currentUser ? (
                    <>
                      <button
                        type="button"
                        className="ld-btn pri"
                        onClick={() => onRequireAuth?.('login')}
                      >
                        <WaSvg size={20} />
                        <span>تواصل عبر واتساب</span>
                      </button>
                      <button
                        type="button"
                        className="ld-btn out"
                        onClick={() => onRequireAuth?.('login')}
                      >
                        <PhoneSvg size={20} />
                        <span>اتصال مباشر</span>
                      </button>
                      <button
                        type="button"
                        className="ld-btn out"
                        onClick={() => onRequireAuth?.('login')}
                      >
                        <ChatSvg size={20} />
                        <span>مراسلة المربي</span>
                      </button>
                    </>
                  ) : (
                    <>
                      {contactLinks.whatsappHref ? (
                        <a
                          className="ld-btn pri"
                          href={contactLinks.whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <WaSvg size={20} />
                          <span>تواصل عبر واتساب</span>
                        </a>
                      ) : seller?.contactAvailable !== false && !revealedContact ? (
                        <button
                          type="button"
                          className="ld-btn pri"
                          disabled={revealingContact}
                          onClick={handleRevealContact}
                        >
                          <WaSvg size={20} />
                          <span>
                            {revealingContact ? 'جاري إظهار الرقم...' : 'تواصل عبر واتساب'}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="ld-btn pri"
                          onClick={focusDirectMessageForm}
                        >
                          <WaSvg size={20} />
                          <span>تواصل عبر واتساب</span>
                        </button>
                      )}

                      {seller?.contactAvailable !== false && (
                        !revealedContact ? (
                          <button
                            type="button"
                            className="ld-btn out"
                            disabled={revealingContact}
                            onClick={handleRevealContact}
                          >
                            <PhoneSvg size={20} />
                            <span>{revealingContact ? 'جاري التحقق...' : 'اتصال مباشر'}</span>
                          </button>
                        ) : contactLinks.phoneDisplay ? (
                          <button
                            type="button"
                            className="ld-btn out"
                            aria-expanded={showPhone}
                            onClick={() => setShowPhone((p) => !p)}
                          >
                            <PhoneSvg size={20} />
                            <span dir="ltr">{showPhone ? contactLinks.phoneDisplay : 'اتصال مباشر'}</span>
                          </button>
                        ) : null
                      )}

                      <button
                        type="button"
                        className="ld-btn out"
                        onClick={() =>
                          messageOpen ? setMessageOpen(false) : focusDirectMessageForm()
                        }
                      >
                        <ChatSvg size={20} />
                        <span>{messageOpen ? 'إخفاء نموذج المراسلة' : 'مراسلة المربي'}</span>
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* Revealed Contact Panel (Phone + Copy + WhatsApp) */}
              {currentUser && !isOwner && isPublished && (showPhone && contactLinks.phoneDisplay || contactError) && (
                <div className="mt-3 space-y-2">
                  {showPhone && contactLinks.phoneDisplay && (
                    <div className="rounded-[12px] border border-[var(--ld-line)] bg-[var(--ld-surface)] p-3 text-center">
                      <a
                        href={contactLinks.telHref || '#'}
                        dir="ltr"
                        className="block text-base font-bold text-[var(--ld-ink)] tracking-wider tabular-nums hover:underline"
                      >
                        {contactLinks.phoneDisplay}
                      </a>
                      <div className="mt-1.5 flex items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={handleCopyPhone}
                          className="text-xs font-semibold text-[var(--ld-brand)] hover:underline cursor-pointer inline-flex items-center gap-1"
                        >
                          <Copy size={12} aria-hidden="true" />
                          <span>{copiedPhone ? 'تم النسخ ✓' : 'نسخ الرقم'}</span>
                        </button>
                        {contactLinks.telHref && (
                          <a
                            href={contactLinks.telHref}
                            className="text-xs font-semibold text-[var(--ld-brand)] hover:underline inline-flex items-center gap-1"
                          >
                            <Phone size={12} aria-hidden="true" />
                            <span>اتصال الآن</span>
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {contactError && (
                    <p
                      role="alert"
                      className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 m-0"
                    >
                      {contactError}
                    </p>
                  )}
                </div>
              )}

              {/* Direct Platform Message Form */}
              {currentUser && !isOwner && isPublished && messageOpen && (
                <form
                  onSubmit={handleSendMessage}
                  className="mt-3 rounded-[14px] border border-[var(--ld-line)] bg-[var(--ld-surface)] p-3.5 space-y-2.5"
                >
                  <label
                    htmlFor="direct-msg"
                    className="block text-xs font-bold text-[var(--ld-ink)]"
                  >
                    رسالة مباشرة إلى {seller?.displayName || 'المربي'}
                  </label>
                  <textarea
                    ref={directMsgRef}
                    id="direct-msg"
                    rows={3}
                    value={messageText}
                    onChange={(e) => {
                      setMessageText(e.target.value);
                      if (msgError) setMsgError('');
                    }}
                    className="w-full p-2.5 rounded-xl border border-[var(--ld-line)] bg-[var(--ld-bg)] text-sm text-[var(--ld-ink)] focus:outline-none focus:border-[var(--ld-gold)]"
                  />
                  <button
                    type="submit"
                    disabled={sendingMsg}
                    className="w-full h-11 rounded-xl bg-[var(--ld-brand)] hover:bg-[var(--ld-brand-2)] text-[var(--ld-on-brand)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <MessageSquare size={14} aria-hidden="true" />
                    <span>{sendingMsg ? 'جاري الإرسال...' : 'إرسال رسالة للمربي'}</span>
                  </button>
                  {msgError && (
                    <p
                      role="alert"
                      className="p-2 rounded-lg bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300 m-0"
                    >
                      {msgError}
                    </p>
                  )}
                  {msgSuccess && (
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 m-0">
                      تم إرسال رسالتك بنجاح. تابع الرد من تبويب «المحادثات» في حسابي.
                    </p>
                  )}
                </form>
              )}

              {/* Owner Management Actions */}
              {isOwner && (
                <div className="space-y-2.5 mt-3">
                  {onEditListing && (
                    <button
                      type="button"
                      onClick={() => onEditListing(listing)}
                      className="ld-btn pri"
                    >
                      <Pencil size={16} aria-hidden="true" />
                      <span>تعديل الإعلان</span>
                    </button>
                  )}
                  {isPublished && (
                    <button
                      type="button"
                      disabled={markingSold}
                      onClick={handleConfirmMarkSold}
                      className="ld-btn out"
                    >
                      <CheckCircle2 size={16} aria-hidden="true" />
                      <span>{markingSold ? 'جاري التحديث...' : 'تحديد كمباع'}</span>
                    </button>
                  )}
                  {!listing.isFeatured &&
                    (listing.status === 'Published' || listing.status === 'Pending') && (
                      <div className="pt-2 text-xs">
                        {listing.featuredRequested ? (
                          <p className="text-[var(--ld-gold-ink)] bg-[var(--ld-gold-bg)] rounded-xl p-2.5 font-semibold flex items-center gap-1.5 m-0">
                            <Sparkles size={14} className="shrink-0" aria-hidden="true" />
                            <span>طلب تمييز الإعلان مسجل — أكمل الحوالة من لوحة حسابي</span>
                          </p>
                        ) : (
                          <button
                            type="button"
                            disabled={requestingFeature}
                            onClick={handleRequestFeatured}
                            className="ld-btn out"
                          >
                            <Sparkles size={15} aria-hidden="true" />
                            <span>
                              {requestingFeature
                                ? 'جاري الطلب...'
                                : `تمييز الإعلان (${formatPriceSar(
                                    commissionSettings?.featuredWeeklyPriceSar ?? 35
                                  )})`}
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                </div>
              )}

              <div className="ld-note">
                <ShieldSvg size={20} />
                <span>لا تحوّل أي مبلغ قبل معاينة المواشي.</span>
              </div>
            </div>

            {!isOwner && (
              <button type="button" className="ld-report" onClick={handleOpenReport}>
                الإبلاغ عن هذا الإعلان
              </button>
            )}
          </aside>

          {/* Column 1 Row 2: Main Content Sections */}
          <div className="ld-body">
            {/* Quick Facts */}
            <section className="ld-sec">
              <h2>نظرة سريعة</h2>
              <div className="ld-facts">
                <div className="fact ld-fact">
                  <SheepSvg size={20} kind={animalIconKind} />
                  <small>السلالة</small>
                  <b>{breed?.name || category?.name || 'أغنام'}</b>
                </div>
                <div className="fact ld-fact">
                  <GenderSvg size={20} />
                  <small>الجنس</small>
                  <b>{listing.sex || 'غير محدد'}</b>
                </div>
                <div className="fact ld-fact">
                  <CalSvg size={20} />
                  <small>العمر</small>
                  <b>{listing.ageMonths} شهراً</b>
                </div>
                <div className="fact ld-fact">
                  <ScaleSvg size={20} />
                  <small>الوزن التقريبي</small>
                  <b>{listing.weightKg > 0 ? `${listing.weightKg} كجم` : 'حسب المعاينة'}</b>
                </div>
                <div className="fact ld-fact">
                  <GridSvg size={20} />
                  <small>العدد المتاح</small>
                  <b>
                    {listing.quantity} {listing.quantity === 1 ? 'رأس' : 'رؤوس'}
                  </b>
                </div>
              </div>
            </section>

            {/* Seller Section */}
            {seller && (
              <section className="ld-sec">
                <h2>عن المربي</h2>
                <div className="ld-seller">
                  <div className="ld-seller-avatar" aria-hidden="true">
                    {sellerInitials}
                  </div>
                  <div>
                    <h3>
                      <span>{seller.displayName}</span>
                      {isSellerVerified(seller) && <VerifiedSvg size={20} />}
                    </h3>
                    <p>
                      {isSellerVerified(seller) ? 'مربٍّ معتمد' : 'مربٍّ مسجل'} ·{' '}
                      <StarSvg size={15} className="inline align-[-2px] text-[var(--ld-gold)]" />{' '}
                      {seller.ratingCount && seller.ratingCount > 0
                        ? seller.rating.toFixed(1)
                        : 'لا توجد تقييمات بعد'}{' '}
                      ({seller.ratingCount || 0} تقييم)
                    </p>
                  </div>
                  <button
                    type="button"
                    className="ld-btn out"
                    onClick={() => onOpenSellerProfile(seller.userId)}
                  >
                    عرض الملف
                  </button>
                </div>
                <div className="ld-stats">
                  <div>
                    <b>{seller.totalSales}</b>
                    <small>صفقة مكتملة</small>
                  </div>
                  <div>
                    <b>{seller.yearsExperience} سنوات</b>
                    <small>خبرة في التربية</small>
                  </div>
                  <div>
                    <b>{seller.city || region?.name || 'السعودية'}</b>
                    <small>الموقع</small>
                  </div>
                </div>
              </section>
            )}

            {/* Description & Feature Chips */}
            <section className="ld-sec" id="about">
              <h2>الوصف</h2>
              <div className={`ld-desc${!descExpanded ? ' clamp' : ''}`}>
                <p>{listing.description}</p>
              </div>
              {isLongDescription && (
                <button
                  type="button"
                  className="ld-link"
                  onClick={() => setDescExpanded((prev) => !prev)}
                >
                  {descExpanded ? 'عرض أقل' : 'عرض المزيد'}
                </button>
              )}
              <div className="ld-chips">
                {listing.vaccinated && (
                  <span className="ld-chip">
                    <VerifiedSvg size={18} />
                    <span>صحة ممتازة ومحصّن</span>
                  </span>
                )}
                <span className="ld-chip">
                  <SheepSvg size={18} kind={animalIconKind} />
                  <span>{breed?.name || category?.name || 'أغنام'}</span>
                </span>
                <span className="ld-chip">
                  <CheckSvg size={18} />
                  <span>متاح للمعاينة</span>
                </span>
                {(listing.isNegotiable || isOpenBid) && (
                  <span className="ld-chip">
                    <SparkSvg size={18} />
                    <span>{isOpenBid ? 'مفتوح للسوم' : 'قابل للتفاوض'}</span>
                  </span>
                )}
              </div>
            </section>

            {/* Specifications Table */}
            <section className="ld-sec">
              <h2>المواصفات</h2>
              <dl className="ld-spec">
                {specRows.map((spec) => (
                  <div key={spec.label} className="contents">
                    <dt>{spec.label}</dt>
                    <dd
                      className={
                        spec.highlight ? 'text-emerald-700 dark:text-emerald-400' : undefined
                      }
                    >
                      {spec.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            {/* Approximate Map Location */}
            <section className="ld-sec">
              <h2>الموقع</h2>
              <div
                className="ld-map"
                role="img"
                aria-label={`خريطة تقريبية لـ ${locationSummary || 'السعودية'}`}
              >
                <svg
                  className="ld-map-svg"
                  viewBox="0 0 600 200"
                  preserveAspectRatio="xMidYMid slice"
                  aria-hidden="true"
                >
                  <g fill="none" stroke="var(--ld-line)" strokeWidth="10">
                    <path d="M-10 150C120 120 200 60 330 80s200 50 290-20" />
                    <path d="M80-10c30 80 20 140 70 220M420-10c-40 90 10 150-30 220" />
                  </g>
                  <g fill="none" stroke="var(--ld-bg)" strokeWidth="3">
                    <path d="M-10 40h620M-10 120h620M250-10v220" />
                  </g>
                </svg>
                <div className="ld-pin">
                  <PinSvg size={26} />
                </div>
              </div>
              <div className="ld-mapnote">
                <span>
                  {locationSummary || 'المملكة العربية السعودية'} · يظهر الموقع الدقيق للمشتري بعد التواصل مع المربي.
                </span>
                <a
                  href={mapsSearchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ld-link"
                  style={{ marginTop: 0 }}
                >
                  فتح في خرائط قوقل
                </a>
              </div>
            </section>

            {/* Safety Tips */}
            <section className="ld-sec">
              <h2>نصائح للشراء الآمن</h2>
              <div className="ld-tips">
                <div>
                  <CheckSvg size={20} />
                  <span>قم بمعاينة المواشي على الطبيعة قبل الشراء.</span>
                </div>
                <div>
                  <CheckSvg size={20} />
                  <span>تأكد من صحة وسلامة المواشي والتحصين البيطري.</span>
                </div>
                <div>
                  <CheckSvg size={20} />
                  <span>تعامل فقط داخل المنصة أو عبر وسائل موثوقة ولا تحوّل أي مبلغ قبل المعاينة.</span>
                </div>
              </div>
            </section>

            {/* Comments & Questions */}
            <ListingCommentsSection
              listing={listing}
              currentUser={currentUser}
              refreshSignal={commentRefreshSignal}
              targetCommentId={targetCommentId}
              onRequireAuth={() => onRequireAuth?.('login')}
              onNotify={onNotify}
            />
          </div>
        </div>

        {/* Similar Listings Horizontal Carousel */}
        {relatedListings.length > 0 && (
          <div>
            <div className="ld-simh">
              <h2>إعلانات مشابهة</h2>
              <div className="ld-arr">
                <button
                  type="button"
                  aria-label="التالي"
                  onClick={() => scrollSimilarRow(isEn ? 1 : -1)}
                >
                  <ChevronRightSvg />
                </button>
                <button
                  type="button"
                  aria-label="السابق"
                  onClick={() => scrollSimilarRow(isEn ? -1 : 1)}
                >
                  <ChevronLeftSvg />
                </button>
              </div>
            </div>
            <div className="ld-row" ref={similarRowRef}>
              {relatedListings.map((item) => (
                <div key={item.id} className="ld-sim-slot">
                  <ListingCard
                    variant="showcase"
                    currentUserId={currentUser?.id || null}
                    listing={item}
                    category={allCategories.find((c) => c.id === item.categoryId)}
                    breed={allBreeds.find((b) => b.id === item.breedId)}
                    subCategory={allCategories.find((c) => c.id === item.subCategoryId)}
                    region={allRegions.find((r) => r.id === item.regionId)}
                    seller={allSellers.find((s) => s.userId === item.sellerId)}
                    isFavorite={favoriteIds.includes(item.id)}
                    isLiked={likedListingIds.includes(item.id)}
                    onSelect={onSelectListing}
                    onSelectSeller={onOpenSellerProfile}
                    onToggleFavorite={onToggleFavorite}
                    onToggleLike={onToggleLike}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Mobile Sticky Bottom Action Bar (<= 640px) */}
      {!isOwner && isPublished && (
        <div className="ld-mbar" aria-label="إجراءات التواصل السريعة">
          {!currentUser ? (
            <button
              type="button"
              className="ld-btn pri"
              onClick={() => onRequireAuth?.('login')}
            >
              <LogIn size={17} aria-hidden="true" />
              <span>سجّل للتواصل · {formatPriceSar(displayHeadPrice)}</span>
            </button>
          ) : (
            <>
              {contactLinks.whatsappHref ? (
                <a
                  className="ld-btn pri"
                  href={contactLinks.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <WaSvg size={18} />
                  <span>واتساب</span>
                </a>
              ) : (
                <button
                  type="button"
                  className="ld-btn pri"
                  disabled={revealingContact}
                  onClick={() =>
                    seller?.contactAvailable !== false && !revealedContact
                      ? handleRevealContact()
                      : focusDirectMessageForm()
                  }
                >
                  <WaSvg size={18} />
                  <span>{revealingContact ? '...' : 'واتساب'}</span>
                </button>
              )}

              {contactLinks.telHref ? (
                <a className="ld-btn out" href={contactLinks.telHref}>
                  <PhoneSvg size={18} />
                  <span>اتصال</span>
                </a>
              ) : (
                <button
                  type="button"
                  className="ld-btn out"
                  disabled={revealingContact}
                  onClick={() => {
                    if (seller?.contactAvailable !== false && !revealedContact) {
                      handleRevealContact();
                    } else {
                      actionPanelRef.current?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'center',
                      });
                    }
                  }}
                >
                  <PhoneSvg size={18} />
                  <span>اتصال</span>
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* Report Modal */}
      <Modal
        open={showReportModal}
        onClose={() => setShowReportModal(false)}
        title="إبلاغ عن مخالفة"
        subtitle="يتم مراجعة البلاغات من قِبل فريق الإشراف للحفاظ على جودة ومصداقية السوق."
        size="md"
      >
        {reportSent ? (
          <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/45 text-sm font-medium text-emerald-700 dark:text-emerald-300">
            تم استلام بلاغك بنجاح وسيتم مراجعته من قِبل المشرفين.
          </div>
        ) : (
          <form onSubmit={handleReportSubmit} className="space-y-4">
            {reportError && (
              <p
                role="alert"
                className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300"
              >
                {reportError}
              </p>
            )}
            <div>
              <label
                htmlFor="rep-reason"
                className="block text-xs font-medium text-[var(--color-muted)] mb-1"
              >
                سبب البلاغ
              </label>
              <select
                id="rep-reason"
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-ink)]"
              >
                <option value="بيانات غير مطابقة">بيانات أو صور غير مطابقة</option>
                <option value="سعر وهمي أو مضلل">سعر وهمي أو مضلل</option>
                <option value="إعلان مكرر">إعلان مكرر</option>
                <option value="مخالفة لشروط السوق">مخالفة لشروط السوق</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="rep-details"
                className="block text-xs font-medium text-[var(--color-muted)] mb-1"
              >
                تفاصيل إضافية
              </label>
              <textarea
                id="rep-details"
                rows={3}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="يرجى توضيح سبب الإبلاغ بالتفصيل..."
                className="w-full p-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-ink)] placeholder:text-[var(--color-muted)]/75"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--color-border)]">
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="px-4 py-2 rounded-lg border border-[var(--color-border)] text-sm text-[var(--color-muted)] cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer"
              >
                إرسال البلاغ
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Fullscreen Accessible Lightbox Modal */}
      <ImageLightbox
        open={lightboxOpen && activeMedia?.kind === 'image'}
        images={images}
        currentIndex={activeImageIndex}
        title={listing.title}
        onClose={() => setLightboxOpen(false)}
        onChangeIndex={(nextImgIdx) => {
          const targetUrl = images[nextImgIdx]?.url;
          const mappedIdx = galleryItems.findIndex(
            (g) => g.kind === 'image' && g.url === targetUrl
          );
          setActiveMediaIdx(mappedIdx >= 0 ? mappedIdx : nextImgIdx);
        }}
        returnFocusRef={zoomBtnRef}
      />

      <MarkSoldModal
        open={markSoldOpen}
        onClose={() => setMarkSoldOpen(false)}
        listing={listing}
        commissionSettings={commissionSettings}
        commissionEligibility={commissionEligibility}
        onSoldComplete={async () => {
          await onRefreshData?.();
        }}
        onTransferSubmitted={async () => {
          await onRefreshData?.();
        }}
        onNotify={onNotify}
      />

      {localToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-5 left-4 right-4 sm:right-auto sm:left-5 z-50 bg-[#4A2A15] text-white dark:bg-[#D9AE4F] dark:text-[#2A1A0B] px-5 py-3 rounded-xl shadow-lg text-sm font-medium border border-[var(--ld-line)] text-center sm:text-right"
        >
          {localToast}
        </div>
      )}
    </section>
  );
}
