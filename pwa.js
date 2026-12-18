const standalone = window.matchMedia('(display-mode: standalone)');
function updateDisplayMode() {
  document.body.classList.toggle('is-standalone', standalone.matches || navigator.standalone === true);
}
updateDisplayMode();
standalone.addEventListener('change', updateDisplayMode);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
