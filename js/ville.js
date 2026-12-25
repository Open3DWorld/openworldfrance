// La maquette d'une ville : relief, rues peintes au sol, toits en pente, eau, arbres, vie.
import * as T from "../vendor/three.module.min.js";
import { R, N } from "./geo.js";

const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const num = (a, b) => a - b;
const at = (s, f) => s[Math.floor((s.length - 1) * f)];
const area = (r) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return s / 2; };
const inRing = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const inPoly = (p, x, y) => inRing(p[0], x, y) && !p.slice(1).some((r) => inRing(r, x, y));
const orient = (rings) => rings.map((r, i) => (area(r) > 0) === (i === 0) ? r : [...r].reverse());
const tris = (rings) => { const v = rings.map((r) => r.map((p) => new T.Vector2(p[0], p[1]))), all = rings.flat(); return T.ShapeUtils.triangulateShape(v[0], v.slice(1)).map((f) => f.map((i) => all[i])); };
const edge = (p) => Math.abs(p[0]) > R - 0.3 || Math.abs(p[1]) > R - 0.3;
const sameSide = (a, b) => (Math.abs(a[0]) > R - 0.3 && Math.abs(a[0] - b[0]) < 0.3) || (Math.abs(a[1]) > R - 0.3 && Math.abs(a[1] - b[1]) < 0.3);

/* ---------- relief ---------- */
function terrain(data) {
  const n = N, step = 2 * R / (n - 1), raw = Float32Array.from(data.z || new Array(n * n).fill(0), (v) => v / 10);
  const todo = new Uint8Array(n * n), inside = data.w.map(() => []), wet = new Uint8Array(n * n);
  data.w.forEach((rings, k) => {
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (inPoly(rings, (-R + i * step) * 0.998, (-R + j * step) * 0.998)) { wet[j * n + i] = todo[j * n + i] = 1; inside[k].push(raw[j * n + i]); }
  });
  const near = (i, eight) => { const x = i % n, y = (i / n) | 0, o = []; for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) if ((dx || dy) && (eight || !dx || !dy) && x + dx >= 0 && x + dx < n && y + dy >= 0 && y + dy < n) o.push(i + dy * n + dx); return o; };
  // un quai franc : les points de berge à moitié dans l'eau reprennent la hauteur du quai
  for (let i = 0; i < n * n; i++) if (!wet[i] && near(i).some((k) => wet[k])) { const dry = near(i, true).filter((k) => !wet[k]).map((k) => raw[k]); if (dry.length && raw[i] < Math.max(...dry) - 1.5) todo[i] = 1; }
  const z = raw.slice(), known = todo.map((v) => 1 - v), holes = []; for (let i = 0; i < n * n; i++) if (todo[i]) holes.push(i);
  for (let left = holes; left.length;) {
    const set = [], next = [];
    for (const i of left) { const o = near(i).filter((k) => known[k]); if (o.length) set.push([i, o.reduce((s, k) => s + z[k], 0) / o.length]); else next.push(i); }
    if (!set.length) break;
    for (const [i, v] of set) { z[i] = v; known[i] = 1; }
    left = next;
  }
  for (let t = 0; t < 30; t++) for (const i of holes) { const o = near(i); z[i] = o.reduce((s, k) => s + z[k], 0) / o.length; }
  const abs = (x, y) => {
    const u = clamp((x + R) / step, 0, n - 1.001), v = clamp((y + R) / step, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i;
    return (z[k] * (1 - a) + z[k + 1] * a) * (1 - b) + (z[k + n] * (1 - a) + z[k + n + 1] * a) * b;
  };
  const levels = data.w.map((rings, k) => {
    const bank = rings[0].filter((p) => !edge(p)).map((p) => abs(...p)).sort(num), a = inside[k].sort(num);
    if (bank.length && at(bank, 0.95) - at(bank, 0.05) > 9 && (!a.length || at(a, 0.95) - at(a, 0.05) > 3)) return null;
    const l = a.length ? at(a, 0.5) : Infinity, m = bank.length ? at(bank, 0.1) - 0.9 : l;
    return Number.isFinite(Math.min(l, m)) ? Math.min(l, m) : null;
  });
  let low = Infinity; for (const v of z) low = Math.min(low, v); for (const l of levels) if (l != null) low = Math.min(low, l);
  return { low, y: (x, y) => abs(x, y) - low, water: (k, x, y) => levels[k] == null ? abs(x, y) - low - 1.6 : levels[k] - low };
}

/* ---------- le sol, dessiné comme un plan ---------- */
const trace = (list) => { const p = new Path2D(); for (const rings of list) for (const r of rings) { r.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); } return p; };
const strokes = (roads) => { const p = new Path2D(); for (const g of roads) g.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); return p; };
const sheet = (S) => { const c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d", { willReadFrequently: S < 1000 }); g.setTransform(S / 2 / R, 0, 0, -S / 2 / R, S / 2, S / 2); g.lineJoin = g.lineCap = "round"; return [c, g]; };
const grain = (S, list) => { const c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d"); for (const [color, k, r] of list) { g.fillStyle = color; for (let i = 0; i < k; i++) { const x = hash(i * 3 + r) * S, y = hash(i * 7 + 5 * r) * S, q = r * (0.5 + hash(i * 11)); for (const dx of [0, -S, S]) for (const dy of [0, -S, S]) { g.beginPath(); g.arc(x + dx, y + dy, q, 0, 7); g.fill(); } } } return c; };
function ground(data, S) {
  const [cv, g] = sheet(S), k = S / 2 / R;
  const fill = (p, c) => { g.fillStyle = c; g.fill(p, "evenodd"); }, line = (p, w, c, dash) => { g.lineWidth = w; g.strokeStyle = c; g.setLineDash(dash || []); g.stroke(p); g.setLineDash([]); };
  const tex = (img, clipTo, a) => { g.save(); if (clipTo) g.clip(clipTo, "evenodd"); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a; g.fillStyle = g.createPattern(img, "repeat"); g.fillRect(0, 0, S, S); g.restore(); };
  const homes = trace(data.b.map((b) => b.slice(5))), veg = trace(data.v.filter((v) => v[0] < 2).map((v) => v.slice(1))), rows = trace(data.v.filter((v) => v[0] === 2).map((v) => v.slice(1)));
  const water = trace(data.w), by = (t) => data.r.filter((r) => r[0] === t), widths = (l) => [...new Set(l.map((r) => r[1]))].sort(num);
  // campagne, puis sol bâti autour des maisons et des rues
  const built = data.b.reduce((s, b) => s + Math.abs(area(b[5])), 0) / (4 * R * R - data.w.reduce((s, w) => s + Math.abs(area(w[0])), 0) * 0.98), dense = built > 0.24, wide = dense ? 0 : built > 0.14 ? 26 : 15;
  g.fillStyle = dense ? "#ecdfc8" : "#b9d489"; g.fillRect(-R, -R, 2 * R, 2 * R);
  if (data.o && !dense) line(trace(data.w.slice(-data.o)), 44, "#f4e2b4");
  if (!dense) tex(grain(Math.round(90 * k), [["#a9c878", 70, 5 * k], ["#c9dd9c", 60, 4 * k]]), null, 0.55);
  if (!dense) { line(homes, wide, "#ecdfc8"); line(strokes([...by(0), ...by(1)].map((r) => r[2])), 13, "#ecdfc8"); }
  tex(grain(Math.round(40 * k), [["#d8c8ac", 90, 0.5 * k], ["#f3e9d6", 90, 0.5 * k]]), null, 0.35);
  fill(trace(data.p), "#c3bfba");
  g.save(); g.clip(trace(data.p), "evenodd"); g.lineWidth = 0.25; g.strokeStyle = "rgba(255,255,255,.75)"; g.beginPath(); for (let x = -R; x < R; x += 2.6) for (let y = -R; y < R; y += 11) { g.moveTo(x, y); g.lineTo(x, y + 5); } g.stroke(); g.restore();
  line(veg, 1.4, "#8fb566"); fill(veg, "#a5cd72"); tex(grain(Math.round(50 * k), [["#94c062", 80, 2.4 * k], ["#b7da86", 70, 2 * k]]), veg, 0.8);
  fill(rows, "#c4cf86"); g.save(); g.clip(rows, "evenodd"); g.lineWidth = 1.3; g.strokeStyle = "#84a853"; g.beginPath(); for (let x = -2 * R; x < 2 * R; x += 3.4) { g.moveTo(x, -R); g.lineTo(x + R, R); } g.stroke(); g.restore();
  for (const f of data.s) { const p = trace([f]); fill(p, "#d9825b"); line(p, 0.5, "#fff6ea"); }
  const pave = () => {
    const soft = strokes(by(2).map((r) => r[2])), steps = strokes(by(3).map((r) => r[2])), foot = by(1), cars = by(0);
    line(soft, 2, "#efe1c4"); line(steps, 3, "#cdbd9f"); line(steps, 3, "#f6ecd9", [0.7, 0.8]);
    for (const w of widths(foot)) { const p = strokes(foot.filter((r) => r[1] === w).map((r) => r[2])); line(p, w + 2.4, "#cfb590"); line(p, w + 1.7, "#efd9b5"); }
    for (const w of widths(cars)) line(strokes(cars.filter((r) => r[1] === w).map((r) => r[2])), w + 3.8, "#b8aa95");
    for (const w of widths(cars)) line(strokes(cars.filter((r) => r[1] === w).map((r) => r[2])), w + 3.2, "#f4ecde");
    for (const w of widths(cars)) line(strokes(cars.filter((r) => r[1] === w).map((r) => r[2])), w + 0.4, "#86838a");
    for (const w of widths(cars)) line(strokes(cars.filter((r) => r[1] === w).map((r) => r[2])), w, "#9f9ca3");
    g.lineCap = "butt";
    for (const w of widths(cars)) if (w >= 5.5) line(strokes(cars.filter((r) => r[1] === w).map((r) => r[2])), 0.3, "rgba(255,255,255,.85)", [3, 4]);
    const ends = new Map(); for (const r of cars) for (const p of [r[2][0], r[2][r[2].length - 1]]) ends.set(p.join(), (ends.get(p.join()) || 0) + 1);
    g.fillStyle = "#fffaf0";
    for (const [, w, l] of cars) if (w >= 5) for (const s of [l, [...l].reverse()]) {
      const [a, b] = s, len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (ends.get(a.join()) < 3 || edge(a) || len < 11) continue;
      const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, d = w / 2 + 4;
      g.save(); g.translate(a[0] + ux * d, a[1] + uy * d); g.rotate(Math.atan2(uy, ux)); for (let q = -w / 2 + 0.35; q < w / 2 - 0.3; q += 1.1) g.fillRect(-1.3, q, 2.6, 0.55); g.restore();
    }
    g.lineCap = "round";
  };
  pave();
  for (const [w, a] of [[8, 0.07], [5, 0.09], [2.6, 0.13]]) line(homes, w, "rgba(70,48,44," + a + ")");
  fill(homes, "#8f7d6c");
  // l'eau est un trou dans le sol ; les ponts restent
  g.globalCompositeOperation = "destination-out"; fill(water, "#000"); g.globalCompositeOperation = "source-over";
  const over = data.r.filter((r) => r[0] < 3).flatMap((r) => { const o = []; for (let i = 0; i < r[2].length - 1; i++) { const a = r[2][i], b = r[2][i + 1], m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)); for (let q = 0; q < m; q++) { const c = [a[0] + (b[0] - a[0]) * (q + 0.5) / m, a[1] + (b[1] - a[1]) * (q + 0.5) / m]; if (data.w.some((p) => inPoly(p, ...c))) o.push([r[0], r[1], [[a[0] + (b[0] - a[0]) * q / m, a[1] + (b[1] - a[1]) * q / m], [a[0] + (b[0] - a[0]) * (q + 1) / m, a[1] + (b[1] - a[1]) * (q + 1) / m]]]); } } return o; });
  if (over.length) { const p = new Path2D(); for (const [t, w, [a, b]] of over) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, h = w / 2 + (t ? 1 : 1.7), nx = -(b[1] - a[1]) / l * h, ny = (b[0] - a[0]) / l * h, ex = (b[0] - a[0]) / l * 0.3, ey = (b[1] - a[1]) / l * 0.3; p.moveTo(a[0] + nx - ex, a[1] + ny - ey); p.lineTo(b[0] + nx + ex, b[1] + ny + ey); p.lineTo(b[0] - nx + ex, b[1] - ny + ey); p.lineTo(a[0] - nx - ex, a[1] - ny - ey); p.closePath(); } g.save(); g.clip(p); g.fillStyle = "#ecdfc8"; g.fillRect(-R, -R, 2 * R, 2 * R); pave(); g.restore(); }
  const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  // plan d'occupation à 1 m, pour semer les arbres au bon endroit
  const [, o] = sheet(700); o.fillStyle = "#0f0"; o.fill(trace(data.v.filter((v) => v[0] === 0).map((v) => v.slice(1))), "evenodd"); o.fillStyle = "#00f"; o.fill(trace(data.v.filter((v) => v[0] === 1).map((v) => v.slice(1))), "evenodd");
  o.strokeStyle = o.fillStyle = "#f00"; o.lineWidth = 3; o.fill(homes, "evenodd"); o.stroke(homes); o.fill(water, "evenodd"); o.stroke(water); for (const r of data.r) { o.lineWidth = r[1] + 2; o.stroke(strokes([r[2]])); }
  const px = o.getImageData(0, 0, 700, 700).data;
  return { map, over, use: (x, y) => { const i = (clamp(Math.floor(R - y), 0, 699) * 700 + clamp(Math.floor(x + R), 0, 699)) * 4; return px[i] > 60 ? 0 : px[i + 1] > 150 ? 1 : px[i + 2] > 150 ? 2 : 0; } };
}

/* ---------- matières ---------- */
const POP = "float k=clamp((uGrow-aB.x)/0.7,0.0,1.0); float e=max(0.002,1.0+2.9*pow(k-1.0,3.0)+1.9*pow(k-1.0,2.0)); ";
const facades = (mat, grow, south) => {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uGrow = grow; s.uniforms.uSouth = { value: south ? 1 : 0 };
    s.vertexShader = "attribute vec4 aA; attribute vec3 aB; uniform float uGrow; varying vec4 vA; varying float vS;\n" + s.vertexShader.replace("#include <begin_vertex>", "vec3 transformed=vec3(position); " + POP + "transformed.y=aB.y+(transformed.y-aB.y)*e; vA=aA; vS=aB.z;");
    if (mat.isMeshDepthMaterial) return;
    s.fragmentShader = "varying vec4 vA; varying float vS; uniform float uSouth;\nfloat bx(float d,float h,float w){return 1.0-smoothstep(h-w,h+w,d);}\nfloat rn(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}\n" + s.fragmentShader.replace("#include <color_fragment>", [
      "#include <color_fragment>",
      "vec2 fw=max(fwidth(vA.xy),vec2(.02)); float far=smoothstep(.55,1.5,max(fw.x,fw.y));",
      "if(vA.z>0.0){",
      " float y=vA.y, H=vA.z, L=vA.w; diffuseColor.rgb*=mix(.80,1.0,smoothstep(0.0,5.0,y)); diffuseColor.rgb*=1.0-.14*bx(abs(y-H+.15),.25,fw.y);",
      " if(vS>1.5){ if(L>4.0){ float n=floor(L/4.6),c=L/n,x=(fract(vA.x/c)-.5)*c; float w=bx(abs(x),.55,fw.x)*bx(abs(y-H*.5),H*.28,fw.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.27,.36),w*.75*(1.0-far)+far*.05); } }",
      " else if(L>2.6&&y>0.0&&y<H-.2){",
      "  float fl=max(1.0,floor((H+.5)/3.1)),fh=H/fl,n=floor(L/2.9),c=L/n; vec2 q=floor(vec2(vA.x/c,y/fh)); float x=(fract(vA.x/c)-.5)*c, v=(fract(y/fh)-.5)*fh; float r=rn(q+vS*37.0);",
      "  vec3 glass=mix(vec3(.23,.30,.40),vec3(.60,.72,.82),step(.62,r)*.8); vec3 sh=vS<.25?vec3(.36,.52,.60):vS<.5?vec3(.42,.55,.42):vS<.75?vec3(.62,.44,.34):vec3(.80,.80,.78);",
      "  vec3 col=diffuseColor.rgb; float in1=bx(abs(v),.86,fw.y);",
      "  if(q.y<.5&&H>7.0&&vS>.55){ float s=bx(abs(x),c*.40,fw.x)*bx(abs(v+.25),fh*.30,fw.y); col=mix(col,vec3(.27,.31,.38),s); vec3 aw=vS<.7?vec3(.78,.30,.22):vS<.85?vec3(.22,.44,.45):vec3(.90,.72,.36); col=mix(col,aw,bx(abs(v-fh*.27),.26,fw.y)*bx(abs(x),c*.44,fw.x)); }",
      "  else if(q.y<.5&&q.x==floor(vS*n)){ col=mix(col,sh*.8,bx(abs(x),.6,fw.x)*bx(abs(v+.35),1.15,fw.y)); }",
      "  else { col=mix(col,sh,bx(abs(x),1.08,fw.x)*in1*mix(.55,1.0,uSouth)*step(3.0,H)); col=mix(col,vec3(.96,.94,.90),bx(abs(x),.62,fw.x)*bx(abs(v),.92,fw.y)); col=mix(col,glass,bx(abs(x),.48,fw.x)*bx(abs(v),.78,fw.y)); }",
      "  diffuseColor.rgb=mix(col,diffuseColor.rgb*.93,far); } }",
      "else if(vA.z>-1.5&&vA.z<-.5){ float t=fract(vA.y/.95); diffuseColor.rgb*=1.0-.17*(1.0-far)*bx(abs(t-.5),.2,fw.y/.95); diffuseColor.rgb*=.96+.08*rn(floor(vA.xy/vec2(1.3,.95)))*(1.0-far); }",
      "else if(vA.z>-2.5&&vA.z<-1.5){ float t=fract(vA.x/1.4); diffuseColor.rgb*=1.0-.2*(1.0-far)*bx(abs(t-.5),.07,fw.x/1.4); }"].join("\n"));
  };
  return mat;
};
const popping = (mat, grow, sway) => { mat.onBeforeCompile = (s) => { s.uniforms.uGrow = grow; s.vertexShader = "attribute vec3 aB; uniform float uGrow;\n" + s.vertexShader.replace("#include <begin_vertex>", "vec3 transformed=vec3(position); " + POP + "transformed*=e;"); }; return mat; };
const boxes = (list) => {
  const pos = [], col = [], c = new T.Color();
  for (const [w, h, d, x, y, z, color, top = 1, front = 1] of list) {
    c.set(color); const g = new T.BoxGeometry(w, h, d).toNonIndexed(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getY(i) > 0 ? top : 1; pos.push(p.getX(i) * u * (p.getZ(i) > 0 ? front : 1) + x, p.getY(i) + y, p.getZ(i) * u + z); col.push(c.r, c.g, c.b); }
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
};
const crown = (r, list) => {
  const parts = [], col = [];
  const add = (g, color) => { const c = new T.Color(color), q = g.index ? g.toNonIndexed() : g; for (const v of q.attributes.position.array) parts.push(v); for (let i = 0; i < q.attributes.position.count; i++) col.push(c.r, c.g, c.b); };
  const trunk = new T.CylinderGeometry(0.3, 0.42, 3.2, 5); trunk.translate(0, 1.4, 0); add(trunk, "#9a7150");
  for (const [kind, s, y, x = 0, z = 0, sy = 1] of list) { const g = kind === "cone" ? new T.ConeGeometry(s, s * sy, 7) : new T.IcosahedronGeometry(s, 1); if (kind !== "cone") { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const j = 0.88 + 0.24 * hash(Math.round(p.getX(i) * 91 + p.getY(i) * 57 + p.getZ(i) * 23)); p.setXYZ(i, p.getX(i) * j, p.getY(i) * j * sy, p.getZ(i) * j); } } g.translate(x, y, z); add(g, "#ffffff"); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(parts, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
};

/* ---------- toits ---------- */
const split = (list, [a, b, c]) => {
  const out = [];
  for (const t of list) {
    const d = t.map((p) => a * p[0] + b * p[1] + c), up = [], dn = [];
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (d[i] >= -1e-6) up.push(t[i]); if (d[i] <= 1e-6) dn.push(t[i]); if (d[i] * d[j] < -1e-9) { const k = d[i] / (d[i] - d[j]), p = [t[i][0] + (t[j][0] - t[i][0]) * k, t[i][1] + (t[j][1] - t[i][1]) * k]; up.push(p); dn.push(p); } }
    for (const q of [up, dn]) for (let i = 1; i < q.length - 1; i++) if (Math.abs(area([q[0], q[i], q[i + 1]])) > 0.01) out.push([q[0], q[i], q[i + 1]]);
  }
  return out;
};
const cutEdge = (a, b, lines) => [0, ...lines.map(([p, q, c]) => { const d = p * a[0] + q * a[1] + c, e = p * b[0] + q * b[1] + c; return d * e < 0 ? d / (d - e) : -1; }).filter((t) => t > 0.01 && t < 0.99).sort(num), 1].map((t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
const bounds = (ring) => {
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.5) continue;
    const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, y] of ring) { const u = x * ux + y * uy, v = -x * uy + y * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const s = (u1 - u0) * (v1 - v0); if (!best || s < best.s) best = { s, ux, uy, cu: (u0 + u1) / 2, cv: (v0 + v1) / 2, L: (u1 - u0) / 2, W: (v1 - v0) / 2 };
  }
  if (best && best.W > best.L) best = turn(best);
  return best;
};
const turn = (o) => ({ s: o.s, ux: -o.uy, uy: o.ux, cu: o.cv, cv: -o.cu, L: o.W, W: o.L });
const inset = (rings, t) => {
  const out = [];
  for (const r of rings) {
    const n = r.length, q = r.map((p, i) => {
      const a = r[(i + n - 1) % n], b = r[(i + 1) % n], l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
      const n1 = [-(p[1] - a[1]) / l1, (p[0] - a[0]) / l1], n2 = [-(b[1] - p[1]) / l2, (b[0] - p[0]) / l2], m = 1 + n1[0] * n2[0] + n1[1] * n2[1];
      return m < 0.25 ? null : [p[0] + (n1[0] + n2[0]) / m * t, p[1] + (n1[1] + n2[1]) / m * t];
    });
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (!q[i] || !q[j] || (q[j][0] - q[i][0]) * (r[j][0] - r[i][0]) + (q[j][1] - q[i][1]) * (r[j][1] - r[i][1]) <= 0) return null; }
    out.push(q);
  }
  return area(out[0]) > area(rings[0]) * 0.25 ? out : null;
};

/* ---------- construction ---------- */
export function buildTown(town, data, lat, { grow, small, still }) {
  town.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); o.customDepthMaterial?.dispose(); } });
  town.clear();
  const south = lat < 45.6, land = terrain(data), time = { value: 0 }, c = new T.Color(), M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), Sc = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  const soil = ground(data, small ? 2048 : 4096), floor = land.y;
  const lam = (o) => new T.MeshLambertMaterial(o);
  const mesh = (g, m, o = {}) => { const q = new T.Mesh(g, m); q.receiveShadow = true; q.castShadow = !!o.cast; q.frustumCulled = false; town.add(q); return q; };
  const inWater = (x, y) => data.w.findIndex((p) => inPoly(p, x, y));

  // sol
  const m = 140, gp = [], gu = [], gi = [];
  for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) { const x = -R + 2 * R * i / m, y = -R + 2 * R * j / m; gp.push(x, floor(x, y), -y); gu.push(i / m, j / m); if (i < m && j < m) { const k = j * (m + 1) + i; gi.push(k, k + 1, k + m + 2, k, k + m + 2, k + m + 1); } }
  const gg = new T.BufferGeometry(); gg.setAttribute("position", new T.Float32BufferAttribute(gp, 3)); gg.setAttribute("uv", new T.Float32BufferAttribute(gu, 2)); gg.setIndex(gi); gg.computeVertexNormals();
  mesh(gg, lam({ map: soil.map, alphaTest: 0.5 }));

  // tranche du bloc : croûte, terre, roche
  const BOTTOM = -34, sp = [], sc = [], quad = (a, b, y0a, y0b, y1a, y1b, top, bot) => { for (const [p, y, k] of [[a, y1a, bot], [b, y1b, bot], [b, y0b, top], [a, y1a, bot], [b, y0b, top], [a, y0a, top]]) { sp.push(p[0], y, -p[1]); c.set(k); sc.push(c.r, c.g, c.b); } };
  for (const [sx, sy, dx, dy] of [[-R, -R, 1, 0], [R, -R, 0, 1], [R, R, -1, 0], [-R, R, 0, -1]]) for (let i = 0; i < 175; i++) {
    const a = [sx + dx * i * 4, sy + dy * i * 4], b = [sx + dx * (i + 1) * 4, sy + dy * (i + 1) * 4], mid = [(a[0] + b[0]) / 2 * 0.998, (a[1] + b[1]) / 2 * 0.998], w = inWater(...mid);
    const wave = (p, s) => Math.sin((p[0] + p[1] * 1.7) * 0.021 * s) * 2.6 + Math.sin((p[0] * 1.3 - p[1]) * 0.047 * s) * 1.4;
    let ya = floor(...a), yb = floor(...b);
    if (w >= 0) { ya = land.water(w, ...a); yb = land.water(w, ...b); quad(a, b, ya, yb, ya - 7, yb - 7, "#5fc3e4", "#2b86b8"); ya -= 7; yb -= 7; }
    else { quad(a, b, ya, yb, ya - 2, yb - 2, "#efe5d2", "#d9c8aa"); ya -= 2; yb -= 2; }
    const ra = Math.min(ya - 3, -13 + wave(a, 1)), rb = Math.min(yb - 3, -13 + wave(b, 1));
    quad(a, b, ya, yb, ra, rb, "#c08a5c", "#ad7649"); quad(a, b, ra, rb, Math.min(ra, BOTTOM), Math.min(rb, BOTTOM), "#94694a", "#7a553d");
  }
  const sg = new T.BufferGeometry(); sg.setAttribute("position", new T.Float32BufferAttribute(sp, 3)); sg.setAttribute("color", new T.Float32BufferAttribute(sc, 3)); sg.computeVertexNormals();
  mesh(sg, lam({ vertexColors: true, side: T.DoubleSide }));
  const sh = document.createElement("canvas"); sh.width = sh.height = 256; const shg = sh.getContext("2d"), gr = shg.createRadialGradient(128, 128, 60, 128, 128, 127); gr.addColorStop(0, "rgba(120,66,50,.34)"); gr.addColorStop(1, "rgba(120,66,50,0)"); shg.fillStyle = gr; shg.fillRect(0, 0, 256, 256);
  const shade = new T.Mesh(new T.PlaneGeometry(R * 2.75, R * 2.75), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sh), transparent: true, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.y = BOTTOM - 1; town.add(shade);

  // eau et quais
  const wp = [];
  data.w.forEach((rings, k) => { for (const t of tris(orient(rings))) for (const p of t) wp.push(p[0], land.water(k, ...p), -p[1]); });
  if (wp.length) {
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(wp, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(wp.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    const mat = lam({ color: "#3fb2dc", side: T.DoubleSide });
    mat.onBeforeCompile = (s) => {
      s.uniforms.uTime = time; s.vertexShader = "varying vec2 vP;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vP=position.xz;");
      s.fragmentShader = "varying vec2 vP; uniform float uTime;\nfloat h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}\n" + s.fragmentShader.replace("#include <color_fragment>",
        "#include <color_fragment>\n float a=ns(vP*.016+uTime*.02),b=ns(vP*vec2(.10,.19)+vec2(uTime*.35,uTime*.1)),d=ns(vP*vec2(.17,.11)-vec2(uTime*.22,-uTime*.3)); float fa=1.0-smoothstep(2.0,6.0,fwidth(vP.x)+fwidth(vP.y)); diffuseColor.rgb=mix(vec3(.10,.42,.66),vec3(.22,.68,.80),a); diffuseColor.rgb+=vec3(.55)*smoothstep(.055,.0,abs(b-d))*.38*fa; diffuseColor.rgb+=.05*b;");
    };
    mesh(g, mat);
  }

  // une seule géométrie pour les murs, toits, quais, ponts et clochers
  const G = { p: [], c: [], a: [], b: [] }; let dl = 0, bs = 0, sd = 0;
  const tone = (hex, k = 1) => c.set(hex).multiplyScalar(k);
  const put = (x, y, z, u, v, k, l) => { G.p.push(x, z, -y); G.c.push(c.r, c.g, c.b); G.a.push(u, v, k, l); G.b.push(dl, bs, sd); };
  const wall = (a, b, z0a, z0b, z1a, z1b, u, y0, H, L) => { const w = Math.hypot(b[0] - a[0], b[1] - a[1]); for (const [p, z, uu] of [[a, z0a, u], [b, z0b, u + w], [b, z1b, u + w], [a, z0a, u], [b, z1b, u + w], [a, z1a, u]]) put(p[0], p[1], z, uu, z - y0, H, L); };
  const delay = (x, y, n) => Math.min(1.5, Math.hypot(x, y) / R) + hash(n) * 0.2;
  data.w.forEach((rings, k) => { for (const r of rings) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length]; if (sameSide(a, b)) continue;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), q = Math.ceil(l / 9); tone("#d8c9b0"); dl = bs = sd = 0;
    for (let j = 0; j < q; j++) { const p = [a[0] + (b[0] - a[0]) * j / q, a[1] + (b[1] - a[1]) * j / q], e = [a[0] + (b[0] - a[0]) * (j + 1) / q, a[1] + (b[1] - a[1]) * (j + 1) / q]; wall(p, e, land.water(k, ...p) - 1, land.water(k, ...e) - 1, floor(...p) + 0.05, floor(...e) + 0.05, 0, 0, -3, 0); }
  } });
  const band = (a, b, w, zA, zB, hA, hB, color) => { // ruban épais : pontons, parapets, remparts
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w / 2, ny = (b[0] - a[0]) / l * w / 2, P = [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]], lo = [zA, zB, zB, zA], hi = [hA, hB, hB, hA];
    tone(color, 0.93); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; wall(P[i], P[j], lo[i], lo[j], hi[i], hi[j], 0, 0, -3, 0); }
    tone(color, 1.06); for (const i of [0, 1, 2, 0, 2, 3]) put(P[i][0], P[i][1], hi[i], 0, 0, -3, 0);
  };
  dl = 0.1; bs = 0;
  for (const [t, w, [a, b]] of soil.over) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, h = w / 2 + (t ? 1 : 1.7), nx = -(b[1] - a[1]) / l * h, ny = (b[0] - a[0]) / l * h; for (const s of [1, -1]) { const p = [a[0] + nx * s, a[1] + ny * s], q = [b[0] + nx * s, b[1] + ny * s]; band(p, q, 0.6, floor(...a) - 1.5, floor(...b) - 1.5, floor(...a) + 0.9, floor(...b) + 0.9, "#eadfca"); } }
  const moor = [];
  data.m.forEach(([k, g], n) => { for (let i = 0; i < g.length - 1; i++) {
    const a = g[i], b = g[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.5) continue;
    if (k === 3) { const w = inWater((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); if (w < 0) continue; const y = land.water(w, ...a); band(a, b, 2, y - 0.6, y - 0.6, y + 0.8, y + 0.8, "#c9a67c");
      for (let d = 2.5; d < l - 1; d += 4.6) for (const s of [1, -1]) { const x = a[0] + (b[0] - a[0]) * d / l - (b[1] - a[1]) / l * s * 6, yy = a[1] + (b[1] - a[1]) * d / l + (b[0] - a[0]) / l * s * 6; if (hash(n * 31 + d * 7 + s) > 0.16 && inWater(x, yy) >= 0 && moor.length < 500) moor.push([x, yy, y, Math.atan2(b[1] - a[1], b[0] - a[0]) + (s > 0 ? 0 : Math.PI)]); } }
    else { const h = k === 1 ? 7 : 1.4, q = Math.ceil(l / 10); for (let j = 0; j < q; j++) { const p = [a[0] + (b[0] - a[0]) * j / q, a[1] + (b[1] - a[1]) * j / q], e = [a[0] + (b[0] - a[0]) * (j + 1) / q, a[1] + (b[1] - a[1]) * (j + 1) / q], z = floor(...p), y = floor(...e); band(p, e, k === 1 ? 2.6 : 0.9, Math.min(z, y) - 6, Math.min(z, y) - 6, z + h, y + h, "#d9c9ad"); } }
  } });

  // bâtiments : matériau du toit d'après l'IGN, sinon celui des voisins
  const known = data.b.filter((b) => b[3] > 0 && b[3] < 4 && b[4] !== 3).map((b) => [b[5][0][0], b[5][0][1], b[3]]), mats = [0, 0, 0, 0]; known.forEach((k) => mats[k[2]]++);
  const usual = Math.max(...mats) ? mats.indexOf(Math.max(...mats)) : 1;
  const roofs = { 1: south ? ["#f0a06c", "#e88f5b", "#f5b283", "#e0926a", "#eea878"] : ["#dc7a58", "#cf6b4c", "#e58a68", "#c4644c", "#e2977a"], 2: ["#7f8ba6", "#8b97b0", "#74809b", "#98a3b8"], 3: ["#bcc8d6", "#c9d3de", "#b0bdcc", "#d3dbe3"], 4: ["#e6e0d4", "#dad4c8", "#efeade"] };
  const fronts = south ? ["#fff0d2", "#fde0b6", "#fff8e8", "#fbd6b2", "#ffe8d4", "#ffffff", "#f9d4ba"] : ["#fff6e6", "#faecd2", "#ffffff", "#f6e4c8", "#fff0e2", "#f7ecdd", "#f0dcc4"];
  const ways = data.r.filter((r) => r[0] < 2).flatMap((r) => r[2].slice(1).map((p, i) => { const a = r[2][i], l = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1; return [(a[0] + p[0]) / 2, (a[1] + p[1]) / 2, (p[0] - a[0]) / l, (p[1] - a[1]) / l]; }));
  const stacks = [], tops = [];
  data.b.forEach(([h, sol, rise, mat, kind, ...raw], n) => {
    const rings = orient(raw), o = bounds(rings[0]); if (!o) return;
    const s0 = Math.abs(area(rings[0])), ctr = [o.ux * o.cu - o.uy * o.cv, o.uy * o.cu + o.ux * o.cv]; let lo = Infinity, hi = -Infinity;
    for (const p of rings[0]) { const y = floor(...p); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const street = sol != null && Math.abs(sol - land.low - lo) < 8 ? sol - land.low : lo, eave = Math.max(street + h, hi + 1.5);
    dl = delay(...rings[0][0], n); bs = lo - 1; sd = kind === 1 ? 2 : hash(n * 5.3) * 0.99;
    if (!mat || mat > 4) { let best = 45, f = usual; for (const [x, y, k] of known) { const d = Math.hypot(x - ctr[0], y - ctr[1]); if (d < best) { best = d; f = k; } } mat = kind === 3 ? 4 : kind === 1 ? (south ? 1 : 2) : f; }
    // forme du toit
    const rect = s0 / Math.max(1, o.s), simple = rings.length === 1 && rect > 0.6; let r = rise == null ? null : rise, box = o, lines = [], f = () => 0, mode = "flat";
    if (kind < 5 && s0 > 14 && mat !== 4 && !(r != null && r < 0.7) && !(kind === 3 && (r || 0) < 1.5)) mode = kind === 2 && rings[0].length > 6 && rect < 0.92 && (r || 3) > 1.5 ? "cone" : simple && o.W < 24 ? "gable" : "band";
    if (mode === "gable") {
      if (o.L / o.W < 1.7 && ways.length) { let best = 1e9, w = null; for (const q of ways) { const d = (q[0] - ctr[0]) ** 2 + (q[1] - ctr[1]) ** 2; if (d < best) { best = d; w = q; } } if (Math.abs(w[2] * o.ux + w[3] * o.uy) < 0.6 && best < 1600) box = turn(o); }
      r = clamp(r == null ? box.W * (south ? 0.42 : 0.75) : r, box.W * 0.2, Math.min(box.W * 1.5, kind === 1 ? 16 : 9)); if (kind === 1) r = Math.max(r, Math.min(9, box.W * 0.8));
      const U = [box.ux, box.uy, -box.cu], W = [-box.uy, box.ux, -box.cv], hip = kind !== 1 && rect > 0.88 && box.L / box.W < 2.6 && hash(n * 9.1) < (south ? 0.18 : 0.34) && box.L > box.W;
      const uv = (p) => [U[0] * p[0] + U[1] * p[1] + U[2], W[0] * p[0] + W[1] * p[1] + W[2]];
      lines = [W]; if (hip) for (const a of [1, -1]) for (const b of [1, -1]) lines.push([U[0] * a + W[0] * b, U[1] * a + W[1] * b, U[2] * a + W[2] * b - (box.L - box.W)]);
      f = (p) => { const [u, v] = uv(p); return r * clamp(hip ? Math.min(1 - Math.abs(v) / box.W, (box.L - Math.abs(u)) / box.W) : 1 - Math.abs(v) / box.W, 0, 1); };
      if (mat !== 4 && s0 > 45 && kind === 0) for (const e of [0.82, -0.7]) { if (hip || hash(n * 3 + e) < 0.55) continue; const u = box.cu + box.L * e, v = box.cv + 0.5, p = [u * box.ux - v * box.uy, u * box.uy + v * box.ux]; if (inRing(rings[0], ...p)) stacks.push([p[0], p[1], eave + r - 0.7, Math.atan2(box.uy, box.ux), dl]); }
    }
    // façades
    const pale = kind === 1 || kind === 4 || kind === 2 || kind === 6 ? "#eadbbd" : kind === 3 ? "#e3e4e4" : fronts[Math.floor(hash(n * 2.7) * fronts.length)], shadeK = 0.95 + hash(n * 4.1) * 0.08;
    for (const ring of rings) { let u = 0; for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), q = mode === "gable" ? cutEdge(a, b, lines) : [a, b]; let uu = 0;
      tone(pale, shadeK);
      for (let j = 0; j < q.length - 1; j++) { wall(q[j], q[j + 1], bs, bs, eave + f(q[j]), eave + f(q[j + 1]), uu, street, eave - street, kind === 3 || kind === 5 ? 0 : L); uu += Math.hypot(q[j + 1][0] - q[j][0], q[j + 1][1] - q[j][1]); }
      u += L;
    } }
    // couverture
    const pal = roofs[mat] || roofs[4], tint = pal[Math.floor(hash(n * 13) * pal.length)], k = 0.95 + hash(n * 17) * 0.1, id = mat === 1 || mat === 2 ? -1 : mat === 3 ? -2 : -3; let peak = eave;
    tone(kind === 5 ? "#e8e6df" : kind === 6 ? "#e6d6b6" : tint, k);
    if (mode === "gable") { let t = tris(rings); for (const l of lines) t = split(t, l); for (const q of t) for (const p of q) { const u = box.ux * p[0] + box.uy * p[1], v = box.W - Math.abs(-box.uy * p[0] + box.ux * p[1] - box.cv); put(p[0], p[1], eave + f(p) + 0.02, u, v, id, 0); } peak = eave + r; }
    else if (mode === "cone") { const H = clamp(r == null ? 0 : r, o.W * 1.1, o.W * 2.4); rings[0].forEach((a, i) => { const b = rings[0][(i + 1) % rings[0].length]; put(a[0], a[1], eave, 0, 0, id, 0); put(b[0], b[1], eave, 2, 0, id, 0); put(ctr[0], ctr[1], eave + H, 1, H, id, 0); }); peak = eave + H; }
    else {
      let t = mode === "band" ? clamp(o.W * 0.45, 1.2, 5) : 0, q = null; const H = mode === "band" ? clamp(r == null ? 2.4 : r, 0.8, 5) : 0;
      for (let i = 0; i < 4 && t && !q; i++) { q = inset(rings, t); if (!q) t /= 1.8; }
      const inner = q || rings, z = q ? eave + H : eave;
      if (q) rings.forEach((ring, i) => ring.forEach((a, j) => { const l = (j + 1) % ring.length, b = ring[l], e = q[i][l], d = q[i][j], w = Math.hypot(b[0] - a[0], b[1] - a[1]), S = Math.hypot(t, H); for (const [p, y, u, v] of [[a, eave, 0, 0], [b, eave, w, 0], [e, z, w, S], [a, eave, 0, 0], [e, z, w, S], [d, z, 0, S]]) put(p[0], p[1], y, u, v, id, 0); }));
      if (q) tone(mat === 1 ? tint : "#c9ccd0", k * 1.05);
      for (const tr of tris(inner)) for (const p of tr) put(p[0], p[1], z, 0, 0, q && mat === 1 ? -1 : -3, 0);
      peak = z; if (mode === "flat" && s0 > 220 && kind < 5) for (let i = 0; i < 2; i++) { const p = [ctr[0] + (hash(n + i) - 0.5) * o.L * 0.9, ctr[1] + (hash(n * 2 + i) - 0.5) * o.W * 0.9]; if (inPoly(rings, ...p)) { band([p[0] - 1.6, p[1]], [p[0] + 1.6, p[1]], 2.4, eave, eave, eave + 1.7, eave + 1.7, "#cfcac0"); } }
    }
    tops.push([rings, peak, bs]);
  });
  const roofAt = (x, y) => { let z = floor(x, y); for (const [r, p] of tops) if (p > z && inPoly(r, x, y)) z = p; return z; };
  data.c.forEach(([x, y, z], n) => {
    const top = z - land.low, base = floor(x, y), H = top - base; if (H < 9) return;
    const sp = clamp(H * 0.36, 4, 22), w = clamp(H * 0.075, 1.9, 3.4), sq = (k) => [[x - k, y - k], [x + k, y - k], [x + k, y + k], [x - k, y + k]], A = sq(w), B = sq(w * 1.12), z1 = top - sp; dl = delay(x, y, n) + 0.25; bs = base - 1; sd = 2;
    tone("#efe1c4"); for (let i = 0; i < 4; i++) wall(A[i], A[(i + 1) % 4], bs, bs, z1, z1, 0, base, H - sp, 2 * w);
    tone(south ? "#cf8558" : "#5d677b"); for (let i = 0; i < 4; i++) { const a = B[i], b = B[(i + 1) % 4]; put(a[0], a[1], z1, 0, 0, -1, 0); put(b[0], b[1], z1, 2 * w, 0, -1, 0); put(x, y, top, w, sp, -1, 0); } for (const i of [0, 1, 2, 0, 2, 3]) put(B[i][0], B[i][1], z1, 0, 0, -3, 0);
    tops.push([[B], top, bs]);
  });
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(G.p, 3)); g.setAttribute("color", new T.Float32BufferAttribute(G.c, 3)); g.setAttribute("aA", new T.Float32BufferAttribute(G.a, 4)); g.setAttribute("aB", new T.Float32BufferAttribute(G.b, 3)); g.computeVertexNormals();
  mesh(g, facades(lam({ vertexColors: true, side: T.DoubleSide }), grow, south), { cast: true }).customDepthMaterial = facades(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }), grow, south);

  // arbres, cheminées, bateaux
  const many = (geo, list, setup, cast = true) => {
    if (!list.length) return null;
    const q = new T.InstancedMesh(geo, popping(lam({ vertexColors: true, flatShading: true }), grow), list.length), b = new Float32Array(list.length * 3);
    list.forEach((it, i) => { const [x, y, z, a, s, sy, color, d] = setup(it, i); M.compose(V.set(x, z, -y), Q.setFromAxisAngle(UP, a), Sc.set(s, sy, s)); q.setMatrixAt(i, M); q.setColorAt(i, c.set(color)); b[i * 3] = d; });
    geo.setAttribute("aB", new T.InstancedBufferAttribute(b, 3)); q.castShadow = cast; q.receiveShadow = true; q.frustumCulled = false; q.customDepthMaterial = popping(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), grow); town.add(q); return q;
  };
  const sets = [[], [], []], step = small ? 6.4 : 5.4;
  for (let x = -R + 3, n = 0; x < R - 3; x += step) for (let y = -R + 3; y < R - 3; y += step, n++) { const p = x + (hash(n) - 0.5) * 4.4, q = y + (hash(n + 0.5) - 0.5) * 4.4, u = soil.use(p, q); if (u) sets[u === 2 ? 2 : hash(n * 1.9) < (south ? 0.22 : 0.1) ? 1 : 0].push([p, q, n]); }
  const leaf = [["#7cba58", "#8fc962", "#6aa84f", "#a2cf66", "#5f9f55"], south ? ["#4f8a55", "#5b9660"] : ["#86b85a", "#75ab52"], ["#4c8a5f", "#5a9a69", "#417a55"]];
  [crown(3, [["ball", 3, 5.4, 0, 0, 0.95], ["ball", 2, 4.4, 1.7, 0.9, 0.9], ["ball", 1.9, 4.7, -1.5, -1.1, 0.9]]), crown(1.5, [["ball", 1.6, 6.4, 0, 0, 3]]), crown(2.4, [["cone", 3, 5.2, 0, 0, 1.6], ["cone", 2.2, 8, 0, 0, 1.6]])].forEach((geo, k) => many(geo, sets[k], ([x, y, n]) => { const s = 0.6 + hash(n * 2.3) * 0.6; return [x, y, floor(x, y) - 0.2, hash(n) * 6.3, s, s * (0.85 + hash(n * 3.3) * 0.35), leaf[k][Math.floor(hash(n * 5.7) * leaf[k].length)], delay(x, y, n) + 0.35]; }));
  many(boxes([[1.4, 1.8, 0.7, 0, 0.6, 0, "#dba98a"], [1.55, 0.2, 0.85, 0, 1.55, 0, "#f3e6d2"], [0.32, 0.45, 0.32, -0.35, 1.85, 0, "#c9714d"], [0.32, 0.45, 0.32, 0.35, 1.85, 0, "#c9714d"]]), stacks.slice(0, 2600), ([x, y, z, a, d]) => [x, y, z, a, 1, 1, "#ffffff", d + 0.5]);
  const hull = boxes([[2.5, 1.1, 7.6, 0, 0.45, 0, "#ffffff", 1.12, 0.5], [2.2, 0.16, 6.6, 0, 1.05, -0.2, "#d8b98d", 1, 0.55], [1.5, 0.8, 2.4, 0, 1.5, -0.6, "#f6f8fb", 0.8], [1.55, 0.3, 1.9, 0, 1.55, -0.5, "#4a6278"], [0.14, 9, 0.14, 0, 5.4, 0.6, "#e8e4da"], [0.12, 0.12, 3.4, 0, 2.3, -1, "#e8e4da"]]);
  const fleet = many(hull, moor, ([x, y, z, a], i) => [x, y, z, a, 0.75 + hash(i) * 0.45, 0.75 + hash(i) * 0.45, ["#ffffff", "#ffffff", "#f4f1ea", "#cfe2ee", "#e9b7a4", "#9fc3d6"][Math.floor(hash(i * 7) * 6)], 1.2 + hash(i) * 0.6]);

  // voitures : elles suivent les vraies rues
  const lanes = data.r.filter((r) => r[0] === 0 && r[1] >= 3).map(([, w, l]) => { const d = [0]; for (let i = 1; i < l.length; i++) d.push(d[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); return { w, l, d, len: d[d.length - 1] }; }).filter((l) => l.len > 6);
  const from = new Map(); lanes.forEach((l, i) => { for (const [p, dir] of [[l.l[0], 1], [l.l[l.l.length - 1], -1]]) { const k = p.join(); if (!from.has(k)) from.set(k, []); from.get(k).push([i, dir]); } });
  const total = lanes.reduce((s, l) => s + l.len, 0), cars = [];
  for (let i = 0, k = Math.min(small ? 34 : 60, Math.floor(total / 110)); i < k; i++) { let q = hash(i * 3.7) * total, j = 0; while (j < lanes.length - 1 && q > lanes[j].len) q -= lanes[j++].len; cars.push({ j, s: q, dir: hash(i) > 0.5 ? 1 : -1, v: 6 + hash(i * 9) * 5, a: null }); }
  const auto = many(boxes([[2.5, 0.05, 5, 0, 0.07, 0, "#5b5660"], [1.9, 0.75, 4.3, 0, 0.75, 0, "#ffffff"], [1.7, 0.7, 2.3, 0, 1.45, -0.2, "#36424f", 0.82], [1.4, 0.08, 1.7, 0, 1.84, -0.2, "#ffffff"]]), cars, (_, i) => [0, 0, -999, 0, 1.2, 1.2, ["#f4f4f2", "#e2533a", "#3f6fb0", "#2f3640", "#f0c14d", "#d5dade", "#8fb8a0"][i % 7], 1.9], false);
  if (auto) auto.receiveShadow = true;
  const drive = (dt) => {
    cars.forEach((k, i) => {
      let l = lanes[k.j]; k.s += k.v * dt * k.dir;
      if (k.s < 0 || k.s > l.len) { const e = k.s < 0 ? l.l[0] : l.l[l.l.length - 1], next = (from.get(e.join()) || []).filter(([j]) => j !== k.j); const o = next.length ? next[Math.floor(Math.random() * next.length)] : [k.j, k.s < 0 ? 1 : -1]; k.j = o[0]; k.dir = o[1]; l = lanes[k.j]; k.s = k.dir > 0 ? 0 : l.len; }
      let q = 1; while (q < l.d.length - 1 && l.d[q] < k.s) q++;
      const a = l.l[q - 1], b = l.l[q], w = l.d[q] - l.d[q - 1] || 1, t = (k.s - l.d[q - 1]) / w, ux = (b[0] - a[0]) / w * k.dir, uy = (b[1] - a[1]) / w * k.dir, off = l.w >= 4.5 ? l.w / 4 : 0, x = a[0] + (b[0] - a[0]) * t + uy * off, y = a[1] + (b[1] - a[1]) * t - ux * off, ang = Math.atan2(ux, -uy);
      let da = k.a == null ? 9 : ang - k.a; da = Math.atan2(Math.sin(da), Math.cos(da)); k.a = k.a == null ? ang : k.a + da * Math.min(1, dt * 9);
      M.compose(V.set(x, floor(x, y) + 0.05, -y), Q.setFromAxisAngle(UP, k.a), Sc.set(1.2, 1.2, 1.2)); auto.setMatrixAt(i, M);
    });
    if (auto) auto.instanceMatrix.needsUpdate = true;
  };
  drive(0.01);
  const labels = data.l.slice(0, small ? 5 : 8).map(([name, x, y]) => { let z = roofAt(x, y); if (z < floor(x, y) + 3) for (const [dx, dy] of [[8, 0], [-8, 0], [0, 8], [0, -8]]) z = Math.max(z, roofAt(x + dx, y + dy)); for (const [cx, cy, cz] of data.c) if (Math.hypot(cx - x, cy - y) < 26) z = Math.max(z, cz - land.low); return { name, pos: new T.Vector3(x, z + 3, -y), aim: new T.Vector3(x, (z + floor(x, y)) / 2, -y), h: z - floor(x, y) }; });
  const p3 = new T.Vector3();
  return {
    labels, mid: floor(0, 0), high: tops.reduce((s, t) => Math.max(s, t[1]), 0),
    tick(dt) { time.value += dt; if (!still) drive(dt); if (fleet) fleet.position.y = Math.sin(time.value * 1.1) * 0.12; },
    pick(ray) { for (let d = 20; d < 6000; d += 5) { ray.at(d, p3); if (Math.abs(p3.x) < R && Math.abs(p3.z) < R && p3.y < roofAt(p3.x, -p3.z)) return p3.clone(); if (p3.y < -40) return null; } return null; },
  };
}
