/**
 * The hero portrait turns its face towards the visitor's cursor.
 *
 * `hero-looks.webp` holds the face from facing front to turned right. The eyes never move on their
 * own: they always travel with the head. The first part of the turn is one quick pass that never
 * stops part-way; after that the face keeps following the cursor further to the right.
 */
const COLUMNS = 8;
/** The edge of each cell is left out: its half-transparent pixels would show as a line. */
const CELL = { x: 204, width: 584, height: 496, gap: 4, trim: 5 };

const run = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const LINE = [0, 8, ...run(11, 20), 2, ...run(21, 24), 3];
/** Positions on LINE where the face may rest: front, or anywhere from turned to turned furthest. */
const FRONT = 0;
const TURNED = { from: 12, to: 17 };
const BLINK = [45, 46, 6, 6, 46, 45, 0];
/** Without a mouse she looks around by herself. */
const TOUR = [12, 17, 0, 14, 0];

const FOLLOW_PER_SECOND = 22;
const TURN_TIME = 300;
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
    const { x, gap, trim } = CELL;
    const width = CELL.width - trim * 2;
    const height = CELL.height - trim;
    const column = frame % COLUMNS;
    const row = Math.floor(frame / COLUMNS);
    context.clearRect(x + trim, 0, width, height);
    context.drawImage(sheet, column * (CELL.width + gap) + trim, row * (CELL.height + gap), width, height, x + trim, 0, width, height);
  };

  const touch = matchMedia('(hover: none)').matches;
  let now = 0;
  let goal = FRONT; // where the face wants to be
  let turned = false;
  let wantsTurn = false;
  let wantedAt = 0;
  let turnedAt = 0;
  let aim = 0; // how far right of her face the cursor is, as a share of the window
  let last = performance.now();
  let tourAt = last + 1800;
  let tour = 0;
  let blinkAt = last + 3000;
  let blinking = 0;
  let turning: { from: number; at: number } | null = null;
  let visible = false;
  let request = 0;

  const settle = () => {
    const spot = turned ? TURNED.from + clamp((aim - 0.3) / 0.3, 0, 1) * (TURNED.to - TURNED.from) : FRONT;
    // A small dead zone, so the face holds still when the hand only trembles.
    if (Math.abs(spot - goal) > 0.6) goal = Math.round(spot);
  };

  const loop = (time: number) => {
    request = requestAnimationFrame(loop);
    const seconds = Math.min(0.05, (time - last) / 1000);
    last = time;
    if (blinking) {
      const index = Math.floor((time - blinking) / 32);
      if (index < BLINK.length) return paint(BLINK[index]);
      blinking = 0;
    }
    if (touch && time > tourAt) {
      goal = TOUR[tour++ % TOUR.length];
      tourAt = time + 1900;
    }
    if (!touch && wantsTurn !== turned && time - wantedAt > 90 && time - turnedAt > 420) {
      turned = wantsTurn;
      turnedAt = time;
      settle();
    }
    if (now !== goal) {
      if (now < TURNED.from !== goal < TURNED.from && !turning) turning = { from: now, at: time };
      if (turning) {
        const t = Math.min(1, (time - turning.at) / TURN_TIME);
        now = turning.from + (goal - turning.from) * (t * t * (3 - 2 * t));
        if (t === 1) turning = null;
      } else {
        const step = FOLLOW_PER_SECOND * seconds;
        now = Math.abs(goal - now) <= step ? goal : now + Math.sign(goal - now) * step;
      }
      paint(LINE[Math.round(now)]);
    } else if (now === FRONT && time > blinkAt) {
      blinking = time;
      blinkAt = time + 3400 + Math.random() * 2600;
    }
  };

  const look = (event: PointerEvent) => {
    if (!visible) return;
    const area = box.getBoundingClientRect();
    aim = (event.clientX - (area.left + area.width * 0.51)) / innerWidth;
    if (touch) return;
    // It takes more to start a turn than to keep one, so the head never dithers.
    const turn = aim > (wantsTurn ? 0.13 : 0.2);
    if (turn !== wantsTurn) {
      wantsTurn = turn;
      wantedAt = performance.now();
    }
    settle();
  };
  const rest = () => {
    aim = 0;
    wantsTurn = false;
    settle();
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
