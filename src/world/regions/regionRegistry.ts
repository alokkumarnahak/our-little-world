import { RestingSpot } from '../../types';
import { getRiverCenterX } from '../../utils/riverMath';

export type GrassProfile = 'manicured' | 'meadow' | 'alpine' | 'excluded';

export type FloraTheme =
  | 'alpine_lakeside'   // Core Valley: Spruce, silver birch, weeping willow, ferns, water lilies
  | 'sakura_hill'       // Expansion: Painted sakura blossom sprays & soft meadow
  | 'lavender_terrace'  // Expansion: Lavender fields, cypress & golden wildflowers
  | 'autumn_maple'      // Expansion: Crimson/amber maples & mossy creek boulders
  | 'bamboo_hollow'     // Expansion: Towering emerald bamboo, stone lanterns & fireflies
  | 'sea_beach';        // Expansion: Wide golden sandy sea beach & rolling ocean surf

export interface WorldRegion {
  id: string;
  name: string;
  /** World-space center [x, z] of this region's playable floor */
  center: [number, number];
  /** Playable inner radius (m) where outer mountain rim opens cleanly */
  floorRadius: number;
  /** Smooth transition band (m) into adjacent regions or perimeter hills */
  blendRadius: number;
  floraTheme: FloraTheme;
  grassProfile: GrassProfile;
  /** Optional additive elevation shaping inside this region */
  elevationOffset?: (x: number, z: number, weight: number) => number;
  /** Optional per-region clearing check so each region manages its own paths & decks */
  isInClearing?: (x: number, z: number) => boolean;
  /** Romantic resting spots registered by this region */
  restingSpots?: RestingSpot[];
}

/** Single source of truth for separated, expanded region centers */
export const REGION_CENTERS = {
  core: [0, 0] as [number, number],
  sakura: [-245, 45] as [number, number],
  lavender: [250, -20] as [number, number],
  maple: [28, 240] as [number, number],
  bamboo: [235, 210] as [number, number],
  beach: [-235, 240] as [number, number],
};

/**
 * Active regions forming Our Little World.
 * Each region sits in its own expanded, separated valley (r = 90–95m) so every
 * biome can be developed independently while remaining connected via scenic trails.
 */
export const WORLD_REGIONS: WorldRegion[] = [
  {
    id: 'core_sanctuary',
    name: 'Heart Valley Sanctuary',
    center: REGION_CENTERS.core,
    floorRadius: 95,
    blendRadius: 55,
    floraTheme: 'alpine_lakeside',
    grassProfile: 'manicured',
  },
  {
    id: 'sakura_hill',
    name: 'Sakura Blossom Hill',
    center: REGION_CENTERS.sakura,
    floorRadius: 90,
    blendRadius: 50,
    floraTheme: 'sakura_hill',
    grassProfile: 'manicured',
    // Gentle sunlit orchard crest rising softly toward the Sakura Arbor overlook
    elevationOffset: (x: number, z: number, weight: number) => {
      const [cx, cz] = REGION_CENTERS.sakura;
      const dist = Math.hypot(x - cx, z - cz);
      const crest = Math.max(0, 1.0 - dist / 84.0);
      return crest * crest * (3.0 - 2.0 * crest) * 4.8 * weight;
    },
    isInClearing: (x: number, z: number) => {
      const [cx, cz] = REGION_CENTERS.sakura;
      // Sakura Blossom Arbor clearing
      if (Math.hypot(x - cx, z - cz) < 6.0) return true;
      // West Blossom Trail from Panorama Knoll (-18, 28) to Sakura Arbor
      const wx = cx - -18;
      const wz = cz - 28;
      const wLenSq = wx * wx + wz * wz;
      const wProj = Math.max(0, Math.min(1, ((x - -18) * wx + (z - 28) * wz) / wLenSq));
      const curveShiftZ = Math.sin(wProj * Math.PI) * 8.0;
      const wClosestX = -18 + wProj * wx;
      const wClosestZ = 28 + wProj * wz + curveShiftZ;
      return Math.hypot(x - wClosestX, z - wClosestZ) < 2.0;
    },
  },
  {
    id: 'lavender_terrace',
    name: 'Sunlit Lavender & Sunset Terraces',
    center: REGION_CENTERS.lavender,
    floorRadius: 90,
    blendRadius: 50,
    floraTheme: 'lavender_terrace',
    grassProfile: 'manicured',
    // Gentle sunlit eastern hillside rising with soft stepped agricultural terraces facing west sunset
    elevationOffset: (x: number, z: number, weight: number) => {
      const [cx, cz] = REGION_CENTERS.lavender;
      const eastClimb = Math.max(0, Math.min(1, (x - (cx - 82)) / 108));
      const baseRise = eastClimb * eastClimb * (3.0 - 2.0 * eastClimb) * 7.2;
      const dist = Math.hypot(x - cx, z - cz);
      const terracePhase = Math.max(0, 1.0 - dist / 86.0);
      const shelf = Math.sin(eastClimb * Math.PI * 4.0) * 0.38 * terracePhase;
      return (baseRise + shelf) * weight;
    },
    isInClearing: (x: number, z: number) => {
      const [cx, cz] = REGION_CENTERS.lavender;
      // Lavender Terrace Sunset Pergola clearing
      if (Math.hypot(x - cx, z - cz) < 6.0) return true;
      // East Terrace Garden Trail from lakeside meadow (60, -16) to Sunset Pergola
      const ex = cx - 60;
      const ez = cz - -16;
      const eLenSq = ex * ex + ez * ez;
      const eProj = Math.max(0, Math.min(1, ((x - 60) * ex + (z - -16) * ez) / eLenSq));
      const eCurveZ = -16 + eProj * ez + Math.sin(eProj * Math.PI) * 7.0;
      return Math.hypot(x - (60 + eProj * ex), z - eCurveZ) < 2.0;
    },
  },
  {
    id: 'autumn_maple',
    name: 'Autumn Maple & Lantern Creek',
    center: REGION_CENTERS.maple,
    floorRadius: 95,
    blendRadius: 55,
    floraTheme: 'autumn_maple',
    grassProfile: 'manicured',
    // Keep southern creek banks aligned smoothly with gentle downstream creek slope
    elevationOffset: (_x: number, z: number, weight: number) => {
      if (z <= 120) return 0;
      return -(z - 120) * 0.008 * weight;
    },
    isInClearing: (x: number, z: number) => {
      const [, cz] = REGION_CENTERS.maple;
      const gazeboX = getRiverCenterX(cz) + 9.0;
      return Math.hypot(x - gazeboX, z - cz) < 5.5;
    },
  },
  {
    id: 'bamboo_hollow',
    name: 'Moonlit Firefly & Bamboo Hollow',
    center: REGION_CENTERS.bamboo,
    floorRadius: 90,
    blendRadius: 50,
    floraTheme: 'bamboo_hollow',
    grassProfile: 'manicured',
    // Sheltered mossy hollow lifted cleanly above shoreline silt band (>2.5m) with a gentle bamboo-grove rim
    elevationOffset: (x: number, z: number, weight: number) => {
      const [cx, cz] = REGION_CENTERS.bamboo;
      const dist = Math.hypot(x - cx, z - cz);
      if (dist <= 30) return 1.65 * weight;
      const rimT = Math.max(0, Math.min(1, (dist - 30) / 48));
      const rim = Math.sin(rimT * Math.PI * 0.85) * 2.2;
      return (1.65 + rim) * weight;
    },
    isInClearing: (x: number, z: number) => {
      const [cx, cz] = REGION_CENTERS.bamboo;
      const deckX = cx + 5.5;
      const deckZ = cz + 2.5;
      const springX = cx - 7.5;
      const springZ = cz - 3.5;
      if (Math.hypot(x - deckX, z - deckZ) < 3.4) return true;
      if (Math.hypot(x - springX, z - springZ) < 4.9) return true;
      return false;
    },
  },
  {
    id: 'sea_beach',
    name: 'Golden Crescent Sea Beach',
    center: REGION_CENTERS.beach,
    floorRadius: 95,
    blendRadius: 55,
    floraTheme: 'sea_beach',
    grassProfile: 'manicured',
    // Wide golden sandy beach sloping smoothly SW into an open ocean basin
    elevationOffset: (x: number, z: number, weight: number) => {
      const [cx, cz] = REGION_CENTERS.beach;
      const bayDist = Math.hypot(x - (cx - 26), z - (cz + 34));
      const bayT = Math.max(0, 1.0 - bayDist / 54.0);
      const bayCarve = -(bayT * bayT * (3.0 - 2.0 * bayT)) * 5.2;

      // Gentle golden-sand beach shelf & grassy coastal dune ridge on the NE approach
      const duneDist = Math.hypot(x - (cx + 18), z - (cz - 22));
      const duneT = Math.max(0, 1.0 - duneDist / 44.0);
      const duneRise = duneT * duneT * (3.0 - 2.0 * duneT) * 1.45;

      return (bayCarve + duneRise) * weight;
    },
    isInClearing: (x: number, z: number) => {
      const [cx, cz] = REGION_CENTERS.beach;
      // Keep sandy beach & beachfront campfire spot clear of meadow grass
      if (Math.hypot(x - (cx - 12), z - (cz + 14)) < 58.0) return true;
      // Sakura-to-Sea-Beach coastal trail
      const [sx, sz] = REGION_CENTERS.sakura;
      const tx = cx + 22 - sx;
      const tz = cz - 38 - (sz + 10);
      const tLenSq = tx * tx + tz * tz;
      const proj = Math.max(0, Math.min(1, ((x - sx) * tx + (z - (sz + 10)) * tz) / tLenSq));
      const curveX = sx + proj * tx - Math.sin(proj * Math.PI) * 9.0;
      const curveZ = sz + 10 + proj * tz;
      return Math.hypot(x - curveX, z - curveZ) < 2.0;
    },
  },
];

/**
 * Computes signed clearance distance outside the nearest unlocked region floor.
 * Returns <= 0 inside any unlocked region floor, and positive distance (m) outside,
 * allowing new regions to open seamless passes through the outer mountain escarpment.
 */
export function getRegionEscarpmentDistance(x: number, z: number): number {
  let minDistOutside = Infinity;

  for (const region of WORLD_REGIONS) {
    const d = Math.hypot(x - region.center[0], z - region.center[1]) - region.floorRadius;
    if (d < minDistOutside) {
      minDistOutside = d;
    }
  }

  return Math.max(0, minDistOutside);
}

/**
 * Returns the primary region at (x, z) and its blend weights for flora, grass & ground palettes.
 */
export function getRegionAt(x: number, z: number): WorldRegion {
  let best = WORLD_REGIONS[0];
  let bestScore = Infinity;

  for (const region of WORLD_REGIONS) {
    const normDist = Math.hypot(x - region.center[0], z - region.center[1]) / region.floorRadius;
    if (normDist < bestScore) {
      bestScore = normDist;
      best = region;
    }
  }

  return best;
}

/**
 * Computes summed additive elevation offsets contributed by any expansion regions.
 */
export function getRegionElevationOffset(x: number, z: number): number {
  let offset = 0;
  for (const region of WORLD_REGIONS) {
    if (!region.elevationOffset) continue;
    const d = Math.hypot(x - region.center[0], z - region.center[1]);
    const outer = region.floorRadius + region.blendRadius;
    if (d < outer) {
      const t = Math.min(1, Math.max(0, (outer - d) / region.blendRadius));
      const smooth = t * t * (3 - 2 * t);
      offset += region.elevationOffset(x, z, smooth);
    }
  }
  return offset;
}

/**
 * Computes world-space axis-aligned terrain chunk coordinates (160m × 160m tiles)
 * covering all registered regions plus scenic perimeter mountain margins,
 * skipping unused empty outer corners to keep FPS smooth across large worlds.
 */
export function getOccupiedTerrainChunks(chunkSize = 160): Array<{ cx: number; cz: number }> {
  let minX = -320;
  let maxX = 320;
  let minZ = -320;
  let maxZ = 320;

  for (const region of WORLD_REGIONS) {
    const extent = region.floorRadius + region.blendRadius + 160;
    minX = Math.min(minX, region.center[0] - extent);
    maxX = Math.max(maxX, region.center[0] + extent);
    minZ = Math.min(minZ, region.center[1] - extent);
    maxZ = Math.max(maxZ, region.center[1] + extent);
  }

  const startIx = Math.floor(minX / chunkSize);
  const endIx = Math.floor(maxX / chunkSize);
  const startIz = Math.floor(minZ / chunkSize);
  const endIz = Math.floor(maxZ / chunkSize);

  const chunks: Array<{ cx: number; cz: number }> = [];
  for (let ix = startIx; ix <= endIx; ix++) {
    for (let iz = startIz; iz <= endIz; iz++) {
      const cx = (ix + 0.5) * chunkSize;
      const cz = (iz + 0.5) * chunkSize;

      // Include chunk if it's near any registered region OR part of the northern alpine backdrop
      const nearRegion = WORLD_REGIONS.some(
        (r) => Math.hypot(cx - r.center[0], cz - r.center[1]) <= r.floorRadius + r.blendRadius + 185
      );
      const inNorthAlpine = Math.abs(cx) <= 280 && cz >= -320 && cz <= 80;
      if (nearRegion || inNorthAlpine) {
        chunks.push({ cx, cz });
      }
    }
  }

  return chunks;
}

/**
 * Checks whether (x, z) lies inside a protected sanctuary clearing
 * (core sanctuary landmarks, inter-region trails, or any region's own clearings)
 * so tall grass and wildflowers stay neatly off walkways and seats.
 */
export function isInSanctuaryClearing(x: number, z: number): boolean {
  // Core Valley landmarks
  if (Math.abs(x - 18) < 2.4 && z > -41.5 && z < -26.0) return true;
  if (Math.hypot(x - 10, z + 42) < 3.4) return true;
  if (Math.hypot(x + 22, z + 50) < 3.0) return true;
  if (Math.hypot(x + 18, z - 28) < 3.0) return true;
  if (Math.abs(x - 21.5) < 8.0 && Math.abs(z - 32) < 2.5) return true;
  if (Math.hypot(x + 14.2, z - 20.8) < 2.2) return true;

  // Stepping stone trail corridor from riverbank (4, 12) up to Knoll (-18, 28)
  const dx = -18 - 4;
  const dz = 28 - 12;
  const lenSq = dx * dx + dz * dz;
  const proj = Math.max(0, Math.min(1, ((x - 4) * dx + (z - 12) * dz) / lenSq));
  if (Math.hypot(x - (4 + proj * dx), z - (12 + proj * dz)) < 1.65) return true;

  // Southern Maple Creek Footbridge deck (z = 165)
  const southBridgeX = getRiverCenterX(165);
  if (Math.abs(x - southBridgeX) < 7.6 && Math.abs(z - 165) < 2.2) return true;

  // Maple Bridge east end (southBridgeX + 6.5, 165) to Bamboo Hollow edge (bamboo.center - 60, bamboo.center)
  const [bxCenter, bzCenter] = REGION_CENTERS.bamboo;
  const mbStartX = southBridgeX + 6.5;
  const mbEndX = bxCenter - 16;
  const mbEndZ = bzCenter + 4;
  const mbDx = mbEndX - mbStartX;
  const mbDz = mbEndZ - 165;
  const mbLenSq = mbDx * mbDx + mbDz * mbDz;
  const mbProj = Math.max(0, Math.min(1, ((x - mbStartX) * mbDx + (z - 165) * mbDz) / mbLenSq));
  if (Math.hypot(x - (mbStartX + mbProj * mbDx), z - (165 + mbProj * mbDz)) < 1.8) return true;

  // Lavender Terrace to Bamboo Hollow eastern ridge path
  const [lxCenter, lzCenter] = REGION_CENTERS.lavender;
  const lbDx = bxCenter - lxCenter;
  const lbDz = bzCenter - 18 - (lzCenter + 14);
  const lbLenSq = lbDx * lbDx + lbDz * lbDz;
  const lbProj = Math.max(
    0,
    Math.min(1, ((x - lxCenter) * lbDx + (z - (lzCenter + 14)) * lbDz) / lbLenSq)
  );
  const lbCurveX = lxCenter + lbProj * lbDx + Math.sin(lbProj * Math.PI) * 8.0;
  const lbCurveZ = lzCenter + 14 + lbProj * lbDz;
  if (Math.hypot(x - lbCurveX, z - lbCurveZ) < 1.8) return true;

  // Delegate per-region clearings
  for (const region of WORLD_REGIONS) {
    if (region.isInClearing && region.isInClearing(x, z)) {
      return true;
    }
  }

  return false;
}
