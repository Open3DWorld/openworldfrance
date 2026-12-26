(() => {
  const CARTE = "https://montpellier.openworldfrance.fr/";
  const M = "media/montpellier/";
  const LIEUX = [
    ["Place de la Comédie", "c-opera", "r-comedie"], ["Arc de triomphe", "c-arc", "m-arc"], ["Le Peyrou", "c-peyrou", "r-peyrou"],
    ["L’Arbre Blanc", "c-arbre", "r-arbre"], ["Cathédrale Saint-Pierre", "c-cathedrale", ""], ["Église Saint-Roch", "", "r-stroch"],
    ["Antigone", "c-antigone", ""], ["La Préfecture", "c-fabre", "r-pref"], ["Gare Saint-Roch", "", "r-gare"],
  ];
  const sec = document.getElementById("vitrine"), entrer = document.getElementById("entrer");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const h = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
  const web = (u) => (typeof u === "string" && /^https:\/\//.test(u) ? u : "");
  const link = (href, text, cls) => h("a", { href, textContent: text, className: cls, target: "_blank", rel: "noopener" });
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && !still) e.target.play().catch(() => {}); else e.target.pause(); }), { threshold: 0.2 });
  const video = (src, poster) => { const v = h("video", { muted: true, loop: true, playsInline: true, preload: "none", controls: still, poster, src }); io.observe(v); return v; };
  let timer = 0;
  // page d’une ville (openworldfrance.fr/<ville>) : le titre principal et le texte sont ceux de la page
  const VILLE = sec.dataset.ville, INTRO = sec.dataset.intro;
  const tete = (titre, accroche, go) => h("div", { className: "vx-tete" }, h(VILLE ? "h1" : "h2", {}, titre.replace(/,$/, ""), h("span", { className: "vx-virgule", textContent: ", " }), h("em", { textContent: accroche })), go);
  const texteVille = () => (VILLE ? h("p", { className: "vx-intro", textContent: INTRO }) : null);

  function montpellier(box) {
    let i = 0, vue = 1;
    const screen = video(M + "c-opera.mp4", M + "c-opera.jpg"), name = h("h3", {});
    const views = ["Du ciel", "À pied"].map((t, k) => h("button", { type: "button", textContent: t, onclick: () => { stop(); show(i, k + 1); } }));
    const rail = LIEUX.map((l, k) => h("button", { type: "button", className: "vx-lieu", onclick: () => { stop(); show(k, vue); if (screen.getBoundingClientRect().bottom > innerHeight) sec.scrollIntoView({ behavior: "smooth" }); } },
      h("img", { src: M + (l[1] || l[2]) + ".jpg", alt: "", loading: "lazy" }), h("span", { textContent: l[0] })));
    const strip = h("div", { className: "vx-rail" }, ...rail);
    function show(k, v) {
      i = k; const l = LIEUX[k]; vue = l[v] ? v : 3 - v;
      screen.poster = M + l[vue] + ".jpg"; screen.src = M + l[vue] + ".mp4"; if (!still) screen.play().catch(() => {});
      name.textContent = l[0];
      views.forEach((b, n) => { b.hidden = !l[n + 1]; b.setAttribute("aria-pressed", String(n + 1 === vue)); });
      rail.forEach((b, n) => b.setAttribute("aria-current", String(n === k)));
      strip.scrollTo({ left: rail[k].offsetLeft - strip.clientWidth / 2 + rail[k].clientWidth / 2, behavior: "smooth" });
    }
    const stop = () => { clearInterval(timer); timer = 0; };
    box.append(
      tete(VILLE ? "Montpellier en 3D," : "Montpellier,", "comme si tu y étais.", link(CARTE, "Entrer dans la carte →", "vx-go")),
      strip,
      h("figure", { className: "vx-ecran" }, screen, h("div", { className: "vx-vues" }, ...views), h("figcaption", {}, name)),
      ...[texteVille()].filter(Boolean),
      h("div", { className: "vx-faire" }, ...[
        ["m-loge", "Marche dans la rue de la Loge", CARTE + "?rue=loge"],
        ["n-comedie", "Regarde la nuit tomber", CARTE + "?nuit"],
        ["r-tram", "Croise le tram à la gare", CARTE],
      ].map(([n, t, u]) => h("a", { href: u, target: "_blank", rel: "noopener", className: "vx-carte" }, video(M + n + ".mp4", M + n + ".jpg"), h("b", { textContent: t })))),
    );
    show(0, 1);
    if (!still) timer = setInterval(() => { const r = screen.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) show((i + 1) % LIEUX.length, vue); }, 6000);
  }

  function projets(box, list) {
    const media = (q) => q.medias.find((m) => m.type === "video") || q.medias.find((m) => m.type === "image");
    const go = (q) => (web(q.demoUrl) ? link(q.demoUrl, "Entrer dans la carte →", "vx-go") : web(q.sourceUrl) ? link(q.sourceUrl, "Voir le projet →", "vx-go") : null);
    const texte = (q) => h("div", {}, h("h3", { textContent: q.titre }), h("p", { textContent: q.auteur }));
    const avec = list.filter(media), sans = list.filter((q) => !media(q));
    if (avec.length) box.append(h("div", { className: "vx-mur" + (avec.length === 1 ? " seul" : "") }, ...avec.map((q) => {
      const m = media(q), t = texte(q); t.append(go(q) || "");
      return h("article", { className: "vx-projet" }, m.type === "video" ? video(m.src, m.poster || "") : h("img", { src: m.src, alt: q.titre, loading: "lazy" }), t);
    })));
    if (sans.length) box.append(h("ul", { className: "vx-liste" }, ...sans.map((q) => h("li", {}, texte(q), go(q)))));
  }

  document.addEventListener("owf:ville", ({ detail: p }) => {
    clearInterval(timer); io.disconnect(); sec.textContent = ""; entrer.textContent = "";
    const list = p.list.filter((q) => !(p.key === "montpellier" && q.connectee));
    sec.hidden = p.key !== "montpellier" && !list.length;
    if (sec.hidden) return;
    const demo = p.key === "montpellier" ? CARTE : list.map((q) => web(q.demoUrl)).find(Boolean);
    if (demo) entrer.append(link(demo, p.key === "montpellier" ? "Entrer dans Montpellier →" : "Entrer dans la carte →", "vx-go"));
    entrer.append(h("button", { type: "button", textContent: "Voir la vitrine ↓", onclick: () => sec.scrollIntoView({ behavior: "smooth" }) }));
    if (p.key === "montpellier") montpellier(sec);
    else sec.append(...[tete(VILLE ? p.name + " en 3D," : p.name + ",", list.some((q) => q.medias.length) ? "en images." : VILLE ? "à découvrir." : "en 3D."), texteVille()].filter(Boolean));
    if (list.length) projets(sec, list);
  });
  document.addEventListener("owf:france", () => { if (VILLE) return; clearInterval(timer); io.disconnect(); sec.hidden = true; sec.textContent = ""; entrer.textContent = ""; });
})();
