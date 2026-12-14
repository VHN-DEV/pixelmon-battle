// The demo's Adventure page (adventure.html, a copy of the site's page): the adventure opens at once, and leaving it goes back
// to the demo's own page. The adventure's server runs in this page (adventure-offline.js, loaded before this file).
(function () {
  try { if (!localStorage.getItem('pbr.name')) localStorage.setItem('pbr.name', '"Trainer"'); } catch (e) {}   // (app.js connects only once it has a name; the adventure asks for the hero's own)
  var seen = false, cover = document.getElementById('advDemoCover');
  new MutationObserver(function () {
    var s = document.body.dataset.screen;
    if (s === 'adventure' || s === 'battle') { seen = true; if (cover) { cover.remove(); cover = null; } }
    else if (seen && s === 'builder') location.href = './';
  }).observe(document.body, { attributes: true, attributeFilter: ['data-screen'] });
  var tries = 0, t = setInterval(function () {
    var b = document.getElementById('advBtn');
    if (b) { clearInterval(t); b.click(); } else if (++tries > 300 && cover) { clearInterval(t); cover.textContent = 'Không mở được Adventure.'; }
  }, 100);
})();
