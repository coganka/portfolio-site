const $ = (selector) => document.querySelector(selector);
const menu = $(".menu");
function toggleMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  $("#nav").classList.toggle("open", open);
}
menu.onclick = () => toggleMenu(menu.getAttribute("aria-expanded") !== "true");
document.addEventListener("click", (event) => {
  if (!menu.contains(event.target)) toggleMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && $("#nav").classList.contains("open")) {
    toggleMenu(false);
    menu.focus();
  }
});
$(".filters").hidden = false;
const filters = document.querySelectorAll("[data-filter]");
filters.forEach(
  (button) =>
    (button.onclick = () => {
      filters.forEach((item) =>
        item.setAttribute("aria-pressed", String(item === button)),
      );
      const value = button.dataset.filter;
      document.querySelectorAll("[data-platform]").forEach((card) => {
        card.hidden = value !== "all" && card.dataset.platform !== value;
      });
    }),
);

// Build a tube around a parametric curve, with intersecting strands at different depths.
function sculpture(gl) {
  const canvas = gl.canvas;
  const vertex = `
    attribute vec3 position, normal;
    attribute vec2 uv;
    uniform vec2 angle, scale;
    varying vec3 n, p;
    varying vec2 v;
    vec3 rotate(vec3 a) {
      vec2 s=sin(angle), c=cos(angle);
      a.yz=mat2(c.x,s.x,-s.x,c.x)*a.yz;
      a.xy=mat2(c.y,s.y,-s.y,c.y)*a.xy;
      return a;
    }
    void main() {
      n=rotate(normal);
      p=rotate(position);
      v=uv;
      gl_Position=vec4(p.xy*scale,-p.z*.25,1.-p.z*.055);
    }`;
  const fragment = `
    precision highp float;
    varying vec3 n,p;
    varying vec2 v;
    uniform bool wire;
    void main(){
      vec3 N=normalize(n);
      vec3 V=normalize(vec3(0.,0.,11.)-p);
      vec3 R=reflect(-V,N);
      float rim=1.-abs(dot(V,N));
      float key=dot(R,normalize(vec3(-.42,.86,.32)));
      float strip=R.y+.24*R.x+.17*sin(R.x*4.+p.z);
      float l=dot(N,normalize(vec3(-.4,.8,.6)))*.5+.5;
      vec3 color=mix(vec3(.045,.028,.15),vec3(.54,.46,1.),smoothstep(.18,.96,l));
      color+=vec3(.23,.14,.32)*smoothstep(.1,.95,R.x);
      color=mix(color,vec3(.09,.07,.25),.7*smoothstep(.0,.45,strip));
      color+=vec3(.51,.62,.86)*smoothstep(.45,.84,strip);
      color+=vec3(.55,.54,.48)*exp(-pow(abs(strip-.66)*9.,2.));
      color+=vec3(.5,.35,.52)*exp(-pow(abs(strip+.7)*8.,2.));
      color+=vec3(.9,.85,.75)*pow(max(key,0.),12.);
      color+=vec3(.17,.35,.68)*smoothstep(.5,.98,-R.x);
      color+=vec3(.52,.44,.79)*pow(rim,2.);
      color*=.78+.16*p.z;
      color=mix(color,vec3(1.)-exp(-color*1.4),smoothstep(.65,1.65,color));
      float grooves=sin(v.x*6.2831853*112.);
      color*=.962+.038*grooves;
      if(wire){
        vec2 f=abs(fract(v*vec2(84.,16.)+.5)-.5);
        float grid=1.-smoothstep(.015,.07,min(f.x,f.y));
        color=mix(vec3(.052,.047,.106),vec3(.49,.46,.82)+.48*color,grid);
      }
      gl_FragColor=vec4(color,1.);
    }`;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const { sin, cos, PI, hypot } = Math,
    tau = 2 * PI;
  const unit = (a) => a.map((x) => x / hypot(...a));
  const shapes = [
    [
      "Trefoil knot",
      (t) => [
        sin(t) + 2 * sin(2 * t),
        cos(t) - 2 * cos(2 * t),
        -1.12 * sin(3 * t),
      ],
      0.81,
    ],
    [
      "Twisted loop",
      (t) => [2.65 * cos(t), 1.44 * sin(2 * t), 1.24 * sin(t)],
      0.87,
    ],
    [
      "Cinquefoil",
      (t) => [
        (2.23 + 0.74 * cos(5 * t)) * cos(2 * t),
        (2.23 + 0.74 * cos(5 * t)) * sin(2 * t),
        0.85 * sin(5 * t),
      ],
      0.59,
    ],
  ];
  const rings = 420,
    sides = 64,
    indices = [];
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j,
        b = a + sides + 1;
      indices.push(a, b, b + 1, a, b + 1, a + 1);
    }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ELEMENT_ARRAY_BUFFER,
    new Uint16Array(indices),
    gl.STATIC_DRAW,
  );
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  for (const [name, count, start] of [
    ["position", 3, 0],
    ["normal", 3, 12],
    ["uv", 2, 24],
  ]) {
    const loc = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, count, gl.FLOAT, false, 32, start);
  }
  const uniform = (name) => gl.getUniformLocation(program, name);
  const angle = uniform("angle"),
    scale = uniform("scale"),
    wire = uniform("wire");
  let index = 0,
    x,
    y,
    rotation = 0,
    drag = null,
    frame = 0,
    last = 0,
    visible = false;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = reduced.matches;
  function draw() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(angle, x + 0.16 * sin(rotation * 1.65), y + rotation);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
  }
  function reset() {
    rotation = 0;
    x = 0.32;
    y = -0.38;
    draw();
  }
  function shape(delta) {
    index = (index + delta + shapes.length) % shapes.length;
    const [name, curve, radius] = shapes[index],
      data = [];
    $("#shape").textContent = name;
    for (let i = 0; i <= rings; i++) {
      const t = (tau * i) / rings,
        center = curve(t),
        prev = curve(t - 0.0001);
      const [a, b, c] = unit(curve(t + 0.0001).map((val, k) => val - prev[k]));
      const [u, w] = unit([-b, a]);
      for (let j = 0; j <= sides; j++) {
        const phi = (tau * j) / sides;
        const n = [
          u * cos(phi) - c * w * sin(phi),
          w * cos(phi) + c * u * sin(phi),
          (a * w - b * u) * sin(phi),
        ];
        data.push(
          ...center.map((val, k) => val + radius * n[k]),
          ...n,
          i / rings,
          j / sides,
        );
      }
    }
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    reset();
  }
  function resize() {
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const size = 0.243 * canvas.height;
    gl.uniform2f(scale, size / canvas.width, size / canvas.height);
    draw();
  }
  function tick(time) {
    frame = 0;
    if (paused || !visible || document.hidden || drag) return;
    if (time - last > 32) {
      rotation += Math.min(60, time - last) * 0.00018;
      last = time;
      draw();
    }
    schedule();
  }
  function schedule() {
    if (!frame && visible && !paused && !document.hidden && !drag)
      frame = requestAnimationFrame(tick);
  }
  function setPaused(value) {
    paused = value;
    const label = paused ? "Start rotation" : "Pause rotation";
    $("#motion").textContent = paused ? "▶" : "Ⅱ";
    $("#motion").setAttribute("aria-label", label);
    $("#motion").title = label;
    schedule();
  }
  $("#previous").onclick = () => shape(-1);
  $("#next").onclick = () => shape(1);
  $("#motion").onclick = () => setPaused(!paused);
  $("#mode").onclick = (event) => {
    const button = event.currentTarget;
    const active = button.getAttribute("aria-pressed") !== "true";
    button.setAttribute("aria-pressed", String(active));
    gl.uniform1i(wire, Number(active));
    draw();
  };
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return;
    drag = [e.clientX, e.clientY];
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    y -= (e.clientX - drag[0]) * 0.009;
    x += (e.clientY - drag[1]) * 0.009;
    drag = [e.clientX, e.clientY];
    draw();
  };
  canvas.onlostpointercapture = () => {
    drag = null;
    schedule();
  };
  canvas.ondblclick = reset;
  canvas.onkeydown = (e) => {
    if (e.key === "Home") reset();
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key))
      return;
    e.preventDefault();
    y += (e.key === "ArrowLeft") * 0.14 - (e.key === "ArrowRight") * 0.14;
    x += (e.key === "ArrowDown") * 0.14 - (e.key === "ArrowUp") * 0.14;
    draw();
  };
  shape(0);
  resize();
  setPaused(paused);
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(canvas);
  document.addEventListener("visibilitychange", schedule);
  reduced.addEventListener("change", (e) => setPaused(e.matches));
  $(".controls").hidden = false;
}
function fallback() {
  $(".controls").hidden = true;
  const still = new Image();
  still.src = "assets/trefoil.webp";
  still.alt = "A three-dimensional trefoil knot";
  still.style.width = "100%";
  $("#scene").replaceWith(still);
}
try {
  const gl = $("#scene").getContext("webgl", { alpha: true, antialias: true });
  if (gl) sculpture(gl);
  else fallback();
} catch (error) {
  console.warn(error);
  fallback();
}
