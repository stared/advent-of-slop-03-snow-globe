import * as THREE from 'three';
import { type Heightmap, toLonLat, toSceneX, toSceneZ } from './geo';
import { elevToY, LAKE_LEVEL_M } from './terrain';

// Cartoon cutouts, drawn as flat SVGs with thick outlines. Each is planted on
// the map as a single board and turns with the globe, like a diorama signpost.

const S = 'stroke="#2b2620" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';
const P = 'fill="none" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';
const N = 'stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';

// the real Bielsko-Biała town hall: long neo-Renaissance facade, three stories,
// mansard roof, and a corner clock tower with an onion helmet and spirelets
const ratusz = `
<path d="M14 92 L36 60 L204 60 L226 92 Z" fill="#4b5158" ${S}/>
<rect x="18" y="92" width="204" height="92" fill="#f2d9a0" ${S}/>
<rect x="18" y="158" width="204" height="26" fill="#dcc38e" ${S}/>
<rect x="92" y="72" width="56" height="112" fill="#f7e3b2" ${S}/>
<path d="M86 72 L154 72 L120 52 Z" fill="#f7e3b2" ${S}/>
<circle cx="120" cy="66" r="7" fill="#3a7cb8" ${S}/>
<rect x="168" y="40" width="46" height="144" fill="#f7e3b2" ${S}/>
<path d="M164 40 C164 22 176 12 191 8 C206 12 218 22 218 40 Z" fill="#2e6b5a" ${S}/>
<line x1="191" y1="8" x2="191" y2="1" ${P} stroke="#2b2620"/>
<circle cx="165" cy="36" r="5" fill="#2e6b5a" ${S}/>
<circle cx="217" cy="36" r="5" fill="#2e6b5a" ${S}/>
<circle cx="191" cy="62" r="12" fill="#fff8e0" ${S}/>
<line x1="191" y1="62" x2="191" y2="54" ${P} stroke="#2b2620"/>
<line x1="191" y1="62" x2="197" y2="65" ${P} stroke="#2b2620"/>
<rect x="180" y="88" width="22" height="14" fill="#3a7cb8" ${S}/>
<rect x="28" y="104" width="12" height="26" fill="#3a7cb8" ${S}/>
<rect x="52" y="104" width="12" height="26" fill="#3a7cb8" ${S}/>
<rect x="76" y="104" width="12" height="26" fill="#3a7cb8" ${S}/>
<rect x="102" y="104" width="12" height="26" fill="#3a7cb8" ${S}/>
<rect x="126" y="104" width="12" height="26" fill="#3a7cb8" ${S}/>
<rect x="152" y="104" width="12" height="26" fill="#3a7cb8" ${S}/>
<rect x="28" y="140" width="12" height="14" fill="#3a7cb8" ${S}/>
<rect x="52" y="140" width="12" height="14" fill="#3a7cb8" ${S}/>
<rect x="76" y="140" width="12" height="14" fill="#3a7cb8" ${S}/>
<rect x="102" y="140" width="12" height="14" fill="#3a7cb8" ${S}/>
<rect x="126" y="140" width="12" height="14" fill="#3a7cb8" ${S}/>
<rect x="152" y="140" width="12" height="14" fill="#3a7cb8" ${S}/>
<path d="M110 184 L110 166 Q120 156 130 166 L130 184" fill="#6b4226" ${S}/>
<line x1="191" y1="15" x2="191" y2="5" ${P} stroke="#2b2620"/>
<path d="M191 6 L213 11 L191 16 Z" fill="#c2452f" ${S}/>
`;

const zamek = `
<rect x="22" y="122" width="196" height="60" fill="#ecd39d" ${S}/>
<rect x="30" y="110" width="16" height="14" fill="#ecd39d" ${S}/>
<rect x="62" y="110" width="16" height="14" fill="#ecd39d" ${S}/>
<rect x="160" y="110" width="16" height="14" fill="#ecd39d" ${S}/>
<rect x="192" y="110" width="16" height="14" fill="#ecd39d" ${S}/>
<rect x="92" y="72" width="88" height="110" fill="#f2dfae" ${S}/>
<path d="M84 72 L188 72 L136 42 Z" fill="#a8442c" ${S}/>
<rect x="112" y="92" width="14" height="20" fill="#3a7cb8" ${S}/>
<rect x="146" y="92" width="14" height="20" fill="#3a7cb8" ${S}/>
<rect x="30" y="62" width="56" height="120" fill="#f2dfae" ${S}/>
<path d="M22 62 L94 62 L58 24 Z" fill="#2c6552" ${S}/>
<line x1="58" y1="24" x2="58" y2="8" ${P} stroke="#2b2620"/>
<path d="M58 9 L82 15 L58 21 Z" fill="#c2452f" ${S}/>
<rect x="50" y="84" width="14" height="18" fill="#3a7cb8" ${S}/>
<path d="M104 182 L104 152 Q120 138 136 152 L136 182" fill="#4a3018" ${S}/>
`;

// Szczyrk: a skier on the slope, the town's winter calling card
const skier = `
<circle cx="152" cy="86" r="12" fill="#f2c79a" ${S}/>
<path d="M140 84 Q152 72 164 84" fill="#2f5f8f" ${S}/>
<path d="M150 98 L144 126" fill="none" stroke="#c2452f" stroke-width="12" stroke-linecap="round"/>
<path d="M148 106 L126 116 M150 108 L174 100" ${P} stroke="#c2452f"/>
<path d="M126 116 L120 148 M174 100 L182 146" ${P} stroke="#2b2620"/>
<path d="M144 126 L134 142 M144 126 L156 140" fill="none" stroke="#2f5f8f" stroke-width="8" stroke-linecap="round"/>
<path d="M110 152 L170 138 M116 160 L178 146" fill="none" stroke="#2b2620" stroke-width="6" stroke-linecap="round"/>
<path d="M10 178 Q70 164 130 174 Q190 184 230 170 L230 192 L10 192 Z" fill="#ffffff" ${N} stroke="#2b2620"/>
`;

// the Tresna dam, where the Soła leaves Jezioro Żywieckie: concrete wall
// across the valley, an intake tower, and the spillway jet below
const dam = `
<path d="M6 112 Q50 104 92 110 L92 158 L6 158 Z" fill="#6fb0e0" ${N} stroke="#2b2620"/>
<path d="M96 60 L150 60 L162 158 L84 158 Z" fill="#d5d1c9" ${S}/>
<rect x="88" y="48" width="70" height="14" rx="4" fill="#ece9e2" ${S}/>
<rect x="108" y="22" width="26" height="26" fill="#b8b4ac" ${S}/>
<path d="M104 22 L121 10 L138 22 Z" fill="#8a4a35" ${S}/>
<path d="M152 92 Q176 120 168 156 L190 156 Q196 116 172 88 Z" fill="#9fd0ee" ${N} stroke="#2b2620"/>
<path d="M164 158 Q200 152 234 160 L234 176 Q198 168 158 172 Z" fill="#6fb0e0" ${N} stroke="#2b2620"/>
<path d="M8 160 Q70 150 130 160 Q190 168 232 156 L232 192 L8 192 Z" fill="#ffffff" ${N} stroke="#2b2620"/>
`;

const omega = `
<g transform="translate(0,26)">
<path d="M28 148 Q120 172 212 148 L196 132 L44 132 Z" fill="#f5efdd" ${S}/>
<path d="M36 140 Q120 160 204 140" ${P} stroke="#c2452f"/>
<line x1="120" y1="132" x2="120" y2="26" ${P} stroke="#2b2620"/>
<path d="M126 32 L126 126 L198 126 Z" fill="#ffffff" ${S}/>
<path d="M126 104 L182 126 L126 126 Z" fill="#c2452f" stroke="none"/>
<path d="M114 38 L114 124 L62 124 Z" fill="#e8e6da" ${S}/>
<path d="M20 168 Q60 178 100 172 M130 174 Q170 180 214 170" ${P} stroke="#3d7fb8"/>
</g>
`;

interface CardDef {
  id: string;
  svg?: string;
  flag?: { name: string; height: string };
  lat: number;
  lon: number;
  widthKm: number;
  onWater?: boolean;
  /** override the away-from-centre facing, e.g. to square the dam to its river */
  heading?: number;
}

const CARDS: CardDef[] = [
  // spread apart on purpose: the castle on its hill west of the Biała, the
  // town hall on the other side — symbolic effect over exact coordinates
  { id: 'ratusz', svg: ratusz, lat: 49.819, lon: 19.066, widthKm: 2.4 },
  { id: 'zamek', svg: zamek, lat: 49.828, lon: 19.024, widthKm: 2.6 },
  { id: 'szczyrk', svg: skier, lat: 49.702, lon: 19.042, widthKm: 3.2 },
  { id: 'omega', svg: omega, lat: 49.7217, lon: 19.2019, widthKm: 2.6, onWater: true },
  // the Soła leaves the lake flowing north, so the wall runs east-west:
  // perpendicular to the water it holds back, not along the valley
  { id: 'zapora', svg: dam, lat: 49.7505, lon: 19.2135, widthKm: 2.2, heading: Math.PI },
  // flags naming the peaks and the lake, with their heights
  { id: 'flag-szyndzielnia', flag: { name: 'Szyndzielnia', height: '1026 m n.p.m.' }, lat: 49.769, lon: 18.982, widthKm: 4.0 },
  { id: 'flag-skrzyczne', flag: { name: 'Skrzyczne', height: '1257 m n.p.m.' }, lat: 49.6679, lon: 19.0169, widthKm: 4.0 },
  { id: 'flag-jezioro', flag: { name: 'Jezioro Żywieckie', height: '337 m n.p.m.' }, lat: 49.706, lon: 19.195, widthKm: 4.6, onWater: true },
];

// real lift lines, built in 3D along the terrain so the cable actually
// rides over the mountain instead of being painted on a flat card
interface LiftDef {
  from: [number, number]; // valley station: lat, lon
  to: [number, number]; // summit station
  enclosed: boolean; // closed gondola cabins vs open chairs
}

const LIFTS: LiftDef[] = [
  // PKL Szyndzielnia out of Bielsko: cabins you ride inside
  { from: [49.7576, 19.0216], to: [49.7667, 19.009], enclosed: true },
  // Szczyrk up to Skrzyczne: the old-school open chairs
  { from: [49.702, 19.042], to: [49.6854, 19.0308], enclosed: false },
];

async function cardTexture(svg: string): Promise<THREE.CanvasTexture> {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 200">${svg}</svg>`,
  )}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 400;
  const ctx = canvas.getContext('2d');
  if (ctx === null) throw new Error('Could not get a 2d context');
  ctx.drawImage(img, 0, 0, 480, 400);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// a cartoon flag on a pole: the name of a peak or of the lake, and how high
// it stands; same thick-outline look as the cutout cards
function flagTexture(name: string, height: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 300;
  const ctx = canvas.getContext('2d');
  if (ctx === null) throw new Error('Could not get a 2d context');
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // the pole
  ctx.fillStyle = '#6b4a2f';
  ctx.strokeStyle = '#2b2620';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(26, 16, 20, 276, 8);
  ctx.fill();
  ctx.stroke();
  // the cloth, swallowtail at the free end
  ctx.beginPath();
  ctx.moveTo(44, 22);
  ctx.lineTo(498, 22);
  ctx.lineTo(458, 104);
  ctx.lineTo(498, 186);
  ctx.lineTo(44, 186);
  ctx.closePath();
  ctx.fillStyle = '#f5efdd';
  ctx.fill();
  ctx.stroke();
  // a red band along the hoist, like a real summit flag
  ctx.fillStyle = '#c2452f';
  ctx.fillRect(44, 22, 26, 164);
  // the finial
  ctx.beginPath();
  ctx.arc(36, 12, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#c2452f';
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let fs = 52;
  ctx.font = `700 ${fs}px system-ui, sans-serif`;
  while (ctx.measureText(name).width > 390 && fs > 26) {
    fs -= 2;
    ctx.font = `700 ${fs}px system-ui, sans-serif`;
  }
  ctx.fillStyle = '#2b2620';
  ctx.fillText(name, 272, 76);
  ctx.font = '600 38px system-ui, sans-serif';
  ctx.fillStyle = '#3a5a78';
  ctx.fillText(height, 272, 138);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export interface CardScene {
  group: THREE.Group;
}

export async function buildCards(heightmap: Heightmap): Promise<CardScene> {
  const group = new THREE.Group();
  for (const def of CARDS) {
    const texture = def.flag
      ? flagTexture(def.flag.name, def.flag.height)
      : await cardTexture(def.svg ?? '');
    const material = new THREE.MeshLambertMaterial({
      map: texture,
      side: THREE.DoubleSide,
      ...(def.flag ? { transparent: true } : { alphaTest: 0.5 }),
    });
    const w = def.widthKm;
    const h = w * (def.flag ? 300 / 512 : 200 / 240);
    const x = toSceneX(def.lon);
    const z = toSceneZ(def.lat);
    // sit the board on the lowest ground under its footprint, then sink it a
    // little so it is planted in the terrain rather than floating above it
    let minElev = Number.POSITIVE_INFINITY;
    if (!def.onWater) {
      for (const [ox, oz] of [[0, 0], [w / 2, 0], [-w / 2, 0], [0, w / 2], [0, -w / 2]] as [number, number][]) {
        const [lon, lat] = toLonLat(x + ox, z + oz);
        minElev = Math.min(minElev, heightmap.sample(lon, lat));
      }
    }
    const baseY = def.onWater ? elevToY(LAKE_LEVEL_M) + 0.03 : elevToY(minElev) - 0.12;

    const card = new THREE.Group();
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    plane.position.y = h / 2;
    card.add(plane);
    if (def.flag) {
      // a flag is meant to be read from any side of the globe: a second
      // cloth hangs back to back, so the writing is never mirror image
      const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
      back.position.y = h / 2;
      back.rotation.y = Math.PI;
      card.add(back);
    }
    card.position.set(x, baseY, z);
    // fixed to the map, like a real diorama cutout: it faces away from the
    // map centre and turns with the globe, never chasing the camera
    card.rotation.y = def.heading ?? Math.atan2(x, z);
    group.add(card);
  }
  for (const lift of LIFTS) group.add(buildLift(heightmap, lift));
  return { group };
}

// a lift that rides the real ground: the cable is sampled along the valley
// to the summit, kept above the terrain, and held up by pylons with vehicles
// hanging from it — so it crosses over the mountain rather than sitting on a card
function buildLift(heightmap: Heightmap, def: LiftDef): THREE.Group {
  const g = new THREE.Group();
  const [latA, lonA] = def.from;
  const [latB, lonB] = def.to;
  const ax = toSceneX(lonA);
  const az = toSceneZ(latA);
  const bx = toSceneX(lonB);
  const bz = toSceneZ(latB);
  const yA = elevToY(heightmap.sample(lonA, latA)) + 0.55;
  const yB = elevToY(heightmap.sample(lonB, latB)) + 0.55;

  const N = 48;
  const pts: THREE.Vector3[] = [];
  const ground: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const lon = lonA + (lonB - lonA) * t;
    const lat = latA + (latB - latA) * t;
    const gy = elevToY(heightmap.sample(lon, lat));
    ground.push(gy);
    // a straight rope between the stations, lifted wherever the ridge pokes through
    const straight = yA + (yB - yA) * t;
    pts.push(new THREE.Vector3(
      ax + (bx - ax) * t,
      Math.max(straight, gy + 0.5),
      az + (bz - az) * t,
    ));
  }

  const dark = new THREE.MeshLambertMaterial({ color: 0x2b2620 });
  const red = new THREE.MeshLambertMaterial({ color: 0xc2452f });
  const blue = new THREE.MeshLambertMaterial({ color: 0x2f6fb8 });

  const curve = new THREE.CatmullRomCurve3(pts);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 72, 0.045, 6, false), dark));

  // pylons along the line, clear of the two stations
  for (let i = 7; i < N; i += 8) {
    const p = pts[i]!;
    const gy = ground[i]!;
    const h = p.y - gy;
    if (h < 0.35) continue;
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, h, 6), dark);
    pylon.position.set(p.x, gy + h / 2, p.z);
    g.add(pylon);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 0.07), dark);
    arm.position.set(p.x, p.y, p.z);
    arm.rotation.y = Math.atan2(bz - az, bx - ax) + Math.PI / 2;
    g.add(arm);
  }

  // vehicles hanging from the cable
  for (const t of [0.16, 0.4, 0.64, 0.86]) {
    const p = curve.getPoint(t);
    const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 5), dark);
    hanger.position.set(p.x, p.y - 0.2, p.z);
    g.add(hanger);
    if (def.enclosed) {
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.5), blue);
      cabin.position.set(p.x, p.y - 0.7, p.z);
      g.add(cabin);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.56), dark);
      roof.position.set(p.x, p.y - 0.38, p.z);
      g.add(roof);
    } else {
      // open chair: a seat and a backrest, nothing to shut yourself in
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.09, 0.4), red);
      seat.position.set(p.x, p.y - 0.45, p.z);
      g.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 0.08), red);
      back.position.set(p.x, p.y - 0.28, p.z + 0.16);
      g.add(back);
    }
  }
  return g;
}
