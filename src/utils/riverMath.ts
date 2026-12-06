import { WORLD_REGIONS } from '../world/regions/regionRegistry';

export const WATER_LEVEL = 1.15;

/**
 * Shared River & Water Basin Geometry Model:
 * Single source of truth used by terrain carving (`terrainMath.ts`),
 * spline-aligned flowing water meshes (`TransparentRiver.tsx`),
 * and riverbed cobbles/stepping stones (`RiverbedDetails.tsx`).
 */

/** Centerline X coordinate of the main meandering river for any world Z. */
export function getRiverCenterX(z: number): number {
  const tZ = z * 0.016;
  const valleyRiverPathX = Math.sin(tZ) * 26.0 + Math.cos(tZ * 0.5) * 14.0 - 6.0;

  if (z <= -66.5) {
    return -28.0;
  }
  if (z < -46.0) {
    const blend = (z - -66.5) / (-46.0 - -66.5);
    const smoothBlend = blend * blend * (3.0 - 2.0 * blend);
    return -28.0 * (1.0 - smoothBlend) + valleyRiverPathX * smoothBlend;
  }
  return valleyRiverPathX;
}

/**
 * Half-width (meters) of the small flowing river at coordinate Z.
 * Keeps the stream intimate (~8.2m–11m full width) and narrows gently at the
 * Timber Footbridge (z=32) and stepping-stone crossing (z=56) so banks stay crisp and dry.
 */
export function getRiverHalfWidth(z: number): number {
  const base = 4.9 + Math.sin(z * 0.045) * 0.6;
  const bridgePinch = Math.exp(-Math.pow((z - 32.0) / 14.0, 2)) * 0.65;
  const crossingPinch = Math.exp(-Math.pow((z - 56.0) / 10.0, 2)) * 0.75;
  const southBridgePinch = Math.exp(-Math.pow((z - 108.0) / 12.0, 2)) * 0.65;
  return Math.max(3.8, base - bridgePinch - crossingPinch - southBridgePinch);
}

/** Normalized 2D downstream flow tangent (fx, fz) at coordinate Z. */
export function getRiverTangent(z: number): [number, number] {
  const dz = 0.5;
  const dx = getRiverCenterX(z + dz) - getRiverCenterX(z - dz);
  const len = Math.hypot(dx, 2 * dz);
  return [dx / len, (2 * dz) / len];
}

/** Water surface elevation at Z (level in Heart Lake, gently descending in future south extensions). */
export function getRiverSurfaceY(z: number): number {
  if (z <= 120.0) {
    return WATER_LEVEL;
  }
  // Gentle 0.8% downhill drop when expanding into distant southern creek regions
  return WATER_LEVEL - (z - 120.0) * 0.008;
}

/**
 * Carves a continuous, guaranteed-underwater meandering river channel into `baseH`,
 * with asymmetric gravel point bars on inside bends, steeper cut-banks on outside bends,
 * and a gentle riparian valley corridor so hills never block or dry out the stream.
 */
export function applyRiverChannelCarve(baseH: number, x: number, z: number): number {
  if (z <= -67.0) return baseH;

  const riverX = getRiverCenterX(z);
  const dx = x - riverX;
  const distToRiver = Math.abs(dx);
  const halfWidth = getRiverHalfWidth(z);
  const surfY = getRiverSurfaceY(z);

  // Curvature determines inside point-bar vs outside cut-bank
  const d2x = getRiverCenterX(z + 4.0) - 2.0 * riverX + getRiverCenterX(z - 4.0);
  const bridgeCalm = 1.0 - Math.exp(-Math.pow((z - 32.0) / 8.0, 2));
  const crossingCalm = 1.0 - Math.exp(-Math.pow((z - 56.0) / 6.0, 2));
  const southBridgeCalm = 1.0 - Math.exp(-Math.pow((z - 108.0) / 8.0, 2));
  const bendBias = Math.tanh(d2x * 1.45) * bridgeCalm * crossingCalm * southBridgeCalm;

  const isInsideBend = dx * bendBias > 0;
  const absBias = Math.abs(bendBias);
  const effectiveHalfW = isInsideBend
    ? halfWidth * (1.0 + 0.22 * absBias)
    : halfWidth * (1.0 - 0.08 * absBias);

  const floodplainW = effectiveHalfW * 2.15;
  if (distToRiver >= floodplainW) return baseH;

  // 1. Gentle riparian valley shelf outside the wet channel so high knolls slope smoothly to the bank
  const valleyT = Math.max(0, 1.0 - (distToRiver - effectiveHalfW) / (floodplainW - effectiveHalfW));
  const valleySmooth = valleyT * valleyT * (3.0 - 2.0 * valleyT);
  const bankCeiling = surfY + 0.85;
  let h = baseH > bankCeiling
    ? baseH * (1.0 - valleySmooth * 0.72) + bankCeiling * (valleySmooth * 0.72)
    : baseH;

  // 2. Guaranteed continuous wet riverbed inside effectiveHalfW
  if (distToRiver < effectiveHalfW) {
    const normDist = distToRiver / effectiveHalfW;
    const channelProfile = Math.max(0, Math.cos(normDist * Math.PI * 0.5));
    const slopePow = isInsideBend ? 1.95 : 1.45;
    const targetBedY = surfY - Math.pow(channelProfile, slopePow) * 1.18;
    const carveBlend = Math.pow(channelProfile, 0.55);
    h = Math.min(h, h * (1.0 - carveBlend) + targetBedY * carveBlend);
  }

  return h;
}

/** Carved Heart Lake basin depression centered near (18, -18). */
export function getLakeCarve(x: number, z: number): number {
  const distToLake = Math.hypot(x - 18, z + 18);
  const lakeInfluence = Math.max(0, 1.0 - distToLake / 46.0);
  return Math.pow(lakeInfluence, 2.2) * 3.8;
}

/** Carved Waterfall Plunge Basin centered near (-28, -61.5). */
export function getPlungePoolCarve(x: number, z: number): number {
  const poolDz = (z - -61.5) / 7.5;
  const poolDx = (x - -28.0) / 11.0;
  const normPool = Math.hypot(poolDx, poolDz);
  if (normPool >= 1.0) return 0;
  const poolProfile = Math.max(0, Math.cos(normPool * Math.PI * 0.5));
  return Math.pow(poolProfile, 1.45) * 4.5;
}

/** Dynamic southern stream extent driven by active WORLD_REGIONS so expansions auto-extend the river. */
export function getRiverZBounds(): { zStart: number; zEnd: number } {
  let maxRegionZ = 140;
  for (const r of WORLD_REGIONS) {
    maxRegionZ = Math.max(maxRegionZ, r.center[1] + r.floorRadius + r.blendRadius + 24);
  }
  return {
    zStart: -66.5,
    zEnd: Math.max(165, maxRegionZ),
  };
}
