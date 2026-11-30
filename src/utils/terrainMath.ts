import { fbm, ridgeNoise, perlin2D } from './noise';

export const WATER_LEVEL = 1.15;
export const VALLEY_SIZE = 600;

// Waterfall location at the mountain gorge
export const WATERFALL_POS = { x: -28.0, z: -72.0 };
export const WATERFALL_TOP_Y = 16.5;
export const WATERFALL_BOTTOM_Y = 1.2;

/**
 * Photorealistic Natural Geological Elevation Model:
 * - Glacial U-shaped valley cradle with natural alluvial floodplains
 * - High alpine granite cirques and jagged mountain ridgelines
 * - North rocky canyon gorge with an active waterfall dropping from y=16.5m to y=1.2m
 * - Sinuous meandering river with varying depth, pebble shoals and gravel banks
 * - Calm lake basin with gentle shoreline shelves
 */
export function getTerrainHeight(x: number, z: number): number {
  const distFromCenter = Math.hypot(x, z);

  // 1. Natural Sinuous River Path:
  // Starts directly at the waterfall plunge pool at (x: -28.0, z: -66.5),
  // curves smoothly through the northern gorge and meanders through the valley
  const tZ = z * 0.016;
  const valleyRiverPathX = Math.sin(tZ) * 26.0 + Math.cos(tZ * 0.5) * 14.0 - 6.0;

  let riverX = valleyRiverPathX;
  if (z <= -66.5) {
    riverX = -28.0;
  } else if (z < -46.0) {
    const blend = (z - (-66.5)) / (-46.0 - (-66.5));
    const smoothBlend = blend * blend * (3.0 - 2.0 * blend);
    riverX = -28.0 * (1.0 - smoothBlend) + valleyRiverPathX * smoothBlend;
  }
  const distToRiver = Math.abs(x - riverX);

  // Lake basin centered near (x: 18, z: -18)
  const distToLake = Math.hypot(x - 18, z + 18);
  const lakeInfluence = Math.max(0, 1.0 - distToLake / 46.0);
  const lakeCarve = Math.pow(lakeInfluence, 2.2) * 3.8;

  // River trench carving: wider at lake, narrower in rapids
  const riverWidth = 12.0 + Math.sin(z * 0.04) * 3.0;
  let riverCarve = 0;
  if (distToRiver < riverWidth && z > -67.5) {
    const normDist = distToRiver / riverWidth;
    // Natural cross-section: shallow pebble beach on edges, deeper channel in center
    const channelProfile = Math.cos(normDist * Math.PI * 0.5);
    riverCarve = Math.pow(channelProfile, 1.7) * 3.4;
  }

  // 1b. Waterfall Plunge Basin & Deep Grotto Pool:
  // Deep circular water basin where the cascade plunges from the cliff
  const distToPlungePool = Math.hypot(x - (-28.0), (z - (-66.5)) * 1.15);
  let plungePoolCarve = 0;
  if (distToPlungePool < 12.5) {
    const normPool = distToPlungePool / 12.5;
    const poolProfile = Math.cos(normPool * Math.PI * 0.5);
    // Deep natural basin hollowed out to 2.4m below water level (y = -1.3m)
    plungePoolCarve = Math.pow(poolProfile, 1.5) * 4.6;
  }

  // 2. Waterfall Canyon Gorge & Mountain Cliff (North):
  // Steep rocky mountain cliff rising from y=2.2m at z=-67 up to y=18m at z=-74
  let gorgeLedge = 0;
  if (z < -66.5) {
    const gorgeT = Math.min(1.0, Math.max(0, (-z - 66.5) / 7.5));
    gorgeLedge = Math.pow(gorgeT, 0.72) * 16.5;
  }

  // 2b. Alpine Glacial Torrent & Mountain River Canyon:
  // Originates high in the alpine snowfields/peaks (z = -220, y = 145m+)
  // rushes down through mountain gullies and rocky chutes to the waterfall precipice at z = -68
  const upperRiverPathX = -28.0 + Math.sin(z * 0.035) * 5.0 + Math.cos(z * 0.015) * 3.0;
  const distToUpperRiver = Math.abs(x - upperRiverPathX);
  let upperRiverCarve = 0;
  if (z <= -66.5 && z >= -230.0 && distToUpperRiver < 9.5) {
    const norm = distToUpperRiver / 9.5;
    const profile = Math.cos(norm * Math.PI * 0.5);
    // Deep natural mountain gorge carving through the high alpine slopes
    upperRiverCarve = Math.pow(profile, 1.5) * 4.2;
  }

  // 3. Valley Floor Topography:
  // Natural rolling meadows, gentle alluvial terraces, organic knolls
  const meadowBroad = fbm(x * 0.007, z * 0.007, 4, 2.0, 0.45) * 6.0;
  const meadowRolls = perlin2D(x * 0.02, z * 0.02) * 1.8;
  const soilMicro = perlin2D(x * 0.08, z * 0.08) * 0.4;

  // 4. Mountain Escarpment (Glacial valley walls):
  // Flat/gentle valley floor inside 80m radius, then steep forested foothills, then massive alpine ridges
  const valleyRadius = 75.0;
  const escarpmentDist = Math.max(0, distFromCenter - valleyRadius);
  const mountainRamp = Math.pow(escarpmentDist / 120.0, 1.95);

  // Alpine geological ridges (stratified granite, erosion gullies, sharp horns)
  const ridgePrimary = ridgeNoise(x * 0.0045 + 24.1, z * 0.0045 + 68.2, 5) * 85.0;
  const ridgeSecondary = ridgeNoise(x * 0.011 - 14.5, z * 0.011 - 32.7, 4) * 36.0;
  const gullies = fbm(x * 0.015, z * 0.015, 3) * 12.0;

  const alpineMountains = (ridgePrimary + ridgeSecondary + gullies);

  // Combine terrain elevation layers
  let h = 2.6 + meadowBroad + meadowRolls + soilMicro;
  h += gorgeLedge;
  h += alpineMountains * mountainRamp;

  // Subtract river, lake, plunge pool and upper river depressions
  h -= (riverCarve + lakeCarve + upperRiverCarve + plungePoolCarve);

  return h;
}

/**
 * Returns surface normal vector at (x, z) for slope and lighting calculation
 */
export function getTerrainNormal(x: number, z: number, delta = 0.4): [number, number, number] {
  const hL = getTerrainHeight(x - delta, z);
  const hR = getTerrainHeight(x + delta, z);
  const hD = getTerrainHeight(x, z - delta);
  const hU = getTerrainHeight(x, z + delta);

  const dx = (hR - hL) / (2 * delta);
  const dz = (hU - hD) / (2 * delta);

  const len = Math.hypot(-dx, 1, -dz);
  return [-dx / len, 1 / len, -dz / len];
}
