import { RestingSpot } from '../../types';

export type GrassProfile = 'manicured' | 'meadow' | 'alpine' | 'excluded';

export type FloraTheme =
  | 'alpine_lakeside'   // Core Valley: Spruce, silver birch, weeping willow, ferns, water lilies
  | 'sakura_hill'       // Expansion: Painted sakura blossom sprays & soft meadow
  | 'lavender_terrace'  // Expansion: Lavender fields, cypress & golden wildflowers
  | 'autumn_maple';     // Expansion: Crimson/amber maples & mossy creek boulders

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
  let minX = -240;
  let maxX = 240;
  let minZ = -240;
  let maxZ = 240;

  for (const region of WORLD_REGIONS) {
    const extent = region.floorRadius + region.blendRadius + 120;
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
      // Include chunks within coverage of any region or the core northern alpine backdrop
      const nearAny = WORLD_REGIONS.some(
        (r) => Math.hypot(cx - r.center[0], cz - r.center[1]) <= r.floorRadius + r.blendRadius + chunkSize * 1.15
      );
      if (nearAny) {
        chunks.push({ cx, cz });
      }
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

  return false;
}
