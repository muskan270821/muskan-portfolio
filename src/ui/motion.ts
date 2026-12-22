import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

const all = (selector: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<HTMLElement>(selector));
const one = (selector: string, root: ParentNode = document) =>
  root.querySelector<HTMLElement>(selector)!;

/**
 * Every animation lives in here. The page is complete without it: with reduced
 * motion (or no JavaScript) nothing is pinned, hidden or moved.
 */
export function startMotion(): void {
  gsap.registerPlugin(ScrollTrigger, SplitText);
  ScrollTrigger.config({ ignoreMobileResize: true });

  gsap.matchMedia().add(
    {
      motion: '(prefers-reduced-motion: no-preference)',
      wide: '(min-width: 768px)',
      mouse: '(hover: hover) and (pointer: fine)',
    },
    ({ conditions }) => {
      if (!conditions?.motion) return;
      const wide = Boolean(conditions.wide);
      document.documentElement.classList.add('motion');

      // Pinned sections first and in page order, so later triggers measure correctly.
      hero(wide);
      pitch();
      ribbons('.ribbon--tools');
      photo();
      skills(wide);
      drawings();
      finale();
      wave();
      const removeFocus = projects(wide);
      const removeTrail = process(wide);
      const removeRoad = journey();
      numbers();
      headlines();
      const removeDot = conditions.mouse ? dot() : undefined;
      const removePointer = conditions.mouse ? pointer() : undefined;

      return () => {
        removeDot?.();
        removePointer?.();
        removeFocus();
        removeTrail();
        removeRoad();
        document.documentElement.classList.remove('motion');
      };
    },
  );

  document.fonts.ready.then(() => ScrollTrigger.refresh());
}

/** Scrolling pulls the letters apart while the circle behind her grows to fill the screen. */
function hero(wide: boolean): void {
  gsap
    .timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: '.hero__frame',
        pin: true,
        scrub: 0.6,
        start: 'top top',
        end: () => `+=${innerHeight * (wide ? 1.3 : 1)}`,
        invalidateOnRefresh: true,
      },
    })
    .to('.letters i', { x: (i) => (i - 2.5) * innerWidth * 0.11, duration: 1.6, ease: 'power1.in' }, 0)
    .to('.hero__name em', { autoAlpha: 0, duration: 0.4 }, 0)
    .to('.hero__right', { y: () => -innerHeight * 0.18, autoAlpha: 0, duration: 0.7 }, 0)
    .to('.hero__her', { scale: 1.16, duration: 1.8 }, 0)
    .fromTo(
      '.hero__flood',
      { clipPath: 'circle(0% at 30% 72%)' },
      { clipPath: 'circle(150% at 30% 72%)', duration: 1.1, ease: 'power1.in' },
      0.8,
    )
    .to({}, { duration: 0.1 });
}

/**
 * Sets the hero to its "before" state straight away, so nothing flashes when the
 * preloader lifts, and returns the function that plays the entrance.
 */
export function prepareHero(): () => void {
  if (!document.documentElement.classList.contains('loading') || location.hash) return () => undefined;
  const entrance = gsap
    .timeline({ paused: true, defaults: { duration: 1.1, ease: 'expo.out' } })
    .from('.hero__halo', { scale: 0, duration: 1.5 }, 0)
    .from('.letters i', { yPercent: 125, stagger: 0.06, duration: 1.2 }, 0.1)
    .from('.hero__her', { yPercent: 105, duration: 1.4 }, 0.25)
    .from('.hero__name em', { x: -40, opacity: 0, clearProps: 'transform' }, 0.75)
    .from('.hero__role, .hero__bio, .hero .actions', { y: 40, opacity: 0, stagger: 0.1, clearProps: 'all' }, 0.8)
    .from('.header .wrap', { yPercent: -160, clearProps: 'transform' }, 0.6);
  return () => entrance.play();
}

/** Nearby letters lift, and drawings and buttons lean towards the cursor. */
function pointer(): () => void {
  const ease = { duration: 0.9, ease: 'power3' };
  const herX = gsap.quickTo('.hero__her', 'x', ease);
  const haloX = gsap.quickTo('.hero__halo', 'x', { duration: 1.4, ease: 'power3' });
  const letters = all('.letters i').map((el) => ({ el, lift: gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' }) }));
  const stop = new AbortController();
  const on = (el: HTMLElement, type: string, fn: (event: PointerEvent) => void) =>
    el.addEventListener(type, fn as EventListener, { signal: stop.signal, passive: true });

  on(one('.hero__frame'), 'pointermove', (event) => {
    const x = event.clientX / innerWidth - 0.5;
    herX(x * 14);
    haloX(x * -30);
    const boxes = letters.map(({ el }) => el.getBoundingClientRect());
    letters.forEach(({ lift }, i) => {
      const box = boxes[i];
      const far = Math.abs(event.clientX - (box.left + box.width / 2)) / (innerWidth * 0.16);
      const inName = event.clientY < box.bottom + 60;
      lift(inName ? -18 * Math.max(0, 1 - far) : 0);
    });
  });
  on(one('.hero__frame'), 'pointerleave', () => letters.forEach(({ lift }) => lift(0)));

  const lean = (el: HTMLElement, move: (x: number, y: number) => gsap.TweenVars) => {
    on(el, 'pointermove', (event) => {
      const box = el.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - 0.5;
      const y = (event.clientY - box.top) / box.height - 0.5;
      gsap.to(el, { ...move(x, y), duration: 0.4, overwrite: 'auto' });
    });
    on(el, 'pointerleave', () => {
      gsap.to(el, { x: 0, y: 0, rotationX: 0, rotationY: 0, duration: 0.7, ease: 'elastic.out(1, 0.5)', overwrite: 'auto' });
    });
  };
  all('.button').forEach((el) => lean(el, (x, y) => ({ x: x * 14, y: y * 12 })));
  const view = one('.skills__view');
  on(view, 'pointermove', (event) => {
    view.style.setProperty('--mx', `${(event.clientX / innerWidth - 0.5) * -46}px`);
    view.style.setProperty('--my', `${(event.clientY / innerHeight - 0.5) * -34}px`);
  });
  return () => stop.abort();
}

/** The opening statement holds still while its words tumble into place. */
function pitch(): void {
  const text = one('.pitch p');
  const { words } = SplitText.create(text, { type: 'words', aria: 'none' });
  gsap
    .timeline({ scrollTrigger: { trigger: '.pitch', start: 'top 55%', end: () => `+=${innerHeight * 1.25}`, scrub: 0.5, invalidateOnRefresh: true } })
    .from(words, {
      yPercent: (i) => 160 + (i % 3) * 90,
      rotation: (i) => (i % 2 ? 14 : -11),
      opacity: 0,
      stagger: 0.12,
      duration: 0.6,
      ease: 'power3.out',
    });
  ScrollTrigger.create({ trigger: '.pitch', pin: true, start: 'top top', end: () => `+=${innerHeight * 0.85}`, invalidateOnRefresh: true });
}

/** Two rows of giant words sliding in opposite directions. */
function ribbons(selector: string): void {
  const ribbon = one(selector);
  all('p', ribbon).forEach((row, i) => {
    gsap.fromTo(
      row,
      { x: () => (i ? -innerWidth * 0.5 : 0) },
      {
        x: () => (i ? 0 : -innerWidth * 0.6),
        ease: 'none',
        scrollTrigger: { trigger: ribbon, start: 'top bottom', end: 'bottom top', scrub: 0.6, invalidateOnRefresh: true },
      },
    );
  });
}

function photo(): void {
  gsap.from('.photo__clip', {
    clipPath: 'inset(100% 0 0 0)',
    duration: 1.1,
    ease: 'expo.inOut',
    scrollTrigger: { trigger: '.photo', start: 'top 75%' },
  });
  gsap.from('.photo__badge', {
    scale: 0,
    rotation: -90,
    duration: 0.8,
    delay: 0.7,
    ease: 'expo.out',
    scrollTrigger: { trigger: '.photo', start: 'top 75%' },
  });
  gsap.fromTo(
    '.photo img',
    { yPercent: -10 },
    { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.photo', start: 'top bottom', end: 'bottom top', scrub: true } },
  );
}

/** She rises through a turning ring of words, and the question mark swings past. */
function finale(): void {
  const scrub = { trigger: '.finale', start: 'top bottom', end: 'bottom bottom', scrub: 0.6 };
  gsap.from('.contact__her', { yPercent: 55, ease: 'power1.out', scrollTrigger: scrub });
  gsap.from('.finale__ring', { scale: 0.4, rotation: -160, ease: 'power1.out', scrollTrigger: scrub });
  gsap.fromTo(
    '.faq__mark',
    { rotation: -28, yPercent: 20 },
    { rotation: 24, yPercent: -12, ease: 'none', scrollTrigger: { trigger: '.faq', start: 'top bottom', end: 'bottom top', scrub: 0.6 } },
  );
  gsap.from('.faq details', {
    y: 70,
    opacity: 0,
    duration: 0.8,
    stagger: 0.08,
    ease: 'expo.out',
    scrollTrigger: { trigger: '.faq details', start: 'top 85%' },
  });
}

/** Card drawings sketch themselves in as they come on screen. */
function drawings(): void {
  all('.art').forEach((art) => {
    const lines = art.querySelectorAll('*');
    lines.forEach((line) => line.setAttribute('pathLength', '1000'));
    gsap.set(lines, { strokeDasharray: '1000 1050', strokeDashoffset: 1020 });
    const sketch = gsap.to(lines, { strokeDashoffset: 0, duration: 1.3, stagger: 0.14, ease: 'power2.inOut', paused: true });
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        sketch.play();
        observer.disconnect();
      },
      { threshold: 0.4 },
    );
    observer.observe(art);
  });
}

/** One service fills the screen at a time; the next one opens like an iris over it. */
function skills(wide: boolean): void {
  const panels = all('.skill');
  const drawings = panels.map((panel) => one('.scene', panel));
  const centre = wide ? '72% 54%' : '50% 34%';
  const film = gsap.timeline({ defaults: { ease: 'none' } });
  panels.forEach((panel, i) => {
    const text = Array.from(one('.skill__text', panel).children);
    if (!i) return void film.to({}, { duration: 0.6 });
    const before = panels[i - 1];
    film
      .addLabel(`s${i}`)
      .fromTo(panel, { clipPath: `circle(0% at ${centre})` }, { clipPath: `circle(125% at ${centre})`, duration: 0.7, ease: 'power2.in' }, `s${i}`)
      .to(one('.skill__text', before), { yPercent: -35, opacity: 0, duration: 0.45 }, `s${i}`)
      .to(drawings[i - 1], { scale: 1.25, rotation: i % 2 ? 7 : -7, duration: 0.7 }, `s${i}`)
      .from(drawings[i], { scale: 0.35, rotation: i % 2 ? -16 : 16, duration: 0.8, ease: 'power2.out' }, `s${i}+=0.1`)
      .from(text, { y: 90, opacity: 0, duration: 0.4, stagger: 0.08, ease: 'power2.out' }, `s${i}+=0.45`)
      .set(before, { opacity: 0 }, `s${i}+=0.72`)
      .to({}, { duration: 0.8 });
  });
  const play = () => {
    const now = film.time();
    let active = 0;
    panels.forEach((_, i) => {
      if (i && now >= film.labels[`s${i}`] + 0.2) active = i;
    });
    drawings.forEach((drawing, i) => drawing.classList.toggle('scene--play', i === active));
  };
  film.eventCallback('onUpdate', play);
  play();
  gsap.fromTo('.skills__bar', { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '.skills__view', start: 'top top', end: () => `+=${innerHeight * 6.4}`, scrub: true } });
  ScrollTrigger.create({ animation: film, trigger: '.skills__view', pin: true, scrub: 0.6, start: 'top top', end: () => `+=${innerHeight * 6.4}`, invalidateOnRefresh: true });
}

/** One long line of words rides a wave across the screen. */
function wave(): void {
  gsap.fromTo(
    '.wave textPath',
    { attr: { startOffset: '4%' } },
    { attr: { startOffset: '-95%' }, ease: 'none', scrollTrigger: { trigger: '.wave', start: 'top bottom', end: 'bottom top', scrub: 0.6 } },
  );
}

/** The websites stand on a turning 3D ring; scrolling brings them to the front one by one. */
function projects(wide: boolean): () => void {
  const list = one('.projects');
  const items = all('.project', list).map((item) => ({
    item,
    frame: one('.project__image', item),
    shot: one('img', item),
    text: one('.project__text', item),
    ghost: one('.project__ghost', item),
  }));
  const step = 360 / items.length;
  const last = items.length - 1;

  const turn = (progress: number) => {
    const raw = progress * last;
    const base = Math.min(last - 1, Math.floor(raw));
    const t = raw - base;
    // Rest a little on every website before turning to the next.
    const eased = gsap.parseEase('power2.inOut')(gsap.utils.clamp(0, 1, (t - 0.12) / 0.76));
    const at = base + eased;
    const radius = innerWidth * (wide ? 0.44 : 0.72);
    items.forEach(({ item, frame, shot, text, ghost }, i) => {
      const angle = (i - at) * step;
      const facing = Math.cos((angle * Math.PI) / 180);
      const x = Math.sin((angle * Math.PI) / 180) * radius;
      frame.style.transform = `perspective(1500px) translate3d(${x}px, ${(1 - facing) * -26}px, ${(facing - 1) * radius}px) rotateY(${angle * 0.55}deg)`;
      frame.style.opacity = String(gsap.utils.clamp(0, 1, facing * 2.2 + 0.4));
      const near = gsap.utils.clamp(0, 1, 1 - Math.abs(i - at) * 1.9);
      text.style.opacity = String(near);
      text.style.transform = `translateY(${(i - at) * 90}px)`;
      ghost.style.opacity = String(near);
      ghost.style.transform = `translateX(${(i - at) * innerWidth * 0.6}px)`;
      item.style.zIndex = String(Math.round(facing * 10) + 20);
      item.classList.toggle('project--front', near > 0.5);
      const spare = Math.max(0, shot.offsetHeight + 30 - frame.clientHeight);
      const scroll = gsap.utils.clamp(0, 1, raw - i + 0.5);
      shot.style.transform = `translateY(${-Math.min(spare, frame.clientHeight * 1.1) * scroll}px)`;
    });
  };
  const state = { progress: 0 };
  const ring = gsap.to(state, {
    progress: 1,
    ease: 'none',
    onUpdate: () => turn(state.progress),
    scrollTrigger: {
      trigger: list,
      pin: true,
      scrub: 0.7,
      start: 'top top',
      end: () => `+=${innerHeight * 4.6}`,
      onRefresh: () => turn(state.progress),
    },
  });
  turn(0);

  // Keyboard users reach every link: turn the ring to the website whose link has focus.
  const onFocus = (event: FocusEvent) => {
    const link = event.target as HTMLElement;
    const index = items.findIndex(({ item }) => item.contains(link));
    const trigger = ring.scrollTrigger;
    if (index < 0 || !trigger || !link.matches(':focus-visible')) return;
    requestAnimationFrame(() => scrollTo(0, trigger.start + ((trigger.end - trigger.start) * index) / last));
  };
  list.addEventListener('focusin', onFocus);
  return () => {
    list.removeEventListener('focusin', onFocus);
    items.forEach(({ item, frame, shot, text, ghost }) => {
      item.classList.remove('project--front');
      [item, frame, shot, text, ghost].forEach((el) => el.removeAttribute('style'));
    });
  };
}

/** A wide ribbon paints itself down the page, swinging past every step. */
function process(wide: boolean): () => void {
  const list = one('.stack');
  const trail = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  trail.setAttribute('class', 'trail');
  trail.setAttribute('aria-hidden', 'true');
  path.setAttribute('pathLength', '1000'); // GSAP rounds this to whole numbers
  trail.append(path);
  list.before(trail);
  const steps = all('.step', list);

  const draw = () => {
    const width = trail.clientWidth;
    let x = width * 1.08;
    let y = 0;
    let d = `M${x} ${y}`;
    steps.forEach((step, i) => {
      const toX = width * (wide ? (i % 2 ? 0.74 : 0.26) : i % 2 ? 0.86 : 0.14);
      const toY = list.offsetTop + step.offsetTop + step.offsetHeight / 2;
      const bend = (toY - y) * 0.55;
      d += `C${x} ${y + bend} ${toX} ${toY - bend} ${toX} ${toY}`;
      x = toX;
      y = toY;
    });
    const end = trail.clientHeight;
    path.setAttribute('d', `${d}C${x} ${y + (end - y) * 0.6} ${width * 0.5} ${end - 60} ${width * -0.1} ${end - 40}`);
  };
  draw();
  ScrollTrigger.addEventListener('refresh', draw);

  gsap.fromTo(
    path,
    { strokeDasharray: '1000 1000', strokeDashoffset: 1000 },
    { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: trail, start: 'top 70%', end: 'bottom 95%', scrub: 0.5 } },
  );
  steps.forEach((step, i) => {
    const side = i % 2 ? -1 : 1;
    const scrub = { trigger: step, start: 'top 92%', end: 'center 58%', scrub: 0.5 };
    gsap.from(one('.step__text', step), { x: side * innerWidth * (wide ? 0.22 : 0.1), opacity: 0, ease: 'power2.out', scrollTrigger: scrub });
    gsap.from(one('.step__art', step), { rotation: side * -24, scale: 0.55, ease: 'power2.out', scrollTrigger: scrub });
    gsap.fromTo(
      one('.step__number', step),
      { yPercent: 45 },
      { yPercent: -45, ease: 'none', scrollTrigger: { trigger: step, start: 'top bottom', end: 'bottom top', scrub: true } },
    );
  });
  return () => {
    ScrollTrigger.removeEventListener('refresh', draw);
    trail.remove();
  };
}

/** The years travel past sideways along a road that draws itself. */
function journey(): () => void {
  const view = one('.journey__view');
  const line = one('.line');
  const road = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  const item = document.createElement('li');
  item.className = 'road';
  item.setAttribute('aria-hidden', 'true');
  path.setAttribute('pathLength', '1000');
  road.append(path);
  item.append(road);
  line.prepend(item);
  const distance = () => Math.max(0, line.scrollWidth - document.documentElement.clientWidth);

  const draw = () => {
    const width = line.scrollWidth;
    const height = line.clientHeight;
    const wave = Math.max(320, innerWidth * 0.3);
    let d = `M-20 ${height / 2}`;
    for (let x = -20, up = true; x < width + wave; x += wave, up = !up) {
      const bend = height * 0.16 * (up ? -1 : 1);
      d += `C${x + wave * 0.35} ${height / 2 + bend} ${x + wave * 0.65} ${height / 2 + bend} ${x + wave} ${height / 2}`;
    }
    road.setAttribute('width', String(width));
    road.setAttribute('height', String(height));
    path.setAttribute('d', d);
  };
  draw();
  ScrollTrigger.addEventListener('refreshInit', draw);

  const travel = gsap.to(line, {
    x: () => -distance(),
    ease: 'none',
    scrollTrigger: { trigger: view, pin: true, scrub: 0.6, start: 'top top', end: () => `+=${distance() * 1.1}`, invalidateOnRefresh: true },
  });
  gsap.fromTo(
    path,
    { strokeDasharray: '1000 1000', strokeDashoffset: 850 },
    { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: view, start: 'top 60%', end: () => `+=${distance() * 1.1 + innerHeight * 0.4}`, scrub: 0.6, invalidateOnRefresh: true } },
  );
  all('.stop').forEach((stop, i) => {
    gsap.fromTo(
      one('.stop__when', stop),
      { '--fill': '0%' },
      { '--fill': '100%', ease: 'none', scrollTrigger: { trigger: stop, containerAnimation: travel, start: 'left 88%', end: 'left 30%', scrub: true } },
    );
    if (!i) return;
    gsap.from(one('div', stop), {
      y: i % 2 ? -70 : 70,
      opacity: 0,
      ease: 'power2.out',
      scrollTrigger: { trigger: stop, containerAnimation: travel, start: 'left 90%', end: 'left 50%', scrub: true },
    });
  });
  return () => {
    ScrollTrigger.removeEventListener('refreshInit', draw);
    item.remove();
  };
}

/** Giant figures slide in from alternate sides while they count up. */
function numbers(): void {
  all('.numbers dl > div').forEach((row, i) => {
    const el = one('dd', row);
    const target = Number.parseInt(el.textContent ?? '0', 10);
    const count = { value: 0 };
    gsap.from(row, {
      x: () => (i % 2 ? 1 : -1) * innerWidth * 0.55,
      ease: 'power2.out',
      scrollTrigger: { trigger: row, start: 'top bottom', end: 'top 45%', scrub: 0.5, invalidateOnRefresh: true },
    });
    gsap.to(count, {
      value: target,
      duration: 1.6,
      ease: 'expo.out',
      onUpdate: () => {
        el.textContent = `${Math.round(count.value)}+`;
      },
      scrollTrigger: { trigger: row, start: 'top 85%' },
    });
  });
}

/** Section headlines rise out of a mask, letter by letter. */
function headlines(): void {
  all('main h2').forEach((title) => {
    SplitText.create(title, {
      type: 'lines,words,chars',
      mask: 'lines',
      linesClass: 'ln',
      aria: 'none',
      autoSplit: true,
      onSplit: ({ chars }) =>
        gsap.from(chars, {
          yPercent: 115,
          rotation: 12,
          duration: 0.9,
          stagger: 0.022,
          ease: 'expo.out',
          scrollTrigger: { trigger: title, start: 'top 85%' },
        }),
    });
  });
}

/** Pink "Visit" disc that follows the mouse over a project screenshot. */
function dot(): () => void {
  const disc = one('.dot');
  const x = gsap.quickTo(disc, 'x', { duration: 0.35, ease: 'power3' });
  const y = gsap.quickTo(disc, 'y', { duration: 0.35, ease: 'power3' });
  const move = (event: PointerEvent) => {
    x(event.clientX);
    y(event.clientY);
    const over = event.target instanceof Element && event.target.closest('.project__image');
    disc.classList.toggle('dot--on', Boolean(over));
  };
  addEventListener('pointermove', move, { passive: true });
  return () => removeEventListener('pointermove', move);
}
