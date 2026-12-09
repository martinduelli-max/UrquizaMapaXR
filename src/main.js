import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import geo from './data/geo.json';
import { CONFIG } from './config.js';
import { MAP_DEPTH } from './geo/projection.js';
import { Board } from './map/Board.js';
import { Placement } from './pieces/Placement.js';
import { TradeRoutes } from './routes/TradeRoutes.js';
import { Panel } from './ui/Panel.js';
import { Buttons } from './ui/Buttons.js';
import { Sfx } from './audio/Sfx.js';
import { XRInput } from './input/XRInput.js';
import { DesktopInput } from './input/DesktopInput.js';
import { Experience } from './Experience.js';
import { radialTexture } from './util/canvas.js';

// --- Render -----------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
// Nitidez del texto en el visor: más resolución que la de fábrica y sin foveado
// (three.js foveado al máximo por defecto, y eso emborrona lo que no está al centro).
renderer.xr.setFramebufferScaleFactor(1.3);
renderer.xr.setFoveation(0);
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const DESK_BG = new THREE.Color(0x1d1915);
scene.background = DESK_BG;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.02, 60);
const DESK_CAM = { pos: new THREE.Vector3(0, 2.15, 2.05), target: new THREE.Vector3(0, CONFIG.TABLE_HEIGHT + 0.12, -0.05) };
camera.position.copy(DESK_CAM.pos);

scene.add(new THREE.HemisphereLight(0xfff4e0, 0x3a3027, 1.25));
const sun = new THREE.DirectionalLight(0xffffff, 1.7);
sun.position.set(1.2, 3.2, 1.6);
scene.add(sun);

// Ambiente de la vista de escritorio (se oculta en realidad mixta)
const desk = new THREE.Group();
const floor = new THREE.Mesh(new THREE.CircleGeometry(5, 64).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: radialTexture('rgba(70,58,46,1)', 'rgba(29,25,21,1)') }));
desk.add(floor);
scene.add(desk);

// --- Contenido ---------------------------------------------------------------
const sfx = new Sfx();
const board = new Board(geo, renderer);
scene.add(board.root);
const placement = new Placement(board, sfx);
const routes = new TradeRoutes(board, geo, sfx);
const panel = new Panel(renderer);
panel.mesh.position.set(0, 0.42, -MAP_DEPTH / 2 - 0.04);
board.top.add(panel.mesh);

let experience;
const buttons = new Buttons(board, sfx, {
  complete: () => experience.complete(),
  reset: () => { xrInput?.releaseAll(); experience.reset(); },
  recenter: () => { if (renderer.xr.isPresenting) placeInFrontOfViewer(); else resetDeskCamera(); }
});
experience = new Experience({ board, placement, routes, panel, sfx, isXR: () => renderer.xr.isPresenting });

// --- Entrada -----------------------------------------------------------------
const xrInput = new XRInput(renderer, scene, { board, placement, buttons, sfx });
let controls = null;
const desktopInput = new DesktopInput(camera, renderer.domElement, { board, placement, buttons, sfx, getControls: () => controls });
controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.minDistance = 0.5;
controls.maxDistance = 4.5;
controls.maxPolarAngle = Math.PI * 0.47;
controls.target.copy(DESK_CAM.target);
controls.update();

function resetDeskCamera() {
  camera.position.copy(DESK_CAM.pos);
  controls.target.copy(DESK_CAM.target);
  controls.update();
}

// --- Realidad mixta ----------------------------------------------------------
let placeFrames = -1;

function placeInFrontOfViewer() {
  const head = camera.position;
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).setY(0);
  if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
  fwd.normalize();
  const c = head.clone().addScaledVector(fwd, CONFIG.PLACE_DISTANCE);
  board.root.position.set(c.x, 0, c.z);
  board.root.rotation.set(0, Math.atan2(-fwd.x, -fwd.z), 0);
  const [lo, hi] = CONFIG.TABLE_RANGE;
  board.setTableHeight(THREE.MathUtils.clamp(head.y - CONFIG.EYE_TO_TABLE, lo, hi));
}

renderer.xr.addEventListener('sessionstart', () => {
  const session = renderer.xr.getSession();
  const ar = session.environmentBlendMode && session.environmentBlendMode !== 'opaque';
  desk.visible = !ar;
  scene.background = ar ? null : DESK_BG;
  renderer.setClearColor(0x000000, ar ? 0 : 1);
  placeFrames = 0;
  ui.classList.add('in-xr');
  if (experience.state === 'place' && placement.placedCount === 0) experience.reset();
});

renderer.xr.addEventListener('sessionend', () => {
  xrInput.releaseAll();
  desk.visible = true;
  scene.background = DESK_BG;
  renderer.setClearColor(0x000000, 1);
  board.root.position.set(0, 0, 0);
  board.root.rotation.set(0, 0, 0);
  board.setTableHeight(CONFIG.TABLE_HEIGHT);
  camera.quaternion.identity();
  resetDeskCamera();
  ui.classList.remove('in-xr');
});

async function enterXR(mode) {
  sfx.unlock();
  try {
    const session = await navigator.xr.requestSession(mode, {
      requiredFeatures: ['local-floor'],
      optionalFeatures: ['hand-tracking']
    });
    await renderer.xr.setSession(session);
  } catch (err) {
    status(`No se pudo entrar: ${err.message || err}`);
  }
}

// --- Interfaz HTML -----------------------------------------------------------
const ui = document.getElementById('ui');
const btnAR = document.getElementById('btn-ar');
const statusEl = document.getElementById('status');
const status = (t) => { statusEl.textContent = t; };

document.getElementById('btn-reset').addEventListener('click', () => { sfx.unlock(); experience.reset(); });
document.getElementById('btn-complete').addEventListener('click', () => { sfx.unlock(); experience.complete(); });
document.getElementById('btn-hide').addEventListener('click', () => ui.classList.toggle('collapsed'));

(async () => {
  if (!window.isSecureContext) { status('Para el visor, abrí la página por HTTPS (ver README).'); btnAR.disabled = true; return; }
  if (!navigator.xr) { status('Vista de escritorio. Para la realidad mixta, abrí esta dirección en el navegador del Quest.'); btnAR.disabled = true; return; }
  const ar = await navigator.xr.isSessionSupported('immersive-ar').catch(() => false);
  const vr = ar ? false : await navigator.xr.isSessionSupported('immersive-vr').catch(() => false);
  if (ar) { btnAR.textContent = 'Entrar en realidad mixta'; btnAR.onclick = () => enterXR('immersive-ar'); status('Listo para el visor.'); }
  else if (vr) { btnAR.textContent = 'Entrar en VR'; btnAR.onclick = () => enterXR('immersive-vr'); status('Este equipo no tiene passthrough: se verá en VR.'); }
  else { btnAR.disabled = true; status('Este navegador no ofrece sesiones inmersivas.'); }
})();

window.addEventListener('keydown', (e) => {
  if (e.key === 'r' || e.key === 'R') { sfx.unlock(); experience.reset(); }
  if (e.key === 'c' || e.key === 'C') { sfx.unlock(); experience.complete(); }
  if (e.key === 'h' || e.key === 'H') ui.classList.toggle('collapsed');
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Bucle -------------------------------------------------------------------
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (renderer.xr.isPresenting) {
    // la pose de la cabeza llega a `camera` recién después del primer render
    if (placeFrames >= 0) {
      placeFrames++;
      if ((placeFrames > 2 && camera.position.y > 0.6) || placeFrames > 90) {
        if (camera.position.y <= 0.6) camera.position.set(0, 1.6, 0);
        placeInFrontOfViewer();
        placeFrames = -1;
      }
    }
    xrInput.update();
  } else {
    desktopInput.update();
    controls.update();
  }
  experience.update(dt);
  placement.update(dt, camera);
  routes.update(dt);
  buttons.update(dt);
  panel.update(dt, camera);
  renderer.render(scene, camera);
});

experience.start();
window.app = { experience, placement, routes, board, camera, controls, renderer, panel, xrInput, buttons };
if (import.meta.env.DEV) window.THREE = THREE;
