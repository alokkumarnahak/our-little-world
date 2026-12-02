import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight } from '../utils/terrainMath';
import {
  WATER_LEVEL,
  getRiverCenterX,
  getRiverHalfWidth,
  getRiverSurfaceY,
  getRiverTangent,
  getRiverZBounds,
} from '../utils/riverMath';
import { WaterShader } from '../shaders/waterShader';
import { useSanctuaryStore } from '../store/sanctuaryStore';

/** Computes smooth blend weight [0..1] inside Heart Lake & Waterfall Plunge Pool so the stream ribbon and lake basin crossfade seamlessly. */
function getLakePoolMask(x: number, z: number): number {
  const distToLake = Math.hypot(x - 18.0, z + 18.0);
  const lakeMask = 1.0 - THREE.MathUtils.smoothstep(distToLake, 39.0, 45.5);

  const poolDz = (z - -61.5) / 7.5;
  const poolDx = (x - -28.0) / 11.0;
  const distToPool = Math.hypot(poolDx, poolDz);
  const poolMask = 1.0 - THREE.MathUtils.smoothstep(distToPool, 0.85, 1.05);

  return Math.max(lakeMask, poolMask);
}

/**
 * Builds the extensible spline-aligned stream ribbon mesh from the waterfall plunge pool
 * downstream through the valley footbridge and into any future southern creek regions.
 */
function createStreamRibbonGeometry(zStart: number, zEnd: number): THREE.BufferGeometry {
  const length = zEnd - zStart;
  const segAlong = Math.max(120, Math.round(length * 1.4));
  const segAcross = 18;

  const positions: number[] = [];
  const depths: number[] = [];
  const arcs: number[] = [];
  const crosses: number[] = [];
  const speeds: number[] = [];
  const masks: number[] = [];
  const indices: number[] = [];

  let cumulativeArc = 0;
  let prevCx = getRiverCenterX(zStart);
  let prevZ = zStart;

  for (let iz = 0; iz <= segAlong; iz++) {
    const t = iz / segAlong;
    const z = zStart + length * t;
    const cx = getRiverCenterX(z);
    const halfW = getRiverHalfWidth(z) + 1.4; // Margin beyond wet edge so feathered depth handles shoreline
    const surfY = getRiverSurfaceY(z);
    const [tx, tz] = getRiverTangent(z);
    const nx = tz;
    const nz = -tx;

    if (iz > 0) {
      cumulativeArc += Math.hypot(cx - prevCx, z - prevZ);
    }
    prevCx = cx;
    prevZ = z;

    // Narrower sections flow faster (continuity equation feel)
    const streamSpeed = THREE.MathUtils.clamp(5.8 / getRiverHalfWidth(z), 0.85, 1.55);

    for (let ix = 0; ix <= segAcross; ix++) {
      const frac = ix / segAcross;
      const crossOffset = (frac - 0.5) * 2.0 * halfW;
      const wx = cx + nx * crossOffset;
      const wz = z + nz * crossOffset;

      const bedY = getTerrainHeight(wx, wz);
      const depth = Math.max(0, surfY - bedY);
      const lakePoolMask = getLakePoolMask(wx, wz);

      positions.push(wx, surfY, wz);
      depths.push(depth);
      arcs.push(cumulativeArc);
      crosses.push(crossOffset);
      speeds.push(streamSpeed);
      masks.push(1.0 - lakePoolMask);
    }
  }

  for (let iz = 0; iz < segAlong; iz++) {
    for (let ix = 0; ix < segAcross; ix++) {
      const a = iz * (segAcross + 1) + ix;
      const b = a + 1;
      const c = a + (segAcross + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aWaterDepth', new THREE.Float32BufferAttribute(depths, 1));
  geo.setAttribute('aStreamArc', new THREE.Float32BufferAttribute(arcs, 1));
  geo.setAttribute('aCrossCoord', new THREE.Float32BufferAttribute(crosses, 1));
  geo.setAttribute('aFlowSpeed', new THREE.Float32BufferAttribute(speeds, 1));
  geo.setAttribute('aMask', new THREE.Float32BufferAttribute(masks, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Builds the calm Heart Lake & Waterfall Plunge Pool water basin mesh synced with the stream. */
function createLakeBasinGeometry(): THREE.BufferGeometry {
  const width = 148;
  const depth = 128;
  const centerX = 4;
  const centerZ = -36;
  const geo = new THREE.PlaneGeometry(width, depth, 88, 76);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const depths = new Float32Array(pos.count);
  const arcs = new Float32Array(pos.count);
  const crosses = new Float32Array(pos.count);
  const speeds = new Float32Array(pos.count);
  const masks = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + centerX;
    const wz = pos.getZ(i) + centerZ;
    pos.setXYZ(i, wx, WATER_LEVEL, wz);

    const bedY = getTerrainHeight(wx, wz);
    depths[i] = Math.max(0, WATER_LEVEL - bedY);
    arcs[i] = wz;
    crosses[i] = wx;
    speeds[i] = 0.28;
    masks[i] = getLakePoolMask(wx, wz);
  }

  geo.setAttribute('aWaterDepth', new THREE.BufferAttribute(depths, 1));
  geo.setAttribute('aStreamArc', new THREE.BufferAttribute(arcs, 1));
  geo.setAttribute('aCrossCoord', new THREE.BufferAttribute(crosses, 1));
  geo.setAttribute('aFlowSpeed', new THREE.BufferAttribute(speeds, 1));
  geo.setAttribute('aMask', new THREE.BufferAttribute(masks, 1));
  geo.computeVertexNormals();
  return geo;
}

export const TransparentRiver: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);

  const { streamGeo, lakeGeo } = useMemo(() => {
    const { zStart, zEnd } = getRiverZBounds();
    return {
      streamGeo: createStreamRibbonGeometry(zStart, zEnd),
      lakeGeo: createLakeBasinGeometry(),
    };
  }, []);

  const uniforms = useMemo(() => {
    return THREE.UniformsUtils.clone(WaterShader.uniforms);
  }, []);

  const sharedMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: WaterShader.vertexShader,
      fragmentShader: WaterShader.fragmentShader,
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }, [uniforms]);

  useFrame((_state, delta) => {
    const mat = sharedMaterial;
    if (!mat || !mat.uniforms) return;

    mat.uniforms.uTime.value += delta;

    if (timeOfDay === 'dawn') {
      mat.uniforms.uSunDirection.value.set(0.8, 0.25, -0.6).normalize();
      mat.uniforms.uSunColor.value.set('#ff9d76');
      mat.uniforms.uSkyColor.value.set('#7a8db0');
      mat.uniforms.uShallowColor.value.set('#359489');
      mat.uniforms.uDeepColor.value.set('#0a2420');
    } else if (timeOfDay === 'golden_hour') {
      mat.uniforms.uSunDirection.value.set(-0.75, 0.36, -0.45).normalize();
      mat.uniforms.uSunColor.value.set('#ffbd6b');
      mat.uniforms.uSkyColor.value.set('#d9b0ba');
      mat.uniforms.uShallowColor.value.set('#3ca397');
      mat.uniforms.uDeepColor.value.set('#0e3832');
    } else if (timeOfDay === 'sunset') {
      mat.uniforms.uSunDirection.value.set(-0.85, 0.18, -0.35).normalize();
      mat.uniforms.uSunColor.value.set('#ff6b4a');
      mat.uniforms.uSkyColor.value.set('#7a5472');
      mat.uniforms.uShallowColor.value.set('#2c6e68');
      mat.uniforms.uDeepColor.value.set('#0b1e1b');
    } else if (timeOfDay === 'night') {
      mat.uniforms.uSunDirection.value.set(-0.45, 0.55, -0.7).normalize();
      mat.uniforms.uSunColor.value.set('#8aa9db');
      mat.uniforms.uSkyColor.value.set('#101d36');
      mat.uniforms.uShallowColor.value.set('#143b3e');
      mat.uniforms.uDeepColor.value.set('#051214');
    } else {
      // morning / noon
      mat.uniforms.uSunDirection.value.set(0.45, 0.82, -0.35).normalize();
      mat.uniforms.uSunColor.value.set('#fff4e0');
      mat.uniforms.uSkyColor.value.set('#7ea9d4');
      mat.uniforms.uShallowColor.value.set('#3cb0a3');
      mat.uniforms.uDeepColor.value.set('#0d342e');
    }
  });

  return (
    <group>
      <mesh geometry={lakeGeo} material={sharedMaterial} />
      <mesh geometry={streamGeo} material={sharedMaterial} />
    </group>
  );
};
