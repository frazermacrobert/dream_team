/* OFFICE HOURS: boot and main loop */
(function () {
  const OH = window.OH;
  function boot() {
    OH.R.init(document.getElementById('game'));
    OH.UI.init();
    OH.UI.layout();
    const hint = document.getElementById('presHint');
    if (hint) hint.innerHTML = OH.UI.presText();
    let last = performance.now();
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (OH.UI.phase() === 'pitch' && OH.Pitch.state()) {
        OH.Pitch.update(dt);
        OH.Pitch.draw();
      } else {
        const W = OH.UI.world();
        if (W && W === OH.Sim.G) OH.Sim.update(dt);
        OH.UI.frame(dt);
        OH.R.draw(OH.UI.world(), OH.UI);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => OH.UI.layout());
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
