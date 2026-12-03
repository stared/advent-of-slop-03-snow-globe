import * as THREE from 'three';

// Snow that lives inside the globe: flakes rest on the terrain and only lift
// off when the globe is shaken or spun. They never fall from an empty sky.

const COUNT = 20000;
const SPHERE_R = 14.4; // keep flakes inside the glass
const GRAVITY = 2.2;

function softFlakeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx === null) throw new Error('Could not get a 2d context');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.7)');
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
  private readonly settled: Uint8Array;
  private readonly floorAt: (x: number, z: number) => number;
  private energy = 0;

  constructor(floorAt: (x: number, z: number) => number) {
    this.floorAt = floorAt;
    this.pos = new Float32Array(COUNT * 3);
    this.vel = new Float32Array(COUNT * 3);
    this.phase = new Float32Array(COUNT);
    this.settled = new Uint8Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      const r = Math.sqrt(Math.random()) * 12.6;
      const a = Math.random() * Math.PI * 2;
      const x = r * Math.cos(a);
      const z = r * Math.sin(a);
      this.pos[i * 3] = x;
      this.pos[i * 3 + 1] = floorAt(x, z) + 0.05 + Math.random() * 0.25;
      this.pos[i * 3 + 2] = z;
      this.phase[i] = Math.random() * Math.PI * 2;
      this.settled[i] = 1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: softFlakeTexture(),
        color: 0xffffff,
        size: 0.45,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    );
  }

  /** A shake: lift a share of the resting flakes into a swirl. */
  shake(strength: number): void {
    this.energy = Math.min(2, this.energy + strength);
    for (let i = 0; i < COUNT; i++) {
      if (this.settled[i] === 0) continue;
      if (Math.random() > strength) continue;
      this.settled[i] = 0;
      const ix = i * 3;
      const a = Math.random() * Math.PI * 2;
      // a gentle launch: the sustained swirl below carries them up, rather
      // than a jumpy rocket burst
      this.vel[ix] = Math.cos(a) * (1.2 + Math.random() * 2.0);
      this.vel[ix + 1] = 2.5 + Math.random() * 3.0;
      this.vel[ix + 2] = Math.sin(a) * (1.2 + Math.random() * 2.0);
    }
  }

  /** A fast spin or drag: stir flakes near the walls. */
  stir(strength: number): void {
    this.energy = Math.min(1.6, this.energy + strength * 0.5);
    for (let i = 0; i < COUNT; i++) {
      if (this.settled[i] === 0 || Math.random() > strength) continue;
      this.settled[i] = 0;
      const ix = i * 3;
      const x = this.pos[ix] ?? 0;
      const z = this.pos[ix + 2] ?? 0;
      // tangential kick, in the direction of the spin
      const r = Math.hypot(x, z) || 1;
      this.vel[ix] = (-z / r) * 2.2 * strength;
      this.vel[ix + 1] = 0.8 + Math.random() * 1.8;
      this.vel[ix + 2] = (x / r) * 2.2 * strength;
    }
  }

  update(dt: number, t: number): void {
    this.energy = Math.max(0, this.energy - dt * 0.22);
    const swirl = this.energy;
    for (let i = 0; i < COUNT; i++) {
      const ix = i * 3;
      const x0 = this.pos[ix] ?? 0;
      const y0 = this.pos[ix + 1] ?? 0;
      const z0 = this.pos[ix + 2] ?? 0;
      const ground = this.floorAt(x0, z0);

      if (this.settled[i] === 1) {
        // resting on the terrain; a strong-enough swirl can pick it back up
        if (swirl > 0.15 && Math.random() < swirl * dt * 4) {
          this.settled[i] = 0;
          const a = Math.random() * Math.PI * 2;
          this.vel[ix] = Math.cos(a) * swirl;
          this.vel[ix + 1] = 1.0 + Math.random() * 2.2 * swirl;
          this.vel[ix + 2] = Math.sin(a) * swirl;
        } else {
          this.pos[ix + 1] = ground + 0.05;
          continue;
        }
      }

      const p = this.phase[i] ?? 0;
      let vx = this.vel[ix] ?? 0;
      let vy = this.vel[ix + 1] ?? 0;
      let vz = this.vel[ix + 2] ?? 0;

      vy -= GRAVITY * dt;
      // while the shake energy lasts, the swirling water lifts flakes: above
      // ~0.65 energy the lift beats gravity, so they fill the whole globe
      vy += swirl * 3.4 * dt;
      // light drag, so flakes drift rather than rocket
      const drag = Math.max(0, 1 - 0.5 * dt);
      vx *= drag;
      vy *= drag;
      vz *= drag;
      // turbulent drift while energy lasts
      vx += Math.sin(t * 1.3 + p) * 1.4 * swirl * dt;
      vy += Math.cos(t * 1.1 + p * 2) * 1.0 * swirl * dt;
      vz += Math.cos(t * 0.9 + p) * 1.4 * swirl * dt;

      let x = x0 + vx * dt;
      let y = y0 + vy * dt;
      let z = z0 + vz * dt;

      // glass wall: bounce back in
      const d = Math.hypot(x, y, z);
      if (d > SPHERE_R) {
        const nx = x / d;
        const ny = y / d;
        const nz = z / d;
        x = nx * SPHERE_R;
        y = ny * SPHERE_R;
        z = nz * SPHERE_R;
        const vn = vx * nx + vy * ny + vz * nz;
        vx -= 1.6 * vn * nx;
        vy -= 1.6 * vn * ny;
        vz -= 1.6 * vn * nz;
      }

      // land on the terrain
      if (y <= ground + 0.05) {
        y = ground + 0.05;
        vx = 0;
        vy = 0;
        vz = 0;
        this.settled[i] = 1;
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
