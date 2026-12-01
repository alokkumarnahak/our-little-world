import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  WATERFALL_POS,
  WATER_LEVEL,
  getTerrainHeight,
  getUpperRiverCenterX,
} from '../utils/terrainMath';
import { perlin2D, fbm } from '../utils/noise';
import { createSoftGlowParticleTexture } from '../utils/natureTextures';
import { useSanctuaryStore } from '../store/sanctuaryStore';

/**
 * Generates a natural stratified alpine granite crag / boulder with smooth
 * high-resolution rock faces and geological vertex colors (wet slate, weathered granite, moss).
 */
function createGraniteCragGeometry(
  radiusX: number,
  radiusY: number,
  radiusZ: number,
  seed: number,
  detail = 3
): THREE.BufferGeometry {
  const segs = detail >= 3 ? 28 : 18;
  const geo = new THREE.SphereGeometry(1.0, segs, Math.round(segs * 0.75));
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const wetSlate = new THREE.Color('#323936');
  const granite = new THREE.Color('#656b64');
  const warmStone = new THREE.Color('#7c766b');
  const mossGreen = new THREE.Color('#3f5d30');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i);
    const ny = pos.getY(i);
    const nz = pos.getZ(i);

    // Stepped alpine granite ledges + sharp ridge facets
    const ridge1 = 1.0 - Math.abs(perlin2D(nx * 1.9 + seed * 2.1, nz * 1.9 - seed * 1.7));
    const ridge2 = 1.0 - Math.abs(perlin2D(nx * 3.4 - seed, ny * 2.8 + nz * 2.7));
    const coarse = fbm(nx * 1.45 + seed * 3.1, nz * 1.45 - seed * 2.3, 4) * 0.34;
    const strata = Math.sin(ny * 10.5 + coarse * 4.5 + seed) * 0.065;
    // Slight angular blockiness so boulders look fractured rather than rounded balloons
    const disp = 0.76 + coarse * 0.75 + ridge1 * 0.24 + ridge2 * 0.14 + strata;

    const flatY = ny < -0.25 ? ny * 0.65 : ny;
    pos.setXYZ(i, nx * disp * radiusX, flatY * disp * radiusY, nz * disp * radiusZ);

    const upward = Math.max(0, ny);
    const wetBase = Math.max(0, Math.min(1, (ny + 0.75) / 1.35));
    tmpColor.copy(wetSlate).lerp(granite, wetBase);
    tmpColor.lerp(warmStone, Math.max(0, coarse) * 0.65);
    if (upward > 0.28) {
      const mossMix =
        Math.min(1, (upward - 0.28) * 1.6) * (0.45 + Math.max(0, ridge1) * 0.55);
      tmpColor.lerp(mossGreen, Math.min(0.84, mossMix));
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

interface CragPlacement {
  pos: [number, number, number];
  rot: [number, number, number];
  dims: [number, number, number];
  seed: number;
}

/**
 * Natural Glacial Mountain River & Waterfall:
 * - Single seamless continuous water mesh from high alpine snowfields down through
 *   the rocky cliff spillway notch and into the deep plunge pool
 * - Anisotropic silky vertical water threads, translucent depth & organic feathered edges
 * - Cartesian FBM plunge boil (zero pinwheel seams), volumetric drifting vapor mist,
 *   high-detail granite cliff backdrop & gorge bounce illumination
 */
export const NaturalWaterfall: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const streamMeshRef = useRef<THREE.Mesh>(null);
  const poolRipplesRef = useRef<THREE.Mesh>(null);
  const mistPointsRef = useRef<THREE.Points>(null);
  const gorgeLightRef = useRef<THREE.PointLight>(null);
  const glowTexture = useMemo(() => createSoftGlowParticleTexture(), []);

  // 1. Time-of-day synchronized shader uniforms
  const waterfallUniforms = useMemo(() => {
    return {
      uTime: { value: 0 },
      uWaterLevel: { value: WATER_LEVEL },
      uSunDirection: { value: new THREE.Vector3(-0.75, 0.35, -0.45).normalize() },
      uSunColor: { value: new THREE.Color('#ffaa44') },
      uSkyColor: { value: new THREE.Color('#b37a85') },
      uWaterColor: { value: new THREE.Color('#348c82') },
      uGlacialColor: { value: new THREE.Color('#4dbdb2') },
      uDeepColor: { value: new THREE.Color('#113834') },
      uFoamColor: { value: new THREE.Color('#f7f5f0') },
    };
  }, []);

  const poolUniforms = useMemo(() => {
    return {
      uTime: { value: 0 },
      uWaterColor: { value: new THREE.Color('#215d56') },
      uFoamColor: { value: new THREE.Color('#f5f7f8') },
      uSunColor: { value: new THREE.Color('#ffaa44') },
    };
  }, []);

  const mistUniforms = useMemo(() => {
    return {
      uTime: { value: 0 },
      uMistColor: { value: new THREE.Color('#eef5f8') },
    };
  }, []);

  // 2. Fine Droplet Spray Particles hugging the lower plunge zone
  const mistCount = 110;
  const { mistPositions, mistVelocities } = useMemo(() => {
    const pos = new Float32Array(mistCount * 3);
    const vel = new Float32Array(mistCount * 3);

    for (let i = 0; i < mistCount; i++) {
      pos[i * 3] = WATERFALL_POS.x + (Math.random() - 0.5) * 8.2;
      pos[i * 3 + 1] = WATER_LEVEL + 0.1 + Math.random() * 4.2;
      pos[i * 3 + 2] = -65.4 + Math.random() * 4.2;

      vel[i * 3] = (Math.random() - 0.5) * 0.018;
      vel[i * 3 + 1] = 0.022 + Math.random() * 0.024;
      vel[i * 3 + 2] = 0.012 + Math.random() * 0.02;
    }

    return { mistPositions: pos, mistVelocities: vel };
  }, []);

  // 3. Unified Seamless Mountain Torrent + Parabolic Waterfall Mesh
  const unifiedWaterGeo = useMemo(() => {
    const segRiver = 76;
    const segCascade = 44;
    const segX = 24;

    const geo = new THREE.BufferGeometry();
    const vertices: number[] = [];
    const uvs: number[] = [];
    const cascadeAttr: number[] = [];
    const plungeAttr: number[] = [];
    const indices: number[] = [];

    const zStart = -225.0;
    const zCrest = WATERFALL_POS.z; // -73.0

    let cumulativeArc = 0.0;
    let prevSpineX = getUpperRiverCenterX(zStart);
    let prevSpineY = getTerrainHeight(prevSpineX, zStart) + 0.55;
    let prevSpineZ = zStart;

    const pushRow = (
      cx: number,
      cy: number,
      cz: number,
      nx: number,
      nz: number,
      width: number,
      cascadeVal: number,
      plungeVal: number,
      fluteAmp: number
    ) => {
      if (vertices.length > 0) {
        cumulativeArc += Math.hypot(cx - prevSpineX, cy - prevSpineY, cz - prevSpineZ);
      }
      prevSpineX = cx;
      prevSpineY = cy;
      prevSpineZ = cz;

      for (let ix = 0; ix <= segX; ix++) {
        const fracX = ix / segX;
        const offset = (fracX - 0.5) * width;

        const fluteZ =
          (Math.sin(fracX * Math.PI * 5.0) * 0.28 + Math.cos(fracX * Math.PI * 9.0) * 0.12) *
          fluteAmp;
        const crownY = Math.sin(fracX * Math.PI) * 0.12 * (1.0 - cascadeVal);

        const vx = cx + nx * offset;
        const vy = cy + crownY;
        const vz = cz + nz * offset + fluteZ;

        vertices.push(vx, vy, vz);
        uvs.push(fracX, cumulativeArc * 0.14);
        cascadeAttr.push(cascadeVal);
        plungeAttr.push(plungeVal);
      }
    };

    // Section A: High alpine torrent rushing down carved mountain gorge (-225 -> -73.0)
    for (let ir = 0; ir <= segRiver; ir++) {
      const fracR = ir / segRiver;
      const z = zStart + (zCrest - zStart) * fracR;
      const cx = getUpperRiverCenterX(z);
      const nextZ = Math.min(zCrest + 0.5, z + 0.5);
      const nextX = getUpperRiverCenterX(nextZ);
      const dx = nextX - cx;
      const dz = nextZ - z;
      const len = Math.max(1e-5, Math.hypot(dx, dz));
      const nx = dz / len;
      const nz = -dx / len;

      const bedY = getTerrainHeight(cx, z);
      const waterY = bedY + 0.62;
      const width = 5.4 + fracR * 1.8;

      pushRow(cx, waterY, z, nx, nz, width, 0.0, 0.0, 0.0);
    }

    // Section B: Smooth spillway crest, tiered rock-ledge cascade & plunge into pool (-73.0 -> -64.6)
    const lipY = prevSpineY;
    const poolSubmergedY = WATER_LEVEL - 0.15;
    const totalDrop = lipY - poolSubmergedY;

    for (let ic = 1; ic <= segCascade; ic++) {
      const t = ic / segCascade;

      const z = zCrest + 8.4 * (0.36 * t + 0.64 * Math.pow(t, 0.78));
      const baseDrop = 0.07 * t + 0.93 * Math.pow(t, 1.58);
      const shelfDeflect = Math.exp(-Math.pow((t - 0.42) / 0.13, 2)) * 0.46;
      const y = lipY - totalDrop * baseDrop + shelfDeflect;

      const width = 7.2 + Math.pow(t, 0.85) * 2.4;
      const cascadeVal = Math.min(1.0, t / 0.16);
      const plungeVal = Math.min(1.0, Math.max(0.0, (t - 0.72) / 0.28));
      const fluteAmp = Math.sin(t * Math.PI);

      pushRow(WATERFALL_POS.x, y, z, 1.0, 0.0, width, cascadeVal, plungeVal, fluteAmp);
    }

    const totalRows = segRiver + segCascade;
    for (let iz = 0; iz < totalRows; iz++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = iz * (segX + 1) + ix;
        const b = a + 1;
        const c = a + (segX + 1);
        const d = c + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }

    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('aCascade', new THREE.Float32BufferAttribute(cascadeAttr, 1));
    geo.setAttribute('aPlunge', new THREE.Float32BufferAttribute(plungeAttr, 1));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    return geo;
  }, []);

  // 4. High-Detail Granite Cliff Backdrop Wall, Flanking Buttresses & Shoreline Boulders
  const { cragInstances } = useMemo(() => {
    const items: { geo: THREE.BufferGeometry; placement: CragPlacement }[] = [];

    const addCrag = (
      x: number,
      z: number,
      rx: number,
      ry: number,
      rz: number,
      yOffset: number,
      rot: [number, number, number],
      seed: number,
      absY?: number
    ) => {
      const y = absY !== undefined ? absY : getTerrainHeight(x, z) + yOffset;
      items.push({
        geo: createGraniteCragGeometry(rx, ry, rz, seed, 3),
        placement: { pos: [x, y, z], rot, dims: [rx, ry, rz], seed },
      });
    };

    // Wet granite cliff headwall backing positioned cleanly behind the parabolic waterfall curtain
    addCrag(-28.0, -73.2, 5.2, 5.0, 2.0, 0, [0.05, 0.15, 0.02], 0.5, 5.2);
    addCrag(-30.2, -72.0, 3.8, 4.4, 2.0, 0, [0.08, -0.2, 0.05], 0.9, 3.8);
    addCrag(-25.8, -72.0, 3.8, 4.4, 2.0, 0, [0.06, 0.25, -0.04], 1.4, 3.8);

    // Flanking gorge granite buttresses deeply anchored into canyon walls with lower-profile mossy bank outcrops
    addCrag(-34.6, -72.8, 3.6, 4.8, 3.4, 0, [0.08, 0.4, -0.12], 1.1, WATER_LEVEL + 2.8);
    addCrag(-21.4, -72.6, 3.5, 4.6, 3.3, 0, [-0.08, -0.5, 0.1], 2.4, WATER_LEVEL + 2.7);
    addCrag(-35.2, -69.6, 3.3, 3.6, 3.0, 0, [0.1, 0.8, 0.05], 3.7, WATER_LEVEL + 1.8);
    addCrag(-20.8, -69.4, 3.2, 3.5, 2.9, 0, [-0.1, -0.7, -0.06], 4.9, WATER_LEVEL + 1.7);
    addCrag(-34.6, -65.4, 2.2, 1.35, 2.1, 0, [0.05, 1.2, 0.08], 5.6, WATER_LEVEL + 0.55);
    addCrag(-21.4, -65.2, 2.1, 1.3, 2.0, 0, [-0.05, -1.1, -0.08], 6.2, WATER_LEVEL + 0.5);

    // Subtle mossy granite side ledges flanking the outer cascade rim without piercing water
    addCrag(-32.5, -70.6, 1.9, 1.8, 1.8, 0, [0.1, 0.35, -0.14], 7.4, WATER_LEVEL + 3.4);
    addCrag(-23.5, -70.4, 1.9, 1.7, 1.8, 0, [-0.1, -0.4, 0.12], 8.8, WATER_LEVEL + 3.2);

    // Upper mountain canyon riverbank crags sunk cleanly into valley sides
    [-82, -96, -114, -135, -162, -192].forEach((zPos, idx) => {
      const cx = getUpperRiverCenterX(zPos);
      addCrag(cx - 5.2, zPos, 2.2 + (idx % 2) * 0.5, 1.7, 2.1, -0.6, [0.1, idx * 0.9, 0.15], 11 + idx);
      addCrag(cx + 5.2, zPos, 2.1 + ((idx + 1) % 2) * 0.5, 1.6, 2.0, -0.6, [-0.1, idx * 0.7, -0.1], 21 + idx);
    });

    // Natural low-profile plunge pool shoreline boulders & wet mossy river stones
    const shoreAngles = [0.22, 0.65, 1.08, 1.55, 2.05, 2.48, 2.92, 3.38, 3.85, 4.35, 4.85, 5.45, 5.9];
    shoreAngles.forEach((angle, i) => {
      const rx = 8.4 + (i % 3) * 1.1;
      const rz = 6.2 + (i % 2) * 0.9;
      const bx = WATERFALL_POS.x + Math.cos(angle) * rx;
      const bz = -61.5 + Math.sin(angle) * rz;
      const by = getTerrainHeight(bx, bz);
      if (by > WATER_LEVEL - 0.55 && by < WATER_LEVEL + 1.8) {
        const s = 0.55 + (i % 3) * 0.24;
        addCrag(bx, bz, s * 1.3, s * 0.62, s * 1.05, -s * 0.22, [Math.sin(i) * 0.15, i * 1.1, Math.cos(i) * 0.15], 35 + i);
      }
    });

    return { cragInstances: items };
  }, []);

  useFrame((_state, delta) => {
    waterfallUniforms.uTime.value += delta;
    poolUniforms.uTime.value += delta;
    mistUniforms.uTime.value += delta;

    // Synchronize waterfall lighting, pool foam, mist & canyon bounce light with TimeOfDay
    if (timeOfDay === 'dawn') {
      waterfallUniforms.uSunDirection.value.set(0.8, 0.25, -0.6).normalize();
      waterfallUniforms.uSunColor.value.set('#ff9d76');
      waterfallUniforms.uSkyColor.value.set('#637996');
      waterfallUniforms.uWaterColor.value.set('#2c7d74');
      waterfallUniforms.uDeepColor.value.set('#0c2824');
      waterfallUniforms.uFoamColor.value.set('#f7ece6');
      poolUniforms.uSunColor.value.set('#ff9d76');
      poolUniforms.uFoamColor.value.set('#f5eae4');
      mistUniforms.uMistColor.value.set('#dfcfd4');
      if (gorgeLightRef.current) {
        gorgeLightRef.current.color.set('#b8c6db');
        gorgeLightRef.current.intensity = 1.6;
      }
    } else if (timeOfDay === 'golden_hour') {
      waterfallUniforms.uSunDirection.value.set(-0.75, 0.35, -0.45).normalize();
      waterfallUniforms.uSunColor.value.set('#ffaa44');
      waterfallUniforms.uSkyColor.value.set('#b37a85');
      waterfallUniforms.uWaterColor.value.set('#378f82');
      waterfallUniforms.uDeepColor.value.set('#0e352b');
      waterfallUniforms.uFoamColor.value.set('#fff5e6');
      poolUniforms.uSunColor.value.set('#ffaa44');
      poolUniforms.uFoamColor.value.set('#fcf2e3');
      mistUniforms.uMistColor.value.set('#f5dfd0');
      if (gorgeLightRef.current) {
        gorgeLightRef.current.color.set('#ffd2a6');
        gorgeLightRef.current.intensity = 2.2;
      }
    } else if (timeOfDay === 'sunset') {
      waterfallUniforms.uSunDirection.value.set(-0.85, 0.15, -0.3).normalize();
      waterfallUniforms.uSunColor.value.set('#ff5c3b');
      waterfallUniforms.uSkyColor.value.set('#8a627a');
      waterfallUniforms.uWaterColor.value.set('#296662');
      waterfallUniforms.uDeepColor.value.set('#0b1e1b');
      waterfallUniforms.uFoamColor.value.set('#f5dcd6');
      poolUniforms.uSunColor.value.set('#ff5c3b');
      poolUniforms.uFoamColor.value.set('#f2d7d0');
      mistUniforms.uMistColor.value.set('#d8b6c2');
      if (gorgeLightRef.current) {
        gorgeLightRef.current.color.set('#d99aa8');
        gorgeLightRef.current.intensity = 1.5;
      }
    } else if (timeOfDay === 'night') {
      waterfallUniforms.uSunDirection.value.set(0.4, 0.8, 0.5).normalize();
      waterfallUniforms.uSunColor.value.set('#8eaedb');
      waterfallUniforms.uSkyColor.value.set('#101828');
      waterfallUniforms.uWaterColor.value.set('#153f42');
      waterfallUniforms.uDeepColor.value.set('#051215');
      waterfallUniforms.uFoamColor.value.set('#bfd3eb');
      poolUniforms.uSunColor.value.set('#8eaedb');
      poolUniforms.uFoamColor.value.set('#b8cde8');
      mistUniforms.uMistColor.value.set('#7a94b8');
      if (gorgeLightRef.current) {
        gorgeLightRef.current.color.set('#6887b8');
        gorgeLightRef.current.intensity = 0.7;
      }
    } else {
      // morning / noon
      waterfallUniforms.uSunDirection.value.set(0.45, 0.82, 0.35).normalize();
      waterfallUniforms.uSunColor.value.set('#fff5df');
      waterfallUniforms.uSkyColor.value.set('#8ec5fc');
      waterfallUniforms.uWaterColor.value.set('#38a397');
      waterfallUniforms.uDeepColor.value.set('#0d3832');
      waterfallUniforms.uFoamColor.value.set('#f4fafc');
      poolUniforms.uSunColor.value.set('#fff5df');
      poolUniforms.uFoamColor.value.set('#f2f9fc');
      mistUniforms.uMistColor.value.set('#eef6fa');
      if (gorgeLightRef.current) {
        gorgeLightRef.current.color.set('#cde4f7');
        gorgeLightRef.current.intensity = 2.4;
      }
    }

    // Animate delicate droplet spray rising near the base
    if (mistPointsRef.current) {
      const pos = mistPointsRef.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < mistCount; i++) {
        const idx = i * 3;
        pos[idx] += mistVelocities[idx];
        pos[idx + 1] += mistVelocities[idx + 1];
        pos[idx + 2] += mistVelocities[idx + 2];

        if (pos[idx + 1] > WATER_LEVEL + 4.8) {
          pos[idx + 1] = WATER_LEVEL + 0.1;
          pos[idx] = WATERFALL_POS.x + (Math.random() - 0.5) * 8.0;
          pos[idx + 2] = -65.4 + Math.random() * 4.2;
        }
      }
      mistPointsRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Subtle sky-bounce & pool-reflection illumination lighting up the cliff granite */}
      <pointLight
        ref={gorgeLightRef}
        position={[WATERFALL_POS.x, 7.5, -56.0]}
        intensity={2.2}
        distance={36}
        decay={1.4}
        color="#ffd2a6"
      />

      {/* ================================================================= */}
      {/* 1. UNIFIED ALPINE GLACIAL STREAM & CASCADING WATERFALL CURTAIN    */}
      {/* ================================================================= */}
      <mesh ref={streamMeshRef} geometry={unifiedWaterGeo} renderOrder={2}>
        <shaderMaterial
          vertexShader={`
            attribute float aCascade;
            attribute float aPlunge;
            varying vec2 vUv;
            varying vec3 vWorldPos;
            varying vec3 vNormal;
            varying float vCascade;
            varying float vPlunge;

            void main() {
              vUv = uv;
              vCascade = aCascade;
              vPlunge = aPlunge;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vNormal = normalize(normalMatrix * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `}
          fragmentShader={`
            uniform float uTime;
            uniform float uWaterLevel;
            uniform vec3 uSunDirection;
            uniform vec3 uSunColor;
            uniform vec3 uSkyColor;
            uniform vec3 uWaterColor;
            uniform vec3 uGlacialColor;
            uniform vec3 uDeepColor;
            uniform vec3 uFoamColor;

            varying vec2 vUv;
            varying vec3 vWorldPos;
            varying vec3 vNormal;
            varying float vCascade;
            varying float vPlunge;

            float hash(vec2 p) {
              return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
            }

            float noise(vec2 p) {
              vec2 i = floor(p);
              vec2 f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
                f.y
              );
            }

            void main() {
              vec3 viewDir = normalize(cameraPosition - vWorldPos);
              vec3 norm = normalize(vNormal);

              // Flowing coordinate moves strictly downhill along cumulative arc-length (vUv.y)
              float speed = mix(0.62, 1.42, vCascade);
              float flowPos = vUv.y - uTime * speed;

              // Subtle lateral weave so streams flow organically like silk ribbons
              float warp = (noise(vec2(vUv.x * 6.0, flowPos * 0.55)) - 0.5) * 0.14;
              float ux = vUv.x + warp;

              // Organic feathered outer margins (zero straight rectangular corners or sides)
              float centerDist = abs(vUv.x - 0.5) * 2.0;
              float edgeStrands = noise(vec2(vUv.x * 18.0, flowPos * 1.4)) * 0.55
                                + noise(vec2(vUv.x * 36.0, flowPos * 2.2)) * 0.45;
              float edgeFeather = 1.0 - smoothstep(0.56 - vCascade * 0.14, 1.0, centerDist + (edgeStrands - 0.45) * (0.18 + vCascade * 0.28));
              if (edgeFeather < 0.02) discard;

              // Silky vertically stretched fluid strands
              float streamCoarse = noise(vec2(ux * 11.0, flowPos * 0.85));
              float streamMid    = noise(vec2(ux * 24.0 + streamCoarse * 0.6, flowPos * 1.45));
              float streamFine   = noise(vec2(ux * 48.0 - streamMid * 0.4, flowPos * 2.35));
              float droplets     = noise(vec2(ux * 72.0, flowPos * 3.8));

              float threadPattern = streamCoarse * 0.42 + streamMid * 0.36 + streamFine * 0.22;

              float riverFoam = smoothstep(0.54, 0.84, threadPattern) * (1.0 - vCascade);
              float fallThreads = smoothstep(0.42, 0.78, threadPattern) * vCascade;
              float fineMistThreads = smoothstep(0.58, 0.88, streamFine * 0.65 + droplets * 0.35) * vCascade;

              // Aerated boil right as water breaks over the cliff lip
              float lipBoil = smoothstep(0.02, 0.22, vCascade) * (1.0 - smoothstep(0.28, 0.72, vCascade));
              float lipFoam = lipBoil * (0.35 + streamMid * 0.55);

              // Dense white-water spray entering the plunge pool
              float plungeSpray = vPlunge * (0.60 + droplets * 0.40);

              float foam = clamp(
                riverFoam * 0.78 + fallThreads * 0.85 + fineMistThreads * 0.48 + lipFoam * 0.55 + plungeSpray * 0.85,
                0.0,
                1.0
              );

              // Translucent water depth body + Fresnel sky reflection
              float alpineHeight = smoothstep(20.0, 115.0, vWorldPos.y);
              vec3 shallowTone = mix(uWaterColor, uGlacialColor, alpineHeight * 0.68);
              vec3 bodyWater = mix(uDeepColor, shallowTone, 0.45 + streamCoarse * 0.4);

              float fresnel = pow(1.0 - max(dot(viewDir, norm), 0.0), 3.0);
              bodyWater = mix(bodyWater, uSkyColor, fresnel * 0.38);

              vec3 finalCol = mix(bodyWater, uFoamColor, foam);

              // Sunlight specular sparkle along water curvature & droplet highlights
              vec3 halfVec = normalize(uSunDirection + viewDir);
              float spec = pow(max(dot(norm, halfVec), 0.0), 75.0) * (0.55 + droplets * 0.9);
              finalCol += uSunColor * spec * 1.45;

              // Dissolve cleanly right at the pool waterline so there is no underwater edge visible
              float waterMergeMask = mix(
                1.0,
                smoothstep(uWaterLevel - 0.08, uWaterLevel + 0.75, vWorldPos.y),
                vPlunge
              );
              float baseAlpha = mix(0.62, 0.94, foam);
              float alpha = baseAlpha * edgeFeather * waterMergeMask;

              gl_FragColor = vec4(finalCol, alpha);
            }
          `}
          uniforms={waterfallUniforms}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* ================================================================= */}
      {/* 2. PLUNGE POOL BOILING IMPACT FOAM (Cartesian FBM, Zero Seam)     */}
      {/* ================================================================= */}
      <mesh
        ref={poolRipplesRef}
        position={[WATERFALL_POS.x, WATER_LEVEL + 0.03, -64.0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={1}
      >
        <circleGeometry args={[10.5, 64]} />
        <shaderMaterial
          vertexShader={`
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            uniform float uTime;
            uniform vec3 uWaterColor;
            uniform vec3 uFoamColor;
            uniform vec3 uSunColor;
            varying vec2 vUv;

            float hash(vec2 p) {
              return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
            }
            float noise(vec2 p) {
              vec2 i = floor(p);
              vec2 f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
                f.y
              );
            }
            float fbm(vec2 p) {
              float v = 0.0;
              float a = 0.5;
              for (int i = 0; i < 4; i++) {
                v += a * noise(p);
                p *= 2.08;
                a *= 0.5;
              }
              return v;
            }

            void main() {
              vec2 p = (vUv - vec2(0.5)) * 2.0;
              // Elliptical pool impact footprint elongated horizontally along waterfall width
              vec2 e = vec2(p.x * 0.88, p.y * 1.18);
              float r = length(e);
              if (r > 0.98) discard;

              // Bounded two-phase flow-map advection (endlessly churns outward without radial spoke stretching)
              vec2 dir = e / max(r, 0.001);
              float push = smoothstep(0.0, 0.22, r);
              float ph0 = fract(uTime * 0.38);
              float ph1 = fract(uTime * 0.38 + 0.5);
              float blend = abs(ph0 - 0.5) * 2.0;

              vec2 uvA = e * 5.8 - dir * (ph0 * 0.55 * push);
              vec2 uvB = e * 5.8 - dir * (ph1 * 0.55 * push) + vec2(3.7, 5.1);

              float f1 = mix(fbm(uvA), fbm(uvB), blend);
              float f2 = mix(fbm(uvA * 1.9 + 2.3), fbm(uvB * 1.9 + 2.3), blend);

              // Soft expanding concentric ripple rings modulated organically by noise
              float wave = sin(r * 18.0 - uTime * 3.4 + f1 * 2.6) * 0.5 + 0.5;

              // Dense aerated white foam under cascade impact fading into soft frothy lace
              float coreBoil = (1.0 - smoothstep(0.08, 0.42, r)) * (0.62 + f2 * 0.42);
              float frothyLace = smoothstep(0.46, 0.76, f1 * 0.58 + f2 * 0.32 + wave * 0.22)
                               * (1.0 - smoothstep(0.28, 0.92, r));

              float foam = clamp(coreBoil + frothyLace * 0.72, 0.0, 1.0);
              float outerFade = 1.0 - smoothstep(0.52, 0.96, r);

              vec3 col = mix(uWaterColor, uFoamColor, foam);
              col += uSunColor * (foam * 0.08);
              gl_FragColor = vec4(col, foam * outerFade * 0.88);
            }
          `}
          uniforms={poolUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* ================================================================= */}
      {/* 3. VOLUMETRIC BILLOWING VAPOR MIST CLOUD & FINE SPRAY             */}
      {/* ================================================================= */}
      <mesh
        position={[WATERFALL_POS.x, WATER_LEVEL + 2.1, -63.8]}
        renderOrder={3}
      >
        <planeGeometry args={[12.5, 4.6]} />
        <shaderMaterial
          vertexShader={`
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            uniform float uTime;
            uniform vec3 uMistColor;
            varying vec2 vUv;

            float hash(vec2 p) {
              return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
            }
            float noise(vec2 p) {
              vec2 i = floor(p);
              vec2 f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
                f.y
              );
            }
            float fbm(vec2 p) {
              float v = 0.0;
              float a = 0.5;
              for (int i = 0; i < 4; i++) {
                v += a * noise(p);
                p *= 2.1;
                a *= 0.5;
              }
              return v;
            }

            void main() {
              vec2 centered = (vUv - vec2(0.5, 0.35)) * vec2(2.0, 2.2);
              float oval = 1.0 - smoothstep(0.2, 0.98, length(centered));
              float vapor = fbm(vec2(vUv.x * 4.2 + uTime * 0.08, vUv.y * 3.0 - uTime * 0.28));
              float alpha = smoothstep(0.28, 0.78, vapor) * oval * 0.34;
              gl_FragColor = vec4(uMistColor, alpha);
            }
          `}
          uniforms={mistUniforms}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      <points ref={mistPointsRef} renderOrder={4}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[mistPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.55}
          map={glowTexture}
          color="#eaf3f8"
          transparent
          opacity={0.18}
          depthWrite={false}
          blending={THREE.NormalBlending}
        />
      </points>

      {/* ================================================================= */}
      {/* 4. STRATIFIED GRANITE GORGE BUTTRESSES, SHELVES & POOL BOULDERS   */}
      {/* ================================================================= */}
      {cragInstances.map((item, idx) => (
        <mesh
          key={idx}
          geometry={item.geo}
          position={item.placement.pos}
          rotation={item.placement.rot}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            vertexColors
            roughness={0.84}
            metalness={0.04}
          />
        </mesh>
      ))}
    </group>
  );
};
