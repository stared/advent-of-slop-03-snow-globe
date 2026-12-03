import * as THREE from 'three';
import { DISC_RADIUS_KM, DISC_Y } from './terrain';

export const GLASS_RADIUS = 15;

function plateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx === null) throw new Error('Could not get a 2d context');
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#c9a45e');
  bg.addColorStop(0.5, '#e9cd8a');
  bg.addColorStop(1, '#b98f4a');
  ctx.fillStyle = bg;
  roundRect(ctx, 24, 24, 976, 208, 28);
  ctx.fill();
  ctx.strokeStyle = '#7a5a28';
  ctx.lineWidth = 8;
  roundRect(ctx, 24, 24, 976, 208, 28);
  ctx.stroke();
  ctx.fillStyle = '#4a3413';
  ctx.font = '600 96px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Bielsko-Biała', 512, 132);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function woodTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx === null) throw new Error('Could not get a 2d context');
  ctx.fillStyle = '#4a2c15';
  ctx.fillRect(0, 0, 1024, 512);
  // grain streaks running along the lathe (vertical on the model)
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * 1024;
    const w = 1 + Math.random() * 5;
    const light = 14 + Math.random() * 22;
    ctx.fillStyle = `hsla(24, ${35 + Math.random() * 20}%, ${light}%, ${0.2 + Math.random() * 0.28})`;
    ctx.fillRect(x, 0, w, 512);
  }
  // a few darker knots
  for (let i = 0; i < 14; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 512;
    ctx.fillStyle = `hsla(20, 45%, 10%, ${0.14 + Math.random() * 0.12})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 1.5 + Math.random() * 4, 8 + Math.random() * 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function buildGlobeShell(): THREE.Group {
  const group = new THREE.Group();

  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(GLASS_RADIUS, 64, 48),
    new THREE.MeshPhysicalMaterial({
      color: 0xbfd6e4,
      transparent: true,
      opacity: 0.12,
      roughness: 0.04,
      metalness: 0,
      clearcoat: 1,
      envMapIntensity: 2.2,
      depthWrite: false,
    }),
  );
  glass.renderOrder = 10;
  group.add(glass);

  // the glassy look comes from what glass reflects, not from tinting: a rim
  // that brightens toward the silhouette (Fresnel) plus a hard glint from the
  // sun. Normals are world-space, and a sphere maps onto itself under the
  // globe's rotation, so these stay put while the diorama turns inside
  const rim = new THREE.Mesh(
    new THREE.SphereGeometry(GLASS_RADIUS - 0.02, 64, 48),
    new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vN = normalize(mat3(modelMatrix) * normal);
          vV = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          vec3 n = normalize(vN);
          vec3 v = normalize(vV);
          // Fresnel: glass turns mirror-like at grazing angles
          float f = pow(1.0 - abs(dot(n, v)), 3.0);
          vec3 col = vec3(0.55, 0.72, 0.9) * f * 0.85;
          // a tight sun glint, matching the scene's directional light
          vec3 l = normalize(vec3(-12.0, 24.0, -14.0));
          vec3 h = normalize(v + l);
          float s = pow(max(dot(n, h), 0.0), 300.0);
          col += vec3(1.0, 0.97, 0.9) * s * 0.7;
          // a broader soft sheen from the same side
          float sheen = pow(max(dot(n, h), 0.0), 14.0);
          col += vec3(0.5, 0.62, 0.75) * sheen * 0.10;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  rim.renderOrder = 11;
  group.add(rim);

  // a turned-wood cup whose wall rises a little above the map disc's plane and
  // clamps it from the outside: the disc edge (r 14.1) meets the wood (r 14.5),
  // so from any angle there is no open ring between the earth and the base
  const profile = [
    new THREE.Vector2(0.0, -14.9),
    new THREE.Vector2(12.5, -14.9),
    new THREE.Vector2(13.8, -14.6),
    new THREE.Vector2(14.2, -14.0),
    new THREE.Vector2(14.35, -12.0),
    new THREE.Vector2(14.45, -8.0),
    new THREE.Vector2(14.5, DISC_Y), // hugging the glass from the outside
    new THREE.Vector2(14.5, DISC_Y + 0.85), // wall continues above the disc
    new THREE.Vector2(14.15, DISC_Y + 0.9), // turned rim, just outside the disc edge
  ];
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTexture(),
    roughness: 0.5,
    metalness: 0.05,
    envMapIntensity: 0.4,
    side: THREE.DoubleSide, // never see through the cup from its inside
  });
  const base = new THREE.Mesh(new THREE.LatheGeometry(profile, 96), woodMat);
  group.add(base);

  // a wooden shelf closing the ring between the disc's edge and the wall,
  // so looking down from above never finds a gap there either
  const shelf = new THREE.Mesh(
    new THREE.RingGeometry(DISC_RADIUS_KM - 0.2, 14.52, 96),
    woodMat,
  );
  shelf.rotation.x = -Math.PI / 2;
  shelf.position.y = DISC_Y + 0.02;
  group.add(shelf);

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(8.4, 2.1),
    new THREE.MeshBasicMaterial({ map: plateTexture(), transparent: true }),
  );
  plate.position.set(0, -9.6, -14.62);
  plate.rotation.y = Math.PI; // face the camera at -z, text readable
  group.add(plate);

  return group;
}
