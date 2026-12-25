// Une ville = un carré de 700 m, lu en direct dans la BD TOPO et le RGE ALTI de l'IGN.
export const R = 350, N = 70;
const side = [[0, 1], [0, -1], [1, 1], [1, -1]];
const clip = (ring) => {
  for (const [ax, s] of side) {
    const out = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], ia = a[ax] * s <= R, ib = b[ax] * s <= R;
      if (ia) out.push(a);
      if (ia !== ib) { const t = (R * s - a[ax]) / (b[ax] - a[ax]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    ring = out;
    if (!ring.length) break;
  }
  return ring;
};
const cut = (line) => {
  const out = []; let cur = null;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1]; let t0 = 0, t1 = 1;
    for (const [ax, s] of side) {
      const d = (b[ax] - a[ax]) * s, e = R - a[ax] * s;
      if (d === 0) { if (e < 0) t1 = -1; } else if (d > 0) t1 = Math.min(t1, e / d); else t0 = Math.max(t0, e / d);
    }
    if (t0 >= t1) { cur = null; continue; }
    const at = (t) => [Math.round((a[0] + (b[0] - a[0]) * t) * 10) / 10, Math.round((a[1] + (b[1] - a[1]) * t) * 10) / 10];
    if (!cur || t0 > 0) out.push(cur = [at(t0)]);
    cur.push(at(t1));
    if (t1 < 1) cur = null;
  }
  return out;
};
// La mer n'est pas une surface dans la BD TOPO : on la retrouve en remplissant, au mètre près, le côté bas du trait de côte.
const thin = (p, tol) => {
  if (p.length < 4) return p;
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1;
  for (const todo = [[0, p.length - 1]]; todo.length;) {
    const [a, b] = todo.pop(), dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1], l = Math.hypot(dx, dy) || 1e-9; let m = 0, k = 0;
    for (let i = a + 1; i < b; i++) { const d = l < 1e-6 ? Math.hypot(p[i][0] - p[a][0], p[i][1] - p[a][1]) : Math.abs((p[i][0] - p[a][0]) * dy - (p[i][1] - p[a][1]) * dx) / l; if (d > m) { m = d; k = i; } }
    if (m > tol) { keep[k] = 1; todo.push([a, k], [k, b]); }
  }
  return p.filter((_, i) => keep[i]);
};
function sea(lines, basins, z, homes) {
  const S = 2 * R, g = new Uint8Array(S * S), out = [], at = (x, y) => y * S + x;
  if (!lines.length || !z) return out;
  for (const l of lines) for (let i = 0; i < l.length - 1; i++) {
    const [a, b] = [l[i], l[i + 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3) || 1;
    for (let k = 0; k <= n; k++) { const x = Math.floor(a[0] + (b[0] - a[0]) * k / n + R), y = Math.floor(a[1] + (b[1] - a[1]) * k / n + R); for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) if (x + dx >= 0 && x + dx < S && y + dy >= 0 && y + dy < S) g[at(x + dx, y + dy)] = 1; }
  }
  for (const [ring] of basins) { const ys = ring.map((p) => p[1] + R); for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < Math.min(S, Math.max(...ys)); y++) { const xs = []; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j], v = y + 0.5 - R; if (a[1] > v !== b[1] > v) xs.push((b[0] - a[0]) * (v - a[1]) / (b[1] - a[1]) + a[0] + R); } xs.sort((p, q) => p - q); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.floor(xs[i])); x < Math.min(S, xs[i + 1]); x++) g[at(x, y)] = 1; } }
  const zones = [], mark = new Uint8Array(S * S), high = (i) => z[Math.round((i / S | 0) / (S - 1) * (N - 1)) * N + Math.round(i % S / (S - 1) * (N - 1))] / 10;
  for (let s = 0; s < S * S; s++) if (!g[s] && !mark[s]) {
    const id = zones.length + 1, cells = [s]; mark[s] = 1;
    for (let q = 0; q < cells.length; q++) { const i = cells[q], x = i % S; for (const j of [x ? i - 1 : -1, x < S - 1 ? i + 1 : -1, i - S, i + S]) if (j >= 0 && j < S * S && !g[j] && !mark[j]) { mark[j] = 1; cells.push(j); } }
    // un quartier bas entre deux canaux reste un quartier : la mer n'a presque pas de maisons
    if (cells.length > 400) { const m = new Set(cells), built = homes.filter(([x, y]) => m.has(at(Math.floor(x + R), Math.floor(y + R)))).length; if (built > 2 + cells.length / 25000) { zones.push({ cells: [], h: 99 }); continue; } const h = cells.filter((_, i) => i % 37 === 0).map(high).sort((a, b) => a - b); zones.push({ cells, h: h[h.length >> 1] }); }
  }
  const top = Math.max(...zones.map((q) => q.h));
  for (const q of zones) {
    if (!q.cells.length || !(q.h < 0.8 || (q.h < 6 && top - q.h > 8))) continue;
    const m = new Uint8Array(S * S); for (const i of q.cells) m[i] = 1;
    for (const i of q.cells) { const x = i % S; for (const j of [x ? i - 1 : -1, x < S - 1 ? i + 1 : -1, i - S, i + S]) if (j >= 0 && j < S * S && g[j]) m[j] = 1; }
    const next = new Map(), add = (a, b) => { const k = a[0] + a[1] * 1000; if (!next.has(k)) next.set(k, []); next.get(k).push(b); };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (m[at(x, y)]) { if (!y || !m[at(x, y - 1)]) add([x, y], [x + 1, y]); if (x === S - 1 || !m[at(x + 1, y)]) add([x + 1, y], [x + 1, y + 1]); if (y === S - 1 || !m[at(x, y + 1)]) add([x + 1, y + 1], [x, y + 1]); if (!x || !m[at(x - 1, y)]) add([x, y + 1], [x, y]); }
    const loops = [];
    for (const k0 of next.keys()) while (next.get(k0).length) { const l = [[k0 % 1000, k0 / 1000 | 0]]; for (let k = k0; ;) { const o = next.get(k); if (!o || !o.length) break; const p = o.pop(); k = p[0] + p[1] * 1000; if (k === k0) break; l.push(p); } if (l.length > 8) loops.push(l); }
    const size = (l) => { let s = 0; for (let i = 0, j = l.length - 1; i < l.length; j = i++) s += l[j][0] * l[i][1] - l[i][0] * l[j][1]; return s / 2; };
    const clean = loops.map((l) => { let k = 0; l.forEach((p, i) => { if (Math.hypot(p[0] - l[0][0], p[1] - l[0][1]) > Math.hypot(l[k][0] - l[0][0], l[k][1] - l[0][1])) k = i; }); return [...thin(l.slice(0, k + 1), 1.1).slice(0, -1), ...thin([...l.slice(k), l[0]], 1.1).slice(0, -1)].map(([x, y]) => [x - R, y - R]); }).filter((l) => l.length > 2 && Math.abs(size(l)) > 25);
    clean.sort((a, b) => Math.abs(size(b)) - Math.abs(size(a))); if (clean.length) out.push(clean);
  }
  return out;
}
const KIND = { "Eglise": 1, "Chapelle": 1, "Tour, donjon": 2, "Industriel, agricole ou commercial": 3, "Serre": 3, "Silo": 3, "Château": 4, "Monument": 4, "Arc de triomphe": 4, "Arène ou théâtre antique": 6 };
const SOFT = ["Escalier", "Sentier", "Chemin", "Route empierrée", "Piste cyclable"];
const SCORE = { "Culte chrétien": 7, "Château": 9, "Fort, blockhaus, casemate": 8, "Monument": 8, "Phare": 9, "Mairie": 6.5, "Musée": 6, "Ecomusée": 4.5, "Salle de spectacle ou conférence": 5.5, "Marché": 5.5, "Palais de justice": 4.5, "Culte israélite": 5, "Culte musulman": 5, "Vestige archéologique": 6, "Espace public": 4, "Stade": 4.5, "Parc de loisirs": 4 };
const MORE = { "Cathédrale": 5, "Basilique": 4.5, "Abbaye": 5, "Théâtre": 1, "Opéra": 2, "Parc": 1, "Halle": 0.5 };

export async function loadCity(lat, lon) {
  const kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 111320;
  const bbox = [lon - R / kx, lat - R / ky, lon + R / kx, lat + R / ky].join(",") + ",CRS:84";
  const q = (t, n) => fetch("https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:" + t +
    "&OUTPUTFORMAT=application/json&SRSNAME=CRS:84&BBOX=" + bbox + "&COUNT=" + n).then((r) => { if (!r.ok) throw new Error("IGN " + r.status); return r.json(); });
  const plus = (t, n) => q(t, n).catch(() => ({ features: [] }));
  const lons = [], lats = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { lons.push((lon + (-R + 2 * R * i / (N - 1)) / kx).toFixed(6)); lats.push((lat + (-R + 2 * R * j / (N - 1)) / ky).toFixed(6)); }
  const alti = fetch("https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lon: lons.join("|"), lat: lats.join("|"), resource: "ign_rge_alti_wld", delimiter: "|", indent: "false", measures: "false", zonly: "true" }) })
    .then((r) => r.json()).then((d) => {
      const ok = d.elevations.filter((z) => z > -100), low = ok.length ? Math.min(...ok) : 0;
      return d.elevations.map((z) => Math.round(Math.max(z > -100 ? z : low, -1) * 10));
    }).catch(() => null);
  const [b, w, v, r, p, c, l, s, e, t, z] = await Promise.all([q("batiment", 4000), q("surface_hydrographique", 200), q("zone_de_vegetation", 600),
    plus("troncon_de_route", 1500), plus("zone_d_activite_ou_d_interet", 300), plus("construction_ponctuelle", 100), plus("construction_lineaire", 300), plus("terrain_de_sport", 60), plus("equipement_de_transport", 200), plus("limite_terre_mer", 200), alti]);
  const many = (g) => g.type.startsWith("Multi") ? g.coordinates : [g.coordinates];
  const xy = (q_) => [Math.round((q_[0] - lon) * kx * 10) / 10, Math.round((q_[1] - lat) * ky * 10) / 10];
  const rings = (poly) => { const o = clip(poly[0].slice(0, -1).map(xy)); return o.length > 2 ? [o, ...poly.slice(1).map((h) => clip(h.slice(0, -1).map(xy))).filter((h) => h.length > 2)] : null; };
  const flat = (fc, tag) => fc.features.flatMap((f) => many(f.geometry).map(rings).filter(Boolean).map((g) => tag ? [tag(f.properties), ...g] : g));
  const lines = (f) => many(f.geometry).flatMap((g) => cut(g.map(xy))).filter((g) => g.length > 1);
  const num = (x) => typeof x === "number" ? x : null, r1 = (x) => x == null ? null : Math.round(x * 10) / 10;

  const buildings = b.features.flatMap((f) => {
    const t = f.properties, h = t.hauteur || (t.nombre_d_etages ? t.nombre_d_etages * 3.1 : 5), sol = num(t.altitude_minimale_sol), top = num(t.altitude_maximale_toit);
    const mat = parseInt((t.materiaux_de_la_toiture || "0")[0], 10) || 0;
    const rise = sol != null && top != null ? r1(top - sol - h) : null;
    return many(f.geometry).map(rings).filter(Boolean).map((g) => [r1(h), r1(sol), rise, mat, t.construction_legere ? 5 : KIND[t.nature] || 0, ...g]);
  });
  const roads = r.features.filter((f) => !/^Bac/.test(f.properties.nature)).filter((f) => +f.properties.position_par_rapport_au_sol >= 0 || f.properties.position_par_rapport_au_sol == null).flatMap((f) => {
    const t = f.properties, soft = SOFT.includes(t.nature), walk = !soft && /impossible|Restreint/i.test(t.acces_vehicule_leger || "");
    return lines(f).map((g) => [soft ? (t.nature === "Escalier" ? 3 : 2) : walk ? 1 : 0, t.largeur_de_chaussee || (soft ? 1.6 : 4), g]);
  });
  const places = p.features.filter((f) => f.properties.toponyme && SCORE[f.properties.nature]).map((f) => {
    const t = f.properties, g = many(f.geometry)[0][0].map(xy);
    const x = g.reduce((m, a) => m + a[0], 0) / g.length, y = g.reduce((m, a) => m + a[1], 0) / g.length;
    const name = t.nature === "Mairie" ? "Mairie" : t.toponyme.replace(/^l[ae] /, (m) => m.toUpperCase()[0] + m.slice(1));
    return [SCORE[t.nature] + (MORE[t.nature_detaillee] || 0) + (6 - (+t.importance || 6)) * 0.4, name, Math.round(x), Math.round(y)];
  }).filter((a) => a[1].length < 34 && Math.abs(a[2]) < R - 12 && Math.abs(a[3]) < R - 12).sort((a, b_) => b_[0] - a[0])
    .filter((a, i, all) => !all.slice(0, i).some((o) => o[1] === a[1] || Math.hypot(o[2] - a[2], o[3] - a[3]) < 28)).slice(0, 9).map((a) => a.slice(1));
  const spires = c.features.filter((f) => f.properties.nature === "Clocher" && f.geometry.coordinates[2] > 0).map((f) => [...xy(f.geometry.coordinates), r1(f.geometry.coordinates[2])]).filter((a) => Math.abs(a[0]) < R - 4 && Math.abs(a[1]) < R - 4);
  const walls = l.features.flatMap((f) => {
    const t = f.properties, k = t.nature_detaillee === "Rempart" ? 1 : t.nature === "Mur de soutènement" ? 2 : t.nature_detaillee === "Ponton" ? 3 : 0;
    return k ? lines(f).map((g) => [k, g]) : [];
  });
  const coast = t.features.filter((f) => /hautes/.test(f.properties.niveau)).flatMap(lines), still = (all) => flat({ features: w.features.filter((f) => all || f.properties.nature !== "Estuaire") });
  const open = sea(coast, still(false), z, buildings.map((g) => { const o = g[5]; return [o.reduce((m, a) => m + a[0], 0) / o.length, o.reduce((m, a) => m + a[1], 0) / o.length]; })), water = still(!open.length);
  return { b: buildings, w: [...water, ...open], o: open.length, v: flat(v, (t) => /conif/i.test(t.nature) ? 1 : t.nature === "Vigne" || t.nature === "Verger" ? 2 : 0), r: roads, l: places, c: spires, m: walls,
    s: flat(s), p: flat({ features: e.features.filter((f) => f.properties.nature === "Parking") }), z };
}
