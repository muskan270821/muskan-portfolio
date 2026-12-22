/**
 * The hero portrait looks towards the visitor's cursor.
 *
 * `hero-looks.webp` is a 4 × 3 sheet of poses from the source animation. In all of them she
 * looks ahead, right, or up, so the hero keeps her on the left and most of the page to her right.
 */
const COLUMNS = 4;
const GAP = 12;
const POSES = {
  front: 0, right1: 1, right2: 2, right5: 3, right4: 4, right3: 5, up2: 6, up1: 7, up3: 8, closed: 9, drowsy: 10,
} as const;
type Pose = keyof typeof POSES;

/** Which poses may follow each other, so she turns through the ones in between. */
const NEXT: Partial<Record<Pose, Pose[]>> = {
  front: ['right1', 'up1'],
  right1: ['front', 'right2'],
  right2: ['right1', 'up1', 'right3'],
  right3: ['right2', 'up3', 'right4'],
  right4: ['right3', 'right5'],
  right5: ['right4'],
  up1: ['front', 'right2', 'up2'],
  up2: ['up1', 'up3'],
  up3: ['up2', 'right3'],
};
const TOUR: Pose[] = ['right2', 'right4', 'up2', 'up1', 'front', 'front'];
const STEP = 75;
const FADE = 90;

function stepTowards(from: Pose, to: Pose): Pose {
  const queue: Pose[][] = [[from]];
  const seen = new Set<Pose>([from]);
  while (queue.length) {
    const path = queue.shift()!;
    const last = path[path.length - 1];
    if (last === to) return path[1] ?? to;
    for (const pose of NEXT[last] ?? []) {
      if (seen.has(pose)) continue;
      seen.add(pose);
      queue.push([...path, pose]);
    }
  }
  return to;
}

export async function startGaze(): Promise<void> {
  const box = document.querySelector<HTMLElement>('.hero__her')!;
  const sheet = box.querySelector<HTMLImageElement>('.hero__sheet')!;
  const canvas = box.querySelector('canvas')!;
  const context = canvas.getContext('2d');
  if (!context) return;
  try {
    await sheet.decode();
  } catch {
    return; // the still portrait stays in place
  }

  const { width, height } = canvas;
  let shown: Pose = 'front';
  let previous: Pose = 'front';
  let target: Pose = 'front';
  let changed = -1000;
  let blinkAt = performance.now() + 2600;
  let blink = 0;
  let movedAt = -Infinity;
  let tourAt = performance.now() + 1500;
  let tour = 0;
  let visible = false;
  let frame = 0;

  const paint = (pose: Pose, alpha: number) => {
    const i = POSES[pose];
    context.globalAlpha = alpha;
    context.drawImage(sheet, (i % COLUMNS) * (width + GAP), Math.floor(i / COLUMNS) * (height + GAP), width, height, 0, 0, width, height);
  };
  const show = (pose: Pose, now: number) => {
    previous = shown;
    shown = pose;
    changed = now;
  };

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    // Until a mouse moves (and on phones) she looks around by herself.
    if (now - movedAt > 6000 && now > tourAt) {
      target = TOUR[tour++ % TOUR.length];
      tourAt = now + 1500;
    }
    if (blink) {
      if (now - changed > 85) {
        show((['drowsy', 'closed', 'front'] as const)[3 - blink], now);
        blink -= 1;
      }
    } else if (shown !== target) {
      if (now - changed > STEP) show(stepTowards(shown, target), now);
    } else if (shown === 'front' && now > blinkAt) {
      blink = 3;
      blinkAt = now + 3200;
    }
    const mix = Math.min(1, (now - changed) / FADE);
    if (mix === 1 && previous === shown) return;
    context.clearRect(0, 0, width, height);
    if (mix < 1) paint(previous, 1);
    paint(shown, mix);
    if (mix === 1) previous = shown;
  };

  const look = (event: PointerEvent) => {
    if (!visible) return;
    const area = box.getBoundingClientRect();
    const faceX = area.left + area.width * 0.5;
    const faceY = area.top + area.height * 0.37;
    const x = (event.clientX - faceX) / Math.max(1, innerWidth - faceX);
    const up = (faceY - event.clientY) / Math.max(1, faceY);
    movedAt = performance.now();
    if (up > 0.3) target = x < -0.25 ? 'front' : x < 0.25 ? 'up1' : x < 0.6 ? 'up2' : 'up3';
    else target = x < 0.12 ? 'front' : x < 0.24 ? 'right1' : x < 0.4 ? 'right2' : x < 0.75 ? 'right3' : 'right4';
  };
  addEventListener('pointermove', look, { passive: true });
  addEventListener('pointerdown', look, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => {
    target = 'front';
  });

  paint('front', 1);
  box.classList.add('hero__her--live');
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    cancelAnimationFrame(frame);
    if (visible) frame = requestAnimationFrame(loop);
  }).observe(box);
}
