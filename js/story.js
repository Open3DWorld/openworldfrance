(() => {
  const header = document.querySelector("header");
  const solid = () => header.classList.toggle("solid", scrollY > 40);
  addEventListener("scroll", solid, { passive: true }); solid();
  const tabs = [...document.querySelectorAll(".tabs button")];
  tabs.forEach((t) => t.addEventListener("click", () => {
    tabs.forEach((o) => { o.setAttribute("aria-selected", String(o === t)); document.getElementById(o.getAttribute("aria-controls")).hidden = o !== t; });
  }));
  document.querySelectorAll(".ba input").forEach((r) => r.addEventListener("input", () => r.parentNode.style.setProperty("--pos", r.value + "%")));
  document.querySelectorAll(".quiz").forEach((q) => {
    const buttons = [...q.querySelectorAll("button")];
    buttons.forEach((b, i) => b.addEventListener("click", () => {
      const ok = Number(q.dataset.ok);
      buttons.forEach((o, j) => { o.classList.toggle("good", j === ok && (i === ok)); o.classList.toggle("bad", o === b && i !== ok); });
      q.querySelector("output").textContent = i === ok ? "Bien vu !" : "Raté, essaie encore.";
    }));
  });
  const video = document.querySelector(".demo video");
  if (video && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    new IntersectionObserver(([e]) => { if (e.isIntersecting) video.play().catch(() => {}); else video.pause(); }, { threshold: 0.4 }).observe(video);
})();
