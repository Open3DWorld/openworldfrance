export const R = 350;
const clip = (ring) => {
  for (const [ax, s] of [[0, 1], [0, -1], [1, 1], [1, -1]]) {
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
export async function loadCity(lat, lon) {
  const kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 111320;
  const bbox = [lon - R / kx, lat - R / ky, lon + R / kx, lat + R / ky].join(",") + ",CRS:84";
  const q = (t, n) => fetch("https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:" + t +
    "&OUTPUTFORMAT=application/json&SRSNAME=CRS:84&BBOX=" + bbox + "&COUNT=" + n).then((r) => { if (!r.ok) throw new Error("IGN " + r.status); return r.json(); });
  const [b, w, v] = await Promise.all([q("batiment", 4000), q("surface_hydrographique", 200), q("zone_de_vegetation", 600)]);
  const polys = (f) => f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  const local = (r) => r.slice(0, -1).map((p) => [Math.round((p[0] - lon) * kx * 10) / 10, Math.round((p[1] - lat) * ky * 10) / 10]);
  const flat = (fc) => fc.features.flatMap(polys).map((p) => p.map((r) => clip(local(r))).filter((r) => r.length > 2)).filter((p) => p.length);
  const buildings = [];
  for (const f of b.features) for (const p of polys(f)) {
    const rings = p.map((r) => clip(local(r))).filter((r) => r.length > 2);
    if (rings.length) buildings.push([f.properties.hauteur || 6, ...rings]);
  }
  return { b: buildings, w: flat(w), v: flat(v) };
}
