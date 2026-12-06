import { RestingSpot } from '../../types';
import { getRiverCenterX } from '../../utils/riverMath';

export type GrassProfile = 'manicured' | 'meadow' | 'alpine' | 'excluded';

export type FloraTheme =
  | 'alpine_lakeside'   // Core Valley: Spruce, silver birch, weeping willow, ferns, water lilies
  | 'sakura_hill'       // Expansion: Painted sakura blossom sprays & soft meadow
  | 'lavender_terrace'  // Expansion: Lavender fields, cypress & golden wildflowers
  | 'autumn_maple'      // Expansion: Crimson/amber maples & mossy creek boulders
  | 'bamboo_hollow'     // Expansion: Towering emerald bamboo, stone lanterns & fireflies
  | 'coastal_cove';     // Expansion: Turquoise ocean cove, sea stacks & cliffside lighthouse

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
  /** Romantic resting spots registered by this region */
  restingSpots?: RestingSpot[];
}

/**
 * Active regions forming Our Little World.
 * To expand the world with a new scenic side, append a new WorldRegion here:
 * perimeter mountains automatically open a pass, terrain chunks generate seamlessly,
 * and grass/flora adapt to the region's ecological rules.
 */
export const WORLD_REGIONS: WorldRegion[] = [
  {
    id: 'core_sanctuary',
    name: 'Heart Valley Sanctuary',
    center: [0, 0],
    floorRadius: 75,
    blendRadius: 48,
    floraTheme: 'alpine_lakeside',
    grassProfile: 'manicured',
  },
  {
    id: 'sakura_hill',
    name: 'Sakura Blossom Hill',
    center: [-125, 38],
    floorRadius: 56,
    blendRadius: 44,
    floraTheme: 'sakura_hill',
    grassProfile: 'manicured',
    // Gentle sunlit orchard crest rising softly toward the Sakura Arbor overlook
    elevationOffset: (x: number, z: number, weight: number) => {
      const dist = Math.hypot(x - (-126), z - 38);
      const crest = Math.max(0, 1.0 - dist / 52.0);
      return (crest * crest * (3.0 - 2.0 * crest)) * 4.2 * weight;
    },
  },
  {
    id: 'lavender_terrace',
    name: 'Sunlit Lavender & Sunset Terraces',
    center: [128, -16],
    floorRadius: 56,
    blendRadius: 44,
    floraTheme: 'lavender_terrace',
    grassProfile: 'manicured',
    // Gentle sunlit eastern hillside rising with soft stepped agricultural terraces facing west sunset
    elevationOffset: (x: number, z: number, weight: number) => {
      const eastClimb = Math.max(0, Math.min(1, (x - 62) / 76));
      const baseRise = (eastClimb * eastClimb * (3.0 - 2.0 * eastClimb)) * 6.8;
      // Subtle sculpted terrace shelves facing the lake
      const dist = Math.hypot(x - 132, z - (-16));
      const terracePhase = Math.max(0, 1.0 - dist / 58.0);
      const shelf = Math.sin(eastClimb * Math.PI * 3.0) * 0.35 * terracePhase;
      return (baseRise + shelf) * weight;
    },
  },
  {
    id: 'autumn_maple',
    name: 'Autumn Maple & Lantern Creek',
    center: [22, 134],
    floorRadius: 62,
    blendRadius: 46,
    floraTheme: 'autumn_maple',
    grassProfile: 'manicured',
    // Keep southern creek banks aligned smoothly with gentle downstream creek slope
    elevationOffset: (_x: number, z: number, weight: number) => {
      if (z <= 120) return 0;
      return -(z - 120) * 0.008 * weight;
    },
  },
  {
    id: 'bamboo_hollow',
    name: 'Moonlit Firefly & Bamboo Hollow',
    center: [122, 102],
    floorRadius: 56,
    blendRadius: 44,
    floraTheme: 'bamboo_hollow',
    grassProfile: 'manicured',
    // Sheltered mossy hollow lifted cleanly above shoreline silt band (>2.5m) with a gentle bamboo-grove rim
    elevationOffset: (x: number, z: number, weight: number) => {
      const dist = Math.hypot(x - 122, z - 102);
      if (dist <= 18) return 1.65 * weight;
      const rimT = Math.max(0, Math.min(1, (dist - 18) / 28));
      const rim = Math.sin(rimT * Math.PI * 0.85) * 1.95;
      return (1.65 + rim) * weight;
    },
  },
  {
    id: 'coastal_cove',
    name: 'Turquoise Coastal Cove & Sea Stacks',
    center: [-118, 134],
    floorRadius: 60,
    blendRadius: 44,
    floraTheme: 'coastal_cove',
    grassProfile: 'manicured',
    // Carves a deep turquoise cove basin to the SW while raising a rocky lighthouse bluff to the NW
    elevationOffset: (x: number, z: number, weight: number) => {
      // Deepen bay basin centered at (-122, 152) below WATER_LEVEL (1.15m)
      const bayDist = Math.hypot(x - (-122), z - 152);
      const bayT = Math.max(0, 1.0 - bayDist / 42.0);
      const bayCarve = -(bayT * bayT * (3.0 - 2.0 * bayT)) * 5.2;

      // Raise rocky lighthouse headland at (-144, 116)
      const bluffDist = Math.hypot(x - (-144), z - 116);
      const bluffT = Math.max(0, 1.0 - bluffDist / 22.0);
      const bluffRise = (bluffT * bluffT * (3.0 - 2.0 * bluffT)) * 4.8;

      return (bayCarve + bluffRise) * weight;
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
 * covering all registered regions plus scenic perimeter mountain margins.
 */
export function getOccupiedTerrainChunks(chunkSize = 160): Array<{ cx: number; cz: number }> {
  let minX = -320;
  let maxX = 320;
  let minZ = -320;
  let maxZ = 320;

  for (const region of WORLD_REGIONS) {
    const extent = region.floorRadius + region.blendRadius + 180;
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
      chunks.push({
        cx: (ix + 0.5) * chunkSize,
        cz: (iz + 0.5) * chunkSize,
      });
    }
  }

  return chunks;
}

/**
 * Checks whether (x, z) lies inside a protected sanctuary clearing
 * (benches, campfire, dock planks, timber bridge, stepping-stone trail)
 * so tall grass and wildflowers stay neatly off walkways and seats.
 */
export function isInSanctuaryClearing(x: number, z: number): boolean {
  // Lakeside Stargazing Dock planks (x: 18 ± 2.2, z: -40.5..-26.5)
  if (Math.abs(x - 18) < 2.4 && z > -41.5 && z < -26.0) return true;
  // Lakeside Campfire pit & split logs
  if (Math.hypot(x - 10, z + 42) < 3.4) return true;
  // Lavender River Nook bench
  if (Math.hypot(x + 22, z + 50) < 3.0) return true;
  // Panorama Knoll bench
  if (Math.hypot(x + 18, z - 28) < 3.0) return true;
  // Timber Footbridge deck (x: 21.5 ± 7.8, z: 32 ± 2.3)
  if (Math.abs(x - 21.5) < 8.0 && Math.abs(z - 32) < 2.5) return true;
  // Ancient Stone Waymarker Obelisk base
  if (Math.hypot(x + 14.2, z - 20.8) < 2.2) return true;

  // Stepping stone trail corridor from riverbank (4, 12) up to Knoll (-18, 28)
  const dx = -18 - 4;
  const dz = 28 - 12;
  const lenSq = dx * dx + dz * dz;
  const proj = Math.max(0, Math.min(1, ((x - 4) * dx + (z - 12) * dz) / lenSq));
  const closestX = 4 + proj * dx;
  const closestZ = 12 + proj * dz;
  if (Math.hypot(x - closestX, z - closestZ) < 1.65) return true;

  // West Blossom Trail from Panorama Knoll (-18, 28) to Sakura Arbor (-126, 38)
  const wx = -126 - (-18);
  const wz = 38 - 28;
  const wLenSq = wx * wx + wz * wz;
  const wProj = Math.max(0, Math.min(1, ((x - (-18)) * wx + (z - 28) * wz) / wLenSq));
  const curveShiftZ = Math.sin(wProj * Math.PI) * 5.0;
  const wClosestX = -18 + wProj * wx;
  const wClosestZ = 28 + wProj * wz + curveShiftZ;
  if (Math.hypot(x - wClosestX, z - wClosestZ) < 1.9) return true;

  // Sakura Blossom Arbor clearing (-126, 38)
  if (Math.hypot(x + 126, z - 38) < 4.5) return true;

  // East Terrace Garden Trail from lakeside meadow (60, -16) to Sunset Pergola (132, -16)
  const ex = 132 - 60;
  const eProj = Math.max(0, Math.min(1, (x - 60) / ex));
  const eCurveZ = -16 + Math.sin(eProj * Math.PI) * 4.5;
  if (Math.hypot(x - (60 + eProj * ex), z - eCurveZ) < 1.9) return true;

  // Lavender Terrace Sunset Pergola clearing (132, -16)
  if (Math.hypot(x - 132, z + 16) < 4.8) return true;

  // Autumn Maple Waterside Tea Gazebo clearing (31.5, 134)
  if (Math.hypot(x - 31.5, z - 134) < 5.0) return true;

  // Bamboo Hollow Moon Deck & Stone Spring clearings (tightly hug deck & coping)
  if (Math.hypot(x - 127.5, z - 104.5) < 3.1) return true;
  if (Math.hypot(x - 114.5, z - 98.5) < 4.75) return true;

  // Coastal Cove Pier & Lighthouse Headland clearings
  if (Math.hypot(x - (-110), z - 128) < 6.5) return true;
  if (Math.hypot(x - (-144), z - 116) < 6.0) return true;

  // Mossy stone path from Autumn Maple Creek (62, 122) to Bamboo Hollow (122, 102)
  const bx = 122 - 62;
  const bz = 102 - 122;
  const bLenSq = bx * bx + bz * bz;
  const bProj = Math.max(0, Math.min(1, ((x - 62) * bx + (z - 122) * bz) / bLenSq));
  const bClosestX = 62 + bProj * bx;
  const bClosestZ = 122 + bProj * bz + Math.sin(bProj * Math.PI) * 3.5;
  if (Math.hypot(x - bClosestX, z - bClosestZ) < 1.8) return true;

  // Southern Maple Creek Footbridge deck (z = 108)
  const southBridgeX = getRiverCenterX(108);
  if (Math.abs(x - southBridgeX) < 7.6 && Math.abs(z - 108) < 2.2) return true;

  // Maple Bridge east end (southBridgeX + 6.5, 108) to Bamboo Trail start (62, 122)
  const mbStartX = southBridgeX + 6.5;
  const mbDx = 62 - mbStartX;
  const mbDz = 122 - 108;
  const mbLenSq = mbDx * mbDx + mbDz * mbDz;
  const mbProj = Math.max(0, Math.min(1, ((x - mbStartX) * mbDx + (z - 108) * mbDz) / mbLenSq));
  if (Math.hypot(x - (mbStartX + mbProj * mbDx), z - (108 + mbProj * mbDz)) < 1.7) return true;

  // Sakura Blossom Hill (-126, 46) to Coastal Cove Pier (-110.5, 123.5) bluff path
  const scDx = -110.5 - (-126);
  const scDz = 123.5 - 46;
  const scLenSq = scDx * scDx + scDz * scDz;
  const scProj = Math.max(0, Math.min(1, ((x - (-126)) * scDx + (z - 46) * scDz) / scLenSq));
  const scCurveX = -126 + scProj * scDx - Math.sin(scProj * Math.PI) * 5.5;
  const scCurveZ = 46 + scProj * scDz;
  if (Math.hypot(x - scCurveX, z - scCurveZ) < 1.8) return true;

  // Lavender Terrace (128, -4) to Bamboo Hollow (124, 86) eastern ridge path
  const lbDx = 124 - 128;
  const lbDz = 86 - (-4);
  const lbLenSq = lbDx * lbDx + lbDz * lbDz;
  const lbProj = Math.max(0, Math.min(1, ((x - 128) * lbDx + (z - (-4)) * lbDz) / lbLenSq));
  const lbCurveX = 128 + lbProj * lbDx + Math.sin(lbProj * Math.PI) * 4.5;
  const lbCurveZ = -4 + lbProj * lbDz;
  if (Math.hypot(x - lbCurveX, z - lbCurveZ) < 1.8) return true;

  return false;
}
