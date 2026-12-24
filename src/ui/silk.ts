/** Slow, folded-fabric gradient drawn with one small WebGL shader. */
const PALETTES: Record<string, number[][]> = {
  satin: [[0xfd, 0xf6, 0xf3], [0xe6, 0xd0, 0xd1], [0xfb, 0xee, 0xe6], [0xff, 0xff, 0xff]],
  rose: [[0xff, 0xe6, 0xee], [0xff, 0xb8, 0xd2], [0xff, 0xd6, 0xc6], [0xff, 0xa3, 0xc5]],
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

/** Satin in soft folds. The lamp above it goes where the mouse goes, so the sheen wanders along. */
const SATIN = `precision highp float;
uniform vec2 size,mouse;uniform float t;uniform vec3 c[4];
float cloth(vec2 p){
  p=mat2(.82,.57,-.57,.82)*p;
  p.x+=.34*sin(p.y*1.15+t*.16)+.13*sin(p.y*2.7-t*.12+1.3);
  p.y+=.22*sin(p.x*.9-t*.1);
  float a=sin(p.x*2.3+.8*sin(p.y*.8+t*.09));
  float b=sin(p.x*4.9+p.y*.9+1.7*sin(p.y*.6-t*.07));
  a=a*(1.35-.35*a*a);
  return a*.3+b*.13+.045*sin(p.x*9.5+p.y*2.4+1.6*sin(p.y*1.1)+t*.1);
}
void main(){
  vec2 u=(gl_FragCoord.xy*2.-size)/size.y;
  float e=.012,h=cloth(u);
  vec3 n=normalize(vec3(h-cloth(u+vec2(e,0.)),h-cloth(u+vec2(0.,e)),e*1.25));
  vec2 lamp=mouse*2.*vec2(size.x/size.y,1.);
  vec3 l=normalize(vec3(lamp-u+vec2(-.5,.7),1.35));
  float d=max(dot(n,l),0.);
  vec3 r=reflect(-l,n);
  float sheen=pow(max(r.z,0.),9.);
  float glint=pow(max(r.z,0.),38.);
  float near=exp(-dot(lamp-u,lamp-u)*.55);
  vec3 col=mix(c[1],c[0],smoothstep(.1,.95,d));
  col=mix(col,c[2],smoothstep(-.35,.4,h)*.3);
  col=mix(col,c[3],sheen*(.35+.3*near)+glint*(.2+.35*near));
  gl_FragColor=vec4(col,1.);
}`;

export function paintSilk(canvas: HTMLCanvasElement, still: boolean): void {
  const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
  if (!gl) return;

  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, canvas.dataset.silk === 'satin' ? SATIN : FRAGMENT]] as const) {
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
  const colours = PALETTES[canvas.dataset.silk ?? 'rose'].flat().map((v) => v / 255);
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
  const detail = canvas.dataset.silk === 'satin' ? 0.5 : 0.4;
  new ResizeObserver(() => {
    canvas.width = Math.max(2, Math.round(canvas.clientWidth * detail));
    canvas.height = Math.max(2, Math.round(canvas.clientHeight * detail));
    gl.viewport(0, 0, canvas.width, canvas.height);
    draw();
  }).observe(canvas);
  if (still) return;

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  }).observe(canvas);
  // The large satin rests while the page scrolls, which keeps scrolling light.
  if (canvas.dataset.silk !== 'satin') addEventListener('scroll', wake, { passive: true });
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
