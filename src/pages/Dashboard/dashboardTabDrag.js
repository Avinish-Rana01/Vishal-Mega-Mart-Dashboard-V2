// Keep drag geometry in rail coordinates. Transformed neighbours must never
// become the hit-test targets for the next frame.
const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
const spring = 'cubic-bezier(.2,.9,.26,1.08)';
const translate = (x, y) => `translate3d(${x}px,${y}px,0)`;

function measure(source, rail) {
  const bounds = rail.getBoundingClientRect();
  const scroll = rail.scrollLeft;
  const pinned = source.classList.contains('is-pinned');
  const tabs = [...rail.querySelectorAll('[data-dashboard-tab]')]
    .filter(el => el.classList.contains('is-pinned') === pinned)
    .map(el => {
      const { left, width } = el.getBoundingClientRect();
      return { el, left: left - bounds.left + scroll, width, shift: 0 };
    });
  const from = tabs.findIndex(tab => tab.el === source);
  const width = tabs[from].width;
  const gap = parseFloat(getComputedStyle(rail).columnGap) || 0;
  // Each possible insertion point is the left edge of the *source* in that order.
  tabs.forEach((tab, i) => {
    tab.slot = tab.left + (i > from ? tab.width - width : 0);
  });
  return {
    tabs, from, index: from, gap, width, bounds, scroll,
    neighbours: tabs.filter(tab => tab.el !== source),
    maxScroll: rail.scrollWidth - rail.clientWidth,
    indicator: rail.querySelector('.vmm-dash-tab-indicator'),
    active: tabs.find(tab => tab.el.matches('[aria-selected="true"]')),
    reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
}

// Cross as many slots as needed in one frame. A little extra travel on
// reversal prevents the same pair from oscillating near the midpoint.
function locate(drag, left) {
  const { tabs, from, gap, width, bounds, scroll, x, y } = drag;
  const first = tabs[0];
  const last = tabs[tabs.length - 1];
  const cursor = x - bounds.left + scroll;
  if (x < bounds.left || x > bounds.right || y < bounds.top - 6 || y > bounds.bottom + 6 ||
      cursor < first.left - gap || cursor > last.left + last.width + gap) {
    drag.direction = 0;
    return { index: from };
  }

  let index = drag.index;
  while (true) {
    const delta = left - tabs[index].slot;
    const direction = Math.sign(delta);
    const next = index + direction;
    if (!direction || !tabs[next]) break;
    const neighbour = drag.neighbours[Math.min(index, next)];
    const distance = Math.abs(delta) - gap;
    const buffer = direction === -drag.direction ? Math.min(8, neighbour.width * 0.1) : 0;
    const threshold = neighbour.width * 0.5 + buffer;
    if (distance < threshold) {
      const start = neighbour.width * (buffer ? 0.5 : 0.35);
      const progress = clamp((distance - start) / (threshold - start), 0, 1);
      return { index, neighbour, nudge: -direction * progress * Math.min(20, width * 0.18) };
    }
    index = next;
    drag.direction = direction;
  }
  return { index };
}

function displacement(drag, i, index) {
  const { from, tabs, width, gap } = drag;
  if (i === from) return tabs[index].slot - tabs[from].left;
  if (i > from && i <= index) return -width - gap;
  if (i < from && i >= index) return width + gap;
  return 0;
}

function updateSlots(drag) {
  const left = drag.x - drag.offsetX - drag.bounds.left + drag.scroll;
  const { index, neighbour, nudge } = locate(drag, left);
  drag.index = index;
  drag.tabs.forEach((tab, i) => {
    const shift = displacement(drag, i, index) + (tab === neighbour ? nudge : 0);
    if (shift === tab.shift) return;
    tab.shift = shift;
    tab.el.style.translate = `${shift}px`;
    if (tab === drag.active) drag.indicator.style.translate = tab.el.style.translate;
  });
}

function movePreview(drag) {
  const x = clamp(drag.x - drag.offsetX - 4, 0, window.innerWidth - drag.width - 8);
  const y = clamp(drag.y - drag.offsetY - 1, 0, window.innerHeight - drag.height - 2);
  drag.preview.style.transform = translate(x, y);
}

function advanceScroll(drag, now) {
  const { x, y, bounds, maxScroll, rail } = drag;
  const elapsed = drag.lastFrame ? Math.min(32, now - drag.lastFrame) : 16;
  drag.lastFrame = now;
  if (!maxScroll || y < bounds.top || y > bounds.bottom || x < bounds.left || x > bounds.right) return false;
  const edge = 44;
  const pressure = Math.max(0, 1 - (bounds.right - x) / edge) - Math.max(0, 1 - (x - bounds.left) / edge);
  if (!pressure) return false;
  const next = clamp(drag.scroll + Math.sign(pressure) * Math.max(1, Math.round(pressure ** 2 * elapsed * 0.85)), 0, maxScroll);
  if (next === drag.scroll) return false;
  rail.scrollLeft = next;
  drag.scroll = next;
  return true;
}

function lift(drag) {
  const { source, rail } = drag;
  Object.assign(drag, measure(source, rail));
  const preview = document.createElement('div');
  for (const child of source.children) preview.appendChild(child.cloneNode(true));
  // A live body-level element keeps backdrop blur out of the clipping rail.
  preview.setAttribute('aria-hidden', 'true');
  preview.className = 'vmm-tab-drag-ghost' + (source.classList.contains('is-pinned') ? ' is-pinned' : '');
  preview.style.width = `${drag.width + 8}px`;
  preview.style.height = `${drag.height + 2}px`;
  drag.preview = preview;
  movePreview(drag);
  document.body.appendChild(preview);
  rail.dataset.sorting = '';
  source.dataset.dragging = '';
  if (!drag.reduced) preview.animate([{ scale: '.97' }, { scale: '1' }], { duration: 120, easing: spring });
}

// The DOM order changes once at release. Carry any unfinished motion across
// that change by animating each residual offset back to its new layout box.
function settle(drag, index, animate) {
  const { tabs, from, source, rail, indicator, preview, bounds, scroll } = drag;
  const offsets = tabs.map((tab, i) => {
    const finalLeft = bounds.left - scroll + tab.left + displacement(drag, i, index);
    return animate ? tab.el.getBoundingClientRect().left - finalLeft : 0;
  });
  delete rail.dataset.sorting;
  delete source.dataset.dragging;
  indicator.style.translate = '';
  const animations = [];
  const timing = { duration: 155, easing: spring };
  tabs.forEach((tab, i) => {
    tab.el.style.translate = '';
    if (i === from || Math.abs(offsets[i]) < 0.5) return;
    const frames = [{ translate: `${offsets[i]}px` }, { translate: '0px' }];
    animations.push(tab.el.animate(frames, timing));
    if (tab === drag.active) animations.push(indicator.animate(frames, timing));
  });
  const x = bounds.left + tabs[index].slot - scroll - 4;
  if (!animate || x + drag.width < bounds.left || x > bounds.right) {
    preview.remove();
  } else {
    const end = translate(clamp(x, 0, window.innerWidth - drag.width - 8), drag.top - 1);
    const snap = preview.animate([
      { transform: preview.style.transform, opacity: 1 },
      { transform: end, opacity: 1, offset: 0.75 },
      { transform: end, opacity: 0 },
    ], { duration: 155, easing: 'cubic-bezier(.22,.68,.28,1)' });
    snap.onfinish = snap.oncancel = () => preview.remove();
    animations.push(snap, source.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], 155));
  }
  return () => {
    animations.forEach(animation => animation.cancel());
    preview.remove();
  };
}

export function beginTabDrag(event, onDrop, onFinish) {
  const source = event.currentTarget;
  const rail = source.parentElement;
  const { pointerId, clientX, clientY } = event;
  const drag = { source, rail };
  const controller = new AbortController();
  const { signal } = controller;
  source.setPointerCapture(pointerId);

  function frame(now) {
    drag.frame = null;
    drag.scroll = rail.scrollLeft;
    const scrolling = advanceScroll(drag, now);
    movePreview(drag);
    updateSlots(drag);
    if (scrolling) drag.frame = requestAnimationFrame(frame);
  }

  function finish(commit, animate = true) {
    if (signal.aborted) return;
    controller.abort();
    if (drag.frame != null) cancelAnimationFrame(drag.frame);
    if (source.hasPointerCapture(pointerId)) source.releasePointerCapture(pointerId);
    if (!drag.preview) return onFinish(false);
    drag.scroll = rail.scrollLeft;
    const left = drag.x - drag.offsetX - drag.bounds.left + drag.scroll;
    const index = commit ? locate(drag, left).index : drag.from;
    const cleanup = settle(drag, index, animate && !drag.reduced);
    onFinish(true, cleanup);
    if (index !== drag.from) {
      onDrop(source.dataset.dashboardTab, {
        id: drag.tabs[index].el.dataset.dashboardTab,
        position: index > drag.from ? 'after' : 'before',
      });
    }
  }

  const abort = () => finish(false, false);
  source.addEventListener('pointermove', e => {
    if (e.pointerId !== pointerId) return;
    if (!(e.buttons & 1)) return abort();
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (!drag.preview) {
      if (Math.hypot(drag.x - clientX, drag.y - clientY) < 5) return;
      const rect = source.getBoundingClientRect();
      drag.top = rect.top;
      drag.height = rect.height;
      drag.offsetX = clientX - rect.left;
      drag.offsetY = clientY - rect.top;
      lift(drag);
    }
    if (drag.frame == null) drag.frame = requestAnimationFrame(frame);
  }, { signal });
  source.addEventListener('pointerup', e => {
    if (e.pointerId !== pointerId) return;
    drag.x = e.clientX;
    drag.y = e.clientY;
    finish(true);
  }, { signal });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    source.addEventListener(type, e => { if (e.pointerId === pointerId) abort(); }, { signal });
  }
  rail.addEventListener('scroll', () => {
    if (drag.preview && drag.frame == null) drag.frame = requestAnimationFrame(frame);
  }, { signal, passive: true });
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      e.preventDefault();
      finish(false);
    }
  }, { signal });
  window.addEventListener('blur', abort, { signal });
  window.addEventListener('resize', abort, { signal });
  return abort;
}
