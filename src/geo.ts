// Projection between the region's coordinates and scene units (1 unit = 1 km).
// Scene axes: +x east, +y up, -z north. Three.js is right handed, so with +z
// north the map would come out mirrored and the globe would spin the wrong way
// under the pointer; north therefore sits at -z, which is also where the camera
// starts, so the default view looks south at the Beskids the way you would
// actually stand and look at them.

export const CENTER_LAT = 49.76;
export const CENTER_LON = 19.09;

const KM_PER_DEG_LAT = 111.13;
const KM_PER_DEG_LON = 71.97; // at ~49.76 N

// The baked heightmap (public/heightmap.png) is stitched from z12 tiles
// x 2263..2268, y 1391..1396 of elevation-tiles-prod, signed 16-bit encoding.
const TILE_Z = 12;
const TILE_X0 = 2263;
const TILE_Y0 = 1391;
const TILE_PX = 256;

export function toSceneX(lon: number): number {
  return (lon - CENTER_LON) * KM_PER_DEG_LON;
}

export function toSceneZ(lat: number): number {
  return -(lat - CENTER_LAT) * KM_PER_DEG_LAT;
}

export function toLonLat(x: number, z: number): [number, number] {
  return [CENTER_LON + x / KM_PER_DEG_LON, CENTER_LAT - z / KM_PER_DEG_LAT];
}

export interface Heightmap {
  /** meters above sea level */
  sample(lon: number, lat: number): number;
}

export async function loadHeightmap(url: string): Promise<Heightmap> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (ctx === null) throw new Error('Could not get a 2d context');
  ctx.drawImage(img, 0, 0);
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);

  const grid = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const r = data[i * 4] ?? 0;
    const g = data[i * 4 + 1] ?? 0;
    const b = data[i * 4 + 2] ?? 0;
    grid[i] = r * 256 + g + b / 256 - 32768;
  }

  const samplePx = (px: number, py: number): number => {
    const x = Math.min(width - 1, Math.max(0, px));
    const y = Math.min(height - 1, Math.max(0, py));
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const x1 = Math.min(width - 1, x0 + 1);
    const y1 = Math.min(height - 1, y0 + 1);
    const fx = x - x0;
    const fy = y - y0;
    const a = grid[y0 * width + x0] ?? 0;
    const b = grid[y0 * width + x1] ?? 0;
    const c = grid[y1 * width + x0] ?? 0;
    const d = grid[y1 * width + x1] ?? 0;
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };

  return {
    sample(lon: number, lat: number): number {
      const px = ((lon + 180) / 360 * 2 ** TILE_Z - TILE_X0) * TILE_PX;
      const s = Math.sin((lat * Math.PI) / 180);
      const py = ((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** TILE_Z - TILE_Y0) * TILE_PX;
      return samplePx(px, py);
    },
  };
}
