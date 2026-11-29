/* OFFICE HOURS: boot and main loop */
(function () {
  const OH = window.OH;
  function boot() {
    OH.R.init(document.getElementById('game'));
    OH.UI.init();
    OH.UI.layout();
    let last = performance.now();
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const G = OH.Sim.G;
      if (G) OH.Sim.update(dt);
      OH.UI.frame(dt);
      OH.R.draw(OH.Sim.G, OH.UI);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => OH.UI.layout());
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
