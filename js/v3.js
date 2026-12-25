// cartes des communes : ouvrent la maquette de l'intro
(() => {
  const q = (s) => document.querySelector(s);
  const haut = () => scrollTo({ top: 0, behavior: "smooth" });
  document.addEventListener("click", (e) => {
    const o = e.target.closest("[data-open]");
    if (o) {
      const pin = [...document.querySelectorAll("#labels .pin")].find((p) => p.textContent.replace(/ ×\d+$/, "") === o.dataset.open);
      if (pin) { pin.click(); haut(); }
      return;
    }
    if (e.target.closest("[data-search]")) { if (!q("#panel").hidden) q("#back").click(); haut(); q("#q").focus({ preventScroll: true }); }
  });
})();
