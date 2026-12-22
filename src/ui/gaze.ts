/**
 * The hero portrait keeps its eyes on the visitor's cursor.
 *
 * `hero-looks.webp` holds the head in five looks plus the frames between them. Joined up they make
 * a loop (front, eyes right, head right, up-right, up, front) with a branch to far right. The eyes
 * always leave first and the head follows, the way people really look at things. The cursor picks
 * a spot on that map and the head eases towards it, so it can change direction at any moment.
 */
const COLUMNS = 8;
const CELL = { x: 204, width: 584, height: 496, gap: 4 };

const run = (from: number, to: number) =>
  Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => from + Math.sign(to - from) * i);
const LOOP = [0, ...run(7, 9), 1, ...run(10, 20), 2, ...run(25, 28), 4, ...run(29, 33), 5, ...run(34, 44)];
const BRANCH = [2, ...run(21, 24), 3];
/** Where the photographed looks sit on LOOP. */
const EYES = 4;
const RIGHT = 16;
const UP_RIGHT = 21;
const UP = 27;
const POSES = [0, EYES, RIGHT, UP_RIGHT, UP];
const BLINK = [45, 46, 6, 6, 46, 45, 0];

/** `loop` is a position on LOOP; `branch` is only above zero while `loop` is at RIGHT. */
type Spot = { loop: number; branch: number };
type Stretch = { from: [number, number]; to: [number, number]; spot: (t: number) => Spot };

/** Where each stretch sits around her face: x to the right, y upwards, both about 0 to 1. */
const between = (from: number, to: number) => (t: number) => ({ loop: from + (to - from) * t, branch: 0 });
const MAP: Stretch[] = [
  { from: [0, 0], to: [0.24, 0], spot: between(0, EYES) },
  { from: [0.24, 0], to: [0.62, 0], spot: between(EYES, RIGHT) },
  { from: [0.62, 0], to: [1, 0], spot: (t) => ({ loop: RIGHT, branch: 5 * t }) },
  { from: [0.62, 0], to: [0.74, 0.75], spot: between(RIGHT, UP_RIGHT) },
  { from: [0.74, 0.75], to: [0.1, 0.85], spot: between(UP_RIGHT, UP) },
  { from: [0.1, 0.85], to: [0, 0], spot: between(UP, LOOP.length) },
];
/** Without a mouse she looks around by herself. */
const TOUR: Spot[] = [EYES, RIGHT, 0, UP, UP_RIGHT, 0].map((loop) => ({ loop, branch: 0 }));

const smooth = (t: number) => t * t * (3 - 2 * t);
const wrap = (loop: number) => ((loop % LOOP.length) + LOOP.length) % LOOP.length;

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

  const draw = (index: number, alpha: number) => {
    const { x, width, height, gap } = CELL;
    context.globalAlpha = alpha;
    context.drawImage(sheet, (index % COLUMNS) * (width + gap), Math.floor(index / COLUMNS) * (height + gap), width, height, x, 0, width, height);
  };
  let painted = -1;
  /** Neighbouring frames are a pixel or two apart, so mixing them reads as movement. */
  const paint = (frames: number[], at: number) => {
    const index = Math.floor(at);
    const next = frames[(index + 1) % frames.length];
    const key = frames[index] * 1e4 + next * 100 + (at - index);
    if (key === painted) return;
    painted = key;
    context.clearRect(CELL.x, 0, CELL.width, CELL.height);
    draw(frames[index], 1);
    if (at > index) draw(next, at - index);
  };

  const now: Spot = { loop: 0, branch: 0 };
  let goal: Spot = { loop: 0, branch: 0 };
  let stretch = MAP[0];
  let speed = 0;
  let last = performance.now();
  let movedAt = last;
  let blinkAt = last + 3500;
  let blinking = 0;
  let visible = false;
  let request = 0;
  const touch = matchMedia('(hover: none)').matches;
  let tour = 0;
  let tourAt = last + 2500;

  /** Shortest signed way round the loop. */
  const way = (from: number, to: number) => {
    const ahead = wrap(to - from);
    return ahead > LOOP.length / 2 ? ahead - LOOP.length : ahead;
  };
  const travel = (step: number) => {
    const turn = way(now.loop, goal.loop);
    if (now.branch > 0 && Math.abs(turn) > 1e-3) {
      now.branch = Math.max(0, now.branch - step);
    } else if (Math.abs(turn) > 1e-3) {
      now.loop = Math.abs(turn) <= step ? goal.loop : wrap(now.loop + Math.sign(turn) * step);
    } else {
      now.loop = goal.loop;
      const left = goal.branch - now.branch;
      now.branch = Math.abs(left) <= step ? goal.branch : now.branch + Math.sign(left) * step;
    }
  };
  const left = () => {
    const turn = Math.abs(way(now.loop, goal.loop));
    return turn > 1e-3 ? turn + now.branch + goal.branch : Math.abs(goal.branch - now.branch);
  };

  const loop = (time: number) => {
    request = requestAnimationFrame(loop);
    const seconds = Math.min(0.05, (time - last) / 1000);
    last = time;
    if (blinking) {
      const index = Math.floor((time - blinking) / 34);
      if (index < BLINK.length) return paint([BLINK[index]], 0);
      blinking = 0;
    }
    if (touch && time > tourAt) {
      goal = TOUR[tour++ % TOUR.length];
      tourAt = time + 3400;
    }
    // Once the cursor rests, settle on one of the photographed looks, never between two.
    if (time - movedAt > 160) {
      const pose = POSES.reduce((a, b) => (Math.abs(way(goal.loop, b)) < Math.abs(way(goal.loop, a)) ? b : a));
      goal = { loop: pose, branch: goal.branch > 2.5 ? 5 : 0 };
    }
    const distance = left();
    if (distance > 0) {
      speed += (Math.min(56, distance * 7 + 2) - speed) * Math.min(1, seconds * 9);
      travel(speed * seconds);
      if (now.branch > 0) paint(BRANCH, now.branch);
      else paint(LOOP, now.loop);
      return;
    }
    speed = 0;
    if (now.loop === 0 && time > blinkAt) {
      blinking = time;
      blinkAt = time + 3800 + Math.random() * 2600;
    }
  };

  const nearest = ({ from, to }: Stretch, x: number, y: number) => {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const t = Math.min(1, Math.max(0, ((x - from[0]) * dx + (y - from[1]) * dy) / (dx * dx + dy * dy)));
    return { t, away: Math.hypot(x - from[0] - dx * t, y - from[1] - dy * t) };
  };
  const look = (event: PointerEvent) => {
    if (!visible) return;
    const area = box.getBoundingClientRect();
    const faceX = area.left + area.width * 0.5;
    const faceY = area.top + area.height * 0.37;
    const x = Math.max(0, (event.clientX - faceX) / Math.max(1, innerWidth - faceX));
    const y = Math.max(0, (faceY - event.clientY) / Math.max(1, faceY));
    // Stay on the current stretch unless another is clearly closer, so she never dithers.
    let best = nearest(stretch, x, y);
    for (const other of MAP) {
      const found = nearest(other, x, y);
      if (found.away < best.away - 0.06) {
        best = found;
        stretch = other;
      }
    }
    const spot = stretch.spot(smooth(smooth(best.t)));
    goal = { loop: wrap(spot.loop), branch: spot.branch };
    movedAt = performance.now();
  };
  const rest = () => {
    goal = { loop: 0, branch: 0 };
    stretch = MAP[0];
  };
  addEventListener('pointermove', look, { passive: true });
  addEventListener('pointerdown', look, { passive: true });
  document.documentElement.addEventListener('pointerleave', rest);

  context.drawImage(body, 0, 0, canvas.width, canvas.height);
  paint(LOOP, 0);
  box.classList.add('hero__her--live');
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    cancelAnimationFrame(request);
    last = performance.now();
    if (visible) request = requestAnimationFrame(loop);
  }).observe(box);
}
