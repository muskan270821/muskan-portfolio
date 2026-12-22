/**
 * The hero portrait looks towards the visitor's cursor.
 *
 * `hero-looks.webp` holds the head only, in five resting poses plus the frames between them, so
 * she always glides from one look to the next and never rests on an in-between frame.
 */
const COLUMNS = 7;
const CELL = { x: 160, width: 460, height: 390, gap: 4 };

type Pose = 'front' | 'right' | 'far' | 'up' | 'upRight';
const FRAME: Record<Pose, number> = { front: 0, right: 1, far: 2, up: 3, upRight: 4 };
const CLOSED = 5;
/** [from, to, first in-between frame, how many] in sheet order */
const PATHS: [Pose, Pose, number, number][] = [
  ['front', 'right', 6, 11],
  ['right', 'far', 17, 4],
  ['front', 'up', 21, 11],
  ['up', 'upRight', 32, 5],
  ['upRight', 'right', 37, 4],
];
/** Without a mouse she looks around by herself, slowly. */
const TOUR: Pose[] = ['right', 'front', 'up', 'upRight', 'front'];
const BLINK = [41, 42, CLOSED, CLOSED, 42, 41, 0];

/** Every frame on the way from one pose to a neighbouring one, ending on that pose. */
function framesBetween(from: Pose, to: Pose): number[] | undefined {
  for (const [a, b, first, count] of PATHS) {
    const between = Array.from({ length: count }, (_, i) => first + i);
    if (a === from && b === to) return [...between, FRAME[to]];
    if (b === from && a === to) return [...between.reverse(), FRAME[to]];
  }
  return undefined;
}

/** Shortest way through the poses. */
function route(from: Pose, to: Pose): number[] {
  const queue: { pose: Pose; frames: number[] }[] = [{ pose: from, frames: [] }];
  const seen = new Set<Pose>([from]);
  while (queue.length) {
    const { pose, frames } = queue.shift()!;
    if (pose === to) return frames;
    for (const next of Object.keys(FRAME) as Pose[]) {
      const step = seen.has(next) ? undefined : framesBetween(pose, next);
      if (!step) continue;
      seen.add(next);
      queue.push({ pose: next, frames: [...frames, ...step] });
    }
  }
  return [];
}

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

  const paint = (index: number) => {
    const { x, width, height, gap } = CELL;
    context.clearRect(x, 0, width, height);
    context.drawImage(sheet, (index % COLUMNS) * (width + gap), Math.floor(index / COLUMNS) * (height + gap), width, height, x, 0, width, height);
  };

  let pose: Pose = 'front';
  let wanted: Pose = 'front';
  let frames: number[] = [];
  let played = 0;
  let begun = 0;
  let length = 0;
  let shown = 0;
  let blinkAt = performance.now() + 3500;
  let wantedAt = 0;
  let visible = false;
  let request = 0;
  const touch = matchMedia('(hover: none)').matches;
  let tour = 0;
  let tourAt = performance.now() + 2500;

  const play = (list: number[], now: number, milliseconds: number) => {
    frames = list;
    played = 0;
    begun = now;
    length = milliseconds;
  };
  const loop = (now: number) => {
    request = requestAnimationFrame(loop);
    if (frames.length) {
      const t = Math.min(1, (now - begun) / length);
      const eased = t * t * (3 - 2 * t);
      played = Math.min(frames.length - 1, Math.floor(eased * frames.length));
      if (frames[played] !== shown) paint((shown = frames[played]));
      if (t === 1) frames = [];
      return;
    }
    if (touch && now > tourAt) {
      want(TOUR[tour++ % TOUR.length]);
      tourAt = now + 3400;
    }
    // A short pause before turning, so quick mouse movements do not make her twitch.
    if (wanted !== pose && now - wantedAt > 90) {
      const list = route(pose, wanted);
      pose = wanted;
      play(list, now, 180 + list.length * 22);
    } else if (pose === 'front' && now > blinkAt) {
      play(BLINK, now, 230);
      blinkAt = now + 3800 + Math.random() * 2600;
    }
  };

  const want = (next: Pose) => {
    if (next === wanted) return;
    wanted = next;
    wantedAt = performance.now();
  };
  const look = (event: PointerEvent) => {
    if (!visible) return;
    const area = box.getBoundingClientRect();
    const faceX = area.left + area.width * 0.5;
    const faceY = area.top + area.height * 0.37;
    const x = (event.clientX - faceX) / Math.max(1, innerWidth - faceX);
    const up = (faceY - event.clientY) / Math.max(1, faceY);
    // Boundaries move a little in favour of the current look, so she does not flicker on an edge.
    const stay = (...poses: Pose[]) => (poses.includes(wanted) ? 0.05 : 0);
    if (up > 0.42 - stay('up', 'upRight') && x > -0.35) want(x < 0.4 + stay('up') ? 'up' : 'upRight');
    else want(x < 0.2 + stay('front') ? 'front' : x < 0.72 + stay('right') ? 'right' : 'far');
  };
  addEventListener('pointermove', look, { passive: true });
  addEventListener('pointerdown', look, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => want('front'));

  context.drawImage(body, 0, 0, canvas.width, canvas.height);
  paint(0);
  box.classList.add('hero__her--live');
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    cancelAnimationFrame(request);
    if (visible) request = requestAnimationFrame(loop);
  }).observe(box);
}
