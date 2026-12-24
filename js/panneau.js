(() => {
  const input = document.querySelector("#commune");
  if (!input) return;
  const sign = input.closest(".sign");
  const text = sign.querySelector(".ghost b");
  const rest = input.placeholder;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let run = 0;
  const towns = "SÈTE,UZÈS,ANNECY,DINAN,QUIMPER,VANNES,MORLAIX,HONFLEUR,ÉTRETAT,FÉCAMP,ROUEN,AMIENS,LAON,REIMS,TROYES,METZ,NANCY,COLMAR,BELFORT,DIJON,BEAUNE,AUTUN,MOULINS,VICHY,AURILLAC,LE PUY,VIENNE,NYONS,BRIANÇON,GAP,MENTON,GRASSE,ARLES,MILLAU,CONQUES,ALBI,CAHORS,SARLAT,PAU,BAYONNE,BIARRITZ,COGNAC,NIORT,ANGERS,CHINON,BLOIS,CHARTRES,GUÉRET,CORTE,CALVI,BONIFACIO,CAYENNE,MAMOUDZOU".split(",");
  let queue = [];
  // tirage sans répétition : chaque ville passe une fois avant que la liste soit remélangée
  const next = () => {
    if (!queue.length) {
      queue = [...towns];
      for (let i = queue.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [queue[i], queue[j]] = [queue[j], queue[i]]; }
    }
    return queue.pop();
  };
  const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

  const stop = () => { run++; text.textContent = rest; };
  const demo = async () => {
    if (still || input.value || document.activeElement === input) return;
    const me = ++run;
    for (let n = 0; n < 5; n++) {
      const word = n < 4 ? next() : rest;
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
