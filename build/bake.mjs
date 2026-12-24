import fs from "node:fs";
import { loadCity } from "../js/geo.js";
const places = { montpellier: [43.6087, 3.8797], marseille: [43.2951, 5.3743], paris: [48.8534, 2.3488], ajaccio: [41.9189, 8.7386],
  "chalons-en-champagne": [48.9567, 4.3631], provins: [48.5601, 3.2992], rouen: [49.4402, 1.0935], arcachon: [44.6615, -1.1680], artix: [43.3983, -0.5725],
  caen: [49.1829, -0.3650], "le-mont-saint-michel": [48.636, -1.5110] };
for (const [k, [a, o]] of Object.entries(places)) {
  const c = await loadCity(a, o);
  fs.writeFileSync("data/cities/" + k + ".json", JSON.stringify(c));
  console.log(k, c.b.length, c.w.length, c.v.length);
}
