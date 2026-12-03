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

// The Szczyrk / Skrzyczne side: open chairlifts, the old-school kind
const chairlift = `
<line x1="8" y1="44" x2="232" y2="72" ${P} stroke="#3f3a33"/>
<path d="M56 52 L56 164 M38 56 L74 58 M44 164 L68 164" ${P} stroke="#55504a"/>
<line x1="140" y1="60" x2="140" y2="78" ${P} stroke="#3f3a33"/>
<rect x="122" y="78" width="10" height="30" rx="3" fill="#2f6fb8" ${S}/>
<rect x="122" y="102" width="38" height="9" rx="3" fill="#2f6fb8" ${S}/>
<circle cx="150" cy="88" r="9" fill="#f2c79a" ${S}/>
<path d="M148 97 L146 106" fill="none" stroke="#c2452f" stroke-width="10" stroke-linecap="round"/>
<path d="M148 100 L160 94" ${P} stroke="#c2452f"/>
<path d="M150 111 L158 124 M146 111 L150 126" ${P} stroke="#2b2620"/>
<path d="M140 128 L172 122" fill="none" stroke="#2b2620" stroke-width="5" stroke-linecap="round"/>
<path d="M8 176 Q70 150 140 166 Q195 178 232 158 L232 192 L8 192 Z" fill="#ffffff" ${N} stroke="#2b2620"/>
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

// PKL Szyndzielnia in Bielsko: the cable car rides in closed cabins
const gondola = `
<line x1="8" y1="48" x2="232" y2="76" ${P} stroke="#3f3a33"/>
<path d="M56 56 L56 164 M38 60 L74 62 M44 164 L68 164" ${P} stroke="#55504a"/>
<line x1="120" y1="60" x2="120" y2="78" ${P} stroke="#3f3a33"/>
<rect x="98" y="78" width="46" height="42" rx="8" fill="#2f6fb8" ${S}/>
<rect x="106" y="86" width="30" height="14" fill="#bfe0f2" ${S}/>
<line x1="192" y1="70" x2="192" y2="84" ${P} stroke="#3f3a33"/>
<rect x="176" y="84" width="34" height="30" rx="6" fill="#d93a2b" ${S}/>
<rect x="182" y="90" width="22" height="10" fill="#bfe0f2" ${S}/>
<path d="M8 176 Q70 150 140 166 Q195 178 232 158 L232 192 L8 192 Z" fill="#ffffff" ${N} stroke="#2b2620"/>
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
  // the lift cards stand along their real line, valley station to summit, so
  // the painted cable runs up the mountain it actually crosses; the cable is
  // drawn high at the left edge, so the card's left end points at the summit
  {
    id: 'szyndzielnia', svg: gondola, lat: 49.76215, lon: 19.0153, widthKm: 2.6,
    heading: liftHeading([49.7576, 19.0216], [49.7667, 19.009]),
  },
  { id: 'szczyrk', svg: skier, lat: 49.702, lon: 19.042, widthKm: 3.2 },
  {
    id: 'skrzyczne', svg: chairlift, lat: 49.6937, lon: 19.0364, widthKm: 3.0,
    heading: liftHeading([49.702, 19.042], [49.6854, 19.0308]),
  },
  { id: 'omega', svg: omega, lat: 49.7217, lon: 19.2019, widthKm: 2.6, onWater: true },
  // the Soła leaves the lake flowing north, so the wall runs east-west:
  // perpendicular to the water it holds back, not along the valley
  { id: 'zapora', svg: dam, lat: 49.7505, lon: 19.2135, widthKm: 2.2, heading: Math.PI },
  // flags naming the peaks and the lake, with their heights
  { id: 'flag-szyndzielnia', flag: { name: 'Szyndzielnia', height: '1026 m' }, lat: 49.769, lon: 18.982, widthKm: 2.6 },
  { id: 'flag-skrzyczne', flag: { name: 'Skrzyczne', height: '1257 m' }, lat: 49.6679, lon: 19.0169, widthKm: 2.6 },
  { id: 'flag-jezioro', flag: { name: 'Jezioro Żywieckie', height: '337 m' }, lat: 49.706, lon: 19.195, widthKm: 3.0, onWater: true },
];

// face a card along the line between two points, its left end at the second
function liftHeading(valley: [number, number], summit: [number, number]): number {
  const dx = toSceneX(valley[1]) - toSceneX(summit[1]);
  const dz = toSceneZ(valley[0]) - toSceneZ(summit[0]);
  return Math.atan2(-dz, dx);
}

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

// the cloth of a flag, drawn on its own: a red pennant — a straight hoist at
// the pole, two edges meeting in a point — long and narrow, with one line of
// writing filling most of it; the pole is a real 3D pole in the scene.
// flip=true draws the same flag the other way round, for the cloth seen from
// the far side of the globe, so its hoist stays on the pole and the writing
// still reads
function flagTexture(name: string, height: string, flip = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 150;
  const ctx = canvas.getContext('2d');
  if (ctx === null) throw new Error('Could not get a 2d context');
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const HOIST = 8;
  const TOP = 10;
  const BOTTOM = 140;
  const TIP_X = 552;
  const MID = (TOP + BOTTOM) / 2;
  // the triangle: straight up the pole, a point at the fly
  ctx.beginPath();
  if (flip) {
    ctx.moveTo(560 - HOIST, TOP);
    ctx.lineTo(560 - TIP_X, MID);
    ctx.lineTo(560 - HOIST, BOTTOM);
  } else {
    ctx.moveTo(HOIST, TOP);
    ctx.lineTo(TIP_X, MID);
    ctx.lineTo(HOIST, BOTTOM);
  }
  ctx.closePath();
  ctx.fillStyle = '#c1121f';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#2b2620';
  ctx.stroke();
  // name and height on one line, as big as the taper allows: the whole run
  // of writing has to stay inside the triangle
  const halfHeightAt = (x: number): number => {
    const near = flip ? 560 - HOIST - x : x - HOIST;
    return (BOTTOM - TOP) / 2 - (near * ((BOTTOM - TOP) / 2)) / (TIP_X - HOIST);
  };
  ctx.textBaseline = 'middle';
  const gap = 18;
  const MARGIN = 34;
  let fs = 58;
  const fits = (): boolean => {
    ctx.font = `700 ${fs}px system-ui, sans-serif`;
    const wName = ctx.measureText(name).width;
    ctx.font = `600 ${Math.round(fs * 0.72)}px system-ui, sans-serif`;
    const wHeight = ctx.measureText(height).width;
    const total = wName + gap + wHeight;
    // the tightest point is where the writing comes closest to the tip
    const tightEnd = flip ? 560 - MARGIN - total : MARGIN + total;
    return total < 560 - 2 * MARGIN && halfHeightAt(tightEnd) >= fs * 0.4;
  };
  while (fs > 18 && !fits()) fs -= 2;
  const small = Math.round(fs * 0.72);
  ctx.font = `700 ${fs}px system-ui, sans-serif`;
  const wName = ctx.measureText(name).width;
  if (flip) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(name, 560 - MARGIN - 0, MID);
    // the height sits to the left of the name, closer to the point
    ctx.font = `600 ${small}px system-ui, sans-serif`;
    ctx.fillStyle = '#ffd9de';
    ctx.fillText(height, 560 - MARGIN - wName - gap, MID);
  } else {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(name, MARGIN, MID);
    ctx.font = `600 ${small}px system-ui, sans-serif`;
    ctx.fillStyle = '#ffd9de';
    ctx.fillText(height, MARGIN + wName + gap, MID);
  }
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
      // flags use two front-facing cloths back to back; double-sided would
      // show both at once and the pennants would cross like a bowtie
      side: def.flag ? THREE.FrontSide : THREE.DoubleSide,
      ...(def.flag ? { transparent: true } : { alphaTest: 0.5 }),
    });
    const w = def.widthKm;
    const h = w * (def.flag ? 150 / 560 : 200 / 240);
    const x = toSceneX(def.lon);
    const z = toSceneZ(def.lat);
    // sit the board on the lowest ground under its footprint, then sink it a
    // little so it is planted in the terrain rather than floating above it
    let minElev = Number.POSITIVE_INFINITY;
    if (!def.onWater) {
      // sample along the card's own span, so a turned card plants at its low end
      const th = def.heading ?? Math.atan2(x, z);
      const ex = Math.cos(th) * w / 2;
      const ez = -Math.sin(th) * w / 2;
      for (const [ox, oz] of [[0, 0], [ex, ez], [-ex, -ez]] as [number, number][]) {
        const [lon, lat] = toLonLat(x + ox, z + oz);
        minElev = Math.min(minElev, heightmap.sample(lon, lat));
      }
    }
    const baseY = def.onWater ? elevToY(LAKE_LEVEL_M) + 0.03 : elevToY(minElev) - 0.12;

    const card = new THREE.Group();
    if (def.flag) {
      // one thin pole, no finial, with the pennant flying near its top; a
      // second cloth hangs back to back so the writing reads from both sides
      const clothH = w * 150 / 560;
      const poleH = w * 1.5;
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.05, poleH, 8),
        new THREE.MeshLambertMaterial({ color: 0x6b4a2f }),
      );
      pole.position.set(-w / 2 + 0.1, poleH / 2, 0);
      card.add(pole);
      const clothY = poleH - clothH * 0.45;
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, clothH), material);
      plane.position.y = clothY;
      card.add(plane);
      // the back cloth is drawn the other way round, so its hoist edge stays
      // on the pole and the writing still reads when seen from that side
      const backMat = material.clone();
      if (def.flag) {
        backMat.map = flagTexture(def.flag.name, def.flag.height, true);
      }
      const back = new THREE.Mesh(new THREE.PlaneGeometry(w, clothH), backMat);
      back.position.y = clothY;
      back.position.z = -0.03; // off the front cloth, or they z-fight
      back.rotation.y = Math.PI;
      card.add(back);
    } else {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
      plane.position.y = h / 2;
      card.add(plane);
    }
    card.position.set(x, baseY, z);
    // fixed to the map, like a real diorama cutout: it faces away from the
    // map centre and turns with the globe, never chasing the camera
    card.rotation.y = def.heading ?? Math.atan2(x, z);
    group.add(card);
  }
  return { group };
}
