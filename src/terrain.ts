import * as THREE from 'three';
import lakeJson from './data/lake-zywiec.json';
import { type Heightmap, toLonLat, toSceneX, toSceneZ } from './geo';

export const DISC_RADIUS_KM = 14.1; // at DISC_Y the glass sphere is 14.14 wide: no gap
export const BASE_ELEV_M = 250; // the "sea level" the disc is carved from
export const EXAGGERATION = 2.0;
export const LAKE_LEVEL_M = 337;
export const DISC_Y = -5; // where the map disc sits inside the glass sphere

export const elevToY = (m: number): number => ((m - BASE_ELEV_M) / 1000) * EXAGGERATION + DISC_Y;

const vertexShader = /* glsl */ `
  attribute float elevation;
  varying float vElev;
  varying vec3 vNormal;
  void main() {
    vElev = elevation;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  varying float vElev;
  varying vec3 vNormal;
  uniform vec3 uLightDir;

  float lineMask(float e, float interval, float meters) {
    float h = e / interval;
    float d = min(fract(h), 1.0 - fract(h));
    float halfW = meters / interval;
    float aa = fwidth(h) * 1.5;
    return 1.0 - smoothstep(halfW, halfW + aa, d);
  }

  void main() {
    float e = vElev;
    vec3 c = vec3(0.855, 0.882, 0.639); // valley floor
    c = mix(c, vec3(0.667, 0.800, 0.455), smoothstep(300.0, 550.0, e));
    c = mix(c, vec3(0.435, 0.678, 0.322), smoothstep(550.0, 850.0, e));
    c = mix(c, vec3(0.769, 0.639, 0.388), smoothstep(850.0, 1100.0, e));
    c = mix(c, vec3(0.961, 0.973, 0.980), smoothstep(1100.0, 1250.0, e)); // snow caps

    float shade = 0.70 + 0.30 * clamp(dot(normalize(vNormal), normalize(uLightDir)), -1.0, 1.0);
    c *= shade;

    float minor = lineMask(e, 100.0, 1.6);
    float major = lineMask(e, 500.0, 3.2);
    vec3 line = vec3(0.29, 0.26, 0.15);
    c = mix(c, line, minor * 0.42);
    c = mix(c, line * 0.8, major * 0.8);

    gl_FragColor = vec4(c, 1.0);
  }
`;

function buildDisc(heightmap: Heightmap): THREE.BufferGeometry {
  const rings = 170;
  const segments = 240;
  const positions: number[] = [];
  const elevations: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= rings; i++) {
    const r = (DISC_RADIUS_KM * i) / rings;
    for (let j = 0; j <= segments; j++) {
      const a = (j / segments) * Math.PI * 2;
      const x = r * Math.cos(a);
      const z = r * Math.sin(a);
      const [lon, lat] = toLonLat(x, z);
      const e = heightmap.sample(lon, lat);
      positions.push(x, elevToY(e), z);
      elevations.push(e);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segments; j++) {
      const a = i * (segments + 1) + j;
      const b = a + 1;
      const c = a + (segments + 1);
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('elevation', new THREE.Float32BufferAttribute(elevations, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function lakeRings(): number[][][] {
  const fc = lakeJson as { features: { geometry: { coordinates: number[][][][] } }[] };
  return fc.features[0]?.geometry.coordinates.map((poly) => poly[0] ?? []) ?? [];
}

function buildLake(): THREE.Group {
  const group = new THREE.Group();
  const waterY = elevToY(LAKE_LEVEL_M) + 0.015;

  for (const ring of lakeRings()) {
    const shape = new THREE.Shape();
    ring.forEach(([lon = 0, lat = 0], i) => {
      const x = toSceneX(lon);
      const z = toSceneZ(lat);
      if (i === 0) shape.moveTo(x, -z);
      else shape.lineTo(x, -z);
    });
    const water = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshStandardMaterial({ color: 0x5b9bd0, roughness: 0.35, metalness: 0.05 }),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = waterY;
    group.add(water);

    const shore = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(ring.map(([lon = 0, lat = 0]) => new THREE.Vector3(toSceneX(lon), waterY + 0.01, toSceneZ(lat)))),
      new THREE.LineBasicMaterial({ color: 0x5b87ad }),
    );
    group.add(shore);
  }
  return group;
}

export function buildTerrain(heightmap: Heightmap): THREE.Group {
  const group = new THREE.Group();

  const terrain = new THREE.Mesh(
    buildDisc(heightmap),
    new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { uLightDir: { value: new THREE.Vector3(-0.4, 1, 0.55) } },
    }),
  );
  group.add(terrain);

  // the sliced-earth column, reaching down to the base so there is no void
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(DISC_RADIUS_KM, DISC_RADIUS_KM, 9.4, 96, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.9 }),
  );
  skirt.position.y = DISC_Y - 4.7;
  group.add(skirt);

  const bottom = new THREE.Mesh(
    new THREE.CircleGeometry(DISC_RADIUS_KM, 96),
    new THREE.MeshStandardMaterial({ color: 0x6b4e33, roughness: 0.9 }),
  );
  bottom.rotation.x = Math.PI / 2;
  bottom.position.y = DISC_Y - 9.4;
  group.add(bottom);

  group.add(buildLake());
  group.add(buildRivers(heightmap));
  return group;
}

// Cartoon rivers: thick blue ribbons with a dark outline, drawn along the
// real courses of the Biała (through Bielsko-Biała, between the castle and
// the town hall) and the smaller Potok Straceński joining it from the west.
const RIVERS: { name: string; radiusKm: number; path: [number, number][] }[] = [
  {
    name: 'biala',
    radiusKm: 0.3,
    path: [
      [49.665, 19.075],
      [49.695, 19.068],
      [49.725, 19.072],
      [49.755, 19.075],
      [49.78, 19.068],
      [49.8, 19.058],
      [49.815, 19.05],
      [49.832, 19.047],
      [49.855, 19.043],
      [49.88, 19.048],
    ],
  },
  {
    name: 'stracenski',
    radiusKm: 0.17,
    path: [
      [49.795, 19.005],
      [49.812, 19.022],
      [49.828, 19.038],
      [49.836, 19.046],
    ],
  },
];

function buildRivers(heightmap: Heightmap): THREE.Group {
  const group = new THREE.Group();
  for (const river of RIVERS) {
    // drape the curve on the terrain: build it once, then re-seat every
    // sampled point on the actual ground so the ribbon hugs the valley
    const coarse = new THREE.CatmullRomCurve3(
      river.path.map(([lat, lon]) => new THREE.Vector3(toSceneX(lon), 0, toSceneZ(lat))),
      false,
      'catmullrom',
      0.5,
    );
    const seated: THREE.Vector3[] = [];
    for (const pt of coarse.getPoints(90)) {
      const [lon, lat] = toLonLat(pt.x, pt.z);
      seated.push(new THREE.Vector3(pt.x, elevToY(heightmap.sample(lon, lat)) + 0.06, pt.z));
    }
    const curve = new THREE.CatmullRomCurve3(seated, false, 'catmullrom', 0.5);
    // dark outline tube first, then the water itself: flat colours, no lighting
    const outline = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 96, river.radiusKm + 0.07, 8, false),
      new THREE.MeshBasicMaterial({ color: 0x274f73 }),
    );
    const water = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 96, river.radiusKm, 8, false),
      new THREE.MeshBasicMaterial({ color: 0x5b9fd4 }),
    );
    group.add(outline, water);
  }
  return group;
}
