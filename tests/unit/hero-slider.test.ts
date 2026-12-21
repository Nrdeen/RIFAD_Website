import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveHeroSwipeDirection, stepHeroSlide } from '../../src/lib/hero-slider';

test('stepHeroSlide wraps forward and backward', () => {
  assert.equal(stepHeroSlide(0, 4, 'next'), 1);
  assert.equal(stepHeroSlide(3, 4, 'next'), 0);
  assert.equal(stepHeroSlide(0, 4, 'prev'), 3);
});

test('resolveHeroSwipeDirection ignores shallow vertical drags', () => {
  assert.equal(resolveHeroSwipeDirection(60, 80, 46), null);
  assert.equal(resolveHeroSwipeDirection(-80, 10, 46), 'next');
  assert.equal(resolveHeroSwipeDirection(80, 10, 46), 'prev');
});