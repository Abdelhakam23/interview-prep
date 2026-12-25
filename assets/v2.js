/* v2 — light motion: staggered reveals, count-up on the hero numbers. */
(() => {
  document.documentElement.dataset.fx = "1";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const still = reduce || new URLSearchParams(location.search).has("static");
  const groups = [
    [".v2-tile", 45], [".v2-steps li", 55], [".v2-person", 50],
    [".v2-faq-list details", 28], [".v2-video-main", 0], [".v2-video-fig", 50],
    [".v2-sub", 0], [".v2-h2", 0], [".v2-band h2", 0], [".v2-band p", 50],
    [".v2-stats li", 45], [".v2-panel", 70], [".v2-hero-in > div > *", 45], [".v2-stack", 0]
  ];
  const items = [];
  for (const [sel, step] of groups) {
    document.querySelectorAll(sel).forEach((el, i) => {
      el.classList.add("v2-rise");
      if (step) el.style.setProperty("--d", i * step + "ms");
      items.push(el);
    });
  }
  document.querySelectorAll(".v2-rail").forEach((rail) => {
    Array.from(rail.children).forEach((el, i) => {
      el.classList.add("v2-rise");
      el.style.setProperty("--d", i * 40 + "ms");
      items.push(el);
    });
  });

  const secs = Array.from(document.querySelectorAll(".v2-sec"));
  if (still) secs.forEach((s) => s.classList.add("in"));
  else {
    const sio = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add("in");
        sio.unobserve(e.target);
      }
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.02 });
    secs.forEach((s) => sio.observe(s));
  }

  if (still) { items.forEach((el) => el.classList.add("in")); }
  else {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add("in");
        io.unobserve(e.target);
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach((el) => io.observe(el));
  }

  const bento = document.querySelector(".v2-bento");
  if (bento && !still && window.matchMedia("(hover: hover)").matches) {
    bento.addEventListener("pointermove", (e) => {
      const tile = e.target.closest(".v2-tile");
      if (!tile) return;
      const r = tile.getBoundingClientRect();
      tile.style.setProperty("--hx", ((e.clientX - r.left) / r.width) * 100 + "%");
      tile.style.setProperty("--hy", ((e.clientY - r.top) / r.height) * 100 + "%");
    }, { passive: true });
  }

  const nums = Array.from(document.querySelectorAll(".v2-stats b"));
  if (still || !nums.length) return;
  const countUp = (el) => {
    const target = parseInt(el.textContent, 10);
    if (!Number.isFinite(target) || target < 2) return;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / 900);
      el.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(tick); else el.textContent = String(target);
    };
    requestAnimationFrame(tick);
  };
  const nio = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      countUp(e.target);
      nio.unobserve(e.target);
    }
  }, { threshold: 0.6 });
  nums.forEach((el) => nio.observe(el));
})();
