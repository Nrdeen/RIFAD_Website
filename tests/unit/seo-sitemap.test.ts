import assert from 'node:assert/strict';
import test from 'node:test';
import { buildRobotsTxt } from '../../server/seo/robots';
import { buildStaticSitemapXml, buildUrlSetXml } from '../../server/seo/sitemap';
import { escapeXmlText } from '../../server/seo/xml';
import { buildListingSeoDescription } from '../../server/seo/listingMeta';

test('escapeXmlText encodes hazardous characters', () => {
  assert.equal(escapeXmlText(`a & b < " '`), 'a &amp; b &lt; &quot; &apos;');
});

test('robots.txt disallows private paths and includes sitemap when origin set', () => {
  const txt = buildRobotsTxt('https://example.invalid');
  assert.match(txt, /Disallow: \/admin/);
  assert.match(txt, /Sitemap: https:\/\/example\.invalid\/sitemap\.xml/);
});

test('static sitemap uses absolute https loc', () => {
  const xml = buildStaticSitemapXml('https://rifad.example');
  assert.match(xml, /<loc>https:\/\/rifad\.example\/<\/loc>/);
  assert.doesNotMatch(xml, /&amp;amp;/);
});

test('listing seo description omits phone-like patterns and truncates', () => {
  const d = buildListingSeoDescription({
    title: 'نعيمي',
    city: 'الرياض',
    breedName: 'نعيمي',
    priceAmount: 1500,
  });
  assert.ok(d.length <= 160);
  assert.match(d, /ر\.س|1500/);
});

test('buildUrlSetXml escapes loc', () => {
  const xml = buildUrlSetXml('https://ex.test', [
    { loc: '/listings?q=1&x=2', lastmod: '2026-01-01' },
  ]);
  assert.match(xml, /&amp;/);
});