import * as THREE from 'three';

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
  return new THREE.CanvasTexture(canvas);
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

export function buildGlobeShell(): THREE.Group {
  const group = new THREE.Group();

  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(GLASS_RADIUS, 64, 48),
    new THREE.MeshPhysicalMaterial({
      color: 0xbfd6e4,
      transparent: true,
      opacity: 0.14,
      roughness: 0.06,
      metalness: 0,
      clearcoat: 1,
      envMapIntensity: 1.4,
      depthWrite: false,
    }),
  );
  group.add(glass);

  const profile = [
    new THREE.Vector2(0.0, -16.7),
    new THREE.Vector2(14.5, -16.7),
    new THREE.Vector2(15.2, -15.8),
    new THREE.Vector2(15.0, -14.0),
    new THREE.Vector2(14.2, -11.0),
    new THREE.Vector2(13.6, -8.0),
    new THREE.Vector2(14.3, -5.0),
    new THREE.Vector2(14.7, -3.8),
    new THREE.Vector2(14.3, -3.6),
  ];
  const base = new THREE.Mesh(
    new THREE.LatheGeometry(profile, 96),
    new THREE.MeshStandardMaterial({ color: 0x5e3c22, roughness: 0.7 }),
  );
  group.add(base);

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(8.4, 2.1),
    new THREE.MeshBasicMaterial({ map: plateTexture(), transparent: true }),
  );
  plate.position.set(0, -9.2, 14.05);
  group.add(plate);

  return group;
}
