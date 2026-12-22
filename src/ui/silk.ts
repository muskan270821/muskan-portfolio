/** Slow, folded-fabric gradient drawn with one small WebGL shader. */
const PALETTES: Record<string, number[][]> = {
  blush: [[0xff, 0xf3, 0xf3], [0xff, 0xb3, 0xcd], [0xff, 0xcd, 0xb0], [0xff, 0x9f, 0xc0]],
  rose: [[0x8c, 0x06, 0x3a], [0xd6, 0x0d, 0x47], [0xb3, 0x0d, 0x63], [0x5c, 0x07, 0x30]],
};

const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAGMENT = `precision mediump float;
uniform vec2 size,mouse;uniform float t;uniform vec3 c[4];
void main(){
  vec2 u=gl_FragCoord.xy/size;u.x*=size.x/size.y;
  u+=mouse*.12;
  vec2 q=u*1.5;
  for(float i=1.;i<5.;i++){
    q.x+=.55/i*sin(i*1.7*q.y+t*.5+i);
    q.y+=.5/i*cos(i*1.5*q.x+t*.4+i*2.);
  }
  float a=.5+.5*sin(q.x*1.6+q.y);
  float b=.5+.5*sin(q.y*2.2-t*.2);
  float fold=pow(.5+.5*sin(q.x*3.+q.y*2.),6.);
  vec3 col=mix(mix(c[0],c[1],a),mix(c[2],c[3],a),b*.8);
  gl_FragColor=vec4(col+fold*.07,1.);
}`;

export function paintSilk(canvas: HTMLCanvasElement, still: boolean): void {
  const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
  if (!gl) return;

  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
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
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const colours = PALETTES[canvas.dataset.silk ?? 'blush'].flat().map((v) => v / 255);
  gl.uniform3fv(uniform('c'), new Float32Array(colours));
  const [uSize, uMouse, uTime] = [uniform('size'), uniform('mouse'), uniform('t')];

  let time = 4;
  let energy = 1;
  let visible = false;
  let frame = 0;
  let last = 0;
  const target = { x: 0, y: 0 };
  const mouse = { x: 0, y: 0 };

  const draw = () => {
    gl.uniform2f(uSize, canvas.width, canvas.height);
    gl.uniform2f(uMouse, mouse.x, mouse.y);
    gl.uniform1f(uTime, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  // Motion settles a few seconds after the visitor stops scrolling or moving the mouse.
  const loop = (now: number) => {
    frame = 0;
    const delta = Math.min(0.05, (now - last) / 1000);
    last = now;
    energy = Math.max(0, energy - delta / 4.5);
    time += delta * energy * 1.6;
    mouse.x += (target.x - mouse.x) * 0.05;
    mouse.y += (target.y - mouse.y) * 0.05;
    draw();
    if (energy > 0) start();
  };
  const start = () => {
    if (!frame && visible && !document.hidden && !still) frame = requestAnimationFrame(loop);
  };
  const wake = () => {
    energy = 1;
    if (!frame) last = performance.now();
    start();
  };

  // A soft gradient does not need full resolution.
  new ResizeObserver(() => {
    canvas.width = Math.max(2, Math.round(canvas.clientWidth * 0.4));
    canvas.height = Math.max(2, Math.round(canvas.clientHeight * 0.4));
    gl.viewport(0, 0, canvas.width, canvas.height);
    draw();
  }).observe(canvas);
  if (still) return;

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  }).observe(canvas);
  addEventListener('scroll', wake, { passive: true });
  addEventListener(
    'pointermove',
    (event) => {
      target.x = event.clientX / innerWidth - 0.5;
      target.y = 0.5 - event.clientY / innerHeight;
      wake();
    },
    { passive: true },
  );
}
