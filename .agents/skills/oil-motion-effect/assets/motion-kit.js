// Zero-dependency browser Web Animations helpers honoring reduced-motion and mid-flight retargeting.
const SETTLE = 0.005;

export function spring(response, bounce = 0, velocity = 0) {
  const omega = (2 * Math.PI) / response;
  const zeta = 1 - bounce;
  const x = (t) => {
    if (zeta >= 1) return 1 - Math.exp(-omega * t) * (1 + (omega - velocity) * t);
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * omega * t) * (Math.cos(wd * t) + ((zeta * omega - velocity) / wd) * Math.sin(wd * t));
  };
  let duration = 0;
  for (let t = 4; t >= 0; t -= 0.001) if (Math.abs(1 - x(t)) > SETTLE) { duration = t + 0.001; break; }
  const n = Math.min(40, Math.max(12, Math.round((duration * 1000) / 16)));
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(i === n ? 1 : Number(x((duration * i) / n).toFixed(4)));
  return { easing: `linear(${pts.join(', ')})`, duration: Math.round(duration * 1000) };
}

const SPRINGS = { snap: [0.28, 0.12], glide: [0.42, 0], flow: [0.5, 0], pop: [0.32, 0.32] };

export const feel = {
  snap: spring(...SPRINGS.snap),
  glide: spring(...SPRINGS.glide),
  flow: spring(...SPRINGS.flow),
  pop: spring(...SPRINGS.pop),
  out: { easing: 'cubic-bezier(0.23, 1, 0.32, 1)', duration: 200 },
  exit: { easing: 'cubic-bezier(0.55, 0, 1, 0.45)', duration: 140 },
};

const pick = (f) => (typeof f === 'string' ? feel[f] : f) || feel.glide;
export const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const opacityOnly = (frames) => frames.map((f) => ('opacity' in f ? { opacity: f.opacity, offset: f.offset } : { offset: f.offset }));

/** Play an animation on el, seamlessly retargeting any running motion-kit animations. */
export function play(el, frames, { feel: f = 'glide', duration, delay = 0, fill = 'both' } = {}) {
  const k = pick(f);
  let keyframes = reduced() ? opacityOnly(frames) : frames;
  const previous = el.getAnimations().filter((a) => a.id === 'motion-kit');
  const running = previous.filter((a) => a.playState === 'running');
  if (running.length) {
    const busy = new Set(running.flatMap((a) => a.effect.getKeyframes().flatMap((kf) => Object.keys(kf))));
    const cs = getComputedStyle(el);
    const first = { ...keyframes[0] };
    for (const key of Object.keys(keyframes[keyframes.length - 1])) {
      if (key !== 'offset' && key !== 'easing' && busy.has(key)) first[key] = cs[key];
    }
    keyframes = [first, ...keyframes.slice(1)];
  }
  previous.forEach((a) => a.cancel());
  const anim = el.animate(keyframes, { duration: duration ?? k.duration, easing: k.easing, delay, fill });
  anim.id = 'motion-kit';
  return anim.finished.catch(() => {}).then(() => anim);
}

/** Immediate press feedback using independent CSS `scale` property; returns cleanup fn. */
export function press(el, { scale = 0.97 } = {}) {
  let held = false;
  const down = () => { if (!held) { held = true; play(el, [{ scale: '1' }, { scale: String(scale) }], { feel: 'out', duration: 90 }); } };
  const up = () => {
    if (!held) return;
    held = false;
    play(el, [{ scale: String(scale) }, { scale: '1' }], { feel: 'snap' }).then((a) => { if (a.playState === 'finished') a.cancel(); });
  };
  const key = (e) => { if (e.key === ' ' || e.key === 'Enter') { if (e.type === 'keyup') up(); else if (!e.repeat) down(); } };
  const events = [['pointerdown', down], ['pointerup', up], ['pointerleave', up], ['pointercancel', up], ['blur', up], ['keydown', key], ['keyup', key]];
  events.forEach(([t, fn]) => el.addEventListener(t, fn));
  return () => events.forEach(([t, fn]) => el.removeEventListener(t, fn));
}

const offsetFrom = (dir, d) => ({ up: `0 ${d}px`, down: `0 ${-d}px`, left: `${d}px 0`, right: `${-d}px 0` })[dir] || '0 0';

export function enter(el, { from = 'up', distance = 10, scale = 1, feel: f = 'glide', delay = 0, origin } = {}) {
  if (origin) el.style.transformOrigin = origin;
  el.hidden = false;
  return play(el, [{ opacity: 0, translate: offsetFrom(from, distance), scale: String(scale) }, { opacity: 1, translate: '0 0', scale: '1' }], { feel: f, delay });
}

export async function exit(el, { to = 'down', distance = 6, scale = 1, feel: f = 'glide', remove = false } = {}) {
  const d = Math.round(pick(f).duration * 0.65);
  const anim = await play(el, [{ opacity: 1, translate: '0 0', scale: '1' }, { opacity: 0, translate: offsetFrom(to, -distance), scale: String(scale) }], { feel: 'exit', duration: Math.min(d, 260) });
  if (anim.playState === 'finished') remove ? el.remove() : (el.hidden = true);
  return anim;
}

export function stagger(els, { gap = 60, maxTotal = 800, ...opts } = {}) {
  const list = [...els];
  const dur = pick(opts.feel || 'glide').duration;
  const step = list.length > 1 ? Math.min(gap, Math.max(0, (maxTotal - dur) / (list.length - 1))) : 0;
  return Promise.all(list.map((el, i) => enter(el, { ...opts, delay: (opts.delay || 0) + Math.round(i * step) })));
}

export function measure(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height, radius: getComputedStyle(el).borderRadius };
}

export function flip(el, first, { feel: f = 'glide', radius = true } = {}) {
  const a = first instanceof Element ? measure(first) : first;
  const b = measure(el);
  if (!b.w || !b.h) return Promise.resolve();
  const release = (anim) => { if (anim.playState === 'finished') anim.cancel(); return anim; };
  if (reduced()) return play(el, [{ opacity: 0 }, { opacity: 1 }], { feel: 'out' }).then(release);
  const frames = [
    { transformOrigin: '0 0', transform: `translate(${a.x - b.x}px, ${a.y - b.y}px) scale(${a.w / b.w}, ${a.h / b.h})`, ...(radius ? { borderRadius: a.radius } : {}) },
    { transformOrigin: '0 0', transform: 'none', ...(radius ? { borderRadius: b.radius } : {}) },
  ];
  return play(el, frames, { feel: f }).then(release);
}

export function morphClip(el, from, { feel: f = 'glide', radius = 12, fromRadius = 999, reverse = false } = {}) {
  if (reduced()) return play(el, reverse ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], { feel: 'out' });
  const a = from instanceof Element ? from.getBoundingClientRect() : { left: from.x, top: from.y, right: from.x + from.w, bottom: from.y + from.h };
  const b = el.getBoundingClientRect();
  const small = `inset(${a.top - b.top}px ${b.right - a.right}px ${b.bottom - a.bottom}px ${a.left - b.left}px round ${fromRadius}px)`;
  const full = `inset(0px 0px 0px 0px round ${radius}px)`;
  const frames = reverse ? [{ clipPath: full }, { clipPath: small }] : [{ clipPath: small }, { clipPath: full }];
  return reverse ? play(el, frames, { feel: 'exit', duration: Math.round(pick(f).duration * 0.5) }) : play(el, frames, { feel: f });
}

export function countTo(el, from, to, { duration = 480, format = (v) => Math.round(v).toLocaleString() } = {}) {
  if (reduced()) { el.textContent = format(to); return Promise.resolve(); }
  return new Promise((done) => {
    let t0;
    const tick = (now) => {
      t0 ??= now;
      const k = Math.min(1, (now - t0) / duration);
      el.textContent = format(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      k < 1 ? requestAnimationFrame(tick) : done();
    };
    requestAnimationFrame(tick);
  });
}

export function scrub(section, render, { follow = 0.16, still = 0.45 } = {}) {
  if (reduced()) { render(still); return () => {}; }
  let target = 0, current = 0, raf = 0;
  const progress = () => { const r = section.getBoundingClientRect(); const span = r.height - innerHeight; return span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0; };
  const loop = () => { current += (target - current) * follow; if (Math.abs(target - current) < 0.0005) current = target; render(current); raf = current === target ? 0 : requestAnimationFrame(loop); };
  const onScroll = () => { target = progress(); if (!raf) raf = requestAnimationFrame(loop); };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll(); render(current);
  return () => { removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); cancelAnimationFrame(raf); };
}

export const segment = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const lerp = (a, b, t) => a + (b - a) * t;
export const lerpRect = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) });
export const rubber = (over, limit = 120) => (over * limit * 0.55) / (limit + 0.55 * Math.abs(over));

export function drag(el, { axis = 'y', min = 0, max = 0, snaps = null, feel: f = 'glide', handle = el, project = 140, onMove, onRelease, onSettle } = {}) {
  const key = axis === 'x' ? 'clientX' : 'clientY';
  const css = (v) => (axis === 'x' ? `${v}px 0px` : `0px ${v}px`);
  const read = () => { const t = getComputedStyle(el).translate; return (!t || t === 'none') ? 0 : parseFloat(t.split(' ')[axis === 'x' ? 0 : 1] ?? '0') || 0; };
  const write = (v) => { el.style.translate = css(v); };
  const stop = () => el.getAnimations().filter((a) => a.id === 'motion-kit-drag').forEach((a) => a.cancel());
  const nearest = (v) => snaps.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
  let pos = read(), pointer = null, grabAt = 0, grabPos = 0, moved = false, samples = [];
  if (getComputedStyle(handle).touchAction === 'auto') handle.style.touchAction = axis === 'x' ? 'pan-y' : 'pan-x';

  const settle = (to, velocity = 0, animate = true) => {
    const from = read(); stop(); pos = to; write(to);
    const dist = to - from;
    if (!animate || reduced() || Math.abs(dist) < 0.5) { onMove?.(to); onSettle?.(to); return Promise.resolve(); }
    const [r, b] = SPRINGS[typeof f === 'string' && SPRINGS[f] ? f : 'glide'];
    const k = spring(r, b, Math.max(-20, Math.min(40, (velocity * 1000) / dist)));
    const anim = el.animate([{ translate: css(from) }, { translate: css(to) }], { duration: k.duration, easing: k.easing });
    anim.id = 'motion-kit-drag';
    const follow = () => { if (anim.playState === 'running') { onMove(read()); requestAnimationFrame(follow); } };
    if (onMove) requestAnimationFrame(follow);
    return anim.finished.then(() => { onMove?.(to); onSettle?.(to); }, () => {});
  };
  const down = (e) => {
    if (pointer !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    pointer = e.pointerId; try { handle.setPointerCapture(pointer); } catch {}
    pos = read(); stop(); write(pos); grabAt = e[key]; grabPos = pos; moved = false;
    samples = [{ t: e.timeStamp, v: e[key] }];
  };
  const move = (e) => {
    if (e.pointerId !== pointer) return;
    const raw = grabPos + e[key] - grabAt;
    if (Math.abs(e[key] - grabAt) > 4) moved = true;
    pos = raw < min ? min - rubber(min - raw) : raw > max ? max + rubber(raw - max) : raw;
    write(pos); samples.push({ t: e.timeStamp, v: e[key] });
    while (samples.length > 2 && e.timeStamp - samples[0].t > 100) samples.shift();
    onMove?.(pos);
  };
  const up = (e) => {
    if (e.pointerId !== pointer) return;
    try { handle.releasePointerCapture(pointer); } catch {} pointer = null;
    const first = samples[0], last = samples[samples.length - 1];
    const vel = last.t - first.t > 0 && e.timeStamp - last.t < 80 ? (last.v - first.v) / (last.t - first.t) : 0;
    const projected = pos + vel * project;
    let target = snaps?.length ? nearest(projected) : Math.min(max, Math.max(min, projected));
    const chosen = onRelease?.({ pos, velocity: vel, projected, target });
    if (typeof chosen === 'number') target = chosen;
    if (moved) { const eat = (ev) => { ev.stopPropagation(); ev.preventDefault(); }; handle.addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => handle.removeEventListener('click', eat, { capture: true }), 0); }
    settle(target, vel);
  };
  const events = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]];
  events.forEach(([t, fn]) => handle.addEventListener(t, fn));
  return { get: () => pos, set: (v, a = true) => settle(v, 0, a), destroy: () => { stop(); events.forEach(([t, fn]) => handle.removeEventListener(t, fn)); } };
}
