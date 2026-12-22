import gsap from 'gsap';

/**
 * Selected work as a drive: scrolling moves a curved road sideways, the projects stand along it as
 * billboards, and a small car passes them one by one. Without motion the cards are a plain grid.
 */
const CAR = `
<svg class="road__car" viewBox="0 0 118 58" aria-hidden="true">
  <path d="M6 44V32c0-6 4-9 10-10l14-2 13-14c2-2 5-3 8-3h22c4 0 7 1 9 4l12 14 14 3c5 1 8 5 8 10v10z" fill="#ff5fa2"/>
  <path d="M39 20 48 10c1-1 2-2 4-2h8v12zM66 8h7c2 0 3 1 4 2l8 10H66z" fill="#fff5f8"/>
  <path d="M112 29h-8v6h12c0-3-1-5-4-6z" fill="#ffe08a"/>
  <g class="road__wheel"><circle cx="30" cy="45" r="11" fill="#1a1014"/><path d="M30 38v14M23 45h14" stroke="#ffd3e1" stroke-width="3"/></g>
  <g class="road__wheel"><circle cx="90" cy="45" r="11" fill="#1a1014"/><path d="M90 38v14M83 45h14" stroke="#ffd3e1" stroke-width="3"/></g>
</svg>`;

const smooth = (t: number) => t * t * (3 - 2 * t);

export function road(mouse: boolean): () => void {
  const view = document.querySelector<HTMLElement>('.road')!;
  const track = view.querySelector<HTMLElement>('.road__track')!;
  const title = track.querySelector<HTMLElement>('.projects__title')!;
  const cards = Array.from(track.querySelectorAll<HTMLElement>('.project'));
  const shots = cards.map((card) => {
    const frame = card.querySelector<HTMLElement>('.project__image')!;
    return { frame, img: frame.querySelector('img')! };
  });
  const land = document.createElement('div');
  land.innerHTML = `<svg aria-hidden="true"><path class="road__ground"/><path class="road__tar"/><path class="road__line"/></svg>`;
  const scene = land.firstElementChild as SVGSVGElement;
  land.innerHTML = CAR;
  const car = land.firstElementChild as SVGSVGElement;
  track.prepend(scene);
  track.append(car);
  const [ground, tar, line] = Array.from(scene.querySelectorAll('path'));
  const wheels = Array.from(car.querySelectorAll<SVGGElement>('.road__wheel'));

  let points: { x: number; y: number }[] = [];
  let shift = 0; // how far the road travels
  let size = { width: 118, height: 58 };
  let spots: { left: number; width: number }[] = [];

  /** Height of the middle of the road at any x. */
  const height = (x: number) => {
    let i = 1;
    while (i < points.length - 1 && points[i].x < x) i++;
    const a = points[i - 1];
    const b = points[i];
    return a.y + (b.y - a.y) * smooth(gsap.utils.clamp(0, 1, (x - a.x) / (b.x - a.x)));
  };

  /** Low under every billboard, and over a hill between two of them. */
  const build = () => {
    const full = view.clientHeight;
    const post = parseFloat(getComputedStyle(view).getPropertyValue('--post'));
    spots = cards.map((card) => ({ left: card.offsetLeft, width: card.offsetWidth }));
    const low = cards.map((card) => card.offsetTop + card.offsetHeight + post - 6);
    const start = title.offsetLeft + title.offsetWidth;
    points = [{ x: -400, y: low[1] - 30 }, { x: start * 0.42, y: low[0] + 14 }];
    cards.forEach((_, i) => {
      const { left, width } = spots[i];
      const before = i ? spots[i - 1].left + spots[i - 1].width : start * 0.62;
      const gap = left - before;
      points.push({ x: before + gap / 2, y: low[i] - Math.min(gap * 0.52, full * 0.3) });
      points.push({ x: left + width * 0.1, y: low[i] }, { x: left + width * 0.5, y: low[i] + 12 }, { x: left + width * 0.9, y: low[i] });
    });
    const wide = track.offsetWidth;
    points.push({ x: wide - innerWidth * 0.08, y: low[4] - full * 0.16 }, { x: wide + 400, y: low[4] });
    let d = '';
    for (let x = -300; x <= wide + 300; x += 10) d += `${d ? 'L' : 'M'}${x} ${height(x).toFixed(1)}`;
    tar.setAttribute('d', d);
    line.setAttribute('d', d);
    ground.setAttribute('d', `${d}V${full + 40}H-300Z`);
    shift = wide - innerWidth;
    size = { width: car.clientWidth, height: car.clientHeight };
  };

  const show = (progress: number) => {
    const offset = shift * progress;
    track.style.transform = `translate3d(${-offset}px,0,0)`;
    const x = offset + innerWidth * (0.1 + 0.74 * progress);
    const slope = (Math.atan2(height(x + 34) - height(x - 34), 68) * 180) / Math.PI;
    car.style.transform = `translate(${x - size.width / 2}px, ${height(x) - size.height}px) rotate(${slope}deg)`;
    wheels.forEach((wheel) => wheel.style.setProperty('rotate', `${x * 3}deg`));
    cards.forEach((card, i) => {
      const at = (spots[i].left - offset) / innerWidth;
      card.classList.toggle('project--up', at < 0.86);
      if (mouse) return;
      // No hover on touch screens: the page inside moves as the card crosses the screen.
      const { frame, img } = shots[i];
      const seen = gsap.utils.clamp(0, 1, (0.5 - at) / 0.8);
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
      end: () => `+=${shift}`,
      onRefreshInit: build,
      onRefresh: () => show(state.progress),
    },
  });
  show(0);

  // Tabbing to a billboard drives to it.
  const onFocus = (event: FocusEvent) => {
    const index = cards.findIndex((card) => card.contains(event.target as Node));
    if (index < 0 || !(event.target as Element).matches(':focus-visible')) return;
    const { start } = film.scrollTrigger!;
    const { left, width } = spots[index];
    const to = gsap.utils.clamp(0, shift, left + width / 2 - innerWidth / 2);
    requestAnimationFrame(() => scrollTo({ top: start + to, behavior: 'instant' }));
  };
  track.addEventListener('focusin', onFocus);
  return () => {
    track.removeEventListener('focusin', onFocus);
    scene.remove();
    car.remove();
    track.removeAttribute('style');
    cards.forEach((card) => card.classList.remove('project--up'));
    shots.forEach(({ img }) => img.removeAttribute('style'));
  };
}
