import gsap from 'gsap';

/** Width of the letters in the variable font: at rest, squeezed and stretched. */
const REST = 80;
const NARROW = 62;
const WIDE = 125;
/** How much taller the letter under the cursor gets. */
const TALLER = 0.13;
/** Without a cursor near, a wave runs through the name now and then. */
const WAVE = { every: 6500, first: 1900, seconds: 1.9 };

const all = (selector: string) => Array.from(document.querySelectorAll<HTMLElement>(selector));
const one = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const smooth = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

/** A value on a spring: it arrives with a little bounce. */
class Spring {
  now: number;
  goal: number;
  private speed = 0;
  constructor(value: number, private force: number, private drag: number) {
    this.now = this.goal = value;
  }
  step(dt: number): void {
    this.speed += ((this.goal - this.now) * this.force - this.speed * this.drag) * dt;
    this.now += this.speed * dt;
  }
  resting(close: number): boolean {
    return Math.abs(this.goal - this.now) < close && Math.abs(this.speed) < close * 10;
  }
}

/**
 * The big name is elastic: letters near the cursor stretch and grow, the others make room, so the
 * name as a whole keeps its width. Portrait, circle and name also shift by different amounts, which
 * gives the hero some depth. Returns the function that puts everything back.
 */
export function elasticName(mouse: boolean): () => void {
  const frame = one('.hero__frame');
  const name = one('.hero__name');
  const hello = one('.hero__name em');
  const letters = all('.letters i').map((el) => ({
    el,
    width: new Spring(REST, 190, 15),
    grow: new Spring(0, 190, 15),
    sizes: [0, 0, 0], // in pixels when squeezed, at rest and stretched
    middle: 0,
  }));
  const depth = { x: new Spring(0, 60, 14), y: new Spring(0, 60, 14) };
  const photo = one('.hero__her img');
  const disc = all('.hero__her, .hero__halo');

  const measure = () => {
    const before = letters.map(({ el }) => el.style.fontStretch);
    [NARROW, REST, WIDE].forEach((width, k) => {
      letters.forEach(({ el }) => (el.style.fontStretch = `${width}%`));
      letters.forEach((letter) => (letter.sizes[k] = letter.el.offsetWidth));
    });
    letters.forEach(({ el }, i) => (el.style.fontStretch = before[i]));
    let left = -letters.reduce((sum, { sizes }) => sum + sizes[1], 0) / 2;
    letters.forEach((letter) => {
      letter.middle = left + letter.sizes[1] / 2;
      left += letter.sizes[1];
    });
  };
  const size = (sizes: number[], width: number) =>
    width < REST
      ? sizes[0] + ((width - NARROW) / (REST - NARROW)) * (sizes[1] - sizes[0])
      : sizes[1] + ((width - REST) / (WIDE - REST)) * (sizes[2] - sizes[1]);

  /** Stretches the name around a point; x counts from its middle, power goes from 0 to 1. */
  const pull = (x: number, power: number) => {
    const pitch = letters.reduce((sum, { sizes }) => sum + sizes[1], 0) / letters.length;
    const near = letters.map(({ middle }) => Math.exp(-(((x - middle) / (pitch * 0.85)) ** 2)) * power);
    const widths = (less: number) =>
      near.map((n) => Math.max(NARROW, Math.min(WIDE, REST + (WIDE - REST) * n - less * (1 - n))));
    const total = letters.reduce((sum, { sizes }) => sum + sizes[1], 0);
    let low = 0;
    let high = REST;
    for (let i = 0; i < 12; i++) {
      const less = (low + high) / 2;
      const sum = widths(less).reduce((all, width, k) => all + size(letters[k].sizes, width), 0);
      if (sum > total) low = less;
      else high = less;
    }
    widths(high).forEach((width, i) => {
      letters[i].width.goal = power ? width : REST;
      letters[i].grow.goal = near[i];
    });
  };

  let visible = false;
  let running = false;
  let wave = -1; // seconds since it started
  let held = false; // a cursor or finger is on the hero
  let touched = 0;

  const paint = () => {
    letters.forEach(({ el, width, grow }) => {
      el.style.fontStretch = `${Math.max(NARROW, Math.min(WIDE, width.now)).toFixed(1)}%`;
      gsap.set(el, { scaleY: 1 + TALLER * grow.now });
      el.style.color = `color-mix(in oklab, var(--red) ${Math.max(0, Math.min(1, grow.now)) * 100}%, currentcolor)`;
    });
    // The greeting stands on the first letters and rides along.
    const lift = Math.max(0, letters[0].grow.now, letters[1].grow.now * 0.6) * TALLER * 0.7;
    hello.style.marginTop = `${-lift / 0.24}em`;
    if (mouse) {
      const x = depth.x.now;
      const y = depth.y.now;
      gsap.set(photo, { x: x * 16, y: y * 7 });
      gsap.set(disc, { x: x * -9, y: y * -5 });
      gsap.set(name, { x: x * -20, y: y * -7 });
    }
  };
  const tick = (_time: number, delta: number) => {
    const dt = Math.min(0.05, delta / 1000);
    if (wave >= 0) {
      wave += dt;
      const t = wave / WAVE.seconds;
      const half = -letters[0].middle * 1.9;
      pull(-half + 2 * half * t, t < 1 ? 0.8 * smooth(Math.min(t, 1 - t) * 5) : 0);
      if (t >= 1) wave = -1;
    }
    const springs = [...letters.flatMap(({ width, grow }) => [width, grow]), depth.x, depth.y];
    for (let i = 0; i < 4; i++) springs.forEach((spring) => spring.step(dt / 4));
    const done = wave < 0 && letters.every((l) => l.width.resting(0.05) && l.grow.resting(0.002)) && depth.x.resting(0.002) && depth.y.resting(0.002);
    if (done) springs.forEach((spring) => (spring.now = spring.goal));
    paint();
    if (done || !visible) stop();
  };
  const start = () => {
    if (running || !visible) return;
    running = true;
    gsap.ticker.add(tick);
  };
  const stop = () => {
    running = false;
    gsap.ticker.remove(tick);
  };
  const release = () => {
    held = false;
    touched = performance.now();
    if (wave < 0) pull(0, 0);
    depth.x.goal = depth.y.goal = 0;
    start();
  };

  const listeners = new AbortController();
  const options = { signal: listeners.signal, passive: true };
  const move = (event: PointerEvent) => {
    if (!mouse && event.type === 'pointermove' && !held) return;
    held = true;
    wave = -1;
    touched = performance.now();
    const box = frame.getBoundingClientRect();
    const top = name.offsetTop;
    const away = Math.max(top - event.clientY, event.clientY - top - name.offsetHeight, 0) / (box.height * 0.45);
    // Scrolling pulls the letters apart, so they let go of the cursor.
    const still = 1 - smooth((scrollY / innerHeight) * 4);
    // Beside the name, the first or last letter answers.
    const edge = letters[letters.length - 1].middle;
    const x = Math.max(letters[0].middle, Math.min(edge, event.clientX - box.left - box.width / 2));
    pull(x, (0.4 + 0.6 * (1 - smooth(away))) * still);
    depth.x.goal = ((event.clientX - box.left) / box.width - 0.5) * 2;
    depth.y.goal = ((event.clientY - box.top) / box.height - 0.5) * 2;
    start();
  };
  frame.addEventListener('pointermove', move, options);
  frame.addEventListener('pointerdown', move, options);
  for (const type of mouse ? ['pointerleave'] : ['pointerup', 'pointercancel', 'pointerleave']) {
    frame.addEventListener(type, release, options);
  }
  addEventListener('scroll', () => held && scrollY > innerHeight * 0.1 && release(), options);
  addEventListener('resize', measure, options);

  const ripple = () => {
    if (!visible || held || document.hidden || scrollY > 10 || performance.now() - touched < 2500) return;
    if (document.documentElement.classList.contains('loading')) return;
    wave = 0;
    start();
  };
  const timers = [window.setTimeout(ripple, WAVE.first + 2400), window.setInterval(ripple, WAVE.every)];

  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  });
  watcher.observe(frame);
  measure();
  void document.fonts.ready.then(measure);

  return () => {
    stop();
    listeners.abort();
    watcher.disconnect();
    timers.forEach(clearTimeout);
    letters.forEach(({ el }) => {
      el.style.fontStretch = el.style.color = '';
      gsap.set(el, { scaleY: 1 });
    });
    hello.style.marginTop = '';
    gsap.set([photo, name, ...disc], { x: 0, y: 0 });
  };
}
