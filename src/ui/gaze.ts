import paths from '../assets/hero-paths.png';
import poses from '../assets/hero-poses.webp';

/**
 * The hero portrait looks at the visitor's cursor the way a person would: left, right, up or down,
 * and straight ahead when the cursor is on her face. Head and eyes turn together, shoulders,
 * headphones and laptop stay still.
 *
 * `hero-poses.webp` holds a photo of the head for each look. `hero-paths.png` says for every spot
 * of the front photo where it ends up in that pose (top half) and the other way round (bottom half),
 * so the graphics card can draw any moment of the turn.
 */
const LOOKS = ['left', 'right', 'up', 'down'] as const;
type Look = (typeof LOOKS)[number];
/** The longest path in each pose, in pixels, and how quickly the one photo takes over from the other. */
const REACH: Record<Look, number> = { left: 55, right: 109, up: 37, down: 37 };
const CHANGE: Record<Look, number> = { left: 3, right: 9, up: 3, down: 3 };

const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAGMENT = `
precision highp float;
uniform sampler2D photo, poses, paths;
uniform vec2 size;
uniform float pose, turn, reach, change;
const vec2 PART = vec2(600., 640.); // the part of the photo that moves
const vec2 AT = vec2(300., 0.);

vec2 path(vec2 p, float back) {
  p = clamp(p, vec2(3.), PART - 3.);
  vec2 v = texture2D(paths, (vec2(pose, back) + p / PART) / vec2(4., 2.)).rg;
  return (v * 255. - 128.) / 127. * reach;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  vec2 q = p - AT;
  if (turn < .001 || q.x < 1. || q.x > PART.x - 1. || q.y > PART.y - 1.) {
    gl_FragColor = texture2D(photo, p / size);
    return;
  }
  vec2 a = vec2(0.), b = vec2(0.);
  for (int i = 0; i < 5; i++) {
    a = -turn * path(q + a, 0.);
    b = -(1. - turn) * path(q + b, 1.);
  }
  vec4 front = texture2D(photo, (p + a) / size);
  vec2 r = clamp(q + b, vec2(1.), PART - 1.);
  vec4 turned = texture2D(poses, vec2(pose * 604. + r.x, r.y) / vec2(2412., 640.));
  gl_FragColor = mix(front, turned, smoothstep(0., 1., (turn - .5) * change + .5));
}`;

/** Where her face is in the photo, as a share of its width and height. */
const FACE = { x: 0.48, y: 0.28 };
/** Without a mouse she looks around by herself. */
const TOUR: (Look | null)[] = ['right', null, 'left', null, 'up', null];

/** A value that glides after its goal: it speeds up and slows down softly and never overshoots. */
class Glide {
  now = 0;
  private speed = 0;
  constructor(private readonly time: number) {}
  /** Looks at the same movement from the other end. */
  flip(): void {
    this.now = -this.now;
    this.speed = -this.speed;
  }
  step(goal: number, seconds: number): void {
    const omega = 2 / this.time;
    const fade = Math.exp(-omega * seconds);
    const gap = this.now - goal;
    const pull = (this.speed + omega * gap) * seconds;
    this.speed = (this.speed - omega * pull) * fade;
    this.now = goal + (gap + pull) * fade;
  }
}

async function load(source: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}

export async function startGaze(): Promise<void> {
  const box = document.querySelector<HTMLElement>('.hero__her')!;
  const photo = box.querySelector('img')!;
  const canvas = box.querySelector('canvas')!;
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return; // the still portrait stays in place
  let images: HTMLImageElement[];
  try {
    images = await Promise.all([photo.decode().then(() => photo), load(poses), load(paths)]);
  } catch {
    return;
  }

  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  images.forEach((image, unit) => {
    const isPaths = unit === 2; // numbers rather than colours: they must arrive untouched
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !isPaths);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, isPaths ? gl.NONE : gl.BROWSER_DEFAULT_WEBGL);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.uniform1i(uniform(['photo', 'poses', 'paths'][unit]), unit);
  });
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.uniform2f(uniform('size'), canvas.width, canvas.height);
  const at = { pose: uniform('pose'), turn: uniform('turn'), reach: uniform('reach'), change: uniform('change') };

  const touch = matchMedia('(hover: none)').matches;
  // One line runs from the look she leaves (below 0), past the front (0), to the look she goes to (1).
  const turn = new Glide(0.3);
  let from: Look = 'left';
  let to: Look = 'right';
  let goal = 0;
  let last = 0;
  let tour = 0;
  let visible = false;
  let request = 0;
  let timer = 0;
  let wanted: Look | null = null;

  const draw = () => {
    const look = turn.now < 0 ? from : to;
    gl.uniform1f(at.pose, LOOKS.indexOf(look));
    gl.uniform1f(at.reach, REACH[look]);
    gl.uniform1f(at.change, CHANGE[look]);
    gl.uniform1f(at.turn, Math.min(1, Math.abs(turn.now)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = (time: number) => {
    request = 0;
    turn.step(goal, Math.min(0.05, (time - last) / 1000));
    last = time;
    const resting = Math.abs(turn.now - goal) < 0.002;
    if (resting) turn.now = goal;
    draw();
    if (!resting) start();
  };
  const start = () => {
    if (!request && visible) request = requestAnimationFrame(loop);
  };
  const lookAt = (look: Look | null) => {
    if (look && look !== to) {
      if (turn.now > 0) {
        from = to;
        turn.flip();
      } else if (look === from) {
        from = to;
        turn.flip();
      }
      to = look;
    }
    goal = look ? 1 : 0;
    if (!request) last = performance.now();
    start();
  };
  // People take a moment to react, which also ignores a cursor that is only passing by.
  const want = (look: Look | null) => {
    if (look === wanted) return;
    wanted = look;
    clearTimeout(timer);
    timer = window.setTimeout(() => lookAt(wanted), 80);
  };

  if (touch) {
    setInterval(() => {
      if (visible && !document.hidden) lookAt(TOUR[tour++ % TOUR.length]);
    }, 1900);
  } else {
    addEventListener(
      'pointermove',
      (event) => {
        if (!visible) return;
        const area = canvas.getBoundingClientRect();
        const x = event.clientX - area.left - area.width * FACE.x;
        const y = event.clientY - area.top - area.height * FACE.y;
        // It takes more to start a look than to keep it, so the head never dithers.
        if (Math.hypot(x, y) < area.width * (wanted ? 0.1 : 0.13)) return want(null);
        const angle = (Math.atan2(y, x) * 180) / Math.PI; // 0 is right, 90 is down
        const within = (look: Look, low: number, high: number) => {
          const extra = wanted === look ? 8 : 0;
          return angle > low - extra && angle < high + extra;
        };
        if (within('down', 55, 125)) want('down');
        else if (within('up', -125, -50)) want('up');
        else want(Math.abs(angle) < 90 ? 'right' : 'left');
      },
      { passive: true },
    );
    document.documentElement.addEventListener('pointerleave', () => want(null));
  }

  draw();
  box.classList.add('hero__her--live');
  canvas.addEventListener('webglcontextlost', () => box.classList.remove('hero__her--live'));
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    last = performance.now();
    start();
  }).observe(box);
}
