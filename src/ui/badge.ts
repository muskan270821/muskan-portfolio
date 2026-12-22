import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const clamp = (min: number, max: number, value: number) => Math.min(max, Math.max(min, value));

/**
 * The ID card in About hangs from a strap: it drops in, swings when the page scrolls, and can be
 * grabbed and thrown. `angle` turns strap and card around the top, `tilt` turns the card around its
 * clip, `pull` stretches the strap.
 */
export function badge(): () => void {
  const box = document.querySelector<HTMLElement>('.badge')!;
  const hang = box.querySelector<HTMLElement>('.badge__hang')!;
  const card = box.querySelector<HTMLElement>('.badge__card')!;
  const stop = new AbortController();
  const { signal } = stop;

  let angle = 0;
  let spin = 0;
  let tilt = 0;
  let tiltSpin = 0;
  let pull = 0;
  let pullSpeed = 0;
  let scrolled = scrollY;
  let held: { angle: number; far: number } | null = null;
  let wish = { angle: 0, pull: 0 };
  let visible = false;
  let widest = 0.6; // how far it may swing without leaving the screen

  const tick = (time: number, delta: number) => {
    if (!visible) return;
    const seconds = Math.min(0.032, delta / 1000);
    const moved = clamp(-60, 60, scrollY - scrolled);
    scrolled = scrollY;
    const before = angle;
    if (held) {
      const pace = 1 - Math.exp(-seconds * 22);
      angle += (wish.angle - angle) * pace;
      pull += (wish.pull - pull) * pace;
      spin = clamp(-5, 5, (angle - before) / Math.max(seconds, 0.001));
      pullSpeed = 0;
    } else {
      const breeze = Math.sin(time * 1.1) * 0.35;
      spin += (-24 * angle - 1.5 * spin + breeze) * seconds + moved * 0.0035;
      angle = clamp(-widest, widest, angle + spin * seconds);
      pullSpeed += (-170 * pull - 11 * pullSpeed) * seconds - moved * 1.2;
      pull = clamp(-16, 90, pull + pullSpeed * seconds);
    }
    tiltSpin += (-70 * (tilt + spin * 0.045) - 6 * tiltSpin) * seconds;
    tilt = clamp(-0.4, 0.4, tilt + tiltSpin * seconds);
    hang.style.rotate = `${angle.toFixed(4)}rad`;
    hang.style.setProperty('--pull', `${pull.toFixed(1)}px`);
    card.style.rotate = `${tilt.toFixed(4)}rad`;
  };
  gsap.ticker.add(tick);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    scrolled = scrollY;
    const area = box.getBoundingClientRect();
    const centre = area.left + area.width / 2;
    const room = Math.min(centre, innerWidth - centre) - card.offsetWidth / 2;
    widest = clamp(0.1, 0.6, room / hang.offsetHeight + 0.04);
  });
  observer.observe(box);

  /** Where the pointer is, seen from the point the strap hangs from. */
  const polar = (event: PointerEvent) => {
    const top = box.getBoundingClientRect();
    const x = event.clientX - (top.left + top.width / 2);
    const y = event.clientY - (top.top + hang.offsetTop);
    return { angle: Math.atan2(-x, Math.max(60, y)), far: Math.hypot(x, y) };
  };
  card.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button) return;
      const grip = polar(event);
      held = { angle: grip.angle - angle, far: grip.far - pull };
      wish = { angle, pull };
      card.setPointerCapture(event.pointerId);
      card.classList.add('badge__card--held');
    },
    { signal },
  );
  card.addEventListener(
    'pointermove',
    (event) => {
      if (!held) return;
      const now = polar(event);
      wish = { angle: clamp(-widest, widest, now.angle - held.angle), pull: clamp(-16, 90, now.far - held.far) };
    },
    { signal },
  );
  const drop = () => {
    held = null;
    card.classList.remove('badge__card--held');
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) card.addEventListener(type, drop, { signal });

  const fall = gsap.from(hang, { yPercent: -125, duration: 0.9, ease: 'power3.in', paused: true, onComplete: () => {
    pullSpeed = 620;
    spin += 1.6;
  } });
  ScrollTrigger.create({ trigger: box, start: 'top 70%', once: true, onEnter: () => fall.play() });

  return () => {
    stop.abort();
    observer.disconnect();
    gsap.ticker.remove(tick);
    hang.removeAttribute('style');
    card.removeAttribute('style');
  };
}
