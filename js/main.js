import * as T from "../vendor/three.module.min.js";
import { loadCity, R } from "./geo.js";
import { buildTown } from "./ville.js";

const $ = (s) => document.querySelector(s);
const root = document.documentElement, canvas = $("#gl");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(32, 1, 1, 8000);
const hemi = new T.HemisphereLight(0xffffff, 0xe6d5c3, 1.9);
const sun = new T.DirectionalLight(0xfff0d8, 2.1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0006;
scene.add(hemi, sun, sun.target);
const france = new T.Group(), town = new T.Group();
scene.add(france, town);

let mode = "france", t0 = performance.now(), born = 0, spin = 0, drag = 0, lift = 0, zoom = 1, current = null, life = null, focus = null, swoop = false, spots = [];
const grow = { value: 0 };
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const ease = (x) => { x = Math.min(1, Math.max(0, x)); const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };

/* ---------- données ---------- */
const [projects, deps, relief] = await Promise.all([
  fetch("data/projects.json").then((r) => r.json()),
  fetch("data/departements.min.json").then((r) => r.json()),
  new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = "data/relief.png"; }),
]);
projects.push({ titre: "Montpellier en Pocket 3D", commune: "Montpellier", auteur: "Enzo Valvasori", lat: 43.6087, lon: 3.8797, medias: [], demoUrl: "https://montpellier.openworldfrance.fr/", connectee: true });
const slug = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
const PAGES = new Set(["ajaccio", "arcachon", "artix", "boulogne-billancourt", "caen", "chalons-en-champagne", "grenoble", "langeais", "le-mont-saint-michel", "lyon", "marseille", "montpellier", "paris", "provins", "rouen", "sant-antonino", "toulouse"]);
const PAGE = PAGES.has(location.pathname.slice(1)) ? location.pathname.slice(1) : "";
const places = new Map();
for (const p of projects) {
  if (p.lat == null || !p.commune) continue;
  const k = slug(p.commune);
  if (!places.has(k)) places.set(k, { key: k, name: p.commune, lat: p.lat, lon: p.lon, list: [] });
  places.get(k).list.push(p);
}
const baked = new Set(["ajaccio", "arcachon", "artix", "boulogne-billancourt", "caen", "chalons-en-champagne", "grenoble", "langeais", "le-mont-saint-michel", "lyon", "marseille", "montpellier", "paris", "provins", "rouen", "sant-antonino", "toulouse"]);

/* ---------- la France en hexagones ---------- */
const K = 10, CX = 2.4, CY = 46.6, CO = Math.cos(CY * Math.PI / 180);
const P = (lon, lat) => [(lon - CX) * CO * K, -(lat - CY) * K];
const polys = deps.filter((q) => !String(q.c).startsWith("97")).flatMap((q) => q.r);
const boxes = polys.map((r) => r.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [999, 999, -999, -999]));
const inside = (x, y) => polys.some((r, k) => {
  const b = boxes[k];
  if (x < b[0] || y < b[1] || x > b[2] || y > b[3]) return false;
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if (r[i][1] > y !== r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
});
const cv = document.createElement("canvas"); cv.width = relief.width; cv.height = relief.height;
const cx = cv.getContext("2d", { willReadFrequently: true }); cx.drawImage(relief, 0, 0);
const px = cx.getImageData(0, 0, cv.width, cv.height).data;
const elev = (lon, lat) => {
  const i = Math.round((lon + 5.4) / 15.2 * (cv.width - 1)), j = Math.round((51.3 - lat) / 10.1 * (cv.height - 1));
  return (px[(j * cv.width + i) * 4] || 0) / 255;
};
const S = 0.56, cells = [];
for (let row = 0, z = -48; z < 56; row++, z += S * 1.5) for (let x = -55 + (row % 2) * S * 0.866; x < 55; x += S * 1.732) {
  const lon = x / (CO * K) + CX, lat = CY - z / K;
  if (!inside(lon, lat)) continue;
  const e = elev(lon, lat);
  let near = 99;
  for (const p of places.values()) { const [a, b] = P(p.lon, p.lat); near = Math.min(near, Math.hypot(a - x, b - z)); }
  cells.push({ x, z, h: 0.7 + e * e * 11 + e * 1.5, e, near, i: cells.length });
}
/* ---------- totem de Montpellier : la fontaine des Trois Grâces ---------- */
// posé un peu au nord de la ville pour ne pas déborder sur la mer ; les hexagones dessous forment une place plane
const [tmx, tmz] = P(3.8797, 43.6087), TX = tmx, TZ = tmz - 5.2, TS = 1.9, TH = 8.58;
const under = cells.filter((c) => Math.hypot(c.x - TX, c.z - TZ) < 3.4 * TS + S);
const TY = under.map((c) => c.h).sort((a, b) => a - b)[under.length >> 1];
under.forEach((c) => { c.h = TY; c.near = Math.min(c.near, 2); });
const totem = new T.Mesh(new T.BufferGeometry(), new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
totem.position.set(TX, TY + 0.9, TZ); totem.visible = false; totem.castShadow = totem.receiveShadow = true;
france.add(totem);
fetch("data/totem-montpellier.bin").then((r) => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then((buf) => {
  const [nv, ni] = new Uint32Array(buf, 0, 2), xyz = new Int16Array(buf, 8, nv * 3), rgb = new Uint8Array(buf, 8 + nv * 6, nv * 3);
  const colors = new Float32Array(nv * 3), k = new T.Color();
  for (let i = 0; i < nv * 3; i += 3) k.setRGB(rgb[i] / 255, rgb[i + 1] / 255, rgb[i + 2] / 255, T.SRGBColorSpace).toArray(colors, i);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(Float32Array.from(xyz, (v) => v / 1000), 3));
  g.setAttribute("color", new T.BufferAttribute(colors, 3));
  g.setIndex(new T.BufferAttribute(new Uint16Array(buf, (8 + nv * 9 + 3) & ~3, ni), 1));
  totem.geometry = g; totem.visible = true;
}).catch((e) => console.error("totem", e));

const hexGeo = new T.CylinderGeometry(S * 0.93, S * 0.93, 1, 6); hexGeo.translate(0, 0.5, 0);
const hexes = new T.InstancedMesh(hexGeo, new T.MeshLambertMaterial(), cells.length);
hexes.castShadow = hexes.receiveShadow = true;
france.add(hexes);
const M = new T.Matrix4(), col = new T.Color();
const tint = (c) => {
  const lit = c.near < 3.6 + hash(c.i) * 1.8;
  if (!lit) return col.set(c.e > 0.5 ? "#f4f6fb" : "#d9deea").offsetHSL(0, 0, (hash(c.i) - 0.5) * 0.025);
  if (c.near < 1.1) return col.set("#ff4d2e");
  const pal = c.e > 0.56 ? "#f7f9ff" : c.e > 0.36 ? "#b9a477" : hash(c.i * 3) > 0.82 ? "#f2c94c" : hash(c.i * 7) > 0.5 ? "#4fbf67" : "#86d25a";
  return col.set(pal);
};
const paint = () => { cells.forEach((c, i) => hexes.setColorAt(i, tint(c))); hexes.instanceColor.needsUpdate = true; };
let settled = false;
const rise = (t) => {
  if (settled) return;
  cells.forEach((c, i) => {
    const k = still ? 1 : ease((t - 0.1 - (c.x + c.z + 100) * 0.006) / 0.8);
    M.makeScale(1, Math.max(0.001, c.h * k + (c.near < 3.6 ? 0.9 * k : 0)), 1).setPosition(c.x, 0, c.z);
    hexes.setMatrixAt(i, M);
  });
  hexes.instanceMatrix.needsUpdate = true;
  settled = still || t > 3;
};

/* ---------- navigation ---------- */
const pins = [...places.values()].sort((a, b) => (b.key === "montpellier") - (a.key === "montpellier") || b.list.length - a.list.length).map((p) => {
  const b = document.createElement("button");
  b.className = p.list.some((c) => c.connectee) ? "pin linked" : "pin"; b.type = "button";
  b.append(document.createElement("i"), p.name + (p.list.length > 1 ? " ×" + p.list.length : ""));
  b.setAttribute("aria-label", p.name + (p.list.some((c) => c.connectee) ? ", carte connectée" : ""));
  b.onclick = () => open(p);
  $("#labels").append(b);
  const [x, z] = P(p.lon, p.lat);
  const cell = cells.reduce((m, c) => Math.hypot(c.x - x, c.z - z) < Math.hypot(m.x - x, m.z - z) ? c : m);
  if (p.key === "montpellier") return { el: b, pos: new T.Vector3(TX, TY + 0.9 + TH * TS, TZ), totem: true };
  return { el: b, pos: new T.Vector3(x, cell.h + 1.6, z) };
});
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
/* « C'est ta carte ? » : le formulaire et l'e-mail arrivent préremplis avec la ville */
function relier(p) {
  const libres = p.list.filter((c) => !c.connectee), liee = libres.length < p.list.length, fini = liee && !libres.length;
  $("#linked").hidden = !liee;
  $("#claim").hidden = fini;
  const seul = libres.length === 1 ? libres[0] : null, q = seul ? seul.titre : "", e = encodeURIComponent;
  const depot = (c) => /^https:\/\/github\.com\//.test(c.sourceUrl || ""), code = seul && depot(seul) ? seul.sourceUrl : "";
  const lieu = fini ? "" : p.name + (p.dep ? " (" + p.dep + ")" : "");
  const form = "https://github.com/Open3DWorld/openworldfrance/issues/new?template=connecter.yml" + (fini ? "" : "&title=" + e("[Carte] " + (q || p.name)) + "&commune=" + e(lieu) + (q ? "&projet=" + e(q) : "") + (code ? "&code=" + e(code) : ""));
  const mail = "mailto:contact@openworldfrance.fr?subject=" + e("Connecter ma carte" + (fini ? "" : " : " + p.name)) + "&body=" + e("Nom de ma carte : " + q + "\nLien vers le code : " + code + "\nLicence : \n");
  const premiere = new Set(projects.filter((c) => c.connectee).map((c) => c.commune)).size === 1;
  const titre = fini ? "Cette carte est connectée\u00a0!" : p.list.length ? "C’est ta carte\u00a0?" : "Tu as déjà ta carte d’ici\u00a0?";
  const suite = fini ? (premiere ? " C’est la première. À qui le tour\u00a0?" : " Et la tienne\u00a0? Relie-la aux autres\u00a0!") : " Connecte-la pour la relier aux autres\u00a0!";
  const note = fini ? "" : libres.length && libres.every(depot) ? "Ton code est déjà sur GitHub, il ne reste qu’à la relier." : "Passe en open source avant que d’autres le fassent.";
  const box = $("#connect"); box.textContent = ""; box.hidden = fini;
  if (fini) { $("#panel").scrollTop = 0; return; }
  box.append(el("p", {}, el("b", { textContent: titre }), suite));
  if (note) box.append(el("small", { textContent: note }));
  box.append(el("div", {}, el("a", { className: "cx-go", href: form, target: "_blank", rel: "noopener", textContent: "Connecter ma carte" }), el("a", { className: "cx-mail", href: mail, textContent: "par e-mail" })));
  $("#panel").scrollTop = 0;
}
function badge(q) {
  const nom = q.auteur.replace(/\s*\((?:@|u\/)[^)]*\)$/, "").replace(/^@/, ""), pr = q.profil;
  const b = el(pr ? "a" : "span", pr ? { className: "bdg", href: pr.url, target: "_blank", rel: "noopener", title: "Profil " + pr.reseau } : { className: "bdg" });
  b.append(q.avatar ? el("img", { src: q.avatar, alt: "", width: 24, height: 24 }) : el("i", { textContent: nom.slice(0, 1).toUpperCase() }), el("cite", { textContent: nom }));
  if (pr) b.append(el("small", { textContent: pr.reseau.replace("Forum three.js", "Forum") }));
  return b;
}
function fill(p) {
  $("#name").textContent = p.name;
  $("#where").textContent = p.dep || "";
  document.dispatchEvent(new CustomEvent("owf:ville", { detail: p }));
  $("#how").hidden = true; relier(p);
  const box = $("#creators"); box.textContent = "";
  if (p.key === "montpellier") box.append(el("article", { className: "creator totem-card" },
    el("img", { src: "a/totem-montpellier.webp", alt: "La fontaine des Trois Grâces en miniature" }),
    el("div", {}, el("b", { textContent: "Les Trois Grâces" }), el("span", { textContent: "Le totem de Montpellier" }))));
  if (!p.list.length) box.append(el("p", { className: "empty", textContent: "Personne n’a encore pris " + p.name + ". La place de pionnier est libre." }));
  for (const q of p.list) {
    const card = el("article", { className: "creator" });
    const vid = q.medias.find((m) => m.type === "video"), img = q.medias.find((m) => m.type === "image");
    if (vid) card.append(el("video", { src: vid.src, poster: vid.poster || "", muted: true, loop: true, playsInline: true, autoplay: !still, controls: still, preload: "metadata" }));
    else if (img) card.append(el("img", { src: img.src, alt: q.titre }));
    const info = el("div", {}, el("b", { textContent: q.titre }), badge(q));
    const url = q.sourceUrl || q.demoUrl;
    if (url && /^https?:/.test(url)) info.append(el("a", { href: url, target: "_blank", rel: "noopener", textContent: "voir ↗" }));
    if (q.connectee && p.list.some((c) => !c.connectee)) info.append(el("em", { className: "lk", textContent: "Connectée" }));
    card.append(info); box.append(card);
  }
}
let ticket = 0;
async function open(p) {
  if (PAGES.has(p.key) && p.key !== PAGE) return location.assign("/" + p.key);
  const mine = ++ticket;
  $("#sug").hidden = true; $("#status").textContent = "On construit " + p.name + "…";
  try {
    const data = baked.has(p.key) ? await fetch("data/cities/" + p.key + ".json").then((r) => r.json()) : await loadCity(p.lat, p.lon);
    if (mine !== ticket) return;
    current = { ...p, data };
    mode = "town"; life = buildTown(town, data, p.lat, { grow, small: innerWidth < 821, still }); fill(p); mark(); stage();
    born = performance.now(); spin = 0.6; drag = 0; lift = 0; zoom = 1; focus = null; swoop = true;
    $("#status").textContent = data.b.length ? "" : "Aucun bâtiment trouvé à cet endroit.";
  } catch (e) {
    console.error(e);
    if (mine === ticket) $("#status").textContent = "Les données IGN ne répondent pas, réessaie.";
  }
}
/* les lieux de la ville : un clic, et la caméra s'approche */
function mark() {
  const box = $("#lieux"); box.textContent = "";
  spots = life.labels.map((l) => { const b = el("button", { type: "button", className: "lieu", textContent: l.name, onclick: () => aim(l.aim, Math.min(0.42, 0.2 + l.h * 0.003), b) }); box.append(b); return { ...l, el: b }; });
}
function aim(p, z, b) {
  focus = p; zoom = z; spots.forEach((s) => s.el.classList.toggle("on", s.el === b));
}
const wide = () => aim(null, 1, null);
$("#plus").onclick = () => { zoom = Math.max(0.14, zoom * 0.68); };
$("#moins").onclick = () => { zoom /= 0.68; if (zoom >= 0.95) wide(); };
$("#large").onclick = wide;
function stage() {
  const inTown = mode === "town";
  town.visible = inTown; france.visible = !inTown;
  $("#hero").classList.toggle("off", inTown); $("#hero").inert = inTown;
  $("#panel").hidden = !inTown; $("#labels").hidden = inTown; $("#lieux").hidden = $("#vue").hidden = !inTown; root.classList.toggle("en-ville", inTown);
  if (!inTown) document.dispatchEvent(new CustomEvent("owf:france"));
  resize();
  renderer.shadowMap.autoUpdate = true;
  hemi.intensity = inTown ? 2.0 : 1.9; hemi.color.set(inTown ? "#f1f5ff" : "#ffffff"); hemi.groundColor.set(inTown ? "#e8cdb2" : "#e6d5c3");
  sun.intensity = inTown ? 2.5 : 2.1; sun.color.set(inTown ? "#ffedd0" : "#fff0d8");
  const sz = inTown && innerWidth > 820 ? 4096 : 2048; if (sun.shadow.mapSize.x !== sz) { sun.shadow.mapSize.set(sz, sz); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  const s = sun.shadow.camera, e = inTown ? R * 1.46 : 75;
  s.left = s.bottom = -e; s.right = s.top = e; s.near = 1; s.far = e * 8; s.updateProjectionMatrix();
  sun.position.set(-e * 1.4, e * (inTown ? 1.55 : 2), e * 0.9); sun.shadow.normalBias = inTown ? 0.5 : 0.08;
}
$("#back").onclick = () => { if (PAGE) return location.assign("/"); ticket++; mode = "france"; first = true; drag = 0; lift = 0; zoom = 1; $("#status").textContent = ""; stage(); };
$("#claim").onclick = () => { $("#how").hidden = false; $("#how").scrollIntoView({ block: "nearest" }); };

/* recherche de commune */
let timer, found = [];
const toPlace = (c) => {
  const [lon, lat] = (c.mairie || c.centre).coordinates, key = slug(c.nom);
  const known = places.get(key);
  const same = known && Math.hypot(known.lat - lat, known.lon - lon) < 0.2;
  return { key: same ? key : c.code, name: c.nom, lat, lon, list: same ? known.list : [], dep: c.departement ? c.departement.nom : "" };
};
// Nom exact d'abord, avec ou sans article : « Mont-Saint-Michel » doit ouvrir Le Mont-Saint-Michel.
const bare = (s) => slug(s.trim()).replace(/^-+|-+$/g, "").replace(/^(le|la|les|l)-/, "");
const rank = (name, q) => slug(name) === slug(q.trim()) ? 0 : bare(name) === bare(q) ? 1 : 2;
const lookup = async (q) => (await (await fetch("https://geo.api.gouv.fr/communes?nom=" + encodeURIComponent(q) + "&fields=nom,code,mairie,centre,departement&boost=population&limit=15")).json())
  .sort((a, b) => rank(a.nom, q) - rank(b.nom, q)).slice(0, 5).map(toPlace);
$("#q").oninput = () => {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const q = $("#q").value.trim(), ul = $("#sug");
    if (q.length < 2) { ul.hidden = true; return; }
    found = await lookup(q).catch(() => []);
    ul.textContent = "";
    for (const p of found) ul.append(el("li", {}, el("button", { type: "button", onclick: () => open(p) }, p.name, el("span", { textContent: p.dep }))));
    ul.hidden = !found.length;
  }, 180);
};
$("#search").onsubmit = async (e) => {
  e.preventDefault();
  const q = $("#q").value.trim();
  if (q.length < 2) return;
  const [p] = await lookup(q).catch(() => []);
  if (p) open(p); else $("#status").textContent = "Commune introuvable.";
};

const stageW = () => document.querySelector("#stage").clientWidth;
const heroLeft = () => document.querySelector("#hero").offsetLeft;
const heroRight = () => { const h = document.querySelector("#hero"); return h.offsetLeft + h.offsetWidth; };

/* carte à partager */
$("#card").onclick = () => {
  const c = el("canvas", { width: 1080, height: 1350 }), g = c.getContext("2d");
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, 1080, 1350);
  const w = renderer.domElement.width, h = renderer.domElement.height;
  const cam = new T.PerspectiveCamera(32, 1, 1, 8000);
  cam.position.set(Math.sin(0.5) * 1210, 1520, Math.cos(0.5) * 1210); cam.lookAt(0, -20, 0);
  renderer.shadowMap.needsUpdate = true; renderer.setSize(1080, 1080, false); renderer.render(scene, cam);
  g.drawImage(renderer.domElement, 0, 160);
  renderer.setSize(stageW(), stageH(), false);
  g.fillStyle = "#0d1020"; g.textBaseline = "top";
  let size = 110; do { g.font = "800 " + size + "px Brico"; size -= 4; } while (g.measureText(current.name).width > 950);
  g.fillText(current.name, 60, 70);
  const lie = current.list.some((c) => c.connectee); g.fillStyle = lie ? "#0f8a4b" : "#ff4d2e"; g.font = "700 40px Brico";
  g.fillText(lie ? "Carte connectée" : current.list.length ? "Déjà sur la carte" : "Pionnier recherché", 62, 200);
  g.fillStyle = "#0d1020"; g.font = "800 56px Brico"; g.fillText("Mets ta ville sur la carte.", 60, 1190);
  g.font = "500 34px Brico"; g.fillText("OpenWorldFrance.fr  ·  Données © IGN", 62, 1270);
  el("a", { href: c.toDataURL("image/png"), download: "openworldfrance-" + slug(current.name) + ".png" }).click();
};

/* lumière, gestes, rendu */
let down = null, from = null, over = false;
const ray = new T.Raycaster(), ndc = new T.Vector2(), hit = new T.Box3();
const onTotem = (e) => {
  if (mode !== "france" || !totem.visible) return false;
  const r = canvas.getBoundingClientRect();
  ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
  ray.setFromCamera(ndc, camera);
  return ray.ray.intersectsBox(hit.setFromObject(totem));
};
canvas.onpointerdown = (e) => { down = from = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); };
canvas.onpointermove = (e) => {
  if (!down) { over = onTotem(e); canvas.style.cursor = over ? "pointer" : ""; return; }
  drag += (e.clientX - down[0]) * 0.006; lift = Math.max(-0.35, Math.min(0.45, lift + (e.clientY - down[1]) * 0.003));
  down = [e.clientX, e.clientY];
};
canvas.onpointerup = (e) => {
  const tap = down && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 6;
  down = null;
  if (tap && mode === "town" && life) {
    const r = canvas.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ndc, camera);
    const p = life.pick(ray.ray); if (p) aim(p, Math.min(zoom, 0.32), null);
  }
  if (tap && onTotem(e)) { over = false; canvas.style.cursor = ""; open(places.get("montpellier")); }
};
canvas.onpointercancel = () => { down = null; };
canvas.addEventListener("wheel", (e) => { if (!e.ctrlKey) return; e.preventDefault(); zoom = Math.max(mode === "town" ? 0.14 : 0.5, Math.min(1.6, zoom * (1 + e.deltaY * 0.001))); }, { passive: false });
const stageH = () => { const v = $("#vitrine"), ville = PAGE || root.classList.contains("en-ville"); return innerHeight - (ville && v && !v.hidden ? Math.round(Math.min(innerWidth < 821 ? 150 : 178, innerHeight * 0.25)) : 0); };
const resize = () => { const H = stageH(); $("#stage").style.height = H + "px"; renderer.setSize(stageW(), H, false); camera.aspect = stageW() / H; };
addEventListener("resize", resize); resize();

const clampEl = (v) => Math.min(1.25, Math.max(0.2, v));
const look = new T.Vector3(), want = new T.Vector3(), at = new T.Vector3(), v3 = new T.Vector3();
let first = true, last = performance.now();
renderer.setAnimationLoop((now) => {
  if (scrollY > innerHeight) { last = now; return; }
  const t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
  const phone = camera.aspect < 0.9, W = stageW(), H = stageH();
  const sous = phone ? $("#hero").offsetTop + $("#hero").offsetHeight : 0, room = Math.max(120, H - 72 - sous);
  if (mode === "town") {
    if (!down && !still) spin += dt * 0.055;
    grow.value = still ? 9 : (now - born) / 1000 * 0.9;
    // une fois la ville sortie de terre, son ombre ne bouge plus
    if (renderer.shadowMap.autoUpdate && grow.value > 3.6) { renderer.shadowMap.needsUpdate = true; renderer.shadowMap.autoUpdate = false; }
    life.tick(dt);
    const pane = $("#panel"), x1 = phone ? W : pane.offsetLeft, y0 = 66, y1 = phone ? pane.offsetTop : H - 24, fw = x1 / H, fh = (y1 - y0) / H, near = 1 - zoom;
    const a = spin + drag, el_ = clampEl(0.66 - Math.max(0, near) * 0.16 + lift), dist = Math.max(985 / (0.5735 * fw), 860 / (0.5735 * fh)) * zoom;
    if (focus) at.copy(focus); else at.set(0, life.mid * 0.6 - 26, 0);
    want.set(at.x + Math.sin(a) * Math.cos(el_) * dist, at.y + Math.sin(el_) * dist, at.z + Math.cos(a) * Math.cos(el_) * dist);
    if (swoop) { swoop = false; first = false; look.copy(at); camera.position.copy(want).multiplyScalar(still ? 1 : 1.45); }
    camera.setViewOffset(W, H, W / 2 - x1 / 2, H / 2 - (y0 + y1) / 2, W, H);
  } else {
    rise(t);
    totem.scale.setScalar(Math.max(0.001, still ? 1 : ease((t - 1.5) / 0.7)) * TS * (phone ? 1.15 : 1) * (over ? 1.06 : 1));
    const a = drag * 0.35 + (still ? 0 : Math.sin(t * 0.18) * 0.07), el_ = 0.93 + lift * 0.6, dist = (phone ? Math.max(295, 200 / camera.aspect) * Math.max(1, 0.31 * H / room) : 194 * Math.max(1, 0.94 * H / Math.max(320, W - heroRight() - heroLeft() / 2 - 50))) * zoom;
    want.set(Math.sin(a) * Math.cos(el_) * dist, Math.sin(el_) * dist, Math.cos(a) * Math.cos(el_) * dist); at.set(phone ? 4 : 2, 0, 3);
    camera.setViewOffset(W, H, phone ? 0 : -(heroRight() + 50 - heroLeft() / 2) / 2, phone ? H / 2 - sous - room / 2 : 0, W, H);
  }
  if (first) { camera.position.copy(want); look.copy(at); first = false; }
  const k = still ? 1 : 1 - Math.exp(-dt * 4);
  camera.position.lerp(want, k); look.lerp(at, k); camera.lookAt(look);
  renderer.render(scene, camera);
  if (mode === "town") {
    const taken = [], pane = $("#panel"), x1 = phone ? W : pane.offsetLeft - 8, y1 = phone ? pane.offsetTop - 6 : H - 30, ready = still || grow.value > 2.2;
    camera.updateMatrixWorld();
    for (const s of spots) {
      v3.copy(s.pos).project(camera);
      const w = s.el.offsetWidth, x = (v3.x + 1) / 2 * W, y = (1 - v3.y) / 2 * H, l = x - w / 2, u = y - 46, ok = ready && v3.z < 1 && l > 8 && l + w < x1 && u > 70 && y < y1 && !taken.some(([a, b, c, d]) => l < c && l + w > a && u < d && u + 46 > b);
      if (ok) { taken.push([l - 4, u - 4, l + w + 4, y + 2]); s.el.style.transform = "translate(" + Math.round(l) + "px," + Math.round(u) + "px)"; }
      s.el.classList.toggle("vu", ok);
    }
  }
  if (mode === "france") {
    const taken = [];
    camera.updateMatrixWorld();
    // les autres étiquettes évitent le totem
    const onScreen = (x, y) => { v3.set(x, y, TZ).project(camera); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; };
    const [mid, foot] = onScreen(TX, TY + 0.9), head = onScreen(TX, TY + 0.9 + TH * totem.scale.y)[1], half = onScreen(TX + 3.4 * totem.scale.x, TY + 0.9)[0] - mid;
    taken.push([mid - half, head, mid + half, foot + half * 0.6]);
    if (phone) taken.push([0, 0, W, sous], [0, H - 84, 214, H]);
    for (const p of pins) {
      if (p.totem) p.pos.y = TY + 1.3 + TH * totem.scale.y;
      v3.copy(p.pos).project(camera);
      const x = (v3.x + 1) / 2 * W, y = (1 - v3.y) / 2 * H;
      p.el.classList.remove("dot");
      let w = p.el.offsetWidth, h = 30, bx = x - w / 2, by = y - h;
      const free = (l, t_, ww, hh) => !taken.some(([a, b, c, d]) => l < c && l + ww > a && t_ < d && t_ + hh > b);
      const spot = [[-w / 2, -h], [-w / 2, 6], [8, -h / 2], [-w - 8, -h / 2], [-22, -h - 4], [-22, 10]].find(([dx, dy]) => x + dx > 4 && x + dx + w < W - 4 && free(x + dx, y + dy, w, h));
      if (spot) { bx = x + spot[0]; by = y + spot[1]; } else { p.el.classList.add("dot"); w = h = 18; bx = Math.min(W - 22, Math.max(4, x - 9)); by = Math.max(sous + 2, y - 9); }
      taken.push([bx, by, bx + w, by + h]);
      p.el.style.transform = "translate(" + Math.round(bx) + "px," + Math.round(by) + "px)";
      p.el.style.visibility = t > 1.4 || still ? "visible" : "hidden";
    }
  }
});
stage(); paint(); t0 = performance.now();
const ancre = location.hash.slice(1);
if (PAGE) open(places.get(PAGE)); else if (PAGES.has(ancre)) location.replace("/" + ancre); else if (places.get(ancre)) open(places.get(ancre));
