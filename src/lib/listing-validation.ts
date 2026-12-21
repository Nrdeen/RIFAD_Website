export function validateExpectedPriceRule(input: {
  priceAmount: number;
  expectedPrice?: unknown;
}): { ok: true; value: number | null } | { ok: false; error: string } {
  const { priceAmount, expectedPrice } = input;
  if (expectedPrice === undefined || expectedPrice === null || expectedPrice === '') {
    return { ok: true, value: null };
  }
  const parsed = Number(expectedPrice);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return { ok: false, error: 'السعر المرجو (الحد الأدنى) يجب أن يكون رقماً موجباً أكبر من صفر' };
  }
  if (parsed > priceAmount) {
    return { ok: false, error: 'السعر المرجو يجب أن يكون أقل من أو يساوي سعر الإعلان' };
  }
  return { ok: true, value: Math.round(parsed * 100) / 100 };
}

export function hasMaterialListingChanges(
  existing: {
    categoryId?: string;
    subCategoryId?: string | null;
    breedId?: string;
    regionId?: string;
    city?: string;
    title?: string;
    description?: string;
    priceAmount?: number;
    expectedPrice?: number | null;
    sex?: string;
    ageMonths?: number;
    weightKg?: number;
    quantity?: number;
    vaccinated?: boolean;
    images?: Array<{ url: string }>;
    video?: { url?: string } | null;
  },
  next: {
    categoryId?: string;
    subCategoryId?: string | null;
    breedId?: string;
    regionId?: string;
    city?: string;
    title?: string;
    description?: string;
    priceAmount?: number;
    expectedPrice?: number | null;
    sex?: string;
    ageMonths?: number;
    weightKg?: number;
    quantity?: number;
    vaccinated?: boolean;
    images?: Array<{ url: string }>;
    video?: { url?: string } | null;
  }
): boolean {
  if (next.categoryId !== undefined && next.categoryId !== existing.categoryId) return true;
  if (next.subCategoryId !== undefined && (next.subCategoryId || null) !== (existing.subCategoryId || null))
    return true;
  if (next.breedId !== undefined && next.breedId !== existing.breedId) return true;
  if (next.regionId !== undefined && next.regionId !== existing.regionId) return true;
  if (next.city !== undefined && next.city.trim() !== (existing.city || '').trim()) return true;
  if (next.title !== undefined && next.title.trim() !== (existing.title || '').trim()) return true;
  if (next.description !== undefined && next.description.trim() !== (existing.description || '').trim())
    return true;
  if (next.priceAmount !== undefined && Number(next.priceAmount) !== Number(existing.priceAmount))
    return true;
  if (next.expectedPrice !== undefined && (next.expectedPrice ?? null) !== (existing.expectedPrice ?? null))
    return true;
  if (next.sex !== undefined && next.sex !== existing.sex) return true;
  if (next.ageMonths !== undefined && Number(next.ageMonths) !== Number(existing.ageMonths)) return true;
  if (next.weightKg !== undefined && Number(next.weightKg) !== Number(existing.weightKg)) return true;
  if (next.quantity !== undefined && Number(next.quantity) !== Number(existing.quantity)) return true;
  if (next.vaccinated !== undefined && Boolean(next.vaccinated) !== Boolean(existing.vaccinated))
    return true;
  if (next.images !== undefined) {
    const oldUrls = (existing.images || []).map((i) => i.url).join('|');
    const newUrls = (next.images || []).map((i) => i.url).join('|');
    if (oldUrls !== newUrls) return true;
  }
  if (next.video !== undefined) {
    if ((existing.video?.url || null) !== (next.video?.url || null)) return true;
  }
  return false;
}

export function filterSubCategoriesByParent<T extends { id: string; parentId?: string | null }>(
  categories: T[],
  parentCategoryId: string
): T[] {
  if (!parentCategoryId || parentCategoryId === 'all') {
    return categories.filter((c) => Boolean(c.parentId));
  }
  return categories.filter((c) => c.parentId === parentCategoryId);
}

export function computeHerdSummary(input: {
  quantity: number | string;
  priceAmount: number | string;
  weightKg?: number | string;
}): {
  quantity: number;
  isValidQuantity: boolean;
  unitPrice: number;
  unitPriceSar: number;
  totalAskingValue: number;
  totalValueSar: number;
  totalWeightKg: number;
} {
  const rawQty = typeof input.quantity === 'string' ? input.quantity.trim() : input.quantity;
  const numericQty = Number(rawQty);
  const isValidQuantity =
    rawQty !== '' && Number.isFinite(numericQty) && Number.isInteger(numericQty) && numericQty >= 1;
  const quantity = isValidQuantity ? numericQty : 1;
  const unitPrice = Math.max(0, Number(input.priceAmount) || 0);
  const weightKg = Math.max(0, Number(input.weightKg) || 0);
  const totalAskingValue = Math.round(quantity * unitPrice);
  return {
    quantity,
    isValidQuantity,
    unitPrice,
    unitPriceSar: unitPrice,
    totalAskingValue,
    totalValueSar: totalAskingValue,
    totalWeightKg: Math.round(quantity * weightKg * 10) / 10,
  };
}
