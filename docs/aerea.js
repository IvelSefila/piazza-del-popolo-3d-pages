const section = document.querySelector('#esplora');
const stage = section.querySelector('#aerial-stage');
const image = section.querySelector('#aerial-image');
const status = section.querySelector('#aerial-status');
const fullscreen = section.querySelector('#aerial-fullscreen');
const choices = section.querySelectorAll('[data-aerial-state]');
const count = 8;
const cache = new Map();
let angle = 0;
let state = 'parco';
let generation = 0;
let drag;
const wrap = index => (index + count) % count;

function getFrame(mode, index) {
  const url = './media/aerea/' + mode + '-' + index + '.webp';
  if (!cache.has(url)) {
    const frame = new Image();
    frame.src = url;
    cache.set(url, frame.decode().then(() => frame).catch(error => {
      cache.delete(url);
      throw error;
    }));
  }
  return cache.get(url);
}

function prefetch() {
  for (const index of [wrap(angle-1), wrap(angle+1)]) {
    void getFrame(state, index).catch(() => {});
  }
  void getFrame(state === 'parco' ? 'oggi' : 'parco', angle).catch(() => {});
}

async function change(mode, index) {
  state = mode;
  angle = wrap(index);
  const ticket = ++generation;
  stage.setAttribute('aria-busy','true');
  try {
    const frame = await getFrame(state, angle);
    if (ticket !== generation) return;
    image.src = frame.src;
    image.alt = state === 'parco' ? 'Vista aerea del progetto di parco' : 'Vista aerea della piazza attuale';
    stage.dataset.angle = String(angle);
    stage.dataset.state = state;
    for (const choice of choices) choice.setAttribute('aria-pressed',String(choice.dataset.aerialState===state));
    status.textContent = 'Vista ' + (angle+1) + ' di ' + count;
    prefetch();
  } catch {
    if (ticket === generation) {
      status.textContent = 'Vista non disponibile. Riprova con le frecce.';
    }
  } finally {
    if (ticket === generation) stage.removeAttribute('aria-busy');
  }
}

for (const choice of choices) choice.addEventListener('click', () => void change(choice.dataset.aerialState, angle));
section.querySelector('#aerial-prev').addEventListener('click', () => void change(state, angle-1));
section.querySelector('#aerial-next').addEventListener('click', () => void change(state, angle+1));
stage.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  void change(state, angle + (event.key === 'ArrowRight' ? 1 : -1));
});
stage.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  drag = { id:event.pointerId, x:event.clientX };
  stage.setPointerCapture(event.pointerId);
});
stage.addEventListener('pointermove', event => {
  if (event.pointerId !== drag?.id) return;
  const delta = event.clientX - drag.x;
  if (Math.abs(delta) < 44) return;
  drag.x = event.clientX;
  void change(state, angle + (delta < 0 ? 1 : -1));
});
stage.addEventListener('lostpointercapture', () => { drag = undefined; });

fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement === section) await document.exitFullscreen();
    else await section.requestFullscreen();
  } catch {
    status.textContent = 'Schermo intero non disponibile.';
  }
});
document.addEventListener('fullscreenchange', () => {
  fullscreen.textContent = document.fullscreenElement === section ? 'Esci da schermo intero' : 'Schermo intero';
});
const observer = new IntersectionObserver(entries => {
  if (!entries.some(entry => entry.isIntersecting)) return;
  prefetch();
  observer.disconnect();
});
observer.observe(stage);
