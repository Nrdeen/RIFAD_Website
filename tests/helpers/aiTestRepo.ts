import assert from 'node:assert/strict';

export function createFakeAiRepo() {
  const allListings = [
    {
      id: 'lst_naimi_riyadh_1',
      sellerId: 'usr_seller_verified',
      categoryId: 'cat_sheep',
      breedId: 'brd_naimi',
      regionId: 'reg_riyadh',
      city: 'المزاحمية',
      title: 'جذعان نعيمي طيبة',
      priceAmount: 1850,
      ageMonths: 7,
      weightKg: 45,
      quantity: 10,
      sex: 'ذكر',
      vaccinated: true,
      isNegotiable: true,
      allowPriceOffers: true,
      status: 'Published',
      images: [{ id: 'img1', url: '/assets/naimi.webp', position: 1 }],
      likesCount: 6,
    },
  ];

  const repo: any = {
    async getBootstrap(viewer: unknown) {
      assert.equal(viewer, null);
      return {
        regions: [{ id: 'reg_riyadh', name: 'منطقة الرياض' }],
        breeds: [
          {
            id: 'brd_naimi',
            name: 'نعيمي',
            origin: 'شمال المملكة',
            avgWeightKg: '42 - 55 كجم',
            priceRangeSar: '1350 - 2200 ر.س',
            summary: 'سلالة مرغوبة.',
          },
        ],
        categories: [{ id: 'cat_sheep', name: 'الأغنام' }],
        sellers: [
          {
            userId: 'usr_seller_verified',
            displayName: 'مراح أبو سلطان',
            verificationStatus: 'Verified',
            phone: '0504829104',
          },
        ],
        indicativePrices: [],
      };
    },
    async queryListings(query: any, viewer: unknown) {
      assert.equal(viewer, null);
      return { totalCount: allListings.length, listings: allListings };
    },
    async getAdminOverview() {
      return {
        users: { total: 10, active: 9, suspended: 1, buyers: 6, sellers: 3, admins: 1 },
        sellers: { total: 3, verified: 1, pending: 1, rejected: 1 },
        listings: { total: 5, published: 2, pending: 1, rejected: 0, sold: 1, draft: 1, expired: 0 },
        reports: { total: 2, open: 1, resolved: 1, dismissed: 0, listingReportsOpen: 1, commentReportsOpen: 0 },
        comments: { total: 4 },
        recentActivity: [],
      };
    },
    async getAdminCommissions() {
      return { records: [{ status: 'pending_review' }, { status: 'approved' }] };
    },
    async listAdminAuditLogs() {
      return { auditLogs: [{ action: 'listing.approve', actorName: 'Admin', targetId: 'lst_1' }] };
    },
  };

  return { repo };
}