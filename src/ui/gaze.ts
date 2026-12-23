/**
 * The hero portrait turns its head towards the visitor's cursor. It is one photo, bent on the
 * graphics card as if the head were a rounded shape, so every position in between exists and the
 * movement never jumps. Shoulders, headphones and laptop stay still.
 */
const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAGMENT = `
precision highp float;
uniform sampler2D photo;
uniform vec2 size;
uniform vec2 head; // how far the head is turned, -1 to 1: right, down

// Distances are in pixels of the photo, from its top left corner.
vec2 shift(vec2 p) {
  vec2 r = (p - vec2(552., 238.)) / vec2(200., 245.);
  float round_ = max(0., 1. - dot(r, r));
  vec2 n = (p - vec2(541., 275.)) / 34.;
  float depth = 150. * round_ * round_ * (1.6 - .6 * round_) + 26. * exp(-.5 * dot(n, n));
  float hold = 1. - smoothstep(330., 500., p.y); // the neck carries less and less of it
  vec2 turn = head * vec2(.19, .13) * depth + head * vec2(9., 5.);
  float tilt = head.x * .03;
  turn += tilt * vec2(-(p.y - 420.), p.x - 555.);
  return turn * hold;
}
float eye(vec2 p, vec2 c) {
  vec2 d = (p - c) / vec2(17., 10.);
  return exp(-dot(d, d));
}
void main() {
  vec2 to = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  vec2 from = to;
  for (int i = 0; i < 5; i++) from = to - shift(from);
  float look = eye(from, vec2(507., 219.)) + eye(from, vec2(602., 215.));
  from -= head * vec2(5., 2.) * look;
  gl_FragColor = texture2D(photo, from / size);
}`;

/** Where her face is in the photo, as a share of its width and height. */
const FACE = { x: 0.48, y: 0.28 };

/** A value that glides after its goal: it speeds up and slows down softly and never overshoots. */
class Glide {
  now = 0;
  private speed = 0;
  constructor(private readonly time: number) {}
  step(goal: number, seconds: number): void {
    const omega = 2 / this.time;
    const fade = Math.exp(-omega * seconds);
    const gap = this.now - goal;
    const pull = (this.speed + omega * gap) * seconds;
    this.speed = (this.speed - omega * pull) * fade;
    this.now = goal + (gap + pull) * fade;
  }
}

export async function startGaze(): Promise<void> {
  const box = document.querySelector<HTMLElement>('.hero__her')!;
  const photo = box.querySelector('img')!;
  const canvas = box.querySelector('canvas')!;
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return; // the still portrait stays in place
  try {
    await photo.decode();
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
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo);
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.uniform2f(gl.getUniformLocation(program, 'size'), canvas.width, canvas.height);
  const headAt = gl.getUniformLocation(program, 'head');

  const touch = matchMedia('(hover: none)').matches;
  const goal = { x: 0, y: 0 };
  const head = { x: new Glide(0.34), y: new Glide(0.34) };
  let last = 0;
  let clock = 0;
  let visible = false;
  let request = 0;

  const draw = () => {
    gl.uniform2f(headAt, head.x.now, head.y.now);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = (time: number) => {
    request = 0;
    const seconds = Math.min(0.05, (time - last) / 1000);
    last = time;
    if (touch) {
      // Without a mouse she looks around slowly by herself.
      clock += seconds;
      goal.x = 0.8 * Math.sin(clock * 0.8);
      goal.y = 0.35 * Math.sin(clock * 0.53);
    }
    let moving = touch;
    for (const axis of ['x', 'y'] as const) {
      head[axis].step(goal[axis], seconds);
      moving ||= Math.abs(head[axis].now - goal[axis]) > 0.0005;
    }
    draw();
    if (moving) start();
  };
  const start = () => {
    if (request || !visible) return;
    request = requestAnimationFrame(loop);
  };
  const aim = (x: number, y: number) => {
    goal.x = x;
    goal.y = y;
    if (!request) last = performance.now();
    start();
  };

  if (!touch) {
    addEventListener(
      'pointermove',
      (event) => {
        if (!visible) return;
        const area = canvas.getBoundingClientRect();
        // Turns quickly near her face and ever more gently further away, without a hard stop.
        const x = (event.clientX - area.left - area.width * FACE.x) / (innerWidth * 0.32);
        const y = (event.clientY - area.top - area.height * FACE.y) / (innerHeight * 0.45);
        // In the photo she already faces a little to the left, so that side needs a bigger turn.
        aim(Math.tanh(x) * (x < 0 ? 1.35 : 1), Math.tanh(y));
      },
      { passive: true },
    );
    document.documentElement.addEventListener('pointerleave', () => aim(0, 0));
  }

  draw();
  box.classList.add('hero__her--live');
  canvas.addEventListener('webglcontextlost', () => box.classList.remove('hero__her--live'));
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    cancelAnimationFrame(request);
    request = 0;
    last = performance.now();
    start();
  }).observe(box);
}
