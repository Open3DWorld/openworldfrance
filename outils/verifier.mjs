#!/usr/bin/env node
// Vérifie qu'une carte ou un totem respecte la structure OpenWorldFrance (docs/STRUCTURE.md).
//   node outils/verifier.mjs <dossier de la carte> [--hors-ligne]
//   node outils/verifier.mjs --totem totem.glb
import fs from "node:fs";
import path from "node:path";
import { lireGlb } from "./glb.mjs";

const CARTE = { octets: 15e6, triangles: 500000, marge: 5 };
const TOTEM = { octets: 1e6, triangles: 30000, cote: 6.5, haut: 10 };
const args = process.argv.slice(2), horsLigne = args.includes("--hors-ligne"), erreurs = [], avis = [];
const nb = (v) => Math.round(v).toLocaleString("fr-FR");
const fin = (ok) => {
  for (const e of erreurs) console.log("✗", e);
  for (const a of avis) console.log("!", a);
  console.log(erreurs.length ? `\n${erreurs.length} point(s) à corriger.` : `✓ ${ok}`);
  process.exit(erreurs.length ? 1 : 0);
};
const poids = (m, max) => {
  if (m.externes) erreurs.push("le .glb appelle des fichiers extérieurs : intègre les textures et les données dedans");
  if (m.refusees.length) erreurs.push(`exporte sans compression ni instanciation : ${m.refusees.join(", ")}`);
  if (m.octets > max.octets) erreurs.push(`fichier trop lourd : ${(m.octets / 1e6).toFixed(1)} Mo (maximum ${max.octets / 1e6} Mo)`);
  if (!m.triangles) erreurs.push("aucun triangle dans le modèle");
  if (m.triangles > max.triangles) erreurs.push(`trop de triangles : ${nb(m.triangles)} (maximum ${nb(max.triangles)})`);
};

if (args[0] === "--totem") {
  try {
    const m = lireGlb(args[1]), [x0, y0, z0] = m.min, [x1, y1, z1] = m.max;
    poids(m, TOTEM);
    if (y0 < -0.5 || y0 > 0.05) erreurs.push(`la base doit être à y = 0, socle enterré de 0,5 au plus (ici ${y0.toFixed(2)})`);
    if (m.textures) erreurs.push("pas de texture sur un totem : des couleurs à plat (matériaux ou couleurs de sommets)");
    if (Math.abs(x0 + x1) > 0.4 || Math.abs(z0 + z1) > 0.4) erreurs.push("le totem doit être centré sur l'origine");
    if (x1 - x0 > TOTEM.cote || z1 - z0 > TOTEM.cote || y1 - y0 > TOTEM.haut) erreurs.push(`trop grand : ${(x1 - x0).toFixed(1)} × ${(y1 - y0).toFixed(1)} × ${(z1 - z0).toFixed(1)} (maximum ${TOTEM.cote} × ${TOTEM.haut} × ${TOTEM.cote})`);
    fin(`Totem conforme : ${nb(m.triangles)} triangles, ${nb(m.octets / 1000)} Ko.`);
  } catch (e) { erreurs.push(e.message); fin(); }
}

const dossier = path.resolve(args.find((a) => !a.startsWith("--")) || ".");
let man;
try { man = JSON.parse(fs.readFileSync(path.join(dossier, "openworld.json"), "utf8")); }
catch (e) { erreurs.push(`openworld.json illisible : ${e.message}`); fin(); }

if (!man || typeof man !== "object" || Array.isArray(man)) { erreurs.push("openworld.json doit contenir un objet { … }"); fin(); }

// le schéma est la seule référence des champs attendus
const schema = JSON.parse(fs.readFileSync(new URL("../format/openworld.schema.json", import.meta.url), "utf8"));
const type = (v) => Array.isArray(v) ? "array" : v === null ? "null" : typeof v;
const controle = (v, s, ou) => {
  if (typeof v === "string" && v.startsWith("À REMPLIR")) return erreurs.push(`${ou} : à remplir`);
  if (s.const !== undefined && v !== s.const) return erreurs.push(`${ou} : doit valoir ${JSON.stringify(s.const)}`);
  if (s.enum && !s.enum.includes(v)) return erreurs.push(`${ou} : choisir parmi ${s.enum.join(", ")}`);
  if (s.type && type(v) !== s.type) return erreurs.push(`${ou} : ${s.type} attendu`);
  if (s.pattern && !new RegExp(s.pattern).test(v)) erreurs.push(`${ou} : valeur non reconnue (${v})`);
  if (s.minLength && v.trim().length < s.minLength) erreurs.push(`${ou} : vide ou trop court`);
  if (s.minimum !== undefined && v < s.minimum) erreurs.push(`${ou} : minimum ${s.minimum}`);
  if (s.maximum !== undefined && v > s.maximum) erreurs.push(`${ou} : maximum ${s.maximum}`);
  if (s.minItems && v.length < s.minItems) erreurs.push(`${ou} : au moins ${s.minItems} élément`);
  if (s.items) v.forEach((x, i) => controle(x, s.items, `${ou}[${i}]`));
  for (const k of s.required || []) if (v[k] === undefined) erreurs.push(`${ou ? ou + "." : ""}${k} : manquant`);
  for (const [k, sous] of Object.entries(s.properties || {})) if (v[k] !== undefined) controle(v[k], sous, ou ? `${ou}.${k}` : k);
};
controle(man, schema, "");

const fichier = (rel, nom) => {
  const f = path.resolve(dossier, rel);
  if (f.startsWith(dossier + path.sep) && fs.existsSync(f)) return f;
  erreurs.push(`${nom} : fichier introuvable dans le dossier (${rel})`);
};
if (man.carte?.apercu) fichier(man.carte.apercu, "carte.apercu");
else avis.push("pas d'image d'aperçu (carte.apercu) : ta fiche sera moins visible");

let resume = "";
const f = typeof man.modele === "string" && fichier(man.modele, "modele"), e = man.emprise;
if (f) try {
  const m = lireGlb(f), [x0, , z0] = m.min, [x1, , z1] = m.max;
  poids(m, CARTE);
  if (e && m.triangles) {
    if (x0 < e.ouest - CARTE.marge || x1 > e.est + CARTE.marge || z0 < -e.nord - CARTE.marge || z1 > -e.sud + CARTE.marge)
      erreurs.push(`le modèle dépasse l'emprise : x de ${nb(x0)} à ${nb(x1)}, z de ${nb(z0)} à ${nb(z1)} (unités en mètres ? origine ?)`);
    if (x1 - x0 < (e.est - e.ouest) / 4 || z1 - z0 < (e.nord - e.sud) / 4)
      erreurs.push("le modèle n'occupe qu'une petite partie de l'emprise (Y doit être la hauteur, unités en mètres)");
    resume = `${nb(m.triangles)} triangles, ${(m.octets / 1e6).toFixed(1)} Mo, ${nb(e.est - e.ouest)} × ${nb(e.nord - e.sud)} m`;
  }
} catch (err) { erreurs.push(`modele : ${err.message}`); }

const insee = man.commune?.code_insee, o = man.origine;
if (!horsLigne && /^([0-9]{5}|2[AB][0-9]{3})$/.test(insee || "")) try {
  const r = await fetch(`https://geo.api.gouv.fr/communes/${insee}?fields=nom`);
  if (r.status === 404) erreurs.push(`commune.code_insee : ${insee} n'existe pas`);
  if (o) {
    const [ici] = await (await fetch(`https://geo.api.gouv.fr/communes?lat=${o.lat}&lon=${o.lon}&fields=nom,code`)).json();
    if (ici?.code !== insee) avis.push(`l'origine tombe ${ici ? "à " + ici.nom + " (" + ici.code + ")" : "hors de toute commune"}, pas dans la commune ${insee}`);
  }
} catch { avis.push("commune non vérifiée (geo.api.gouv.fr injoignable)"); }

fin(`Carte conforme : ${resume}.`);
