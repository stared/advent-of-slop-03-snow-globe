import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildCards } from './cards';
import { buildGlobeShell } from './globe';
import { loadHeightmap, toLonLat } from './geo';
import { Snow } from './snow';
import { buildTerrain, elevToY } from './terrain';

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 300);
camera.position.set(-9, 10.5, 48);
camera.lookAt(0, -0.8, 0);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

scene.add(new THREE.HemisphereLight(0xcfe3f0, 0x6b5a45, 0.9));
const sun = new THREE.DirectionalLight(0xfff4e0, 1.7);
sun.position.set(-12, 24, 14);
scene.add(sun);

const heightmap = await loadHeightmap('./heightmap.png');

// everything turns together: map, cutouts, snow, glass and base are one globe
const globe = new THREE.Group();
globe.add(buildTerrain(heightmap));
const cards = await buildCards(heightmap);
globe.add(cards.group);
globe.add(buildGlobeShell());

const floorAt = (x: number, z: number): number => {
  const [lon, lat] = toLonLat(x, z);
  return elevToY(heightmap.sample(lon, lat));
};
const snow = new Snow(floorAt);
globe.add(snow.points);
scene.add(globe);
snow.shake(0.45); // a settling flurry when the page opens

if (import.meta.env.DEV) (window as unknown as { __scene: THREE.Scene }).__scene = scene;

// drag to rotate the whole globe, quick back-and-forth to shake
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
  globe.rotation.y += dx * 0.006;
  if (Math.abs(dx) > 8) snow.stir(Math.min(0.5, Math.abs(dx) / 60));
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

const camLocal = new THREE.Vector3();
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  if (!dragging) globe.rotation.y += dt * 0.02;
  shakeEnergy = Math.max(0, shakeEnergy - dt * 0.4);
  globe.rotation.x = Math.sin(t * 0.5) * 0.012 * shakeEnergy;
  globe.rotation.z = Math.cos(t * 0.42) * 0.01 * shakeEnergy;

  // the cutout boards always face the viewer
  for (const card of cards.billboards) {
    camLocal.copy(camera.position);
    card.parent?.worldToLocal(camLocal);
    card.rotation.y = Math.atan2(camLocal.x - card.position.x, camLocal.z - card.position.z);
  }

  snow.update(dt, t);
  renderer.render(scene, camera);
});
