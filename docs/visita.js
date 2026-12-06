const section = document.querySelector('#visita');
const start = section.querySelector('#tour-start');
const controls = section.querySelector('#tour-controls');
const stage = section.querySelector('#tour-stage');
const status = section.querySelector('#tour-status');
const zoomIn = section.querySelector('#tour-in');
const zoomOut = section.querySelector('#tour-out');
const fullscreen = section.querySelector('#tour-fullscreen');
fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement === section) await document.exitFullscreen();
    else await section.requestFullscreen();
  } catch {
    status.textContent = 'Schermo intero non disponibile su questo dispositivo.';
  }
});
document.addEventListener('fullscreenchange', () => {
  fullscreen.textContent = document.fullscreenElement === section ? 'Esci da schermo intero' : 'Schermo intero';
});
let state = 'parco';
let stop = 'monumento';
let generation = 0;
let engine;
let yaw = 0;
let pitch = 0;
let fov = 52;
let pointer;

function render() {
  const { camera, renderer, scene } = engine;
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
  camera.fov = fov;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}

function resize() {
  if (!engine || !stage.clientHeight) return;
  engine.camera.aspect = stage.clientWidth / stage.clientHeight;
  engine.renderer.setSize(stage.clientWidth, stage.clientHeight);
  render();
}

function clampPitch() {
  pitch = Math.min(1.38, Math.max(-1.38, pitch));
}

function zoom(delta) {
  fov = Math.max(26, Math.min(76, fov + delta));
  zoomIn.disabled = fov <= 26;
  zoomOut.disabled = fov >= 76;
  render();
}

async function loadView(reset = false) {
  const ticket = ++generation;
  section.setAttribute('aria-busy', 'true');
  status.textContent = 'Caricamento della vista…';
  for (const button of controls.querySelectorAll('button[data-state],button[data-stop]')) {
    button.setAttribute('aria-pressed', String(button.dataset.state === state || button.dataset.stop === stop));
  }
  try {
    const texture = await engine.loader.loadAsync('./media/visita/' + stop + '-' + state + '.webp');
    if (ticket !== generation) {
      texture.dispose();
      return true;
    }
    texture.colorSpace = engine.srgb;
    texture.anisotropy = Math.min(4, engine.renderer.capabilities.getMaxAnisotropy());
    engine.material.map?.dispose();
    engine.material.map = texture;
    engine.material.needsUpdate = true;
    if (reset) {
      yaw = 0;
      pitch = stop === "monumento" ? .19 : 0;
      fov = 52;
      zoomIn.disabled = false;
      zoomOut.disabled = false;
    }
    stage.dataset.view = stop + '-' + state;
    render();
    status.textContent = 'Trascina per guardarti intorno oppure usa le frecce. Scegli una tappa per spostarti.';
    return true;
  } catch {
    if (ticket === generation) {
      status.textContent = 'Vista non disponibile. Riprova selezionando una tappa.';
    }
    return false;
  } finally {
    if (ticket === generation) section.removeAttribute('aria-busy');
  }
}

start.addEventListener('click', async () => {
  start.disabled = true;
  status.textContent = 'Apertura della visita…';
  try {
    const three = await import('https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js');
    const renderer = new three.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    const camera = new three.PerspectiveCamera(fov, 1, .1, 110);
    const scene = new three.Scene();
    const sphere = new three.SphereGeometry(80, 48, 32);
    sphere.scale(-1, 1, 1);
    sphere.rotateY(-Math.PI / 2);
    const material = new three.MeshBasicMaterial({ color:0xffffff, toneMapped:false });
    scene.add(new three.Mesh(sphere, material));
    engine = { renderer, camera, scene, material, loader: new three.TextureLoader(), srgb:three.SRGBColorSpace };
    stage.append(renderer.domElement);
    stage.hidden = false;
    controls.hidden = false;
    start.hidden = true;
    new ResizeObserver(resize).observe(stage);
    resize();
    if (await loadView(true)) stage.focus({ preventScroll:true });
  } catch {
    start.disabled = false;
    status.textContent = 'La visita panoramica richiede WebGL. Puoi usare il confronto qui sopra.';
  }
});

controls.addEventListener('click', event => {
  const { state: newState, stop: newStop } = event.target.dataset;
  if (newState) state = newState;
  if (newStop) stop = newStop;
  if (newState || newStop) void loadView(Boolean(newStop));
});
zoomIn.addEventListener('click', () => zoom(-8));
zoomOut.addEventListener('click', () => zoom(8));

stage.addEventListener('pointerdown', event => {
  if (event.button !== 0 || pointer) return;
  pointer = { id:event.pointerId, x:event.clientX, y:event.clientY };
  stage.setPointerCapture(event.pointerId);
});
stage.addEventListener('pointermove', event => {
  if (event.pointerId !== pointer?.id) return;
  const scale = fov * Math.PI / (180 * stage.clientHeight);
  yaw += (event.clientX - pointer.x) * scale;
  pitch += (event.clientY - pointer.y) * scale;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  clampPitch();
  render();
});
stage.addEventListener('lostpointercapture', () => { pointer = undefined; });
stage.addEventListener('keydown', event => {
  switch (event.key) {
    case 'ArrowLeft': yaw += .10; break;
    case 'ArrowRight': yaw -= .10; break;
    case 'ArrowUp': pitch += .10; break;
    case 'ArrowDown': pitch -= .10; break;
    default: return;
  }
  event.preventDefault();
  clampPitch();
  render();
});
