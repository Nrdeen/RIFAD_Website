import type { ReactNode } from 'react';
import type { Language, LivestockListing } from '../types/account';
import { ListingCard } from '../../ListingCard';
import { useAccountListingBridge } from './listingBridge';

/** Production listing card with the same call-site shape as the design preview card. */
export interface AccountListingCardProps {
  listing: LivestockListing;
  lang: Language;
  variant?: 'grid' | 'compact-row';
  topAction?: ReactNode;
  statusSlot?: ReactNode;
  footerMeta?: ReactNode;
  footerAction?: ReactNode;
  showSellerName?: boolean;
  onClick?: () => void;
}

export function AccountListingCard({
  listing,
  variant = 'grid',
  topAction,
  footerAction,
  onClick,
}: AccountListingCardProps) {
  const bridge = useAccountListingBridge();
  const bundle = bridge.resolveLivestockId(listing.id);
  if (!bundle) return null;

  return (
    <div
      className={
        variant === 'compact-row'
          ? 'relative flex flex-col gap-2'
          : 'relative flex flex-col gap-2 h-full'
      }
    >
      {topAction ? (
        <div className="absolute top-3 end-3 z-20 pointer-events-auto">{topAction}</div>
      ) : null}
      <ListingCard
        listing={bundle.listing}
        category={bundle.category}
        breed={bundle.breed}
        region={bundle.region}
        seller={bundle.seller}
        isFavorite={bundle.isFavorite}
        isLiked={bundle.isLiked}
        currentUserId={bridge.currentUserId}
        variant={variant === 'compact-row' ? 'default' : 'default'}
        onSelect={() => (onClick ? onClick() : bridge.openListing(listing.id))}
        onToggleFavorite={() => bridge.toggleFavorite(listing.id)}
        onSelectSeller={
          bundle.seller ? () => bridge.openListing(listing.id) : undefined
        }
      />
      {footerAction ? <div className="pt-1">{footerAction}</div> : null}
    </div>
  );
}