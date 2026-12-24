(() => {
  document.querySelectorAll(".zoom").forEach((z) => {
    const stage = z.querySelector(".stage");
    const out = z.parentNode.querySelector(".told-zoom");
    const intro = out.textContent;
    const back = z.querySelector(".back");
    const spots = [...z.querySelectorAll(".spot")];
    const show = (b) => {
      spots.forEach((o) => o.classList.toggle("on", o === b));
      back.hidden = !b;
      if (!b) { stage.style.transform = ""; stage.style.setProperty("--s", 1); out.textContent = intro; return; }
      const s = Number(z.dataset.scale || 2.4);
      const clamp = (v) => Math.min(0, Math.max(100 - 100 * s, v));
      const x = parseFloat(b.style.left), y = parseFloat(b.style.top);
      stage.style.setProperty("--s", s);
      stage.style.transform = "translate(" + clamp(50 - x * s) + "%," + clamp(50 - y * s) + "%) scale(" + s + ")";
      out.textContent = b.dataset.t;
    };
    spots.forEach((b) => b.addEventListener("click", () => show(b.classList.contains("on") ? null : b)));
    back.addEventListener("click", () => show(null));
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
