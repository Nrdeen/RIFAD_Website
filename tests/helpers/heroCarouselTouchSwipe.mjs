/** Runs in the browser via Playwright `evaluate` — must stay plain JS (no tsx transforms). */
export function swipeHeroCarouselHorizontal(el) {
  const mk = (x, y) =>
    new Touch({
      identifier: 0,
      target: el,
      clientX: x,
      clientY: y,
      pageX: x,
      pageY: y,
      screenX: x,
      screenY: y,
      radiusX: 1,
      radiusY: 1,
      rotationAngle: 0,
      force: 1,
    });
  const rect = el.getBoundingClientRect();
  const y = rect.top + rect.height / 2;
  const start = mk(rect.left + rect.width * 0.88, y);
  const end = mk(rect.left + rect.width * 0.12, y);
  el.dispatchEvent(
    new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [start], changedTouches: [start] })
  );
  el.dispatchEvent(
    new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], changedTouches: [end] })
  );
}