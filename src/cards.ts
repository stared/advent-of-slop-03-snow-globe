import * as THREE from 'three';
import { type Heightmap, toSceneX, toSceneZ } from './geo';
import { elevToY, LAKE_LEVEL_M } from './terrain';

// Cartoon cutouts, drawn as flat SVGs with thick outlines. Each becomes a
// crossed-X card: two planes at 90 degrees, like paper cutouts stuck in the map.

const S = 'stroke="#33302c" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';
const P = 'fill="none" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';
const N = 'stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';

const ratusz = `
<rect x="34" y="112" width="118" height="70" fill="#f2e3c8" ${S}/>
<path d="M26 112 L160 112 L148 84 L38 84 Z" fill="#b9553f" ${S}/>
<rect x="48" y="128" width="14" height="24" fill="#7d9bb0" ${S}/>
<rect x="76" y="128" width="14" height="24" fill="#7d9bb0" ${S}/>
<rect x="104" y="128" width="14" height="24" fill="#7d9bb0" ${S}/>
<rect x="132" y="128" width="14" height="24" fill="#7d9bb0" ${S}/>
<rect x="152" y="52" width="54" height="130" fill="#f6ead2" ${S}/>
<path d="M146 52 L212 52 L179 12 Z" fill="#44605a" ${S}/>
<line x1="179" y1="12" x2="179" y2="2" ${P} stroke="#33302c"/>
<path d="M179 4 L196 8 L179 13" fill="#d9534e" ${S}/>
<circle cx="179" cy="80" r="14" fill="#fdfaf2" ${S}/>
<line x1="179" y1="80" x2="179" y2="71" ${P} stroke="#33302c"/>
<line x1="179" y1="80" x2="186" y2="83" ${P} stroke="#33302c"/>
<path d="M168 182 L168 158 Q179 148 190 158 L190 182" fill="#6a5138" ${S}/>
`;

const zamek = `
<rect x="22" y="122" width="196" height="60" fill="#e8e0d0" ${S}/>
<rect x="30" y="110" width="16" height="14" fill="#e8e0d0" ${S}/>
<rect x="62" y="110" width="16" height="14" fill="#e8e0d0" ${S}/>
<rect x="160" y="110" width="16" height="14" fill="#e8e0d0" ${S}/>
<rect x="192" y="110" width="16" height="14" fill="#e8e0d0" ${S}/>
<rect x="92" y="72" width="88" height="110" fill="#f0e8d8" ${S}/>
<path d="M84 72 L188 72 L136 42 Z" fill="#8a4a3a" ${S}/>
<rect x="112" y="92" width="14" height="20" fill="#7d9bb0" ${S}/>
<rect x="146" y="92" width="14" height="20" fill="#7d9bb0" ${S}/>
<rect x="30" y="62" width="56" height="120" fill="#efe6d4" ${S}/>
<path d="M22 62 L94 62 L58 24 Z" fill="#44605a" ${S}/>
<rect x="50" y="84" width="14" height="18" fill="#7d9bb0" ${S}/>
<path d="M104 182 L104 152 Q120 138 136 152 L136 182" fill="#4a3b2c" ${S}/>
`;

const cableCar = `
<line x1="8" y1="58" x2="232" y2="42" ${P} stroke="#55504a"/>
<path d="M170 46 L170 168 M150 52 L190 48 M158 168 L182 168" ${P} stroke="#6b655e"/>
<path d="M44 56 L44 150 M30 60 L58 58 M34 150 L54 150" ${P} stroke="#6b655e"/>
<line x1="108" y1="50" x2="108" y2="70" ${P} stroke="#55504a"/>
<rect x="90" y="70" width="38" height="32" rx="6" fill="#d9534e" ${S}/>
<rect x="98" y="78" width="22" height="12" fill="#cfe3ef" ${S}/>
<path d="M10 176 Q60 158 120 170 Q180 180 230 164 L230 190 L10 190 Z" fill="#f4f6f8" ${N} stroke="#33302c"/>
`;

const chairlift = `
<line x1="14" y1="48" x2="226" y2="66" ${P} stroke="#55504a"/>
<path d="M62 52 L62 158 M44 56 L80 58 M50 158 L74 158" ${P} stroke="#6b655e"/>
<line x1="140" y1="58" x2="140" y2="82" ${P} stroke="#55504a"/>
<path d="M128 82 L152 82 L152 104 M128 82 L128 100" ${P} stroke="#4a6b8a"/>
<line x1="132" y1="104" x2="132" y2="118" ${P} stroke="#4a6b8a"/>
<circle cx="186" cy="118" r="9" fill="#f2d3b3" ${S}/>
<path d="M186 127 L186 146 M186 132 L176 140 M186 132 L198 138 M186 146 L178 158 M186 146 L196 157" ${P} stroke="#c2452f"/>
<path d="M168 160 L206 154 M170 164 L208 158" ${P} stroke="#33302c"/>
<path d="M10 178 Q70 164 130 174 Q190 184 230 170 L230 192 L10 192 Z" fill="#f4f6f8" ${N} stroke="#33302c"/>
`;

const schronisko = `
<rect x="42" y="92" width="156" height="90" fill="#efe4cc" ${S}/>
<path d="M30 92 L210 92 L120 50 Z" fill="#5d6b63" ${S}/>
<path d="M64 84 L120 56 L176 84 L164 84 L120 62 L76 84 Z" fill="#f4f6f8" stroke="none"/>
<line x1="120" y1="50" x2="120" y2="22" ${P} stroke="#33302c"/>
<rect x="120" y="22" width="22" height="7" fill="#f4f4f0" ${N} stroke="#33302c"/>
<rect x="120" y="29" width="22" height="7" fill="#d9534e" ${N} stroke="#33302c"/>
<rect x="56" y="106" width="16" height="18" fill="#7d9bb0" ${S}/>
<rect x="86" y="106" width="16" height="18" fill="#7d9bb0" ${S}/>
<rect x="138" y="106" width="16" height="18" fill="#7d9bb0" ${S}/>
<rect x="168" y="106" width="16" height="18" fill="#7d9bb0" ${S}/>
<rect x="56" y="140" width="16" height="18" fill="#7d9bb0" ${S}/>
<rect x="168" y="140" width="16" height="18" fill="#7d9bb0" ${S}/>
<path d="M108 182 L108 150 Q120 140 132 150 L132 182" fill="#6a5138" ${S}/>
`;

const omega = `
<path d="M28 148 Q120 172 212 148 L196 132 L44 132 Z" fill="#f4f1ea" ${S}/>
<path d="M36 140 Q120 160 204 140" ${P} stroke="#c2452f"/>
<line x1="120" y1="132" x2="120" y2="26" ${P} stroke="#33302c"/>
<path d="M126 32 L126 126 L198 126 Z" fill="#fdfaf2" ${S}/>
<path d="M126 104 L182 126 L126 126 Z" fill="#d9534e" stroke="none"/>
<path d="M114 38 L114 124 L62 124 Z" fill="#f0efe8" ${S}/>
<path d="M20 168 Q60 178 100 172 M130 174 Q170 180 214 170" ${P} stroke="#6f9ec4"/>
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
  { id: 'ratusz', svg: ratusz, lat: 49.8218, lon: 19.0506, widthKm: 2.6 },
  { id: 'zamek', svg: zamek, lat: 49.817, lon: 19.0415, widthKm: 2.8 },
  { id: 'szyndzielnia', svg: cableCar, lat: 49.7667, lon: 19.009, widthKm: 3.6 },
  { id: 'szczyrk', svg: chairlift, lat: 49.702, lon: 19.042, widthKm: 3.4 },
  { id: 'skrzyczne', svg: schronisko, lat: 49.6854, lon: 19.0308, widthKm: 3.4 },
  { id: 'omega', svg: omega, lat: 49.7217, lon: 19.2019, widthKm: 2.8, onWater: true },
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
  texture.anisotropy = 8;
  return texture;
}

export async function buildCards(heightmap: Heightmap): Promise<THREE.Group> {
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
    const baseY = def.onWater ? elevToY(LAKE_LEVEL_M) + 0.03 : elevToY(heightmap.sample(def.lon, def.lat)) + 0.02;

    const card = new THREE.Group();
    for (const angle of [Math.PI / 4, (3 * Math.PI) / 4]) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
      plane.rotation.y = angle;
      plane.position.y = h / 2;
      card.add(plane);
    }
    card.position.set(x, baseY, z);
    group.add(card);

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(w * 0.5, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.16 }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(x, baseY + 0.01, z);
    group.add(shadow);
  }
  return group;
}
