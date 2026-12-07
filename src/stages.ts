/**
 * Product demo stages — keeps each section's 3-step "how it works" rail cycling
 * while its footage loops, and pauses everything offscreen.
 */
import { $$, reduced } from './util';

type DemoKey = 'scanner' | 'journal' | 'wealth' | 'dividends';
const STEP_INTERVAL_MS = 4500;

export function initStages(): void {
  // step rails, keyed by their data-demo attribute
  const rails = new Map<DemoKey, HTMLElement>();
  $$('.steps').forEach(rail => {
    const key = rail.dataset.demo as DemoKey | undefined;
    if (key) rails.set(key, rail);
  });

  function setStep(demo: DemoKey, index: number): void {
    const rail = rails.get(demo);
    if (!rail) return;
    [...rail.children].forEach((step, j) => step.classList.toggle('on', j === index));
    // screenshot stages (no footage) show the frame that matches the active step
    $$(`[data-shots="${demo}"] img`).forEach((img, j) => img.classList.toggle('on', j === index));
  }

  const timers = new Map<DemoKey, number>();

  function startLoop(key: DemoKey): void {
    let i = 0;
    setStep(key, 0);
    timers.set(key, window.setInterval(() => {
      i = (i + 1) % 3;
      setStep(key, i);
    }, STEP_INTERVAL_MS));
  }

  function stopLoop(key: DemoKey): void {
    const t = timers.get(key);
    if (t !== undefined) { clearInterval(t); timers.delete(key); }
  }

  const videos = $$<HTMLVideoElement>('.stage-video video');
  // posters ship at 640px for phones; wide or high-density screens get the 1280px frame
  videos.forEach(v => {
    const lg = v.dataset.posterLg;
    if (lg && v.getBoundingClientRect().width * devicePixelRatio > 700) v.poster = lg;
  });
  // Data Saver / "reduce data": show the poster frame and let the visitor press play.
  const saveData = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)
    || matchMedia('(prefers-reduced-data: reduce)').matches;

  if (reduced || saveData) {
    // static resting frame: poster only, controls to play on demand
    videos.forEach(v => v.setAttribute('controls', ''));
    if (reduced) rails.forEach(rail => [...rail.children].forEach(s => s.classList.add('on')));
    if (reduced) return;
  } else {
    // footage only downloads and plays while it is on screen (saves mobile data)
    const vio = new IntersectionObserver(entries => entries.forEach(entry => {
      const v = entry.target as HTMLVideoElement;
      if (entry.isIntersecting) { v.preload = 'auto'; v.play().catch(() => v.setAttribute('controls', '')); }
      else if (!v.paused) v.pause();
    }), { threshold: 0.2 });
    videos.forEach(v => vio.observe(v));
  }

  const running = new Set<DemoKey>();
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      const section = entry.target.closest('section');
      if (!section) return;
      const key = (['scanner', 'journal', 'wealth', 'dividends'] as DemoKey[])
        .find(k => k === section.id);
      if (!key) return;
      if (entry.isIntersecting && !running.has(key)) { running.add(key); startLoop(key); }
      else if (!entry.isIntersecting && running.has(key)) { running.delete(key); stopLoop(key); }
    });
  }, { threshold: 0.25 });
  $$('.stage').forEach(stage => io.observe(stage));
}
