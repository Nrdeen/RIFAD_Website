import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness';
import { swipeHeroCarouselHorizontal } from '../helpers/heroCarouselTouchSwipe.mjs';

const ISOLATED_WITH_FRONTEND = {
  serveFrontend: true as const,
  seedSynthetic: true as const,
  env: { DISABLE_HMR: 'true' },
};

async function fetchHomeHeroCms(baseUrl: string) {
  const cmsRes = await fetch(`${baseUrl}/api/v1/cms/public`);
  const cms = (await cmsRes.json()).config.docs.homeHero;
  assert.ok(cms.carousel.autoplay);
  assert.ok(cms.carousel.swipe);
  assert.ok(cms.slides.filter((s: { status: string }) => s.status === 'active').length >= 2);
  return cms;
}

test('home hero carousel matches CMS autoplay and swipe settings', { timeout: 240_000 }, async (t) => {
  const h = await startIsolatedMirbah(ISOLATED_WITH_FRONTEND);
  const cms = await fetchHomeHeroCms(h.baseUrl);
  const browser = await chromium.launch();
  try {
    await t.test('desktop autoplay', async () => {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'en-US' });
      try {
        const page = await ctx.newPage();
        await page.goto(`${h.baseUrl}/`, { waitUntil: 'commit', timeout: 90_000 });
        await page.getByTestId('home-hero-slide-copy').waitFor({ timeout: 90_000 });
        await page.mouse.move(0, 0);
        const copy = page.getByTestId('home-hero-slide-copy');
        const firstId = await copy.getAttribute('data-slide-id');
        assert.ok(firstId);
        const autoplayWaitMs = Math.min(Math.max(cms.carousel.intervalMs + 2000, 5000), 15_000);
        await page.waitForFunction(
          (id) =>
            document.querySelector('[data-testid="home-hero-slide-copy"]')?.getAttribute('data-slide-id') !== id,
          firstId,
          { timeout: autoplayWaitMs }
        );
        const autoId = await copy.getAttribute('data-slide-id');
        assert.notEqual(autoId, firstId, 'desktop autoplay should advance after CMS interval');
      } finally {
        await ctx.close();
      }
    });

    await t.test('mobile swipe', async () => {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        locale: 'en-US',
        hasTouch: true,
      });
      try {
        await ctx.addInitScript(() => {
          window.localStorage.setItem('souq-lang', 'en');
          document.documentElement.lang = 'en';
          document.documentElement.dir = 'ltr';
        });
        const mPage = await ctx.newPage();
        await mPage.goto(`${h.baseUrl}/`, { waitUntil: 'commit', timeout: 90_000 });
        const mCarousel = mPage.getByTestId('home-hero-carousel');
        const mCopy = mPage.getByTestId('home-hero-slide-copy');
        await mCopy.waitFor({ timeout: 90_000 });
        const beforeSwipe = await mCopy.getAttribute('data-slide-id');
        assert.ok(beforeSwipe);
        await mCarousel.evaluate(swipeHeroCarouselHorizontal);
        const afterSwipe = await mCopy.getAttribute('data-slide-id');
        assert.notEqual(beforeSwipe, afterSwipe, 'mobile swipe should change active slide when CMS swipe is enabled');
      } finally {
        await ctx.close();
      }
    });
  } finally {
    await browser.close();
    await h.close();
  }
});