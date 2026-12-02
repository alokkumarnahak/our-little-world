import { fbm, ridgeNoise, perlin2D } from './noise';
import { getRegionEscarpmentDistance, getRegionElevationOffset } from '../world/regions/regionRegistry';

export const WATER_LEVEL = 1.15;
export const VALLEY_SIZE = 600;

// Waterfall crest lip & plunge pool coordinates
export const WATERFALL_POS = { x: -28.0, z: -73.0 };
export const WATERFALL_TOP_Y = 15.2;
export const WATERFALL_BOTTOM_Y = 1.15;

/**
 * Shared centerline X coordinate of the high alpine torrent feeding the waterfall.
 * Smoothly aligns to WATERFALL_POS.x (-28.0) as it reaches the cliff spillway notch (z >= -76).
 */
export function getUpperRiverCenterX(z: number): number {
  const refZ = -73.0;
  const raw = Math.sin(z * 0.035) * 5.0 + Math.cos(z * 0.015) * 3.0;
  const rawAtRef = Math.sin(refZ * 0.035) * 5.0 + Math.cos(refZ * 0.015) * 3.0;
  const offset = raw - rawAtRef;
  // Smoothstep blend from 0 at cliff crest (-73) to 1 up in the gorge (-98)
  const t = Math.min(1.0, Math.max(0.0, (-73.0 - z) / 25.0));
  const smooth = t * t * (3.0 - 2.0 * t);
  return WATERFALL_POS.x + offset * smooth;
}

/**
 * Photorealistic Natural Geological Elevation Model:
 * - Glacial U-shaped valley cradle with natural alluvial floodplains
 * - High alpine granite cirques and jagged mountain ridgelines
 * - North rocky canyon gorge with an active waterfall dropping from y=16.5m to y=1.2m
 * - Sinuous meandering river with varying depth, pebble shoals and gravel banks
 * - Calm lake basin with gentle shoreline shelves
 */
export function getTerrainHeight(x: number, z: number): number {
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
  if (distToRiver < riverWidth && z > -67.0) {
    const normDist = distToRiver / riverWidth;
    // Natural cross-section: shallow pebble beach on edges, deeper channel in center
    const channelProfile = Math.max(0, Math.cos(normDist * Math.PI * 0.5));
    riverCarve = Math.pow(channelProfile, 1.7) * 3.4;
  }

  // 1b. Waterfall Plunge Basin & Deep Grotto Pool:
  // Seated in front of the cliff face (centered at x: -28.0, z: -61.5)
  // Does not erode behind z = -69.0 so the rocky cliff wall stays crisp and tall
  const poolDz = (z - (-61.5)) / 7.5;
  const poolDx = (x - (-28.0)) / 11.0;
  const normPool = Math.hypot(poolDx, poolDz);
  let plungePoolCarve = 0;
  if (normPool < 1.0) {
    const poolProfile = Math.max(0, Math.cos(normPool * Math.PI * 0.5));
    plungePoolCarve = Math.pow(poolProfile, 1.45) * 4.5;
  }

  // 2. Waterfall Canyon Gorge & Mountain Cliff (North):
  // Steep rocky granite cliff rising from base z=-68.0 up to crest z=-73.2
  let gorgeLedge = 0;
  if (z < -68.0) {
    const gorgeT = Math.min(1.0, Math.max(0, (-68.0 - z) / 5.2));
    const smoothCliff = gorgeT * gorgeT * (3.0 - 2.0 * gorgeT);
    gorgeLedge = Math.pow(smoothCliff, 0.85) * 16.2;
  }

  // 2b. Alpine Glacial Torrent & Mountain River Canyon:
  // Originates high in the alpine snowfields (z = -225) and carves a rocky notch cleanly over the crest at z = -73.2
  const upperRiverPathX = getUpperRiverCenterX(z);
  const distToUpperRiver = Math.abs(x - upperRiverPathX);
  let upperRiverCarve = 0;
  if (z <= -68.5 && z >= -230.0 && distToUpperRiver < 8.0) {
    const norm = distToUpperRiver / 8.0;
    const profile = Math.max(0, Math.cos(norm * Math.PI * 0.5));
    // Full depth across crest (-73.2), fading cleanly down the cliff face (-72.0 to -68.5)
    const zFade = Math.min(1.0, Math.max(0, (-68.5 - z) / 3.5));
    upperRiverCarve = Math.pow(profile, 1.55) * 3.4 * zFade;
  }

  // 3. Valley Floor Topography:
  // Natural rolling meadows, gentle alluvial terraces, organic knolls
  const meadowBroad = fbm(x * 0.007, z * 0.007, 4, 2.0, 0.45) * 6.0;
  const meadowRolls = perlin2D(x * 0.02, z * 0.02) * 1.8;
  const soilMicro = perlin2D(x * 0.08, z * 0.08) * 0.4;

  // 4. Region-Driven Mountain Escarpment:
  // Keeps valley floor open inside every registered region and automatically opens passes as new regions are added
  const escarpmentDist = getRegionEscarpmentDistance(x, z);
  const mountainRamp = Math.min(1.85, Math.pow(escarpmentDist / 135.0, 1.85));

  // Alpine geological ridges (broad sculpted granite peaks without razor-sharp vertex needles)
  const ridgePrimary = ridgeNoise(x * 0.0042 + 24.1, z * 0.0042 + 68.2, 3) * 66.0;
  const massif = fbm(x * 0.008 - 14.5, z * 0.008 - 32.7, 3) * 28.0;
  const gullies = fbm(x * 0.014, z * 0.014, 2) * 9.0;

  const alpineMountains = ridgePrimary + massif + gullies;

  // Combine terrain elevation layers + any region-specific landform shaping
  let h = 2.6 + meadowBroad + meadowRolls + soilMicro;
  h += gorgeLedge;
  h += alpineMountains * mountainRamp;
  h += getRegionElevationOffset(x, z);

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
