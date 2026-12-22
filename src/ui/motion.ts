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
      ribbons('.ribbon--red');
      projects();
      process();
      journey();
      numbers();
      ribbons('.faq + .ribbon');
      headlines();
      const removeFocus = focusProjects();
      const removeDot = conditions.mouse ? dot() : undefined;

      return () => {
        removeDot?.();
        removeFocus();
        document.documentElement.classList.remove('motion');
      };
    },
  );

  document.fonts.ready.then(() => ScrollTrigger.refresh());
}

/** Portrait poster, then a laptop opens and the view flies into its screen. */
function hero(wide: boolean): void {
  const frame = one('.hero__frame');
  const laptop = one('.laptop');
  const cover = () => {
    const screen = one('.laptop__screen');
    return 1.12 * Math.max(frame.offsetWidth / screen.offsetWidth, frame.offsetHeight / screen.offsetHeight);
  };

  gsap.from('.hero__name', { yPercent: 40, opacity: 0, duration: 1, ease: 'expo.out' });
  gsap.from('.hero__her', { yPercent: 14, duration: 1.2, ease: 'expo.out' });

  gsap
    .timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: frame,
        pin: true,
        scrub: 0.6,
        start: 'top top',
        end: () => `+=${innerHeight * (wide ? 2.6 : 1.9)}`,
        invalidateOnRefresh: true,
      },
    })
    .to('.hero__left', { x: () => -innerWidth * 0.3, autoAlpha: 0, duration: 0.8 }, 0)
    .to('.hero__right', { x: () => innerWidth * 0.3, autoAlpha: 0, duration: 0.8 }, 0)
    .to('.hero__name', { scale: 1.5, duration: 1.4 }, 0)
    .to('.hero__name', { autoAlpha: 0, duration: 0.6 }, 0.8)
    .to('.hero__her', { scale: 1.25, y: () => frame.offsetHeight * 1.05, duration: 1.4, ease: 'power1.in' }, 0)
    .set(laptop, { visibility: 'visible' }, 0.7)
    .fromTo(
      laptop,
      { y: () => frame.offsetHeight, rotationX: -34, rotationY: -28 },
      { y: 0, rotationX: -16, rotationY: 0, duration: 1.3, ease: 'power2.out' },
      0.7,
    )
    .fromTo('.laptop__lid', { rotationX: -88 }, { rotationX: 6, duration: 1.1, ease: 'power1.out' }, 1.1)
    .to(laptop, { scale: cover, y: () => laptop.offsetWidth * 0.0475, rotationX: 0, duration: 1.5, ease: 'power2.in' }, 2.4)
    .to('.laptop__lid', { rotationX: 0, duration: 1.2 }, 2.4)
    .to('.laptop__screen', { '--white': 1, duration: 0.7 }, 3.1)
    .to({}, { duration: 0.1 });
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
      y: () => -Math.max(0, Math.min(shot.offsetHeight - frame.clientHeight, frame.clientHeight * 1.3)),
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
