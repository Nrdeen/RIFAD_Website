import { useEffect, useMemo } from 'react';
import { useI18n } from '../lib/i18n';
import { useCms } from '../lib/cms/context';
import { resolveImageRef } from '../lib/cms/runtime';
import { applySeoHead, buildSeoHeadFromRoute } from '../lib/seo-head';
import type { AppRoute } from '../lib/router';
import type { Listing } from '../types/marketplace';

export function SeoRouteHead({
  route,
  publishedListings,
  allListings,
}: {
  route: AppRoute;
  publishedListings: Listing[];
  allListings: Listing[];
}) {
  const { lang } = useI18n();
  const { docs, media } = useCms();

  const listing = useMemo(() => {
    if (route.page !== 'detail' || !route.listingId) return null;
    return (
      publishedListings.find((l) => l.id === route.listingId) ||
      allListings.find((l) => l.id === route.listingId) ||
      null
    );
  }, [route.page, route.listingId, publishedListings, allListings]);

  const cmsSeo = useMemo(
    () => ({
      seo: docs.seo,
      resolveImage: (ref: string) => resolveImageRef(ref, media)?.src,
    }),
    [docs.seo, media]
  );

  const head = useMemo(
    () =>
      buildSeoHeadFromRoute(
        route,
        lang,
        listing
          ? {
              id: listing.id,
              title: listing.title,
              description: listing.description,
              city: listing.city,
              breedName: (listing as { breedName?: string }).breedName,
              priceAmount: listing.priceAmount,
            }
          : null,
        cmsSeo
      ),
    [route, lang, listing, cmsSeo]
  );

  useEffect(() => {
    applySeoHead(head, lang);
  }, [head, lang]);

  return <h1 className="sr-only">{head.title}</h1>;
}
