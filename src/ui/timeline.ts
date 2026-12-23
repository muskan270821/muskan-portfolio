import gsap from 'gsap';
import { follow } from './glide';

/**
 * Selected work as a curved timeline. Scrolling (or the two arrows) moves it sideways; the thin line
 * fills as it goes and lights up a dot at every project. Without motion the cards are a plain grid.
 */
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = gsap.utils.clamp;

export function rail(mouse: boolean): () => void {
  const view = document.querySelector<HTMLElement>('.rail')!;
  const track = view.querySelector<HTMLElement>('.rail__track')!;
  const cards = Array.from(track.querySelectorAll<HTMLElement>('.project'));
  const shots = cards.map((card) => {
    const frame = card.querySelector<HTMLElement>('.project__image')!;
    return { frame, img: frame.querySelector('img')! };
  });
  track.insertAdjacentHTML('afterbegin', '<svg class="rail__line" aria-hidden="true"><path/></svg><div class="rail__fill" aria-hidden="true"><svg class="rail__line"><path/></svg></div>');
  const line = track.firstElementChild as SVGSVGElement;
  // The filled line slides out from under the edge of its box, which costs no repainting.
  const fill = line.nextElementSibling as HTMLElement;
  const filled = fill.firstElementChild as SVGSVGElement;
  const dots = cards.map(() => document.createElement('i'));
  dots.forEach((dot) => (dot.className = 'rail__dot'));
  fill.after(...dots);
  const arrows = document.createElement('div');
  arrows.className = 'rail__arrows';
  arrows.innerHTML = ['Previous project', 'Next project']
    .map((label, i) => `<button type="button" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${i ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'}"/></svg></button>`)
    .join('');
  view.querySelector('.projects__title')!.append(arrows);
  const [back, next] = Array.from(arrows.querySelectorAll('button'));

  let shift = 0; // how far the rail travels
  let offset = 0;
  let spots: { left: number; width: number }[] = [];

  /** The line runs level over every card, which hangs from its dot, and swings up through each gap. */
  const build = () => {
    const wide = track.offsetWidth;
    const room = parseFloat(getComputedStyle(view).getPropertyValue('--cord'));
    spots = cards.map((card) => ({ left: card.offsetLeft, width: card.offsetWidth }));
    const turns = cards.map((card, i) => ({ x: spots[i].left + spots[i].width / 2, y: card.offsetTop - room }));
    dots.forEach((dot, i) => (dot.style.translate = `${turns[i].x}px ${turns[i].y}px`));
    // A soft wave: a crest at each dot and a shallow dip between two cards.
    const flat = spots[0].width * 0.06;
    const gap = turns[1].x - turns[0].x;
    const dip = room * 0.9;
    const last = turns[turns.length - 1];
    const points = [
      { x: turns[0].x - gap, y: turns[0].y },
      { x: turns[0].x - gap / 2, y: (turns[0].y + turns[1].y) / 2 + dip },
    ];
    turns.forEach(({ x, y }, i) => {
      const next = turns[i + 1] ?? turns[i - 1];
      points.push({ x: x - flat, y }, { x: x + flat, y }, { x: x + gap / 2, y: (y + next.y) / 2 + dip });
    });
    points.push({ x: Math.max(last.x + gap, wide + 100), y: last.y });
    let d = '';
    let i = 1;
    for (let x = points[0].x; x <= points[points.length - 1].x; x += 6) {
      while (i < points.length - 1 && points[i].x < x) i++;
      const a = points[i - 1];
      const b = points[i];
      const y = a.y + (b.y - a.y) * smooth(clamp(0, 1, (x - a.x) / (b.x - a.x)));
      d += `${d ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    for (const svg of [line, filled]) svg.firstElementChild!.setAttribute('d', d);
    shift = Math.max(0, wide - innerWidth);
  };

  // The cards lean with the movement and a spring brings them back.
  let angle = 0;
  let speed = 0;
  const lean = (_time: number, delta: number) => {
    const t = Math.min(delta, 40) / 1000;
    speed += (-70 * angle - 4.2 * speed) * t;
    angle = clamp(-6, 6, angle + speed * t);
    if (Math.abs(angle) < 0.02 && Math.abs(speed) < 0.05) {
      angle = speed = 0;
      gsap.ticker.remove(lean);
    }
    track.style.setProperty('--lean', `${angle.toFixed(2)}deg`);
  };

  const show = (progress: number) => {
    const moved = shift * progress - offset;
    offset += moved;
    track.style.transform = `translate3d(${-offset}px,0,0)`;
    if (Math.abs(moved) > 0.5) {
      speed = clamp(-60, 60, speed + clamp(-40, 40, moved) * 0.16);
      gsap.ticker.add(lean);
    }
    // The filled part starts at the middle of the screen and leaves it at the end.
    const tip = offset + innerWidth * (0.52 + 0.55 * progress);
    fill.style.transform = `translate3d(${tip}px,0,0)`;
    filled.style.transform = `translate3d(${-tip}px,0,0)`;
    back.setAttribute('aria-disabled', String(progress < 0.01));
    next.setAttribute('aria-disabled', String(progress > 0.99));
    cards.forEach((card, i) => {
      const at = (spots[i].left - offset) / innerWidth;
      card.classList.toggle('project--up', at < 0.92);
      dots[i].classList.toggle('rail__dot--on', spots[i].left + spots[i].width / 2 <= tip);
      if (mouse) return;
      // No hover on touch screens: the page inside moves as the card crosses the screen.
      const { frame, img } = shots[i];
      const seen = clamp(0, 1, (0.4 - at) / 0.8);
      img.style.transform = `translateY(${Math.min(0, frame.clientHeight - img.offsetHeight) * 0.8 * seen}px)`;
    });
  };

  build();
  const state = { progress: 0 };
  const film = gsap.to(state, {
    progress: 1,
    ease: 'none',
    onUpdate: () => show(state.progress),
    scrollTrigger: {
      trigger: view,
      pin: true,
      scrub: follow(0.5),
      start: 'top top',
      end: () => `+=${Math.max(shift * 1.25, innerHeight)}`,
      onRefreshInit: build,
      onRefresh: () => show(state.progress),
    },
  });
  show(0);

  /** Scrolls the page until this card is in the middle. */
  const goTo = (index: number, behavior: ScrollBehavior) => {
    const { start, end } = film.scrollTrigger!;
    const { left, width } = spots[index];
    const to = shift ? clamp(0, 1, (left + width / 2 - innerWidth / 2) / shift) : 0;
    scrollTo({ top: start + (end - start) * to, behavior });
  };
  const onArrow = (event: Event) => {
    const step = event.currentTarget === next ? 1 : -1;
    const stops = spots.map(({ left, width }) => clamp(0, shift, left + width / 2 - innerWidth / 2));
    const near = Math.min(spots[0].width, innerWidth) * 0.25; // this close counts as already there
    const index = step > 0 ? stops.findIndex((stop) => stop > offset + near) : stops.filter((stop) => stop < offset - near).length - 1;
    if (index >= 0) goTo(index, 'smooth');
  };
  back.addEventListener('click', onArrow);
  next.addEventListener('click', onArrow);

  const onFocus = (event: FocusEvent) => {
    const index = cards.findIndex((card) => card.contains(event.target as Node));
    if (index < 0 || !(event.target as Element).matches(':focus-visible')) return;
    requestAnimationFrame(() => goTo(index, 'instant'));
  };
  track.addEventListener('focusin', onFocus);
  return () => {
    gsap.ticker.remove(lean);
    track.removeEventListener('focusin', onFocus);
    line.remove();
    fill.remove();
    dots.forEach((dot) => dot.remove());
    arrows.remove();
    track.removeAttribute('style');
    cards.forEach((card) => card.classList.remove('project--up'));
    shots.forEach(({ img }) => img.removeAttribute('style'));
  };
}
