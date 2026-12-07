import { fbm, ridgeNoise, perlin2D } from './noise';
import { getRegionEscarpmentDistance, getRegionElevationOffset } from '../world/regions/regionRegistry';
import {
  WATER_LEVEL,
  applyRiverChannelCarve,
  getLakeCarve,
  getPlungePoolCarve,
} from './riverMath';

export { WATER_LEVEL };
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
  // 1. Shared Heart Lake & Waterfall Plunge Pool
  const lakeCarve = getLakeCarve(x, z);
  const plungePoolCarve = getPlungePoolCarve(x, z);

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

  // 4. Region-Driven Mountain Escarpment (open on the SW Sea side, pushed well clear of Autumn Maple):
  // Keeps valley floor open inside every registered region and opens the SW side completely to the sea
  const seaCoord = (x + 365.0) * -0.72 + (z - 325.0) * 0.69;
  const seaOpenT = Math.min(1.0, Math.max(0.0, (seaCoord + 35.0) / 70.0));
  const seaMountainMask = 1.0 - seaOpenT * seaOpenT * (3.0 - 2.0 * seaOpenT);

  const escarpmentDist = getRegionEscarpmentDistance(x, z);
  const mountainRamp = Math.min(1.85, Math.pow(escarpmentDist / 135.0, 1.85)) * seaMountainMask;

  // Alpine geological ridges (broad sculpted granite peaks without razor-sharp vertex needles)
  const ridgePrimary = ridgeNoise(x * 0.0042 + 24.1, z * 0.0042 + 68.2, 3) * 66.0;
  const massif = fbm(x * 0.008 - 14.5, z * 0.008 - 32.7, 3) * 28.0;
  const gullies = fbm(x * 0.014, z * 0.014, 2) * 9.0;

  const alpineMountains = ridgePrimary + massif + gullies;

  // Smoothly slope the SW coastline down into open seabed below WATER_LEVEL
  const seabedT = Math.min(1.0, Math.max(0.0, (seaCoord + 2.0) / 48.0));
  const seabedDrop = seabedT * seabedT * (3.0 - 2.0 * seabedT) * 7.8;

  // Combine terrain elevation layers + any region-specific landform shaping
  let h = 2.6 + meadowBroad + meadowRolls + soilMicro;
  h += gorgeLedge;
  h += alpineMountains * mountainRamp;
  h += getRegionElevationOffset(x, z);

  // Guarantee dry golden sandy beach & rolling coastal dunes landward of the shoreline (seaCoord in [-95, -2])
  if (seaCoord < -2.0 && seaCoord > -95.0) {
    const beachRamp = Math.min(1.0, Math.max(0.0, (-seaCoord - 2.0) / 32.0));
    const inlandFade = Math.min(1.0, Math.max(0.0, (seaCoord + 95.0) / 35.0));
    const duneWave = perlin2D(x * 0.042 + 3.1, z * 0.042 - 1.7) * 0.32;
    const bermT = Math.max(0, 1.0 - Math.abs(seaCoord + 32.0) / 22.0);
    const duneBerm = bermT * bermT * (3.0 - 2.0 * bermT) * 0.55;
    const minCoastalY = WATER_LEVEL + 0.14 + beachRamp * 1.15 + duneBerm + duneWave * beachRamp;
    if (seaCoord > -48.0) {
      // Smoothly sculpt the sandy beach & dune berm without sharp inland bumps
      const beachBlend = Math.min(1.0, Math.max(0.0, (seaCoord + 48.0) / 14.0));
      const sculptedBeach = Math.min(h * 0.25 + minCoastalY * 0.75, minCoastalY + 0.28);
      h = h * (1.0 - beachBlend) + sculptedBeach * beachBlend;
    }
    h = Math.max(h, h * (1.0 - inlandFade) + minCoastalY * inlandFade);
  }

  h -= seabedDrop;

  // Subtract lake, plunge pool and upper river depressions, then carve continuous river channel
  h -= (lakeCarve + upperRiverCarve + plungePoolCarve);
  h = applyRiverChannelCarve(h, x, z);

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
