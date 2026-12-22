import gsap from 'gsap';
import { swarm } from './swarm';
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
      const removeSwarm = skills(wide);
      drawings();
      finale();
      const removeFocus = projects();
      const removeTrail = process(wide);
      journey();
      numbers();
      headlines();
      const removeDot = conditions.mouse ? dot() : undefined;
      const removePointer = conditions.mouse ? pointer() : undefined;

      return () => {
        removeDot?.();
        removePointer?.();
        removeFocus();
        removeTrail();
        removeSwarm();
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
  gsap.from('.photo__arch', {
    clipPath: 'inset(100% 0 0 0 round 999px 999px 28px 28px)',
    duration: 1.1,
    ease: 'expo.inOut',
    scrollTrigger: { trigger: '.photo', start: 'top 75%' },
  });
  gsap.from('.photo img', {
    yPercent: 100,
    duration: 1.3,
    delay: 0.45,
    ease: 'expo.out',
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

/** One service at a time: its words slide in while a cloud of dots draws it. */
function skills(wide: boolean): () => void {
  const view = one('.skills__view');
  const panels = all('.skill');
  const canvas = document.createElement('canvas');
  canvas.className = 'swarm';
  canvas.setAttribute('aria-hidden', 'true');
  view.append(canvas);
  const paths = all('.mark path', view).map((path) => path.getAttribute('d')!);
  const cloud = swarm(canvas, paths, wide ? 3000 : 1500);
  const show = (active: number) => {
    view.dataset.tint = String(active % 4);
    panels.forEach((panel, i) => {
      panel.classList.toggle('skill--on', i === active);
      panel.classList.toggle('skill--past', i < active);
    });
    cloud.show(active);
  };
  show(0);
  gsap.fromTo('.skills__bar', { scaleX: 1 / panels.length }, {
    scaleX: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: view,
      pin: true,
      scrub: 0.4,
      start: 'top top',
      end: () => `+=${innerHeight * 5.4}`,
      invalidateOnRefresh: true,
      onUpdate: ({ progress }) => show(Math.min(panels.length - 1, Math.floor(progress * panels.length))),
    },
  });
  return () => {
    cloud.stop();
    canvas.remove();
    delete view.dataset.tint;
    panels.forEach((panel) => panel.classList.remove('skill--on', 'skill--past'));
  };
}

/** Five giant names. Scrolling opens them one after another to show the website behind each. */
function projects(): () => void {
  const list = one('.projects');
  const items = all('.project', list).map((item) => ({ item, frame: one('.project__image', item), shot: one('img', item) }));
  const last = items.length - 1;
  const ease = gsap.parseEase('power2.inOut');

  const open = (progress: number) => {
    const raw = progress * last;
    const base = Math.min(last - 1, Math.floor(raw));
    // Stay open for a while before the next name takes over.
    const at = base + ease(gsap.utils.clamp(0, 1, (raw - base - 0.3) / 0.4));
    items.forEach(({ item, frame, shot }, i) => {
      const amount = Math.max(0, 1 - Math.abs(i - at));
      item.style.setProperty('--open', amount.toFixed(4));
      item.classList.toggle('project--open', amount > 0.5);
      if (!amount) return;
      const spare = Math.max(0, shot.offsetHeight + 30 - frame.clientHeight);
      const scroll = gsap.utils.clamp(0, 1, raw - i + (i ? 0.5 : 0));
      shot.style.transform = `translateY(${-Math.min(spare, frame.clientHeight * 0.9) * scroll}px)`;
    });
  };
  const state = { progress: 0 };
  const roll = gsap.to(state, {
    progress: 1,
    ease: 'none',
    onUpdate: () => open(state.progress),
    scrollTrigger: {
      trigger: list,
      pin: true,
      scrub: 0.5,
      start: 'top top',
      end: () => `+=${innerHeight * 4}`,
      onRefresh: () => open(state.progress),
    },
  });
  open(0);

  const goTo = (index: number) => {
    const trigger = roll.scrollTrigger!;
    scrollTo({ top: trigger.start + ((trigger.end - trigger.start) * index) / last });
  };
  const indexOf = (event: Event) => items.findIndex(({ item }) => item.contains(event.target as Node));
  // A click opens a closed name; keyboard focus on its link does the same.
  const onClick = (event: MouseEvent) => {
    const index = indexOf(event);
    if (index < 0 || items[index].item.classList.contains('project--open')) return;
    event.preventDefault();
    goTo(index);
  };
  const onFocus = (event: FocusEvent) => {
    const index = indexOf(event);
    if (index >= 0 && (event.target as HTMLElement).matches(':focus-visible')) requestAnimationFrame(() => goTo(index));
  };
  list.addEventListener('click', onClick);
  list.addEventListener('focusin', onFocus);
  return () => {
    list.removeEventListener('click', onClick);
    list.removeEventListener('focusin', onFocus);
    items.forEach(({ item, shot }) => {
      item.classList.remove('project--open');
      item.removeAttribute('style');
      shot.removeAttribute('style');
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

/** The line grows; as it reaches a year, its dot lights up and the year fills with colour. */
function journey(): void {
  gsap.from('.line__fill', {
    scaleY: 0,
    ease: 'none',
    scrollTrigger: { trigger: '.line', start: 'top 65%', end: 'bottom 65%', scrub: true },
  });
  all('.stop').forEach((stop) => {
    gsap.fromTo(
      one('.stop__when', stop),
      { '--fill': '0%' },
      { '--fill': '100%', ease: 'none', scrollTrigger: { trigger: stop, start: 'top 85%', end: 'center 55%', scrub: 0.3 } },
    );
    gsap.from(one('div', stop), {
      y: 50,
      opacity: 0,
      duration: 0.8,
      ease: 'expo.out',
      scrollTrigger: { trigger: stop, start: 'top 75%' },
    });
    ScrollTrigger.create({ trigger: stop, start: 'center 65%', end: 'max', toggleClass: 'stop--on' });
  });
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
