import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { FRONT, LEFT, RIGHT, portrait } from './gaze';
import { rail } from './timeline';

const all = (selector: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<HTMLElement>(selector));
const one = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) =>
  root.querySelector<T>(selector)!;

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
      const removeGuide = guide();
      const removeChat = skills();
      const removeRail = rail(Boolean(conditions.mouse));
      const removeTrail = process(wide);
      journey();
      numbers();
      drawings();
      finale();
      headlines();
      const removeDot = conditions.mouse ? dot() : undefined;
      const removePointer = conditions.mouse ? pointer() : undefined;

      return () => {
        removeDot?.();
        removePointer?.();
        removeTrail();
        removeChat();
        removeGuide();
        removeRail();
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
    .to('.hero__her, .hero__halo', { scale: 1.16, duration: 1.8 }, 0)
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
  const letters = all('.letters i').map((el) => ({ el, lift: gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' }) }));
  const stop = new AbortController();
  const on = (el: HTMLElement, type: string, fn: (event: PointerEvent) => void) =>
    el.addEventListener(type, fn as EventListener, { signal: stop.signal, passive: true });

  on(one('.hero__frame'), 'pointermove', (event) => {
    const boxes = letters.map(({ el }) => el.getBoundingClientRect());
    letters.forEach(({ lift }, i) => {
      const box = boxes[i];
      const far = Math.abs(event.clientX - (box.left + box.width / 2)) / (innerWidth * 0.16);
      const inName = event.clientY < box.bottom + 60;
      lift(inName ? -18 * Math.max(0, 1 - far) : 0);
    });
  });
  on(one('.hero__frame'), 'pointerleave', () => {
    letters.forEach(({ lift }) => lift(0));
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

/**
 * One portrait for two sections. She starts beside the About text, looking at it, then slides down
 * into the services and turns her head to face the chat there. She lives in the services, which hold
 * still while scrolling, and is shifted up to About until then.
 */
function guide(): () => void {
  const her = one('.guide');
  const canvas = one<HTMLCanvasElement>('canvas', her);
  const place = one('.photo__clip', one('.photo'));
  const services = one('#services');
  const look = { start: FRONT, turned: 0 };
  let paint: ((frame: number) => void) | null = null;
  let stopped = false;
  const draw = () => paint?.(Math.round(look.start + (LEFT.far - look.start) * look.turned));

  const near = new IntersectionObserver(
    async ([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      paint = await portrait(canvas);
      if (!paint || stopped) return;
      draw();
      her.classList.add('guide--live');
    },
    { rootMargin: '100% 0px' },
  );
  near.observe(place);

  const enter = { trigger: '.photo', start: 'top 75%' };
  gsap.from('.guide .photo__arch', { clipPath: 'inset(100% 0 0 0 round 999px 999px 28px 28px)', duration: 1.1, ease: 'expo.inOut', scrollTrigger: enter });
  gsap.from('.guide .photo__clip', { opacity: 0, duration: 0.3, delay: 0.45, scrollTrigger: enter });
  gsap.from('.guide__her', { yPercent: 100, duration: 1.3, delay: 0.45, ease: 'expo.out', scrollTrigger: enter });
  gsap.from('.photo__badge', { scale: 0, rotation: -90, duration: 0.8, delay: 0.7, ease: 'expo.out', scrollTrigger: enter });
  gsap.to(look, { start: RIGHT.far, duration: 0.7, delay: 1.5, ease: 'sine.inOut', onUpdate: draw, scrollTrigger: enter });

  const shift = () => {
    const from = place.getBoundingClientRect();
    const to = services.getBoundingClientRect();
    return {
      x: from.left - to.left - her.offsetLeft,
      y: from.top - to.top - her.offsetTop,
      scale: from.width / her.offsetWidth,
    };
  };
  const wide = () => innerWidth > innerHeight && innerWidth >= 768;
  gsap
    .timeline({
      defaults: { ease: 'none', duration: 1 },
      scrollTrigger: {
        trigger: services,
        start: () => (wide() ? 'top 88%' : 'top 62%'),
        end: 'top top',
        scrub: 0.3,
        invalidateOnRefresh: true,
      },
    })
    .fromTo(her, { y: () => shift().y }, { y: 0, ease: 'sine.inOut' }, 0)
    .fromTo(her, { x: () => shift().x, scale: () => shift().scale }, { x: 0, scale: 1, duration: 0.7, ease: 'sine.inOut' }, 0.3)
    .to(look, { turned: 1, duration: 0.5, ease: 'sine.inOut', onUpdate: draw }, 0.4)
    .to('.photo__badge, .photo__note', { autoAlpha: 0, duration: 0.15 }, 0);
  return () => {
    stopped = true;
    near.disconnect();
    her.classList.remove('guide--live');
  };
}

/** She leans in from the corner of the footer, and the question mark swings past. */
function finale(): void {
  gsap.from('.contact__her', {
    xPercent: 45,
    yPercent: 60,
    rotation: 14,
    duration: 1.3,
    ease: 'back.out(1.3)',
    scrollTrigger: { trigger: '.contact', start: 'top 78%' },
  });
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

/** Scrolling plays a chat: a client asks, three dots type, and the service comes back as the reply. */
function skills(): () => void {
  const view = one('.skills__view');
  const track = one('.skills__track');
  const panels = all('.skill');
  const chat = document.createElement('div');
  chat.className = 'chat';
  track.before(chat);
  chat.append(track);
  const dots = panels.map((panel) => {
    const typing = document.createElement('div');
    typing.className = 'typing';
    typing.setAttribute('aria-hidden', 'true');
    typing.innerHTML = '<i></i><i></i><i></i>';
    panel.append(typing);
    return typing;
  });

  let shown = -1;
  /** Every service takes two steps: the question, then the answer. */
  const show = (step: number) => {
    const active = step >> 1;
    const answered = step % 2 === 1;
    panels.forEach((panel, i) => {
      panel.classList.toggle('skill--past', i < active);
      panel.classList.toggle('skill--asked', i <= active);
      panel.classList.toggle('skill--answered', i < active || (i === active && answered));
    });
    const panel = panels[active];
    const ask = one('.skill__ask', panel);
    const askEnd = ask.offsetTop + ask.offsetHeight;
    dots[active].style.top = `${askEnd + 12}px`;
    const end = panel.offsetTop + (answered ? panel.offsetHeight : askEnd + 12 + dots[active].offsetHeight);
    const room = chat.clientHeight - Math.max(20, Math.min(56, innerHeight * 0.05));
    // Short exchanges sit a little higher than the bottom edge on tall screens.
    track.style.transform = `translateY(${Math.round(room - end)}px)`;
    view.dataset.tint = String(active % 4);
    if (step !== shown && shown >= 0) {
      gsap.fromTo('.guide__her', { rotation: answered ? 1.6 : -1.2 }, { rotation: 0, duration: 1, ease: 'elastic.out(1, 0.45)', transformOrigin: '50% 100%' });
    }
    shown = step;
  };
  const stepAt = (progress: number) => {
    const at = Math.min(panels.length - 0.001, progress * panels.length);
    return Math.floor(at) * 2 + (at % 1 > 0.3 ? 1 : 0);
  };
  show(0);
  gsap.fromTo('.skills__bar', { scaleX: 0 }, {
    scaleX: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: view,
      pin: true,
      scrub: 0.4,
      start: 'top top',
      end: () => `+=${innerHeight * 6}`,
      invalidateOnRefresh: true,
      onUpdate: ({ progress }) => {
        const step = stepAt(progress);
        if (step !== shown) show(step);
      },
      onRefresh: ({ progress }) => show(stepAt(progress)),
    },
  });
  return () => {
    chat.replaceWith(track);
    dots.forEach((typing) => typing.remove());
    track.removeAttribute('style');
    delete view.dataset.tint;
    panels.forEach((panel) => panel.classList.remove('skill--past', 'skill--asked', 'skill--answered'));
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
  // The page can slide out from under a still mouse.
  const scroll = () => disc.classList.remove('dot--on');
  addEventListener('pointermove', move, { passive: true });
  addEventListener('scroll', scroll, { passive: true });
  return () => {
    removeEventListener('pointermove', move);
    removeEventListener('scroll', scroll);
  };
}
