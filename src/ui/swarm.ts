/**
 * A cloud of dots that gathers into a drawing, then flies apart and gathers into the next one.
 * The drawings are the same SVG paths the page shows when motion is off.
 */
const COLOURS = ['#c92a70', '#ff4f94', '#8f5cf5', '#ff8250', '#e0317f'];
type Dot = { x: number; y: number; z: number; vx: number; vy: number; tx: number; ty: number; size: number; pull: number };

/** Picks `count` points on the lines of a 100 x 100 path, and a few inside it. */
function sample(d: string, count: number): [number, number][] {
  const size = 240;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  const path = new Path2D(d);
  const collect = (draw: () => void) => {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, size, size);
    context.setTransform(size / 100, 0, 0, size / 100, 0, 0);
    draw();
    const { data } = context.getImageData(0, 0, size, size);
    const found: [number, number][] = [];
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] > 128) found.push([((i >> 2) % size) / size - 0.5, Math.floor((i >> 2) / size) / size - 0.5]);
    }
    return found;
  };
  context.lineWidth = 3.4;
  context.lineCap = context.lineJoin = 'round';
  const lines = collect(() => context.stroke(path));
  const inside = collect(() => context.fill(path, 'evenodd'));
  return Array.from({ length: count }, (_, i) => {
    const from = i % 14 || !inside.length ? lines : inside;
    return from[Math.floor(Math.random() * from.length)];
  });
}

export function swarm(canvas: HTMLCanvasElement, paths: string[], count: number) {
  const context = canvas.getContext('2d')!;
  const shapes = paths.map((d) => sample(d, count));
  const dots: Dot[] = shapes[0].map(([tx, ty]) => ({
    x: (Math.random() - 0.5) * 1.6,
    y: (Math.random() - 0.5) * 1.6,
    z: (Math.random() - 0.5) * 0.16,
    vx: 0,
    vy: 0,
    tx,
    ty,
    size: 0.8 + Math.random() ** 2 * 1.5,
    pull: 26 + Math.random() * 40,
  }));
  let shown = 0;
  let width = 0;
  let height = 0;
  let request = 0;
  let last = 0;
  const cursor = { x: 9, y: 9, lean: 0 };

  const measure = () => {
    const ratio = Math.min(2, devicePixelRatio);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  };

  const frame = (time: number) => {
    request = requestAnimationFrame(frame);
    const dt = Math.min(0.032, (time - last) / 1000);
    last = time;
    const scale = Math.min(width, height) * 0.86;
    const turn = Math.sin(time / 1500) * 0.3 + cursor.lean * 0.5;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const drag = Math.exp(-7.5 * dt);
    context.clearRect(0, 0, width, height);
    for (let c = 0; c < COLOURS.length; c++) {
      context.fillStyle = COLOURS[c];
      context.beginPath();
      for (let i = c; i < dots.length; i += COLOURS.length) {
        const dot = dots[i];
        const ax = dot.x - cursor.x;
        const ay = dot.y - cursor.y;
        const near = ax * ax + ay * ay;
        const push = near < 0.022 ? (0.022 - near) * 1500 : 0;
        dot.vx = (dot.vx + ((dot.tx - dot.x) * dot.pull + ax * push) * dt) * drag;
        dot.vy = (dot.vy + ((dot.ty - dot.y) * dot.pull + ay * push) * dt) * drag;
        dot.x += dot.vx * dt * 2;
        dot.y += dot.vy * dt * 2;
        const depth = 1 / (1 - (dot.z * cos - dot.x * sin) * 0.55);
        const x = width / 2 + (dot.x * cos + dot.z * sin) * depth * scale;
        const y = height / 2 + dot.y * depth * scale;
        const radius = dot.size * depth * Math.max(0.9, scale / 320);
        context.moveTo(x + radius, y);
        context.arc(x, y, radius, 0, 7);
      }
      context.fill();
    }
  };

  measure();
  const resize = new ResizeObserver(measure);
  resize.observe(canvas);
  const watch = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(request);
    last = performance.now();
    if (entry.isIntersecting) request = requestAnimationFrame(frame);
  });
  watch.observe(canvas);
  const move = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    const scale = Math.min(width, height) * 0.86;
    cursor.x = (event.clientX - box.left - width / 2) / scale;
    cursor.y = (event.clientY - box.top - height / 2) / scale;
    cursor.lean = event.clientX / innerWidth - 0.5;
  };
  addEventListener('pointermove', move, { passive: true });

  return {
    show(index: number) {
      if (index === shown) return;
      const way = Math.sign(index - shown);
      shown = index;
      dots.forEach((dot, i) => {
        [dot.tx, dot.ty] = shapes[index][i];
        // A swirl and a little burst on the way out.
        dot.vx += (-dot.y * 5 * way + dot.x * 3 + (Math.random() - 0.5) * 3.4) * 1.3;
        dot.vy += (dot.x * 5 * way + dot.y * 3 + (Math.random() - 0.5) * 3.4) * 1.3;
      });
    },
    stop() {
      cancelAnimationFrame(request);
      resize.disconnect();
      watch.disconnect();
      removeEventListener('pointermove', move);
    },
  };
}
