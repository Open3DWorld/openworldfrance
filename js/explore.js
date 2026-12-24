(() => {
  const W = "https://fr.wikipedia.org/wiki/";
  const F = {
    "mer": { t: "La calanque sous la surface", d: "Touche un habitant : l’image plonge et sa fiche s’affiche ici.", s: {
      "Mérou": { t: "Mérou brun", d: "Son sexe n’est pas fixé avant 4 ans environ. Il est d’abord femelle et peut ensuite devenir mâle.", f: [["Taille", "jusqu’à 1,50 m"], ["Poids", "jusqu’à 100 kg"], ["Vie", "environ 50 ans"], ["Profondeur", "de la surface à 200 m"]], u: "Epinephelus_marginatus" },
      "Posidonie": { t: "Posidonie", d: "Ce n’est pas une algue mais une plante à fleurs sous la mer. Ses herbiers abritent quantité d’espèces et protègent les côtes de l’érosion.", f: [["Feuilles", "jusqu’à 1 m"], ["Profondeur", "jusqu’à 40 m"], ["Floraison", "en automne"], ["Où", "seulement en Méditerranée"]], u: "Posidonia_oceanica" },
      "Poulpe": { t: "Poulpe commun", d: "Il change de couleur pour se fondre dans le décor, et se bâtit parfois un abri avec des pierres.", f: [["Cœurs", "3"], ["Neurones", "environ 500 millions"], ["Bras", "jusqu’à 1 m"], ["Vie", "environ 2 ans"]], u: "Pieuvre_commune" } } },
    "monument": { t: "La cathédrale en chantier", d: "Une coupe pour voir comment elle tient. Touche un détail pour ouvrir sa fiche.", s: {
      "La rosace": { t: "La rosace", d: "Un grand vitrail circulaire. La pierre s’efface au profit du verre et la lumière entre en couleurs.", f: [["Autre nom", "la rose"], ["Apogée", "à l’époque gothique"]], u: "Rosace_(architecture)" },
      "Les arcs-boutants": { t: "Les arcs-boutants", d: "Ils reprennent de l’extérieur une partie de la poussée des voûtes, ce qui permet d’ouvrir grand les murs.", f: [["Courants", "au XIIIe siècle"], ["Au sommet", "souvent un pinacle, dont le poids aide à tenir"]], u: "Arc-boutant" },
      "La grue à roue": { t: "La grue à roue", d: "Des hommes marchent dans la grande roue en bois : elle entraîne un treuil qui hisse les pierres.", f: [["Surnom", "la cage d’écureuil"], ["Époque", "Moyen Âge"]], u: "Cage_d%27%C3%A9cureuil" } } },
    "mu-ange": { t: "L’Ange déchu", d: "Cabanel a 24 ans quand il peint, à Rome, Lucifer chassé du ciel. Approche-toi d’un détail.", f: [["Peintre", "Alexandre Cabanel"], ["Date", "1847"], ["Technique", "huile sur toile"], ["Au musée Fabre", "depuis 1889"]], u: "L%27Ange_d%C3%A9chu_(Cabanel)", s: {
      "Le regard": { d: "Une larme coule. La rage et le défi, dans un seul œil." },
      "Les ailes": { d: "Elles s’assombrissent aux extrémités, comme avant de tomber." },
      "Le ciel": { d: "Là-haut, les autres anges continuent sans lui." } } },
    "mu-rencontre": { t: "Bonjour Monsieur Courbet", d: "D’abord intitulée La Rencontre, la toile montre le peintre arrivant à Montpellier et son mécène venu l’accueillir.", f: [["Peintre", "Gustave Courbet"], ["Date", "1854"], ["La scène", "entre Saint-Jean-de-Védas et Mireval"], ["Au musée Fabre", "depuis 1868, don de Bruyas"]], u: "Bonjour_Monsieur_Courbet", s: {
      "Le peintre": { d: "Courbet se représente en marcheur, son matériel sur le dos." },
      "Le mécène": { d: "Alfred Bruyas, collectionneur, vient à sa rencontre avec son valet." },
      "Le chien": { d: "Il est aux premières loges. La toile, elle, fit scandale : on accusa Courbet d’orgueil." } } },
    "mu-village": { t: "Vue de village", d: "En plein été, une jeune fille à l’ombre d’un pin et un village au loin.", f: [["Peintre", "Frédéric Bazille"], ["Date", "1868"], ["Technique", "huile sur toile"], ["Conservé au", "musée Fabre"]], u: "Vue_de_village", s: {
      "La jeune fille": { d: "Elle te regarde, assise à l’ombre du pin." },
      "Le village": { d: "C’est Castelnau-le-Lez, vu depuis le domaine familial du peintre." },
      "La signature": { d: "F. Bazille, 1868. Il mourra à la guerre deux ans plus tard." } } }
  };

  const make = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };

  document.querySelectorAll(".zoom").forEach((z) => {
    const stage = z.querySelector(".stage");
    const box = z.parentNode;
    const data = F[stage.querySelector("img").getAttribute("src").replace(/^a\/|\.webp$/g, "")];
    const back = z.querySelector(".back");
    const spots = [...z.querySelectorAll(".spot")];
    const card = make("aside", "", "fiche");
    const body = make("div", "", "fiche-body");
    body.setAttribute("aria-live", "polite");
    const nav = make("div", "", "fiche-nav");
    const chips = spots.map((b) => { const c = make("button", b.textContent); c.type = "button"; c.addEventListener("click", () => show(b)); nav.append(c); return c; });
    card.append(body, nav);
    box.querySelector(".told-zoom").remove();
    box.append(card);

    const fill = (name) => {
      const item = name ? data.s[name] : data;
      const facts = item.f || data.f;
      const url = item.u || data.u;
      body.replaceChildren(make("h4", item.t || name), make("p", item.d));
      if (facts) {
        const dl = make("dl");
        facts.forEach(([k, v]) => { const row = make("div"); row.append(make("dt", k), make("dd", v)); dl.append(row); });
        body.append(dl);
      }
      if (url) { const a = make("a", "Lire sur Wikipédia"); a.href = W + url; a.target = "_blank"; a.rel = "noopener"; body.append(a); }
    };

    const show = (b) => {
      spots.forEach((o, i) => { o.classList.toggle("on", o === b); chips[i].setAttribute("aria-pressed", String(o === b)); });
      back.hidden = !b;
      fill(b ? b.textContent : null);
      if (!b) { stage.style.transform = ""; stage.style.setProperty("--s", 1); return; }
      const s = Number(z.dataset.scale || 2.4);
      const clamp = (v) => Math.min(0, Math.max(100 - 100 * s, v));
      const x = parseFloat(b.style.left), y = parseFloat(b.style.top);
      stage.style.setProperty("--s", s);
      stage.style.transform = "translate(" + clamp(50 - x * s) + "%," + clamp(50 - y * s) + "%) scale(" + s + ")";
    };
    spots.forEach((b) => b.addEventListener("click", () => show(b.classList.contains("on") ? null : b)));
    back.addEventListener("click", () => show(null));
    show(null);
  });

  const works = [...document.querySelectorAll(".works button")];
  works.forEach((t) => t.addEventListener("click", () => {
    works.forEach((o) => { o.setAttribute("aria-selected", String(o === t)); document.getElementById(o.getAttribute("aria-controls")).hidden = o !== t; });
  }));

  const pan = document.querySelector(".pan");
  const eras = [...document.querySelectorAll(".eras button")];
  const told = document.querySelector(".era-told");
  const mark = (b) => { eras.forEach((o) => o.classList.toggle("on", o === b)); told.textContent = b.dataset.t; };
  eras.forEach((b) => b.addEventListener("click", () => {
    pan.scrollTo({ left: (pan.scrollWidth - pan.clientWidth) * Number(b.dataset.x), behavior: "smooth" });
    mark(b);
  }));
  pan.addEventListener("scroll", () => {
    const max = pan.scrollWidth - pan.clientWidth;
    if (max > 0) mark(eras[Math.round((pan.scrollLeft / max) * (eras.length - 1))]);
  }, { passive: true });
  let grab = null;
  pan.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") { grab = e.clientX; pan.setPointerCapture(e.pointerId); } });
  pan.addEventListener("pointermove", (e) => { if (grab === null) return; pan.scrollLeft -= e.clientX - grab; grab = e.clientX; });
  pan.addEventListener("pointerup", () => (grab = null));
})();
