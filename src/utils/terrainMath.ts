import { fbm, ridgeNoise, perlin2D } from './noise';

export const WATER_LEVEL = 1.2;
export const VALLEY_SIZE = 550;

/**
 * Photorealistic Alpine Valley Topography:
 * - Natural glacial valley cradle
 * - Meandering river channel with natural gravel banks
 * - Calm lake with subtle shoreline shelves
 * - Jagged alpine mountain ridges (erosion ridges, peaks, saddles)
 * - Mountain foothills with natural terraces
 */
export function getTerrainHeight(x: number, z: number): number {
  const dist = Math.hypot(x, z);

  // 1. Natural S-curve River & Lake Basin
  const riverX = Math.sin(z * 0.015) * 32.0 + Math.cos(z * 0.007) * 16.0;
  const distToRiver = Math.abs(x - riverX);

  // Lake depression centered around (x: 16, z: -35)
  const lakeDist = Math.hypot(x - 16, z + 35);
  const lakeFactor = Math.max(0, 1.0 - lakeDist / 42.0);
  const lakeDepth = Math.pow(lakeFactor, 2.2) * 3.6;

  // River trench with gentle sloped banks
  let riverDepth = 0;
  const riverWidth = 14.0;
  if (distToRiver < riverWidth) {
    const t = distToRiver / riverWidth;
    riverDepth = Math.cos(t * Math.PI * 0.5);
    riverDepth = Math.pow(riverDepth, 1.6) * 3.2;
  }

  // 2. Valley Floor Rolling Meadows (subtle gentle variations)
  const meadow = fbm(x * 0.009, z * 0.009, 4, 2.0, 0.45) * 6.5;
  const meadowMicro = perlin2D(x * 0.04, z * 0.04) * 0.8;

  // 3. Glacial Valley Rim & Foothills
  // Flat valley floor out to ~85m, then foothills, then massive alpine peaks
  const valleyFloorRadius = 75.0;
  const slopeStart = Math.max(0, dist - valleyFloorRadius);
  const mountainWeight = Math.pow(slopeStart / 110.0, 1.9);

  // 4. Alpine Mountain Ridges (Eroded Crags & Peaks)
  const ridge1 = ridgeNoise(x * 0.005 + 12.3, z * 0.005 + 45.1, 5) * 75.0;
  const ridge2 = ridgeNoise(x * 0.012 - 5.0, z * 0.012 - 18.0, 4) * 28.0;
  const alpineCrags = (ridge1 + ridge2);

  // Combined elevation
  let h = 2.8 + meadow + meadowMicro;

  // Add mountains gradually rising into majestic skyline
  h += alpineCrags * mountainWeight;

  // Carve river and lake depressions
  h -= (riverDepth + lakeDepth);

  return h;
}

/**
 * Returns surface normal vector at (x, z) for slope calculation
 */
export function getTerrainNormal(x: number, z: number, delta = 0.5): [number, number, number] {
  const hL = getTerrainHeight(x - delta, z);
  const hR = getTerrainHeight(x + delta, z);
  const hD = getTerrainHeight(x, z - delta);
  const hU = getTerrainHeight(x, z + delta);

  const dx = (hR - hL) / (2 * delta);
  const dz = (hU - hD) / (2 * delta);

  const len = Math.hypot(-dx, 1, -dz);
  return [-dx / len, 1 / len, -dz / len];
}
