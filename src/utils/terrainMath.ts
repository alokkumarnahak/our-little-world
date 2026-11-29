import { fbm, ridgeNoise } from './noise';

export const WATER_LEVEL = 1.0;
export const VALLEY_RADIUS = 280;

/**
 * Returns the exact elevation of the Green Valley terrain at world coordinates (x, z).
 * Includes:
 * - Surrounding mountain cradle
 * - Rolling meadow hills
 * - Carved winding river bed
 * - Natural lake depression
 */
export function getTerrainHeight(x: number, z: number): number {
  const distFromCenter = Math.hypot(x, z);
  
  // 1. Mountain Cradle boundary factor: flat in valley, rises dramatically outside
  const valleyEdge = 90;
  const mountainFactor = Math.max(0, (distFromCenter - valleyEdge) / 120);
  const mountainBlend = Math.pow(mountainFactor, 1.8);

  // 2. Base rolling meadow topography
  const meadowHills = fbm(x * 0.008, z * 0.008, 4) * 8.0;
  const fineDetails = fbm(x * 0.03, z * 0.03, 3) * 1.5;

  // 3. Mountain ridges
  const mountains = ridgeNoise(x * 0.006 + 10, z * 0.006 + 10, 5) * 55.0;

  // 4. River path calculation: winding S-curve through the valley
  // Path follows x ~ sin(z * 0.02) * 25
  const riverX = Math.sin(z * 0.018) * 26 + Math.cos(z * 0.009) * 12;
  const distToRiver = Math.abs(x - riverX);
  
  // Lake basin near z = -45, x = 10
  const distToLake = Math.hypot(x - 12, z + 45);
  const lakeInfluence = Math.max(0, 1 - distToLake / 38);
  const lakeCarve = Math.pow(lakeInfluence, 2.0) * 3.8;

  // River trench carving
  const riverWidth = 12.0;
  let riverCarve = 0;
  if (distToRiver < riverWidth) {
    const norm = distToRiver / riverWidth;
    riverCarve = (1.0 - Math.cos(norm * Math.PI)) * 0.5; // Smooth bell curve
    riverCarve = (1.0 - riverCarve) * 3.2;
  }

  // Combine layers
  let height = 2.5 + meadowHills + fineDetails;
  
  // Blend in mountains towards outer rim
  height += mountains * mountainBlend;

  // Carve river and lake
  height -= (riverCarve + lakeCarve);

  return height;
}

/**
 * Returns surface normal vector at (x, z) for slope calculation
 */
export function getTerrainNormal(x: number, z: number, delta = 0.5): [number, number, number] {
  const hL = getTerrainHeight(x - delta, z);
  const hR = getTerrainHeight(x + delta, z);
  const hD = getTerrainHeight(x, z - delta);
  const hU = getTerrainHeight(x, z + delta);

  // Cross product of tangent vectors
  const dx = (hR - hL) / (2 * delta);
  const dz = (hU - hD) / (2 * delta);

  // Normal (-dx, 1, -dz) normalized
  const len = Math.hypot(-dx, 1, -dz);
  return [-dx / len, 1 / len, -dz / len];
}
