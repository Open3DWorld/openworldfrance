(() => {
  const input = document.querySelector("#commune");
  if (!input) return;
  const sign = input.closest(".sign");
  const text = sign.querySelector(".ghost b");
  const rest = input.placeholder;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let run = 0;
  const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

  const stop = () => { run++; text.textContent = rest; };
  const demo = async () => {
    if (still || input.value || document.activeElement === input) return;
    const me = ++run;
    for (const word of ["SÈTE", "UZÈS", "ANNECY", "DINAN", rest]) {
      while (text.textContent) { text.textContent = text.textContent.slice(0, -1); await sleep(40); if (me !== run) return; }
      for (const letter of word) { text.textContent += letter; await sleep(90); if (me !== run) return; }
      await sleep(750);
      if (me !== run) return;
    }
  };

  sign.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") demo(); });
  sign.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") stop(); });
  input.addEventListener("focus", stop);
  if (matchMedia("(hover: none)").matches) {
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { seen.disconnect(); demo(); } }, { threshold: 0.8 });
    seen.observe(sign);
  }
})();
