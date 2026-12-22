/**
 * The hero portrait keeps its eyes on the visitor's cursor.
 *
 * `hero-looks.webp` holds two head positions: facing front and turned to the right. Within each one
 * only the eyes move, and they follow the cursor directly. When the cursor goes too far for the
 * eyes alone, the head follows a moment later in one quick turn. It never stops part-way, so the
 * face at rest is always sharp.
 */
const COLUMNS = 8;
/** The edge of each cell is left out: its half-transparent pixels would show as a line. */
const CELL = { x: 204, width: 584, height: 496, gap: 4, trim: 5 };

const run = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const LINE = [0, ...run(7, 9), 1, ...run(10, 20), 2, ...run(25, 28), 4, ...run(29, 33), 5];
/** Positions on LINE: front with eyes ahead to right, then head turned with eyes right to up. */
const FRONT = { from: 0, to: 4 };
const TURNED = { from: 16, to: 27 };
const BLINK = [45, 46, 6, 6, 46, 45, 0];
/** Without a mouse she looks around by herself. */
const TOUR = [4, 0, 16, 21, 27, 0];

const EYES_PER_SECOND = 70;
const TURN_PER_SECOND = 90;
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
  let eyes = 0; // where the eyes want to be, always inside FRONT or TURNED
  let turned = false;
  let wantsTurn = false;
  let wantedAt = 0;
  let turnedAt = 0;
  let aim = { x: 0, angle: 0 };
  let last = performance.now();
  let tourAt = last + 1800;
  let tour = 0;
  let blinkAt = last + 3000;
  let blinking = 0;
  let visible = false;
  let request = 0;

  /** Eyes as far towards the cursor as this head position allows. */
  const settle = () => {
    const spot = turned
      ? TURNED.from + clamp((aim.angle - 8) / 62, 0, 1) * (TURNED.to - TURNED.from)
      : FRONT.from + clamp(aim.x / 0.26, 0, 1) * (FRONT.to - FRONT.from);
    // A small dead zone, so the eyes hold still when the hand only trembles.
    if (Math.abs(spot - eyes) > 0.6) eyes = Math.round(spot);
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
      eyes = TOUR[tour++ % TOUR.length];
      tourAt = time + 1900;
    }
    if (!touch && wantsTurn !== turned && time - wantedAt > 90 && time - turnedAt > 380) {
      turned = wantsTurn;
      turnedAt = time;
      settle();
    }
    if (now !== eyes) {
      const turning = now > FRONT.to && now < TURNED.from;
      const crossing = turning || now > FRONT.to !== eyes > FRONT.to;
      const step = (crossing ? TURN_PER_SECOND : EYES_PER_SECOND) * seconds;
      now = Math.abs(eyes - now) <= step ? eyes : now + Math.sign(eyes - now) * step;
      paint(LINE[Math.round(now)]);
    } else if (now === 0 && time > blinkAt) {
      blinking = time;
      blinkAt = time + 3400 + Math.random() * 2600;
    }
  };

  const look = (event: PointerEvent) => {
    if (!visible) return;
    const area = box.getBoundingClientRect();
    const dx = event.clientX - (area.left + area.width * 0.51);
    const dy = area.top + area.height * 0.37 - event.clientY;
    aim = { x: dx / innerWidth, angle: (Math.atan2(dy, dx) * 180) / Math.PI };
    if (touch) return;
    const far = Math.hypot(dx, dy) / area.width;
    // It takes more to start a turn than to keep one, so the head never dithers.
    const slack = wantsTurn ? 1 : 0;
    const sideways = aim.x > 0.34 - slack * 0.09 && aim.angle > -40;
    const upwards = far > 0.24 - slack * 0.05 && aim.angle > 24 - slack * 10 && aim.angle < 100 + slack * 12;
    const turn = sideways || upwards;
    if (turn !== wantsTurn) {
      wantsTurn = turn;
      wantedAt = performance.now();
    }
    settle();
  };
  const rest = () => {
    aim = { x: 0, angle: 0 };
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
