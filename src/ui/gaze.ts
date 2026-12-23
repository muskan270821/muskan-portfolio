/**
 * The hero portrait turns its head towards the visitor's cursor: left, right, up or down, and to the
 * front when the cursor is on her face. Shoulders and laptop stay still, and the eyes always travel
 * with the head.
 *
 * `hero-looks.webp` holds only the part that moves: first the front, then the frames that lead from
 * the front to each side.
 */
const COLUMNS = 7;
const CELL = { x: 300, y: 0, width: 600, height: 640, gap: 4, edge: 6 };
const SIDES = {
  left: { first: 1, frames: 7 },
  right: { first: 8, frames: 11 },
  up: { first: 19, frames: 7 },
  down: { first: 26, frames: 7 },
};
type Side = keyof typeof SIDES;
type Look = { side: Side; turn: number }; // turn: 0 is the front, 1 is all the way

/** Where her face is in the photo, as a share of its width and height. */
const FACE = { x: 0.485, y: 0.29 };
/** Without a mouse she looks around by herself. */
const TOUR: Look[] = [
  { side: 'right', turn: 1 },
  { side: 'right', turn: 0 },
  { side: 'left', turn: 1 },
  { side: 'left', turn: 0 },
  { side: 'up', turn: 1 },
  { side: 'up', turn: 0 },
];

const TOP_SPEED = 4.4; // full turns per second
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export async function startGaze(): Promise<void> {
  const box = document.querySelector<HTMLElement>('.hero__her')!;
  const body = box.querySelector<HTMLImageElement>('img')!;
  const sheet = box.querySelector<HTMLImageElement>('.hero__sheet')!;
  const canvas = box.querySelector('canvas')!;
  const context = canvas.getContext('2d');
  if (!context) return;
  try {
    await Promise.all([body.decode(), sheet.decode()]);
  } catch {
    return; // the still portrait stays in place
  }

  let painted = -1;
  const paint = (frame: number) => {
    if (frame === painted) return;
    painted = frame;
    const { x, y, width, height, gap, edge } = CELL;
    const left = (frame % COLUMNS) * (width + gap);
    const top = Math.floor(frame / COLUMNS) * (height + gap);
    // The outermost pixels are left alone: compression makes them bleed, which would draw a thin line.
    const wide = width - edge * 2;
    const tall = height - edge;
    context.clearRect(x + edge, y, wide, tall);
    context.drawImage(sheet, left + edge, top, wide, tall, x + edge, y, wide, tall);
  };

  const touch = matchMedia('(hover: none)').matches;
  let side: Side = 'right';
  let turn = 0;
  let speed = 0;
  let goal: Look = { side: 'right', turn: 0 };
  let last = performance.now();
  let tourAt = last + 1800;
  let tour = 0;
  let visible = false;
  let request = 0;

  const loop = (time: number) => {
    request = requestAnimationFrame(loop);
    const seconds = Math.min(0.05, (time - last) / 1000);
    last = time;
    if (touch && time > tourAt) {
      goal = TOUR[tour++ % TOUR.length];
      tourAt = time + 2000;
    }
    // From one side to another the head passes the front, in one movement that starts and ends softly.
    const across = side !== goal.side;
    const left = across ? turn + goal.turn : Math.abs(goal.turn - turn);
    if (left < 0.004) {
      turn = goal.turn;
      speed = 0;
    } else {
      speed = Math.min(speed + 22 * seconds, TOP_SPEED, 0.25 + left * 8);
      const step = Math.min(left, speed * seconds);
      if (!across) turn += Math.sign(goal.turn - turn) * step;
      else if (step < turn) turn -= step;
      else {
        turn = step - turn;
        side = goal.side;
      }
    }
    const frame = Math.round(turn * SIDES[side].frames);
    paint(frame ? SIDES[side].first + frame - 1 : 0);
  };

  const look = (event: PointerEvent) => {
    if (!visible || touch) return;
    const photo = canvas.getBoundingClientRect();
    const x = event.clientX - (photo.left + photo.width * FACE.x);
    const y = event.clientY - (photo.top + photo.height * FACE.y);
    const far = Math.hypot(x, y) / photo.width;
    // It takes more to start a turn than to keep one, so the head never dithers.
    if (far < (goal.turn ? 0.09 : 0.12)) {
      goal = { side: goal.side, turn: 0 };
      return;
    }
    const angle = (Math.atan2(y, x) * 180) / Math.PI; // 0 is right, 90 is down
    const within = (to: Side, from: number, until: number) => {
      const extra = goal.turn && goal.side === to ? 7 : 0;
      return angle > from - extra && angle < until + extra;
    };
    const to: Side = within('down', 58, 125) ? 'down' : within('up', -112, -38) ? 'up' : Math.abs(angle) < 90 ? 'right' : 'left';
    // Close by she turns a little less than for something far away.
    goal = { side: to, turn: 0.76 + 0.24 * clamp((far - 0.12) / 0.3, 0, 1) };
  };
  const rest = () => {
    goal = { side: goal.side, turn: 0 };
  };
  addEventListener('pointermove', look, { passive: true });
  document.documentElement.addEventListener('pointerleave', rest);

  context.drawImage(body, 0, 0, canvas.width, canvas.height);
  paint(0);
  box.classList.add('hero__her--live');
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    cancelAnimationFrame(request);
    last = performance.now();
    if (visible) request = requestAnimationFrame(loop);
  }).observe(box);
}
