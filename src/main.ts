import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildCards } from './cards';
import { buildGlobeShell } from './globe';
import { loadHeightmap } from './geo';
import { Snow } from './snow';
import { buildTerrain } from './terrain';

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 300);
camera.position.set(-9, 13, 49);
camera.lookAt(0, -2, 0);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

scene.add(new THREE.HemisphereLight(0xcfe3f0, 0x6b5a45, 0.9));
const sun = new THREE.DirectionalLight(0xfff4e0, 1.7);
sun.position.set(-12, 24, 14);
scene.add(sun);

const heightmap = await loadHeightmap('./heightmap.png');

const world = new THREE.Group();
world.add(buildTerrain(heightmap));
world.add(await buildCards(heightmap));
scene.add(world);
scene.add(buildGlobeShell());

const snow = new Snow();
scene.add(snow.points);

if (import.meta.env.DEV) (window as unknown as { __scene: THREE.Scene }).__scene = scene;

// drag to rotate, quick back-and-forth to shake
let dragging = false;
let lastX = 0;
let lastDx = 0;
let shakeEnergy = 0;

renderer.domElement.addEventListener('pointerdown', (e) => {
  dragging = true;
  lastX = e.clientX;
  lastDx = 0;
});
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX;
  lastX = e.clientX;
  world.rotation.y += dx * 0.005;
  if (Math.sign(dx) !== Math.sign(lastDx) && Math.abs(dx) > 4 && Math.abs(lastDx) > 4) {
    shakeEnergy = Math.min(1.4, shakeEnergy + 0.55);
    snow.shake(0.55);
  }
  lastDx = dx;
});
window.addEventListener('pointerup', () => {
  dragging = false;
});

function resize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  if (!dragging) world.rotation.y += dt * 0.02;
  shakeEnergy = Math.max(0, shakeEnergy - dt * 0.4);
  world.rotation.x = Math.sin(t * 0.5) * 0.01 * shakeEnergy;
  snow.update(dt, t);
  renderer.render(scene, camera);
});
