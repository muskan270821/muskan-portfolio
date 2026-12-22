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
      ribbons('.pitch + .ribbon');
      photo();
      if (wide) skills();
      else swipe();
      drawings();
      ribbons('.ribbon--red');
      projects();
      process();
      journey();
      numbers();
      ribbons('.faq + .ribbon');
      headlines();
      const removeFocus = focusProjects();
      const removeDot = conditions.mouse ? dot() : undefined;
      const removePointer = conditions.mouse ? pointer() : undefined;

      return () => {
        removeDot?.();
        removePointer?.();
        removeFocus();
        document.documentElement.classList.remove('motion');
      };
    },
  );

  document.fonts.ready.then(() => ScrollTrigger.refresh());
}

/** The poster comes apart: windows fly past, then a flood of rose opens the next scene. */
function hero(wide: boolean): void {
  const frame = one('.hero__frame');
  const floats = all('.float');

  gsap
    .timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: frame,
        pin: true,
        scrub: 0.6,
        start: 'top top',
        end: () => `+=${innerHeight * (wide ? 1.7 : 1.3)}`,
        invalidateOnRefresh: true,
      },
    })
    .to(
      floats,
      {
        x: (i) => (i < 2 ? -1 : 1) * innerWidth * (i % 3 ? 0.34 : 0.22),
        y: (i) => (i % 2 ? 1 : -1) * innerHeight * 0.22,
        z: 620,
        rotationY: (i) => (i < 2 ? 50 : -50),
        duration: 1.5,
        ease: 'power1.in',
        stagger: 0.06,
      },
      0,
    )
    .to('.hero__left', { x: () => -innerWidth * 0.3, autoAlpha: 0, duration: 0.8 }, 0.1)
    .to('.hero__right', { x: () => innerWidth * 0.3, autoAlpha: 0, duration: 0.8 }, 0.1)
    .to('.hero__seal', { rotation: 300, transformOrigin: '50% 50%', duration: 2 }, 0)
    .to('.hero__name', { scale: 1.35, duration: 2 }, 0)
    .to('.hero__her', { scale: 1.3, transformOrigin: '50% 30%', duration: 2 }, 0)
    .fromTo(
      '.hero__flood',
      { clipPath: 'circle(0% at 50% 100%)' },
      { clipPath: 'circle(150% at 50% 100%)', duration: 1.3, ease: 'power1.in' },
      0.9,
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
    .timeline({ paused: true, defaults: { duration: 1.2, ease: 'expo.out' } })
    .from('.hero__name', { yPercent: 70, opacity: 0 }, 0)
    .from('.hero__her', { yPercent: 45, opacity: 0, duration: 1.4 }, 0.1)
    .from('.float img, .float i', { opacity: 0, duration: 0.5 }, 0.45)
    .from('.float', { scale: 0, stagger: 0.09, ease: 'back.out(1.6)', duration: 0.9 }, 0.4)
    .from('.hero__seal', { scale: 0, transformOrigin: '50% 50%', ease: 'back.out(1.6)', duration: 0.9 }, 0.7)
    .from('.hero__role, .hero__right > *', { y: 50, opacity: 0, stagger: 0.09, clearProps: 'all' }, 0.55)
    .from('.header .wrap', { yPercent: -160, clearProps: 'transform' }, 0.5);
  return () => entrance.play();
}

/** Mouse depth in the hero, tilting cards and buttons that lean towards the pointer. */
function pointer(): () => void {
  const layers = all('.floats, .hero__her').map((el, i) => ({
    x: gsap.quickTo(el, 'x', { duration: 0.9, ease: 'power3' }),
    depth: i ? 14 : -46,
  }));
  const scene = {
    x: gsap.quickTo('.floats', 'rotationY', { duration: 0.9, ease: 'power3' }),
    y: gsap.quickTo('.floats', 'rotationX', { duration: 0.9, ease: 'power3' }),
  };
  const stop = new AbortController();
  const on = (el: HTMLElement, type: string, fn: (event: PointerEvent) => void) =>
    el.addEventListener(type, fn as EventListener, { signal: stop.signal, passive: true });

  on(one('.hero__frame'), 'pointermove', (event) => {
    const x = event.clientX / innerWidth - 0.5;
    const y = event.clientY / innerHeight - 0.5;
    layers.forEach((layer) => layer.x(x * layer.depth));
    scene.x(x * 16);
    scene.y(y * -10);
  });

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
  all('.skill').forEach((el) => lean(el, (x, y) => ({ rotationY: x * 9, rotationX: y * -7, transformPerspective: 900 })));
  return () => stop.abort();
}

/** The opening statement comes into focus word by word. */
function pitch(): void {
  const text = one('.pitch p');
  const { words } = SplitText.create(text, { type: 'words', aria: 'none' });
  gsap.fromTo(
    words,
    { opacity: 0.12, filter: 'blur(8px)' },
    {
      opacity: 1,
      filter: 'blur(0px)',
      stagger: 0.5,
      ease: 'none',
      scrollTrigger: { trigger: text, start: 'top 82%', end: 'bottom 52%', scrub: 0.4 },
    },
  );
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

/** Card drawings sketch themselves in as they come on screen. */
function drawings(): void {
  all('.art').forEach((art) => {
    const lines = art.querySelectorAll('*');
    lines.forEach((line) => line.setAttribute('pathLength', '1'));
    gsap.set(lines, { strokeDasharray: '1 1.05', strokeDashoffset: 1.02 });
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

/** Vertical scrolling moves the cards sideways. */
function skills(): void {
  const view = one('.skills__view');
  const track = one('.skills__track');
  const distance = () => track.scrollWidth - document.documentElement.clientWidth;
  gsap.to(track, {
    x: () => -distance(),
    ease: 'none',
    scrollTrigger: { trigger: view, pin: true, scrub: 0.6, start: 'top top', end: () => `+=${distance()}`, invalidateOnRefresh: true },
  });
}

/** On phones the cards are a native swipe row; make it reachable by keyboard too. */
function swipe(): void {
  one('.skills__track').tabIndex = 0;
}

/** Stacked scenes overlap, so bring a scene to the front when its link gets keyboard focus. */
function focusProjects(): () => void {
  const list = one('.projects');
  const onFocus = (event: FocusEvent) => {
    const link = event.target as HTMLElement;
    const item = link.closest<HTMLElement>('.project');
    if (!item || !link.matches(':focus-visible')) return;
    const index = Array.from(list.children).indexOf(item);
    const top = list.getBoundingClientRect().top + scrollY + index * item.offsetHeight;
    requestAnimationFrame(() => scrollTo(0, top));
  };
  list.addEventListener('focusin', onFocus);
  return () => list.removeEventListener('focusin', onFocus);
}

/** Full-screen scenes. Each website scrolls inside its frame, then the next scene covers it. */
function projects(): void {
  all('.project').forEach((item, i, items) => {
    const frame = one('.project__image', item);
    const shot = one('img', item);
    gsap.to(shot, {
      y: () => -Math.max(0, Math.min(shot.offsetHeight + 30 - frame.clientHeight, frame.clientHeight * 1.3)),
      ease: 'none',
      scrollTrigger: { trigger: item, start: 'top 40%', end: () => `+=${innerHeight * 1.2}`, scrub: 0.6, invalidateOnRefresh: true },
    });
    gsap.from(one('h3', item), {
      yPercent: 60,
      opacity: 0,
      duration: 0.8,
      ease: 'expo.out',
      scrollTrigger: { trigger: item, start: 'top 45%' },
    });
    gsap.fromTo(
      frame,
      { rotationY: -32, rotationX: 10, scale: 0.86 },
      { rotationY: 0, rotationX: 0, scale: 1, ease: 'power1.out', scrollTrigger: { trigger: item, start: 'top bottom', end: 'top top', scrub: 0.4 } },
    );
    const next = items[i + 1];
    if (next) {
      gsap.to(one('.project__scene', item), {
        scale: 0.9,
        opacity: 0.25,
        ease: 'none',
        scrollTrigger: { trigger: next, start: 'top bottom', end: 'top top', scrub: true },
      });
    }
  });
}

function process(): void {
  all('.step').forEach((step, i, steps) => {
    const next = steps[i + 1];
    if (!next) return;
    gsap.to(step, {
      scale: 0.94,
      ease: 'none',
      scrollTrigger: { trigger: next, start: 'top bottom', end: 'top 20%', scrub: true },
    });
  });
}

/** The line grows and each year fills from outline to red. */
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
  });
}

function numbers(): void {
  all('.numbers dd').forEach((el, i) => {
    const target = Number.parseInt(el.textContent ?? '0', 10);
    const count = { value: 0 };
    gsap.to(count, {
      value: target,
      duration: 1.6,
      delay: i * 0.12,
      ease: 'expo.out',
      onUpdate: () => {
        el.textContent = `${Math.round(count.value)}+`;
      },
      scrollTrigger: { trigger: '.numbers dl', start: 'top 80%' },
    });
  });
}

/** Section headlines rise out of a mask, one line at a time. */
function headlines(): void {
  all('main h2').forEach((title) => {
    SplitText.create(title, {
      type: 'lines',
      mask: 'lines',
      linesClass: 'ln',
      aria: 'none',
      autoSplit: true,
      onSplit: ({ lines }) =>
        gsap.from(lines, {
          yPercent: 105,
          duration: 0.9,
          stagger: 0.09,
          ease: 'expo.out',
          scrollTrigger: { trigger: title, start: 'top 85%' },
        }),
    });
  });
}

/** Red "Visit" disc that follows the mouse over a project screenshot. */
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
