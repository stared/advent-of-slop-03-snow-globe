import * as THREE from 'three';

// Snow that lives inside the globe: flakes rest on the terrain and only lift
// off when the globe is shaken or spun. They never fall from an empty sky.

const COUNT = 30000;
const SPHERE_R = 14.4; // keep flakes inside the glass
// net weight of a flake in water (gravity minus buoyancy); with the coupling
// below a free flake sinks at about 2 units/s — a clearly visible fall
const GRAVITY = 6.5;
const COUPLING = 4.0; // how tightly a flake follows the water around it
// random walk added to every flake's velocity each frame; real snow in water
// never traces a clean, followable line
const JITTER = 10.0;
// a flake at rest spreads into a patch this many times its falling size:
// enough that the settled layer closes up into a white blanket
const BLANKET = 2.4;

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
  private readonly size: Float32Array;
  private readonly base: Float32Array;
  private readonly phase: Float32Array;
  private readonly dphase: Float32Array;
  private readonly weight: Float32Array;
  private readonly cpl: Float32Array;
  private readonly settled: Uint8Array;
  private readonly floorAt: (x: number, z: number) => number;
  private energy = 0;

  constructor(floorAt: (x: number, z: number) => number) {
    this.floorAt = floorAt;
    this.pos = new Float32Array(COUNT * 3);
    this.vel = new Float32Array(COUNT * 3);
    this.size = new Float32Array(COUNT);
    this.base = new Float32Array(COUNT);
    this.phase = new Float32Array(COUNT);
    this.dphase = new Float32Array(COUNT);
    this.weight = new Float32Array(COUNT);
    this.cpl = new Float32Array(COUNT);
    this.settled = new Uint8Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      const r = Math.sqrt(Math.random()) * 13.4;
      const a = Math.random() * Math.PI * 2;
      const x = r * Math.cos(a);
      const z = r * Math.sin(a);
      this.pos[i * 3] = x;
      this.pos[i * 3 + 1] = floorAt(x, z) + 0.05 + Math.random() * 0.25;
      this.pos[i * 3 + 2] = z;
      this.phase[i] = Math.random() * Math.PI * 2;
      // each flake drifts through its own eddies over time, and no two
      // flakes weigh or drag the same — that is what keeps the cloud from
      // sorting itself into visible streams
      this.dphase[i] = (Math.random() - 0.5) * 2.2;
      this.weight[i] = 0.5 + Math.random() * 1.4;
      this.cpl[i] = 0.65 + Math.random() * 0.9;
      // flakes come in different sizes too — uniform dots make the streams
      // easy for the eye to pick apart; on the ground a flake spreads into a
      // patch of blanket, so the settled layer reads as snow cover, not dots
      const bs = 0.22 + Math.random() * Math.random() * 0.5;
      this.base[i] = bs;
      this.size[i] = bs * BLANKET;
      this.settled[i] = 1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    this.points = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { map: { value: softFlakeTexture() } },
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `
          attribute float aSize;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = aSize * (520.0 / -mv.z);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D map;
          void main() {
            vec4 c = texture2D(map, gl_PointCoord);
            gl_FragColor = vec4(1.0, 1.0, 1.0, c.a);
          }
        `,
      }),
    );
    this.points.frustumCulled = false;
  }

  /** A shake sets the water in motion; the flow then carries the flakes. */
  shake(strength: number): void {
    this.energy = Math.min(2.2, this.energy + strength);
  }

  /** A fast spin or drag: same, a milder current. */
  stir(strength: number): void {
    this.energy = Math.min(1.8, this.energy + strength * 0.6);
  }

  /** The water current at a point, scaled by how much energy the shake left. */
  private flow(x: number, y: number, z: number, t: number, e: number, p: number): [number, number, number] {
    const r = Math.hypot(x, z) || 1e-4;
    // big circulation rolls: after a shake the water keeps turning around
    // slowly changing horizontal axes, carrying flakes in loops that fill
    // the whole globe — up on one side, over the top, down the other.
    // Two rolls on different axes overlap so paths cross everywhere
    const wx = e * (0.22 * Math.sin(t * 0.6 + 1.3) + 0.17 * Math.cos(t * 0.83));
    const wz = e * (0.2 * Math.cos(t * 0.47) + 0.2 * Math.sin(t * 0.71 + 2));
    let ux = -wz * y;
    let uy = wz * x - wx * z;
    let uz = wx * y;
    // a vortex around the vertical axis, stronger near the glass
    const swirl = 0.9 * (r / 14) * e;
    ux += swirl * (-z / r);
    uz += swirl * (x / r);
    // sloshing and eddies at several scales — these do most of the lifting
    // and mixing, and because they are small and per-flake, the cloud stays
    // a diffuse blizzard instead of one followable ribbon
    ux += e * (1.0 * Math.sin(t * 2.9 + y * 0.3) + 2.2 * Math.sin(t * 7.1 + p * 7 + y * 2.6));
    uz += e * (0.9 * Math.cos(t * 2.5 + y * 0.35) + 2.2 * Math.cos(t * 6.3 + p * 5 + x * 2.6));
    uy += e * (1.1 * Math.sin(t * 3.3 + x * 0.3 + z * 0.3) + 1.9 * Math.sin(t * 8.2 + p * 3 + z * 2.6));
    return [ux, uy, uz];
  }

  update(dt: number, t: number): void {
    this.energy = Math.max(0, this.energy - dt * 0.25);
    const e = this.energy;
    for (let i = 0; i < COUNT; i++) {
      const ix = i * 3;
      const x0 = this.pos[ix] ?? 0;
      const y0 = this.pos[ix + 1] ?? 0;
      const z0 = this.pos[ix + 2] ?? 0;
      const ground = this.floorAt(x0, z0);
      // the eddy phase of this flake keeps drifting over time
      const p = (this.phase[i] ?? 0) + (this.dphase[i] ?? 0) * t;

      if (this.settled[i] === 1) {
        // resting on the terrain; the current right here has to be strong
        // enough to pick it back up, like real sediment
        if (e > 0.1) {
          const [fx, , fz] = this.flow(x0, y0, z0, t, e, p);
          if (Math.hypot(fx, fz) > 0.5 + (p % 1) * 0.5) {
            this.settled[i] = 0;
            const [ux, uy, uz] = this.flow(x0, y0, z0, t, e, p);
            // join the current with a little scatter, so picked-up flakes
            // do not all enter the flow on the exact same path
            this.vel[ix] = ux + (Math.random() - 0.5) * 2.2;
            this.vel[ix + 1] = uy + (Math.random() - 0.5) * 2.2;
            this.vel[ix + 2] = uz + (Math.random() - 0.5) * 2.2;
          } else {
            this.pos[ix + 1] = ground + 0.05;
            this.size[i] = Math.min((this.base[i] ?? 0) * BLANKET, (this.size[i] ?? 0) + dt * 0.9);
            continue;
          }
        } else {
          this.pos[ix + 1] = ground + 0.05;
          this.size[i] = Math.min((this.base[i] ?? 0) * BLANKET, (this.size[i] ?? 0) + dt * 0.9);
          continue;
        }
      }

      let vx = this.vel[ix] ?? 0;
      let vy = this.vel[ix + 1] ?? 0;
      let vz = this.vel[ix + 2] ?? 0;

      // back in the water a flake shrinks to its true, small size
      this.size[i] = Math.max(this.base[i] ?? 0, (this.size[i] ?? 0) - dt * 1.6);

      // the flake is dragged toward the water's current, then slips through
      // it under its own (buoyancy-reduced) weight; no two flakes weigh or
      // drag the same, so the cloud never falls in tidy layers
      const [ux, uy, uz] = this.flow(x0, y0, z0, t, e, p);
      const ck = 1 - Math.exp(-COUPLING * (this.cpl[i] ?? 1) * dt);
      vx += (ux - vx) * ck;
      vy += (uy - vy) * ck;
      vz += (uz - vz) * ck;
      vy -= GRAVITY * (this.weight[i] ?? 1) * dt;
      // a small random walk on top, so paths wander instead of lining up
      vx += (Math.random() - 0.5) * JITTER * dt;
      vy += (Math.random() - 0.5) * JITTER * dt;
      vz += (Math.random() - 0.5) * JITTER * dt;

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
    const sizeAttr = this.points.geometry.attributes.aSize;
    if (sizeAttr !== undefined) sizeAttr.needsUpdate = true;
  }
}
