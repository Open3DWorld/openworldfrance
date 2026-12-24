import * as T from "../vendor/three.module.min.js";

const box = document.querySelector("#massif");
const wiki = (t) => "https://fr.wikipedia.org/wiki/" + t;
const C = (n) => "https://commons.wikimedia.org/wiki/File:" + n;
const species = [
  { k: "bouquetin", n: "Bouquetin des Alpes", alt: 2700, t: "Il a failli disparaître au XIXe siècle. Des réintroductions l’ont ramené.", by: "Giles Laurent", lic: "CC BY-SA 4.0", w: "Bouquetin_des_Alpes" },
  { k: "marmotte", n: "Marmotte des Alpes", alt: 2100, t: "Elle vit entre 800 et 3 000 m. En cas de danger, son cri s’entend à des kilomètres.", by: "Giles Laurent", lic: "CC BY-SA 4.0", w: "Marmotte_des_Alpes" },
  { k: "aigle", n: "Aigle royal", alt: 3300, lift: 1.1, t: "Jusqu’à 2,34 m d’envergure. Il niche souvent dans les falaises.", by: "Giles Laurent", lic: "CC BY-SA 4.0", w: "Aigle_royal" },
  { k: "chamois", n: "Chamois", alt: 2400, t: "Chez le mâle, les cornes mesurent environ 27 cm. Rochers, forêts, pâturages : il est chez lui.", by: "Giles Laurent", lic: "CC BY-SA 4.0", w: "Chamois" },
  { k: "lagopede", n: "Lagopède alpin", alt: 2850, t: "Cet oiseau des neiges peut installer son nid jusqu’à 2 835 m.", by: "Jan Frode Haugseth", lic: "CC BY-SA 3.0", w: "Lagop%C3%A8de_alpin" },
  { k: "chardon", n: "Chardon bleu des Alpes", alt: 1800, t: "Protégé en France : on l’admire, on ne le cueille pas.", by: "Hectonichus", lic: "CC BY-SA 3.0", w: "Eryngium_alpinum", file: "Apiaceae_-_Eryngium_alpinum-1.JPG" },
  { k: "genepi", n: "Génépi blanc", alt: 3000, t: "Il pousse dans les rochers et les éboulis, entre 2 000 et 3 700 m.", by: "Ghislain118", lic: "CC BY-SA 3.0", w: "Artemisia_umbelliformis", file: "Artemisia_umbelliformis_4%C3%973.jpg" },
];

let visible = false, started = false, frame = () => {};
new IntersectionObserver(([e]) => {
  visible = e.isIntersecting;
  if (visible && !started) { started = true; start().catch((err) => { console.error(err); box.classList.add("flat"); }); }
}, { rootMargin: "200px" }).observe(box);

function card(s) {
  const c = document.querySelector("#sp-card");
  c.querySelector("img").src = "a/sp-" + s.k + ".webp";
  c.querySelector("img").alt = s.n;
  c.querySelector("h4").textContent = s.n;
  c.querySelector("p").textContent = s.t;
  const small = c.querySelector("small");
  small.textContent = "";
  const link = (href, text) => { const a = document.createElement("a"); a.href = href; a.target = "_blank"; a.rel = "noopener"; a.textContent = text; return a; };
  small.append("Photo " + s.by + " · " + s.lic + " · ", s.file ? link(C(s.file), "original") : link(wiki(s.w), "original"), " · ", link(wiki(s.w), "source"));
}

async function start() {
  const G = 257;
  const [buf, tex] = await Promise.all([
    fetch("a/ecrins.bin").then((r) => { if (!r.ok) throw new Error("relief"); return r.arrayBuffer(); }),
    new T.TextureLoader().loadAsync("a/ecrins.webp"),
  ]);
  const h = new Uint16Array(buf);
  const Y = (m) => ((m - 1500) / 1000) * 1.35;
  const canvas = box.querySelector("canvas");
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(34, 1, 0.1, 200);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const geo = new T.PlaneGeometry(13, 13, G - 1, G - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, Y(h[i]));
  geo.computeVertexNormals();
  scene.add(new T.Mesh(geo, new T.MeshLambertMaterial({ map: tex })));
  const side = [], uv = [], shade = [];
  let top = 0; for (let i = 0; i < pos.count; i++) top = Math.max(top, pos.getY(i));
  const edge = (idx, k) => {
    for (let a = 0; a < G - 1; a++) {
      const i = idx(a), j = idx(a + 1);
      const p = [pos.getX(i), pos.getY(i), pos.getZ(i)], q = [pos.getX(j), pos.getY(j), pos.getZ(j)];
      side.push(...p, p[0], -0.7, p[2], ...q, ...q, p[0], -0.7, p[2], q[0], -0.7, q[2]);
      const u = a / (G - 1) * 2, v = u + 2 / (G - 1), vp = (p[1] + 0.7) / (top + 0.7), vq = (q[1] + 0.7) / (top + 0.7);
      uv.push(u, vp, u, 0, v, vq, v, vq, u, 0, v, 0);
      for (let n = 0; n < 6; n++) shade.push(k, k, k);
    }
  };
  edge((a) => a, 1); edge((a) => (G - 1) * G + a, 0.9); edge((a) => a * G, 0.72); edge((a) => a * G + G - 1, 0.8);
  const sideGeo = new T.BufferGeometry();
  sideGeo.setAttribute("position", new T.Float32BufferAttribute(side, 3));
  sideGeo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  sideGeo.setAttribute("color", new T.Float32BufferAttribute(shade, 3));
  const strata = document.createElement("canvas"); strata.width = strata.height = 512;
  const c2 = strata.getContext("2d"), grad = c2.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#a9a39a"); grad.addColorStop(1, "#7d756c"); c2.fillStyle = grad; c2.fillRect(0, 0, 512, 512);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 2600; n++) {
    const x = rnd() * 512, y = rnd() * 512, r = 3 + rnd() * 14;
    c2.fillStyle = rnd() > 0.5 ? "rgba(255,248,236,.10)" : "rgba(50,40,32,.11)";
    c2.beginPath(); c2.moveTo(x, y - r * 0.6); c2.lineTo(x + r, y); c2.lineTo(x + r * 0.2, y + r); c2.lineTo(x - r * 0.8, y + r * 0.3); c2.fill();
  }
  const rock = new T.CanvasTexture(strata); rock.wrapS = T.RepeatWrapping; rock.colorSpace = T.SRGBColorSpace;
  scene.add(new T.Mesh(sideGeo, new T.MeshBasicMaterial({ map: rock, vertexColors: true, side: T.DoubleSide })));
  scene.add(new T.HemisphereLight(0xdfe9ff, 0x2a3350, 2));
  const sun = new T.DirectionalLight(0xffe3bd, 1.5);
  sun.position.set(-8, 7, 4);
  scene.add(sun);

  const layer = box.querySelector(".pins");
  const chosen = [];
  for (const s of species) {
    let best = null, score = -1;
    for (let j = 40; j < G - 40; j += 4) for (let i = 40; i < G - 40; i += 4) {
      const n = j * G + i;
      if (Math.abs(h[n] - s.alt) > 90) continue;
      const x = pos.getX(n), z = pos.getZ(n);
      const d = Math.min(9, ...chosen.map((c) => Math.hypot(c.x - x, c.z - z))) - Math.hypot(x, z) * 0.15;
      if (d > score) { score = d; best = new T.Vector3(x, pos.getY(n) + (s.lift || 0.12), z); }
    }
    if (!best) continue;
    chosen.push(best);
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = s.n.split(" ")[0];
    layer.append(b);
    s.at = best; s.el = b;
    b.addEventListener("click", () => select(s));
  }

  let yaw = 0.5, dist = 21, goalYaw = null, goalDist = 21, drag = null, auto = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const look = new T.Vector3(0, 0.9, 0), goalLook = look.clone();
  function select(s) {
    species.forEach((o) => o.el && o.el.classList.toggle("on", o === s));
    card(s);
    goalYaw = Math.atan2(s.at.x, s.at.z);
    goalDist = 15;
    goalLook.set(s.at.x * 0.55, s.at.y * 0.6, s.at.z * 0.55);
    auto = false;
  }
  card(species[0]);
  species[0].el?.classList.add("on");
  canvas.addEventListener("pointerdown", (e) => { drag = e.clientX; goalYaw = null; auto = false; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => { if (drag === null) return; yaw -= (e.clientX - drag) * 0.006; drag = e.clientX; });
  canvas.addEventListener("pointerup", () => (drag = null));
  canvas.addEventListener("pointercancel", () => (drag = null));
  box.querySelector(".reset").addEventListener("click", () => { goalDist = 21; goalLook.set(0, 0.9, 0); auto = true; });

  let w = 0, hgt = 0;
  const v = new T.Vector3();
  frame = () => {
    if (box.clientWidth !== w || box.clientHeight !== hgt) {
      w = box.clientWidth; hgt = box.clientHeight;
      renderer.setSize(w, hgt, false);
      camera.aspect = w / hgt;
      camera.updateProjectionMatrix();
    }
    if (auto) yaw += 0.0015;
    if (goalYaw !== null) {
      const d = Math.atan2(Math.sin(goalYaw - yaw), Math.cos(goalYaw - yaw));
      yaw += d * 0.05;
    }
    dist += (goalDist - dist) * 0.05;
    look.lerp(goalLook, 0.05);
    const r = dist * Math.max(1, (camera.aspect >= 1 ? 1.45 : 1.05) / camera.aspect);
    camera.position.set(look.x + Math.sin(yaw) * r * 0.8, look.y + r * 0.56, look.z + Math.cos(yaw) * r * 0.8);
    camera.lookAt(look);
    renderer.render(scene, camera);
    for (const s of species) {
      if (!s.el) continue;
      v.copy(s.at).project(camera);
      s.el.style.transform = "translate(" + Math.min(w - 56, Math.max(56, (v.x * 0.5 + 0.5) * w)) + "px," + ((-v.y * 0.5 + 0.5) * hgt) + "px) translate(-50%,-100%)";
      s.el.hidden = Math.abs(v.y) > 0.96;
    }
  };
  box.classList.add("ready");
  renderer.setAnimationLoop(() => { if (visible) frame(); });
}
