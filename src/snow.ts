import * as THREE from 'three';

const COUNT = 1100;
const BOUND_R = 14.3;
const TOP_Y = 13.5;
const FLOOR_Y = -4.2;

function softFlakeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx === null) throw new Error('Could not get a 2d context');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export class Snow {
  readonly points: THREE.Points;
  private readonly pos: Float32Array;
  private readonly vel: Float32Array;
  private readonly phase: Float32Array;
  private energy = 0;

  constructor() {
    this.pos = new Float32Array(COUNT * 3);
    this.vel = new Float32Array(COUNT * 3);
    this.phase = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      const r = Math.sqrt(Math.random()) * BOUND_R * 0.95;
      const a = Math.random() * Math.PI * 2;
      this.pos[i * 3] = r * Math.cos(a);
      this.pos[i * 3 + 1] = FLOOR_Y + Math.random() * (TOP_Y - FLOOR_Y);
      this.pos[i * 3 + 2] = r * Math.sin(a);
      this.phase[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: softFlakeTexture(),
        size: 0.16,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    );
  }

  shake(strength: number): void {
    this.energy = Math.min(1.5, this.energy + strength);
  }

  update(dt: number, t: number): void {
    this.energy = Math.max(0, this.energy - dt * 0.5);
    const swirl = this.energy;
    for (let i = 0; i < COUNT; i++) {
      const ix = i * 3;
      const p = this.phase[i] ?? 0;
      let vx = this.vel[ix] ?? 0;
      let vy = this.vel[ix + 1] ?? 0;
      let vz = this.vel[ix + 2] ?? 0;
      // gentle settling
      vx += (Math.sin(t * 0.7 + p) * 0.25 - vx) * dt * 2;
      vy += (-0.55 - vy) * dt * 1.5;
      vz += (Math.cos(t * 0.6 + p) * 0.25 - vz) * dt * 2;
      // shake swirl
      if (swirl > 0) {
        vx += (Math.random() - 0.5) * swirl * 6 * dt;
        vy += (Math.random() - 0.2) * swirl * 7 * dt;
        vz += (Math.random() - 0.5) * swirl * 6 * dt;
      }
      let x = (this.pos[ix] ?? 0) + vx * dt;
      let y = (this.pos[ix + 1] ?? 0) + vy * dt;
      let z = (this.pos[ix + 2] ?? 0) + vz * dt;

      const r = Math.hypot(x, z);
      if (y < FLOOR_Y) {
        y = TOP_Y - Math.random() * 2;
        vy = 0;
      } else if (r > BOUND_R || y > TOP_Y) {
        const k = (BOUND_R * 0.98) / r;
        x *= k;
        z *= k;
        vx *= -0.4;
        vz *= -0.4;
      }
      this.pos[ix] = x;
      this.pos[ix + 1] = y;
      this.pos[ix + 2] = z;
      this.vel[ix] = vx;
      this.vel[ix + 1] = vy;
      this.vel[ix + 2] = vz;
    }
    const attr = this.points.geometry.attributes.position;
    if (attr !== undefined) attr.needsUpdate = true;
  }
}
