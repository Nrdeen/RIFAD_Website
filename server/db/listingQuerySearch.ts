import { and, or, type SQL, sql } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { tokenVariantsForArabicSearch } from '../../src/lib/listing-search';
import { tokenizeNormalizedQuery } from './arabicSearch';

export function escapeSqlLike(token: string): string {
  return token.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

/** AND of per-token LIKE clauses on `search_doc` (matches directory listing search). */
export function buildSearchDocMatchClause(rawQuery: string, searchDocColumn: PgColumn): SQL | undefined {
  const tokens = tokenizeNormalizedQuery(rawQuery);
  if (tokens.length === 0) return undefined;
  const tokenConds: SQL[] = [];
  for (const token of tokens) {
    const variants = tokenVariantsForArabicSearch(token);
    if (variants.length === 1) {
      tokenConds.push(
        sql`${searchDocColumn} LIKE ${`%${escapeSqlLike(variants[0])}%`} ESCAPE '\\'`
      );
    } else {
      tokenConds.push(
        or(
          ...variants.map(
            (v) => sql`${searchDocColumn} LIKE ${`%${escapeSqlLike(v)}%`} ESCAPE '\\'`
          )
        )!
      );
    }
  }
  return tokenConds.length === 1 ? tokenConds[0]! : and(...tokenConds);
}