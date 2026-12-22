import gsap from 'gsap';

/**
 * Selected work on a rail: the projects are clipped to a curved rail like paper tickets. Scrolling
 * (or the two arrows) moves the rail sideways and the tickets swing with it. Without motion the
 * cards are a plain grid.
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
  track.insertAdjacentHTML('afterbegin', '<svg class="rail__line" aria-hidden="true"><path/><path/><path/></svg>');
  const line = track.firstElementChild as SVGSVGElement;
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

  /** The rail dips at every clip and rises between two of them. */
  const build = () => {
    const wide = track.offsetWidth;
    const first = parseFloat(getComputedStyle(cards[0]).marginTop) - 14;
    spots = cards.map((card) => ({ left: card.offsetLeft, width: card.offsetWidth }));
    const clips = cards.map((card, i) => ({ x: spots[i].left + spots[i].width / 2, y: card.offsetTop - 14 }));
    const gap = clips[1].x - clips[0].x;
    const rise = Math.min(view.clientHeight * (innerWidth < 768 ? 0.06 : 0.09), gap * 0.24);
    const points = [{ x: clips[0].x - gap, y: first + rise * 0.4 }];
    clips.forEach((clip, i) => {
      points.push({ x: clip.x - gap / 2, y: Math.min(clip.y, clips[Math.max(0, i - 1)].y) - rise }, clip);
    });
    const end = clips[clips.length - 1];
    points.push({ x: end.x + gap / 2, y: end.y - rise }, { x: Math.max(end.x + gap, wide + 200), y: end.y + rise * 0.4 });
    let d = '';
    let i = 1;
    for (let x = points[0].x; x <= points[points.length - 1].x; x += 8) {
      while (i < points.length - 1 && points[i].x < x) i++;
      const a = points[i - 1];
      const b = points[i];
      d += `${d ? 'L' : 'M'}${x.toFixed(1)} ${(a.y + (b.y - a.y) * smooth(clamp(0, 1, (x - a.x) / (b.x - a.x)))).toFixed(1)}`;
    }
    line.querySelectorAll('path').forEach((path) => path.setAttribute('d', d));
    shift = Math.max(0, wide - innerWidth);
  };

  // The tickets swing like a pendulum: moving the rail pushes them, a spring brings them back.
  let angle = 0;
  let speed = 0;
  const swing = (_time: number, delta: number) => {
    const t = Math.min(delta, 40) / 1000;
    speed += (-70 * angle - 4.2 * speed) * t;
    angle = clamp(-9, 9, angle + speed * t);
    if (Math.abs(angle) < 0.02 && Math.abs(speed) < 0.05) {
      angle = speed = 0;
      gsap.ticker.remove(swing);
    }
    track.style.setProperty('--swing', `${angle.toFixed(2)}deg`);
  };

  const show = (progress: number) => {
    const moved = shift * progress - offset;
    offset += moved;
    track.style.transform = `translate3d(${-offset}px,0,0)`;
    if (Math.abs(moved) > 0.5) {
      speed = clamp(-60, 60, speed + clamp(-40, 40, moved) * 0.22);
      gsap.ticker.add(swing);
    }
    back.setAttribute('aria-disabled', String(progress < 0.01));
    next.setAttribute('aria-disabled', String(progress > 0.99));
    cards.forEach((card, i) => {
      const at = (spots[i].left - offset) / innerWidth;
      card.classList.toggle('project--up', at < 0.92);
      if (mouse) return;
      // No hover on touch screens: the page inside moves as the ticket crosses the screen.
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
      scrub: 0.5,
      start: 'top top',
      end: () => `+=${Math.max(shift * 1.25, innerHeight)}`,
      onRefreshInit: build,
      onRefresh: () => show(state.progress),
    },
  });
  show(0);

  /** Scrolls the page until this ticket is in the middle. */
  const goTo = (index: number, behavior: ScrollBehavior) => {
    const { start, end } = film.scrollTrigger!;
    const { left, width } = spots[index];
    const to = shift ? clamp(0, 1, (left + width / 2 - innerWidth / 2) / shift) : 0;
    scrollTo({ top: start + (end - start) * to, behavior });
  };
  const onArrow = (event: Event) => {
    const step = event.currentTarget === next ? 1 : -1;
    const stops = spots.map(({ left, width }) => clamp(0, shift, left + width / 2 - innerWidth / 2));
    const index = step > 0 ? stops.findIndex((stop) => stop > offset + 20) : stops.filter((stop) => stop < offset - 20).length - 1;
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
    gsap.ticker.remove(swing);
    track.removeEventListener('focusin', onFocus);
    line.remove();
    arrows.remove();
    track.removeAttribute('style');
    cards.forEach((card) => card.classList.remove('project--up'));
    shots.forEach(({ img }) => img.removeAttribute('style'));
  };
}
