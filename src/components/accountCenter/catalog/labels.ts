/**
 * Preview-only compatibility shim.
 * The upstream GitHub repo (Nrdeen/tasmem) did not include src/components/accountCenter/data/.
 * Do NOT overwrite your original production file when integrating the hero redesign.
 */
import type { UserRole } from '../types/account';

export const ROLE_LABELS: Record<UserRole, { ar: string; en: string }> = {
  buyer: { ar: 'مشتري', en: 'Buyer' },
  seller: { ar: 'بائع', en: 'Seller' },
  breeder: { ar: 'مربي', en: 'Breeder' },
  admin: { ar: 'مسؤول', en: 'Admin' },
};
