#!/usr/bin/env node
// Prépare une carte connectable : openworld.json et une première maquette (terrain et bâtiments IGN) déjà dans le bon repère.
//   node outils/demarrer.mjs <code INSEE> [dossier] [--centre lat,lon]
import fs from "node:fs";
import path from "node:path";
import { loadCity, R, N } from "../js/geo.js";
import { ShapeUtils, Vector2 } from "../vendor/three.core.min.js";

const stop = (m) => { console.error(m); process.exit(1); };
const args = process.argv.slice(2), i0 = args.indexOf("--centre");
const centre = i0 >= 0 ? (args.splice(i0, 2)[1] || "").split(",").map(Number) : null;
const code = (args[0] || "").toUpperCase(), dossier = args[1] || "ma-carte";
if (!/^([0-9]{5}|2[AB][0-9]{3})$/.test(code) || (centre && !(centre.length === 2 && centre.every(Number.isFinite))))
  stop("Usage : node outils/demarrer.mjs <code INSEE> [dossier] [--centre lat,lon]");
if (fs.existsSync(path.join(dossier, "openworld.json"))) stop(`${dossier}/openworld.json existe déjà : je n'écrase rien.`);

const r = await fetch(`https://geo.api.gouv.fr/communes/${code}?fields=nom,code,mairie,centre`);
if (!r.ok) stop(`Commune ${code} introuvable (${r.status}).`);
const commune = await r.json();
const [lon, lat] = (centre ? [centre[1], centre[0]] : (commune.mairie || commune.centre).coordinates).map((v) => +v.toFixed(6));
console.log(`${commune.nom} : lecture des données de l'IGN…`);
const data = await loadCity(lat, lon);
if (!data.z) stop("L'IGN n'a pas renvoyé les altitudes : relance dans une minute.");

// repère : X vers l'est, Y vers le haut, Z vers le sud ; en mètres depuis l'origine
const alt0 = Math.min(...data.z) / 10, pas = 2 * R / (N - 1);
const sol = [], murs = [], toits = [];
const tri = (t, ...pts) => { for (const [x, y, h] of pts) t.push(x, h, -y); };
const noeud = (i, j) => [-R + i * pas, -R + j * pas, data.z[j * N + i] / 10 - alt0];
for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
  tri(sol, noeud(i, j), noeud(i + 1, j), noeud(i + 1, j + 1));
  tri(sol, noeud(i, j), noeud(i + 1, j + 1), noeud(i, j + 1));
}
const terrain = (x, y) => noeud(Math.round((x + R) / pas), Math.round((y + R) / pas))[2];
const aire = (l) => l.reduce((s, [x, y], i) => { const [u, v] = l[(i + 1) % l.length]; return s + x * v - u * y; }, 0);
for (const [h, pied, , , , ...anneaux] of data.b) {
  const base = pied != null && pied > -100 ? pied - alt0 : terrain(...anneaux[0][0]), haut = base + h;
  anneaux.forEach((l, k) => {
    const o = (aire(l) > 0) === (k === 0) ? l : [...l].reverse();
    o.forEach((a, i) => { const b = o[(i + 1) % o.length]; tri(murs, [...a, base], [...b, base], [...b, haut]); tri(murs, [...a, base], [...b, haut], [...a, haut]); });
  });
  const v = anneaux.map((l) => l.map(([x, y]) => new Vector2(x, y))), faces = ShapeUtils.triangulateShape(v[0], v.slice(1)), tous = v.flat();
  for (const face of faces) {
    let [a, b, c] = face.map((i) => tous[i]);
    if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0) [b, c] = [c, b];
    tri(toits, [a.x, a.y, haut], [b.x, b.y, haut], [c.x, c.y, haut]);
  }
}

function glb(parties) {
  const bin = [], vues = [], accessors = [], materials = [], primitives = [];
  let decalage = 0;
  parties.forEach(([name, couleur, points], i) => {
    const f = Float32Array.from(points), min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    f.forEach((v, k) => { min[k % 3] = Math.min(min[k % 3], v); max[k % 3] = Math.max(max[k % 3], v); });
    bin.push(Buffer.from(f.buffer));
    vues.push({ buffer: 0, byteOffset: decalage, byteLength: f.byteLength, target: 34962 });
    decalage += f.byteLength;
    accessors.push({ bufferView: i, componentType: 5126, count: f.length / 3, type: "VEC3", min, max });
    const lin = [1, 3, 5].map((k) => +((parseInt(couleur.slice(k, k + 2), 16) / 255) ** 2.2).toFixed(4));
    materials.push({ name, pbrMetallicRoughness: { baseColorFactor: [...lin, 1], metallicFactor: 0, roughnessFactor: 1 } });
    primitives.push({ attributes: { POSITION: i }, material: i });
  });
  let json = JSON.stringify({ asset: { version: "2.0", generator: "OpenWorldFrance", copyright: "Données © IGN, Licence Ouverte 2.0" },
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: "carte", mesh: 0 }], meshes: [{ primitives }], materials, accessors, bufferViews: vues, buffers: [{ byteLength: decalage }] });
  json = Buffer.from(json);
  json = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, " ")]);
  const tete = (...n) => { const b = Buffer.alloc(n.length * 4); n.forEach((v, i) => b.writeUInt32LE(v, i * 4)); return b; };
  return Buffer.concat([tete(0x46546c67, 2, 28 + json.length + decalage, json.length, 0x4e4f534a), json, tete(decalage, 0x004e4942), ...bin]);
}

const A = "À REMPLIR";
const manifeste = {
  $schema: "https://raw.githubusercontent.com/Open3DWorld/openworldfrance/main/format/openworld.schema.json",
  format: "openworld", version: 1,
  commune: { nom: commune.nom, code_insee: commune.code },
  carte: { titre: A, auteur: A, code: A + " : https://github.com/toi/ta-carte", demo: "", techno: A, style: "low-poly", apercu: "" },
  licences: { code: A, modeles: A },
  origine: { lat, lon, altitude_m: alt0 },
  emprise: { ouest: -R, est: R, sud: -R, nord: R },
  modele: "openworld/carte.glb",
  sources: [{ nom: "IGN BD TOPO", licence: "Licence Ouverte 2.0" }, { nom: "IGN RGE ALTI", licence: "Licence Ouverte 2.0" }],
  totem: { nom: A, lien: A + " : https://github.com/Open3DWorld/FranceTotem/…" },
  autorisation_affichage: false,
};
fs.mkdirSync(path.join(dossier, "openworld"), { recursive: true });
fs.writeFileSync(path.join(dossier, manifeste.modele), glb([["sol", "#e9dcc0", sol], ["murs", "#f4e9d8", murs], ["toits", "#d9704a", toits]]));
fs.writeFileSync(path.join(dossier, "openworld.json"), JSON.stringify(manifeste, null, 2) + "\n");
console.log(`${data.b.length} bâtiments. Complète ${dossier}/openworld.json puis lance : node outils/verifier.mjs ${dossier}`);
