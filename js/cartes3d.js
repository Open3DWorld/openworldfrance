// quatre objets 3D pour la section « objectif » : un seul contexte WebGL, rendu recopié dans chaque carte visible
import * as T from "../vendor/three.module.min.js";

const cartes = [...document.querySelectorAll("[data-obj]")];
const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
let R = null;
const moteur = () => {
  if (R) return R;
  R = new T.WebGLRenderer({ antialias: true, alpha: true });
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  return R;
};
const lam = (c, o) => new T.MeshLambertMaterial({ color: c, ...o });
const bloc = (w, h, d, dessus, x = 0, y = 0, z = 0) => {
  const cote = lam("#b98a5e");
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), [cote, cote, lam(dessus), cote, cote, cote]);
  m.position.set(x, y - h / 2, z); m.receiveShadow = true; return m;
};

async function modele(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url);
  const buf = await res.arrayBuffer(), n = new DataView(buf).getUint32(0, true);
  const H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n;
  const tl = new T.TextureLoader();
  const tex = await Promise.all(H.tex.map(async (t) => {
    const x = await tl.loadAsync(t.url);
    x.colorSpace = T.SRGBColorSpace; x.wrapS = t.ws; x.wrapT = t.wt; x.repeat.fromArray(t.r); x.offset.fromArray(t.o); x.anisotropy = 4;
    return x;
  }));
  const g = new T.Group();
  const at = (Type, o, size, norm) => new T.BufferAttribute(new Type(buf, base + o[0], o[1]), size, norm);
  for (const q of H.parts) {
    const geo = new T.BufferGeometry(), M = q.mat;
    geo.setAttribute("position", at(Int16Array, q.p, 3, true));
    geo.setAttribute("normal", at(Int8Array, q.n, 3, true));
    if (q.u) geo.setAttribute("uv", at(Float32Array, q.u, 2));
    if (q.c) geo.setAttribute("color", at(Uint8Array, q.c, 3, true));
    const mesh = new T.Mesh(geo, lam(M.c, { map: M.t == null ? null : tex[M.t], transparent: M.tr, opacity: M.op, alphaTest: M.at, side: M.s, vertexColors: M.vc, flatShading: !!M.f, depthWrite: !M.tr }));
    mesh.castShadow = !M.tr; mesh.receiveShadow = true; g.add(mesh);
  }
  g.scale.setScalar(H.m);
  return [g, H];
}

/* ---- les quatre scènes ---- */
const scenes = {
  async glacier(o) {
    const G = 193, L = 100;
    const img = (u) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = u; });
    const [buf, avant, apres] = await Promise.all([fetch("a/glacier3d.bin").then((r) => r.arrayBuffer()), img("a/glacier3d-1950.webp"), img("a/glacier3d-now.webp")]);
    const h = new Uint16Array(buf), Y = (m) => ((m - 2300) / 4000) * L * 1.15;
    const cv = document.createElement("canvas"); cv.width = cv.height = 1024;
    const c2 = cv.getContext("2d");
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const peindre = (k) => { c2.globalAlpha = 1; c2.drawImage(avant, 0, 0, 1024, 1024); c2.globalAlpha = k; c2.drawImage(apres, 0, 0, 1024, 1024); tex.needsUpdate = true; };
    peindre(0);
    const geo = new T.PlaneGeometry(L, L, G - 1, G - 1); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position; let bas = 1e9;
    for (let i = 0; i < pos.count; i++) { const y = Y(h[i]); pos.setY(i, y); bas = Math.min(bas, y); }
    geo.computeVertexNormals();
    o.objet.add(new T.Mesh(geo, lam("#ffffff", { map: tex })));
    const pied = bas - 7, flancs = [];
    const bord = (idx) => { for (let a = 0; a < G - 1; a++) { const i = idx(a), j = idx(a + 1), p = [pos.getX(i), pos.getY(i), pos.getZ(i)], q = [pos.getX(j), pos.getY(j), pos.getZ(j)]; flancs.push(...p, p[0], pied, p[2], ...q, ...q, p[0], pied, p[2], q[0], pied, q[2]); } };
    bord((a) => a); bord((a) => (G - 1) * G + a); bord((a) => a * G); bord((a) => a * G + G - 1);
    const f = new T.BufferGeometry(); f.setAttribute("position", new T.Float32BufferAttribute(flancs, 3)); f.computeVertexNormals();
    o.objet.add(new T.Mesh(f, lam("#9a9187", { side: T.DoubleSide, flatShading: true })));
    o.objet.position.y = -pied;
    o.vue = { yaw: 0.28, amp: 0.32, pitch: 0.72 };
    o.ombres = false;
    let k = 0, but = 0, t = 0;
    o.etat = (i) => { but = i; };
    o.anime = (dt) => {
      if (!o.touche && !calme) { t += dt; const v = Math.floor(t / 3.2) % 2; if (v !== but) { but = v; o.marque(v); } }
      if (k !== but) { k = but > k ? Math.min(1, k + dt * 1.6) : Math.max(0, k - dt * 1.6); peindre(k); }
    };
  },

  async arc(o) {
    const [m] = await modele("models/arc.bin");
    o.objet.add(m, bloc(22, 2.2, 28, "#e4dcc9"));
    o.objet.position.y = 2.2;
    o.vue = { yaw: Math.PI / 2 - 0.45, amp: 0.42, pitch: 0.3 };
    const spots = [-1, 1].map((s) => { const l = new T.PointLight("#ffb561", 0, 40, 1.6); l.position.set(s * 8, 3, 0); o.scene.add(l); return l; });
    let k = 0, but = 0;
    o.etat = (i) => { but = i; };
    o.anime = (dt) => {
      if (k === but) return;
      k = but > k ? Math.min(1, k + dt * 1.8) : Math.max(0, k - dt * 1.8);
      o.ciel.intensity = 2.1 - 1.75 * k; o.soleil.intensity = 1.7 - 1.55 * k;
      for (const l of spots) l.intensity = 190 * k;
      o.el.classList.toggle("nuit", k > 0.5);
    };
  },

  async eau(o) {
    const [m, H] = await modele("models/eau.bin");
    const [w, , d] = H.taille;
    o.objet.add(m, bloc(w + 10, 5, d + 16, "#b9cf94"));
    const A = new T.Vector3().fromArray(H.extra.a), B = new T.Vector3().fromArray(H.extra.b), dir = B.clone().sub(A), long = dir.length();
    const rot = Math.atan2(-dir.z, dir.x);
    const lit = new T.Mesh(new T.BoxGeometry(long, 0.35, 2.3), lam("#3fa9e6"));
    lit.position.copy(A).add(B).multiplyScalar(0.5); lit.rotation.y = rot; o.objet.add(lit);
    const flots = Array.from({ length: 14 }, () => { const q = new T.Mesh(new T.BoxGeometry(2.4, 0.4, 2.4), lam("#d4f0ff")); q.rotation.y = rot; o.objet.add(q); return q; });
    o.objet.position.y = 5;
    o.vue = { yaw: -0.5, amp: 0.2, pitch: 0.34 };
    let coule = 1, t = 0;
    o.etat = (i) => { coule = i === 0 ? 1 : 0; if (coule) t = 0; lit.visible = !!coule; flots.forEach((q) => (q.visible = !!coule)); };
    o.anime = (dt) => {
      if (!coule) return;
      t += dt;
      flots.forEach((q, i) => { const u = (i / flots.length + t * 0.11) % 1; q.position.copy(A).addScaledVector(dir, u); q.position.y += 0.3; });
    };
    o.anime(0);
  },

  async place(o) {
    const [m] = await modele("models/fontaine.bin");
    m.scale.multiplyScalar(1.45);
    o.objet.add(bloc(32, 2.2, 32, "#e8dfcd"), m);
    const joint = lam("#d8cdb6");
    for (let i = -12; i <= 12; i += 6) for (const horiz of [0, 1]) { const l = new T.Mesh(new T.BoxGeometry(horiz ? 32 : 0.16, 0.04, horiz ? 0.16 : 32), joint); l.position.set(horiz ? 0 : i, 0.02, horiz ? i : 0); l.receiveShadow = true; o.objet.add(l); }
    const plus = new T.Group(); o.objet.add(plus);
    const tronc = lam("#8a6a4c"), feuilles = ["#6fae5b", "#83bd62", "#5c9c52"].map((c) => lam(c, { flatShading: true }));
    [[-12.5, -12.5], [-4.5, -13.5], [4.5, -13.5], [12.5, -12.5], [-13.5, -3.5], [13.5, -3.5], [-13.5, 6], [13.5, 6]].forEach(([x, z], i) => {
      const a = new T.Group(); a.position.set(x, 0, z);
      const t = new T.Mesh(new T.CylinderGeometry(0.28, 0.4, 3, 7), tronc); t.position.y = 1.5;
      const f = new T.Mesh(new T.IcosahedronGeometry(2.5 + (i % 3) * 0.3, 1), feuilles[i % 3]); f.position.y = 4.4;
      t.castShadow = f.castShadow = true; a.add(t, f); plus.add(a);
    });
    const bois = lam("#b5733f"), fer = lam("#3d4048");
    for (const [x, z, r] of [[-11.2, 3, Math.PI / 2], [11.2, 3, -Math.PI / 2], [0, -11.2, 0], [-6, 12.6, Math.PI], [6, 12.6, Math.PI]]) {
      const b = new T.Group(); b.position.set(x, 0, z); b.rotation.y = r;
      const assise = new T.Mesh(new T.BoxGeometry(3.6, 0.25, 1.1), bois); assise.position.y = 0.75;
      const dos = new T.Mesh(new T.BoxGeometry(3.6, 0.8, 0.2), bois); dos.position.set(0, 1.35, -0.55);
      b.add(assise, dos);
      for (const s of [-1.5, 1.5]) { const p = new T.Mesh(new T.BoxGeometry(0.2, 0.7, 0.9), fer); p.position.set(s, 0.35, 0); b.add(p); }
      b.traverse((c) => (c.castShadow = true)); plus.add(b);
    }
    o.objet.position.y = 2.2;
    o.vue = { yaw: 0.6, amp: 0.5, pitch: 0.55 };
    let k = 0, but = 0, t = 0;
    plus.visible = false;
    o.etat = (i) => { but = i; };
    o.anime = (dt) => {
      if (!o.touche && !calme) { t += dt; const v = Math.floor(t / 3.6) % 2; if (v !== but) { but = v; o.marque(v); } }
      if (k === but) return;
      k = but > k ? Math.min(1, k + dt * 1.8) : Math.max(0, k - dt * 1.8);
      plus.visible = k > 0;
      for (const a of plus.children) a.scale.setScalar(k * k * (3 - 2 * k) || 0.001);
    };
  },
};

/* ---- mise en route, boucle, gestes ---- */
const etats = new Map();
/* distance pour que tout l'objet tienne dans la carte, vu sous cet angle */
function recul(o, yaw) {
  const b = o.boite, { pitch } = o.vue, tv = Math.tan((o.cam.fov * Math.PI) / 360), th = tv * o.cam.aspect;
  const f = new T.Vector3(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  const r = new T.Vector3().crossVectors(f, new T.Vector3(0, 1, 0)).normalize(), u = new T.Vector3().crossVectors(r, f);
  let dist = 0;
  for (let i = 0; i < 8; i++) {
    const p = new T.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(o.centre);
    dist = Math.max(dist, Math.abs(p.dot(r)) / th - p.dot(f), Math.abs(p.dot(u)) / tv - p.dot(f));
  }
  return dist * 1.02;
}
function cadrer(o) {
  const b = o.boite || (o.boite = new T.Box3().setFromObject(o.objet)), c = (o.centre = b.getCenter(new T.Vector3()));
  const { yaw, amp } = o.vue;
  o.dist = Math.max(...[-1, -0.5, 0, 0.5, 1].map((k) => recul(o, yaw + k * amp)));
  o.cam.near = o.dist / 20; o.cam.far = o.dist * 5;
  const s = b.getSize(new T.Vector3()).length() * 0.6;
  o.soleil.position.set(c.x - s * 0.7, c.y + s * 1.1, c.z + s * 0.8); o.soleil.target.position.copy(c);
  Object.assign(o.soleil.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.5, far: s * 4 });
  o.soleil.shadow.camera.updateProjectionMatrix();
}

async function monter(el) {
  const o = { el, ecran: el.querySelector("canvas"), scene: new T.Scene(), objet: new T.Group(), cam: new T.PerspectiveCamera(28, 4 / 3, 1, 1000), tour: 0, temps: 0, touche: false, ombres: true, pret: false };
  etats.set(el, o);
  const boutons = [...el.querySelectorAll(".seg button")];
  o.marque = (i) => boutons.forEach((b, n) => b.setAttribute("aria-pressed", String(n === i)));
  o.ciel = new T.HemisphereLight("#ffffff", "#b9a895", 2.1);
  o.soleil = new T.DirectionalLight("#fff0d8", 1.7);
  o.soleil.shadow.mapSize.set(1024, 1024); o.soleil.shadow.bias = -0.0006; o.soleil.shadow.normalBias = 0.05;
  o.scene.add(o.ciel, o.soleil, o.soleil.target, o.objet);
  try { await scenes[el.dataset.obj](o); } catch (e) { console.error("objet", el.dataset.obj, e); el.classList.add("vide"); return; }
  o.soleil.castShadow = o.ombres;
  o.cam.aspect = o.ecran.clientWidth / o.ecran.clientHeight || 4 / 3; cadrer(o); o.cam.updateProjectionMatrix();
  boutons.forEach((b, i) => b.addEventListener("click", () => { o.touche = true; o.marque(i); o.etat(i); o.sale = true; }));
  let x0 = null;
  o.ecran.addEventListener("pointerdown", (e) => { x0 = e.clientX; o.glisse = true; o.ecran.setPointerCapture(e.pointerId); });
  o.ecran.addEventListener("pointermove", (e) => { if (x0 === null) return; o.tour -= (e.clientX - x0) * 0.008; x0 = e.clientX; o.sale = true; });
  for (const t of ["pointerup", "pointercancel"]) o.ecran.addEventListener(t, () => { x0 = null; o.glisse = false; });
  o.pret = true; o.sale = true; el.classList.add("pret");
}

function dessiner(o, dt) {
  o.anime(dt);
  if (!calme && !o.glisse) o.temps += dt;
  const d = Math.min(devicePixelRatio, 1.75), w = Math.round(o.ecran.clientWidth * d), h = Math.round(o.ecran.clientHeight * d);
  if (!w || !h) return;
  if (o.ecran.width !== w || o.ecran.height !== h) { o.ecran.width = w; o.ecran.height = h; o.cam.aspect = w / h; cadrer(o); o.cam.updateProjectionMatrix(); }
  const M = moteur(), s = M.getSize(new T.Vector2());
  if (s.x !== w || s.y !== h) M.setSize(w, h, false);
  const yaw = o.vue.yaw + Math.sin(o.temps * 0.42) * o.vue.amp + o.tour, p = o.vue.pitch;
  const dist = o.tour ? Math.max(o.dist, recul(o, yaw)) : o.dist; // on recule seulement si le geste l'exige
  o.cam.position.set(o.centre.x + Math.sin(yaw) * Math.cos(p) * dist, o.centre.y + Math.sin(p) * dist, o.centre.z + Math.cos(yaw) * Math.cos(p) * dist);
  o.cam.lookAt(o.centre);
  M.render(o.scene, o.cam);
  const g = o.ecran.getContext("2d"); g.clearRect(0, 0, w, h); g.drawImage(M.domElement, 0, 0);
}

const vues = new Set();
let tourne = false, avant = 0;
function boucle(t) {
  if (!vues.size) { tourne = false; return; }
  requestAnimationFrame(boucle);
  if (t - avant < 32) return;
  const dt = Math.min(0.1, (t - avant) / 1000); avant = t;
  for (const el of vues) {
    const o = etats.get(el);
    if (!o || !o.pret) continue;
    if (calme && !o.sale) continue;
    dessiner(o, calme ? 1 : dt); o.sale = false;
  }
}
const proche = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { proche.unobserve(e.target); monter(e.target); } }, { rootMargin: "700px 0px" });
const visible = new IntersectionObserver((es) => {
  for (const e of es) e.isIntersecting ? vues.add(e.target) : vues.delete(e.target);
  if (vues.size && !tourne) { tourne = true; requestAnimationFrame(boucle); }
});
for (const el of cartes) { proche.observe(el); visible.observe(el); }
