import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { badge } from './badge';
import { follow, glide, MOUSE } from './glide';
import { rail } from './timeline';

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
      phone: PHONE, // read through sheet(); listed so everything is rebuilt when it changes
      mouse: MOUSE,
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
      const removeBadge = badge();
      const removeWheel = skills();
      const removeRail = rail(Boolean(conditions.mouse));
      const removeTrail = process(wide);
      journey();
      const removeNumbers = numbers();
      drawings();
      finale();
      headlines();
      const removeGlide = conditions.mouse ? glide() : undefined;
      const removeDot = conditions.mouse ? dot() : undefined;
      const removePointer = conditions.mouse ? pointer() : undefined;

      return () => {
        removeGlide?.();
        removeDot?.();
        removePointer?.();
        removeTrail();
        removeWheel();
        removeGuide();
        removeBadge();
        removeRail();
        removeNumbers();
        document.documentElement.classList.remove('motion');
      };
    },
  );

  document.fonts.ready.then(() => ScrollTrigger.refresh());
}

/** On upright phones the hero text sits on a sheet that hides the lower edge of the photo. */
const PHONE = '(max-width: 480px) and (orientation: portrait)';
const sheet = () => matchMedia(PHONE).matches;

/** Scrolling pulls the letters apart while the circle behind her grows to fill the screen. */
function hero(wide: boolean): void {
  gsap
    .timeline({
      id: 'hero',
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: '.hero__frame',
        pin: true,
        scrub: follow(0.6),
        start: 'top top',
        end: () => `+=${innerHeight * (wide ? 1.3 : 0.85)}`,
        invalidateOnRefresh: true,
      },
    })
    .fromTo('.letters i', { x: 0 }, { x: (i) => (i - 2.5) * innerWidth * 0.11, duration: 1.6, ease: 'power1.in' }, 0)
    .fromTo('.hero__name em', { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.4 }, 0)
    .fromTo('.hero__right', { y: 0, autoAlpha: 1 }, sheet() ? { y: 0, autoAlpha: 1, duration: 0.7 } : { y: () => -innerHeight * 0.18, autoAlpha: 0, duration: 0.7 }, 0)
    .fromTo('.hero__her, .hero__halo', { scale: 1 }, { scale: 1.16, duration: 1.8 }, 0)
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
    .fromTo('.hero__halo', { clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(90% at 50% 50%)', duration: 1.5, clearProps: 'clipPath' }, 0)
    .from('.letters i', { yPercent: 125, stagger: 0.06, duration: 1.2 }, 0.1)
    .from('.hero__her', { yPercent: 105, duration: 1.4 }, 0.25)
    .fromTo('.hero__name em', { x: -40, opacity: 0 }, { x: 0, opacity: 1, visibility: 'inherit', clearProps: 'transform' }, 0.75)
    .from('.hero__role, .hero__bio, .hero .actions', { y: 40, opacity: 0, stagger: 0.1, clearProps: 'all' }, 0.8)
    .from('.header .wrap', { yPercent: -160, clearProps: 'transform' }, 0.6);
  // Someone may scroll while this plays: afterwards the scroll animation has the last word.
  entrance.eventCallback('onComplete', () => {
    const scroll = gsap.getById('hero') as gsap.core.Timeline | undefined;
    const time = scroll?.time() ?? 0;
    if (time) scroll!.time(0, true).time(time, true);
  });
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
    .timeline({ scrollTrigger: { trigger: '.pitch', start: () => (sheet() ? 'top 90%' : 'top 55%'), end: () => `+=${innerHeight * (sheet() ? 0.62 : 1.25)}`, scrub: follow(0.5), invalidateOnRefresh: true } })
    .from(words, {
      yPercent: (i) => 160 + (i % 3) * 90,
      rotation: (i) => (i % 2 ? 14 : -11),
      opacity: 0,
      stagger: 0.12,
      duration: 0.6,
      ease: 'power3.out',
    });
  if (!sheet()) ScrollTrigger.create({ trigger: '.pitch', pin: true, start: 'top top', end: () => `+=${innerHeight * 0.85}`, invalidateOnRefresh: true });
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
        scrollTrigger: { trigger: ribbon, start: 'top bottom', end: 'bottom top', scrub: follow(0.6), invalidateOnRefresh: true },
      },
    );
  });
}

/**
 * One portrait for two sections. She starts as the photo on the ID card in About, leaves it and
 * glides down into the middle of the wheel of services: the shape behind her rounds off and the
 * services pop out from behind her. She lives in the wheel, which holds still while scrolling.
 */
function guide(): () => void {
  const her = one('.guide');
  const wheel = one('.wheel');
  const slot = one('.badge .photo');
  const hang = one('.badge__hang');
  const card = one('.badge__card');
  const ease = gsap.parseEase('sine.inOut');
  const trip = { done: 0 };
  let last = -1;

  /** Follows the swinging card at first, then lets go of it. */
  const place = () => {
    const { done } = trip;
    const away = done > 0 && done < 1;
    if (done === last && !away) return;
    last = done;
    slot.classList.toggle('photo--left', done > 0);
    her.style.visibility = done > 0 ? 'visible' : 'hidden';
    if (!away) {
      her.style.transform = '';
      return;
    }
    const from = slot.getBoundingClientRect();
    const to = wheel.getBoundingClientRect();
    const rest = 1 - ease(done);
    const turn = (parseFloat(hang.style.rotate) || 0) + (parseFloat(card.style.rotate) || 0);
    const x = from.left + from.width / 2 - (to.left + her.offsetLeft + her.offsetWidth / 2);
    const y = from.top + from.height / 2 - (to.top + her.offsetTop + her.offsetHeight / 2);
    const scale = 1 + (slot.offsetWidth / her.offsetWidth - 1) * rest;
    her.style.transform = `translate(${x * rest}px, ${y * rest}px) rotate(${turn * rest}rad) scale(${scale})`;
  };

  const wide = () => innerWidth > innerHeight && innerWidth >= 768;
  gsap
    .timeline({
      defaults: { ease: 'none', duration: 1 },
      scrollTrigger: {
        trigger: '#services',
        start: () => (wide() ? 'top 80%' : 'top 62%'),
        end: 'top top',
        scrub: follow(0.3),
        invalidateOnRefresh: true,
      },
    })
    .fromTo(trip, { done: 0 }, { done: 1 }, 0)
    .fromTo(her, { '--round': 0 }, { '--round': 1, duration: 0.6, ease: 'sine.inOut' }, 0.3)
    // On phones the text above is long, so the wheel is already open when it comes into view.
    .fromTo(wheel, { '--open': 0 }, { '--open': 1, duration: 0.35, ease: 'back.out(1.6)' }, wide() ? 0.65 : 0);
  gsap.ticker.add(place);
  return () => {
    gsap.ticker.remove(place);
    slot.classList.remove('photo--left');
    her.removeAttribute('style');
  };
}

/** The question mark swings past, and the answers rise one by one. */
function finale(): void {
  gsap.fromTo(
    '.faq__mark',
    { rotation: -28, yPercent: 20 },
    { rotation: 24, yPercent: -12, ease: 'none', scrollTrigger: { trigger: '.faq', start: 'top bottom', end: 'bottom top', scrub: follow(0.6) } },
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

/** Scrolling turns the wheel. The service that reaches the front grows and shows its details. */
function skills(): () => void {
  const view = one('.skills__view');
  const wheel = one('.wheel');
  const panels = all('.skill');
  const items = all('.wheel__item');
  const last = panels.length - 1;

  let shown = -1;
  const nears: string[] = [];
  const at = { service: 0 };
  const turn = () => {
    // Each service rests at the front for a while, then the wheel moves on to the next one.
    const step = Math.min(last, Math.floor(at.service));
    const t = Math.max(0, Math.min(1, (at.service - step - 0.42) / 0.58));
    const now = step === last ? last : step + t * t * (3 - 2 * t);
    wheel.style.setProperty('--turn', now.toFixed(4));
    items.forEach((item, i) => {
      const away = Math.abs(i - now) % items.length;
      const near = Math.max(0, 1 - Math.min(away, items.length - away)).toFixed(3);
      if (near === nears[i]) return;
      nears[i] = near;
      item.style.setProperty('--near', near);
    });
    const front = Math.round(now);
    if (front === shown) return;
    shown = front;
    items.forEach((item, i) => item.classList.toggle('on', i === front));
    panels.forEach((panel, i) => {
      panel.classList.toggle('skill--on', i === front);
      panel.classList.toggle('skill--past', i < front);
    });
    view.dataset.tint = String(front % 4);
  };
  turn();
  const scroll = gsap.timeline({
    defaults: { ease: 'none', duration: 1 },
    scrollTrigger: {
      trigger: view,
      pin: true,
      scrub: follow(0.4),
      start: 'top top',
      end: () => `+=${innerHeight * 4.6}`,
      invalidateOnRefresh: true,
    },
  });
  scroll.fromTo(at, { service: 0 }, { service: last + 0.6, onUpdate: turn }, 0).fromTo('.skills__bar', { scaleX: 0 }, { scaleX: 1 }, 0);

  // Pointing devices can also pick a service straight from the wheel.
  const stop = new AbortController();
  items.forEach((item, i) => {
    item.addEventListener(
      'click',
      () => {
        const { start, end } = scroll.scrollTrigger!;
        scrollTo({ top: start + ((end - start) * (i + 0.25)) / (last + 0.6), behavior: 'smooth' });
      },
      { signal: stop.signal },
    );
  });
  return () => {
    stop.abort();
    wheel.removeAttribute('style');
    items.forEach((item, i) => {
      item.style.removeProperty('--near');
      item.classList.toggle('on', i === 0);
    });
    panels.forEach((panel) => panel.classList.remove('skill--on', 'skill--past'));
    delete view.dataset.tint;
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
    { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: trail, start: 'top 70%', end: 'bottom 95%', scrub: follow(0.5) } },
  );
  steps.forEach((step, i) => {
    const side = i % 2 ? -1 : 1;
    const scrub = { trigger: step, start: 'top 92%', end: 'center 58%', scrub: follow(0.5) };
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
      { '--fill': '100%', ease: 'none', scrollTrigger: { trigger: stop, start: 'top 85%', end: 'center 55%', scrub: follow(0.3) } },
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
function numbers(): () => void {
  const written = all('.numbers dd').map((el) => ({ el, text: el.textContent }));
  all('.numbers dl > div').forEach((row, i) => {
    const el = one('dd', row);
    const target = Number.parseInt(el.textContent ?? '0', 10);
    const count = { value: 0 };
    gsap.from(row, {
      x: () => (i % 2 ? 1 : -1) * innerWidth * 0.55,
      ease: 'power2.out',
      scrollTrigger: { trigger: row, start: 'top bottom', end: 'top 45%', scrub: follow(0.5), invalidateOnRefresh: true },
    });
    gsap.to(count, {
      value: target,
      duration: 1.6,
      ease: 'expo.out',
      onUpdate: () => {
        el.textContent = `${Math.round(count.value)}+`;
      },
      scrollTrigger: { trigger: row, start: 'top 95%' },
    });
  });
  // Put the real figures back, so a restart after turning the screen doesn't count up to a half-way value.
  return () => written.forEach(({ el, text }) => (el.textContent = text));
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
