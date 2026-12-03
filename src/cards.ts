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

// Szyndzielnia: the famous stone mountain hut (schronisko PTTK, 1933)
const schronisko = `
<line x1="112" y1="30" x2="112" y2="52" ${P} stroke="#2b2620"/>
<path d="M112 32 L138 38 L112 45 Z" fill="#c2452f" ${S}/>
<path d="M26 92 L120 42 L214 92 Z" fill="#8a4a35" ${S}/>
<rect x="40" y="92" width="160" height="90" fill="#c9c2b4" ${S}/>
<path d="M40 118 L200 118 M40 148 L200 148" ${P} stroke="#a89f8e"/>
<rect x="56" y="102" width="18" height="20" fill="#3a5a78" ${S}/>
<rect x="88" y="102" width="18" height="20" fill="#3a5a78" ${S}/>
<rect x="134" y="102" width="18" height="20" fill="#3a5a78" ${S}/>
<rect x="166" y="102" width="18" height="20" fill="#3a5a78" ${S}/>
<path d="M106 182 L106 158 Q120 146 134 158 L134 182" fill="#4a3018" ${S}/>
<rect x="58" y="156" width="18" height="20" fill="#3a5a78" ${S}/>
<rect x="164" y="156" width="18" height="20" fill="#3a5a78" ${S}/>
<path d="M14 186 Q70 174 130 182 Q186 190 226 178 L226 198 L14 198 Z" fill="#ffffff" ${N} stroke="#2b2620"/>
`;

// Szczyrk: a skier on the slope, the town's winter calling card
const skier = `
<line x1="14" y1="44" x2="226" y2="62" ${P} stroke="#3f3a33"/>
<path d="M52 48 L52 150 M36 52 L68 54 M42 150 L62 150" ${P} stroke="#55504a"/>
<circle cx="152" cy="86" r="12" fill="#f2c79a" ${S}/>
<path d="M140 84 Q152 72 164 84" fill="#2f5f8f" ${S}/>
<path d="M150 98 L144 126" fill="none" stroke="#c2452f" stroke-width="12" stroke-linecap="round"/>
<path d="M148 106 L126 116 M150 108 L174 100" ${P} stroke="#c2452f"/>
<path d="M126 116 L120 148 M174 100 L182 146" ${P} stroke="#2b2620"/>
<path d="M144 126 L134 142 M144 126 L156 140" fill="none" stroke="#2f5f8f" stroke-width="8" stroke-linecap="round"/>
<path d="M110 152 L170 138 M116 160 L178 146" fill="none" stroke="#2b2620" stroke-width="6" stroke-linecap="round"/>
<path d="M10 178 Q70 164 130 174 Q190 184 230 170 L230 192 L10 192 Z" fill="#ffffff" ${N} stroke="#2b2620"/>
`;

// PKL Szczyrk: the modern gondola line up to Skrzyczne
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
  svg: string;
  lat: number;
  lon: number;
  widthKm: number;
  onWater?: boolean;
}

const CARDS: CardDef[] = [
  // spread apart on purpose: the castle on its hill west of the Biała, the
  // town hall on the other side — symbolic effect over exact coordinates
  { id: 'ratusz', svg: ratusz, lat: 49.819, lon: 19.066, widthKm: 2.4 },
  { id: 'zamek', svg: zamek, lat: 49.828, lon: 19.024, widthKm: 2.6 },
  { id: 'szyndzielnia', svg: schronisko, lat: 49.7667, lon: 19.009, widthKm: 3.4 },
  { id: 'szczyrk', svg: skier, lat: 49.702, lon: 19.042, widthKm: 3.2 },
  { id: 'skrzyczne', svg: gondola, lat: 49.6854, lon: 19.0308, widthKm: 3.2 },
  { id: 'omega', svg: omega, lat: 49.7217, lon: 19.2019, widthKm: 2.6, onWater: true },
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

export interface CardScene {
  group: THREE.Group;
}

export async function buildCards(heightmap: Heightmap): Promise<CardScene> {
  const group = new THREE.Group();
  for (const def of CARDS) {
    const texture = await cardTexture(def.svg);
    const material = new THREE.MeshLambertMaterial({
      map: texture,
      side: THREE.DoubleSide,
      alphaTest: 0.5,
    });
    const w = def.widthKm;
    const h = w * (200 / 240);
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
    card.position.set(x, baseY, z);
    // fixed to the map, like a real diorama cutout: it faces away from the
    // map centre and turns with the globe, never chasing the camera
    card.rotation.y = Math.atan2(x, z);
    group.add(card);
  }
  return { group };
}
