import { createContext, useContext, type ReactNode } from 'react';
import type { Breed, Category, Listing, Region, SellerProfile } from '../../../types/marketplace';

export interface MarketplaceListingBundle {
  listing: Listing;
  category?: Category;
  breed?: Breed;
  region?: Region;
  seller?: SellerProfile;
  isFavorite: boolean;
  isLiked: boolean;
}

export interface AccountListingBridge {
  resolveLivestockId: (id: string) => MarketplaceListingBundle | null;
  openListing: (listingId: string) => void;
  toggleFavorite: (listingId: string) => void;
  currentUserId: string | null;
}

const AccountListingBridgeContext = createContext<AccountListingBridge | null>(null);

export function AccountListingBridgeProvider({
  value,
  children,
}: {
  value: AccountListingBridge;
  children: ReactNode;
}) {
  return (
    <AccountListingBridgeContext.Provider value={value}>
      {children}
    </AccountListingBridgeContext.Provider>
  );
}

export function useAccountListingBridge(): AccountListingBridge {
  const ctx = useContext(AccountListingBridgeContext);
  if (!ctx) {
    throw new Error('Account listing bridge is missing');
  }
  return ctx;
}