/* Landing-page ambient background.
   One rAF loop that only runs while the pointer is moving, and three
   composited layers driven by two custom properties: no layout, no
   per-frame style recalculation of anything else on the page. */
(function () {
  var layer = document.querySelector('.v2-ambient');
  if (!layer) return;

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var fine = window.matchMedia('(pointer: fine)');
  if (!fine.matches || reduce.matches) return;

  var W = window.innerWidth, H = window.innerHeight;
  var restX = W * 0.7, restY = H * 0.12;
  var tx = restX, ty = restY, x = tx, y = ty, raf = 0;

  function paint() {
    layer.style.setProperty('--gx', x.toFixed(1) + 'px');
    layer.style.setProperty('--gy', y.toFixed(1) + 'px');
  }

  function step() {
    var dx = tx - x, dy = ty - y;
    x += dx * 0.1;
    y += dy * 0.1;
    paint();
    if (Math.abs(dx) > 0.4 || Math.abs(dy) > 0.4) {
      raf = requestAnimationFrame(step);
    } else {
      x = tx; y = ty; paint(); raf = 0;
    }
  }

  function aim(px, py) {
    tx = px; ty = py;
    if (!raf) raf = requestAnimationFrame(step);
  }

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    aim(e.clientX, e.clientY);
  }, { passive: true });

  document.addEventListener('mouseleave', function () { aim(restX, restY); }, { passive: true });
  window.addEventListener('resize', function () {
    W = window.innerWidth; H = window.innerHeight;
    restX = W * 0.7; restY = H * 0.12;
  }, { passive: true });

  paint();
})();
