/**
 * The hero portrait turns its head towards the visitor's cursor: left, front or right. The body and
 * the laptop stay still, and the eyes always travel with the head.
 *
 * `hero-looks.webp` holds the frames in order, from furthest left to furthest right.
 */
const COLUMNS = 8;
const CELL = { width: 720, height: 625, gap: 4 };
/** Frames where the head may rest. The ones in between are only passed through. */
export const LEFT = { near: 4, far: 0 };
export const FRONT = 20;
export const RIGHT = { near: 29, far: 31 };
/** Without a mouse she looks around by herself. */
const TOUR = [RIGHT.far, FRONT, LEFT.far, FRONT];

const FOLLOW_PER_SECOND = 16;
const TURN_TIME = 420;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Gets a canvas ready to show any frame of the head turning; null if the pictures cannot load. */
export async function portrait(canvas: HTMLCanvasElement): Promise<((frame: number) => void) | null> {
  const body = document.querySelector<HTMLImageElement>('.hero__her img')!;
  const sheet = document.querySelector<HTMLImageElement>('.hero__sheet')!;
  const context = canvas.getContext('2d');
  if (!context) return null;
  try {
    await Promise.all([body.decode(), sheet.decode()]);
  } catch {
    return null; // the still portrait stays in place
  }
  context.drawImage(body, 0, 0, canvas.width, canvas.height);
  let painted = -1;
  return (frame) => {
    if (frame === painted) return;
    painted = frame;
    const { width, height, gap } = CELL;
    const column = frame % COLUMNS;
    const row = Math.floor(frame / COLUMNS);
    context.clearRect(0, 0, width, height);
    context.drawImage(sheet, column * (width + gap), row * (height + gap), width, height, 0, 0, width, height);
  };
}

export async function startGaze(): Promise<void> {
  const box = document.querySelector<HTMLElement>('.hero__her')!;
  const paint = await portrait(box.querySelector('canvas')!);
  if (!paint) return;

  const touch = matchMedia('(hover: none)').matches;
  let now = FRONT;
  let goal = FRONT; // the frame she wants to be on
  let side = 0; // -1 left, 0 front, 1 right
  let wanted = 0;
  let wantedAt = 0;
  let aim = 0; // how far right of her face the cursor is, as a share of the window
  let last = performance.now();
  let tourAt = last + 1800;
  let tour = 0;
  let turning: { from: number; to: number; at: number; time: number } | null = null;
  let visible = false;
  let request = 0;

  const settle = () => {
    let spot = FRONT;
    if (side < 0) spot = LEFT.near + clamp((-aim - 0.08) / 0.12, 0, 1) * (LEFT.far - LEFT.near);
    if (side > 0) spot = RIGHT.near + clamp((aim - 0.2) / 0.3, 0, 1) * (RIGHT.far - RIGHT.near);
    // A small dead zone, so the head holds still when the hand only trembles.
    if (side === 0 || Math.abs(spot - goal) > 0.6) goal = Math.round(spot);
  };
  const turn = (time: number) => {
    turning = { from: now, to: goal, at: time, time: TURN_TIME * (Math.abs(goal - now) > FRONT + 4 ? 1.4 : 1) };
  };

  const loop = (time: number) => {
    request = requestAnimationFrame(loop);
    const seconds = Math.min(0.05, (time - last) / 1000);
    last = time;
    if (touch && time > tourAt) {
      goal = TOUR[tour++ % TOUR.length];
      tourAt = time + 2000;
      turn(time);
    }
    if (!touch && !turning && wanted !== side && time - wantedAt > 70) {
      side = wanted;
      settle();
      turn(time);
    }
    if (turning) {
      // One smooth pass that always finishes, so she never rests half-way.
      const t = Math.min(1, (time - turning.at) / turning.time);
      now = turning.from + (turning.to - turning.from) * (t * t * (3 - 2 * t));
      if (t === 1) turning = null;
    } else if (now !== goal) {
      const step = FOLLOW_PER_SECOND * seconds;
      now = Math.abs(goal - now) <= step ? goal : now + Math.sign(goal - now) * step;
    }
    paint(Math.round(now));
  };

  const look = (event: PointerEvent) => {
    if (!visible || touch) return;
    const area = box.getBoundingClientRect();
    aim = (event.clientX - (area.left + area.width / 2)) / innerWidth;
    // It takes more to start a turn than to keep one, so the head never dithers.
    const next = aim > (wanted > 0 ? 0.07 : 0.11) ? 1 : aim < (wanted < 0 ? -0.035 : -0.06) ? -1 : 0;
    if (next !== wanted) {
      wanted = next;
      wantedAt = performance.now();
    }
    if (side) settle();
  };
  const rest = () => {
    wanted = 0;
    wantedAt = performance.now();
  };
  addEventListener('pointermove', look, { passive: true });
  document.documentElement.addEventListener('pointerleave', rest);

  paint(FRONT);
  box.classList.add('hero__her--live');
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    cancelAnimationFrame(request);
    last = performance.now();
    if (visible) request = requestAnimationFrame(loop);
  }).observe(box);
}
