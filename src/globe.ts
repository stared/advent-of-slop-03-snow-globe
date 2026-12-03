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
      opacity: 0.14,
      roughness: 0.06,
      metalness: 0,
      clearcoat: 1,
      envMapIntensity: 1.4,
      depthWrite: false,
    }),
  );
  group.add(glass);

  // a short turned-wood cup: its wall stays outside the earth column at every
  // height, so the sliced-earth skirt never pokes through the wood
  const profile = [
    new THREE.Vector2(0.0, -14.9),
    new THREE.Vector2(11.0, -14.9),
    new THREE.Vector2(12.5, -14.5),
    new THREE.Vector2(13.6, -13.8),
    new THREE.Vector2(14.25, -12.5),
    new THREE.Vector2(14.4, -8.0),
    new THREE.Vector2(14.45, -5.8),
    new THREE.Vector2(14.5, -5.0), // hugging the glass from the outside
    new THREE.Vector2(14.0, -4.9), // top rim, just above the map disc's rim
  ];
  const base = new THREE.Mesh(
    new THREE.LatheGeometry(profile, 96),
    new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.5, metalness: 0.05, envMapIntensity: 0.4 }),
  );
  group.add(base);

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(8.4, 2.1),
    new THREE.MeshBasicMaterial({ map: plateTexture(), transparent: true }),
  );
  plate.position.set(0, -9.6, 14.55);
  group.add(plate);

  return group;
}
