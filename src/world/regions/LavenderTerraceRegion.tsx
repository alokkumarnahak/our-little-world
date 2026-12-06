import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight } from '../../utils/terrainMath';
import { createCypressFoliageTexture, createLavenderSprayTexture } from '../../utils/natureTextures';
import { useSanctuaryStore } from '../../store/sanctuaryStore';
import { RestingSpot } from '../../types';
import { REGION_CENTERS } from './regionRegistry';

const [LAV_CX, LAV_CZ] = REGION_CENTERS.lavender;
const PERGOLA_POS = { x: LAV_CX, z: LAV_CZ };

export const LAVENDER_TERRACE_SPOT: RestingSpot = {
  id: 'lavender_terrace_pergola',
  name: 'Sunset Lavender Terrace Pergola',
  position: [LAV_CX - 2.8, getTerrainHeight(LAV_CX - 2.8, LAV_CZ) + 0.65, LAV_CZ],
  lookAt: [LAV_CX - 40, getTerrainHeight(LAV_CX - 40, LAV_CZ) + 1.4, LAV_CZ],
  description: 'A sunlit stone-and-cedar pergola atop the eastern lavender terraces looking west over the lake toward the sunset peaks.',
};

/**
 * Generates an airy, volumetric botanical lavender bush using 6 intersecting
 * tilted spray cards with sky-oriented normals so flowers look soft and natural from every angle.
 */
export function createLavenderBushGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  const planes: Array<{ rotY: number; tiltX: number; width: number; height: number; offsetY: number }> = [
    { rotY: 0, tiltX: 0.08, width: 0.78, height: 0.68, offsetY: 0.30 },
    { rotY: Math.PI / 3, tiltX: -0.08, width: 0.76, height: 0.68, offsetY: 0.30 },
    { rotY: (2 * Math.PI) / 3, tiltX: 0.1, width: 0.78, height: 0.66, offsetY: 0.30 },
    { rotY: Math.PI / 6, tiltX: 0.32, width: 0.72, height: 0.62, offsetY: 0.27 },
    { rotY: Math.PI / 2, tiltX: -0.30, width: 0.72, height: 0.62, offsetY: 0.27 },
    { rotY: (5 * Math.PI) / 6, tiltX: 0.28, width: 0.72, height: 0.62, offsetY: 0.27 },
  ];

  let vOffset = 0;
  for (const pl of planes) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pl.tiltX, pl.rotY, 0));
    const hw = pl.width * 0.5;
    const hh = pl.height * 0.5;

    const corners = [
      new THREE.Vector3(-hw, -hh, 0),
      new THREE.Vector3(hw, -hh, 0),
      new THREE.Vector3(hw, hh, 0),
      new THREE.Vector3(-hw, hh, 0),
    ];

    corners.forEach((v, cIdx) => {
      v.applyQuaternion(q);
      v.y += pl.offsetY;
      pos.push(v.x, v.y, v.z);
      // Soft upward sky-lit normal so bushes integrate smoothly with the sunlit lawn
      const nx = v.x * 0.45;
      const ny = cIdx >= 2 ? 0.92 : 0.72;
      const nz = v.z * 0.45;
      const nLen = Math.hypot(nx, ny, nz);
      norm.push(nx / nLen, ny / nLen, nz / nLen);
    });

    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(vOffset, vOffset + 1, vOffset + 2, vOffset, vOffset + 2, vOffset + 3);
    vOffset += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  return geo;
}

/**
 * Generates a slender tapering Mediterranean Cypress tree using layered
 * alpha-tested feathery foliage cards around a tall central trunk.
 */
function createCypressGeometry(): { trunkGeo: THREE.BufferGeometry; foliageGeo: THREE.BufferGeometry } {
  const trunk = new THREE.CylinderGeometry(0.10, 0.24, 5.2, 7);
  trunk.translate(0, 2.6, 0);

  const sPos: number[] = [];
  const sNorm: number[] = [];
  const sUv: number[] = [];
  const sIdx: number[] = [];

  let offset = 0;
  const layers = 8;
  for (let l = 0; l < layers; l++) {
    const t = l / (layers - 1);
    const y = 1.6 + t * 5.2;
    const radius = (1.0 - t * 0.72) * 0.92;
    const cardW = radius * 2.1;
    const cardH = 1.65;

    for (let c = 0; c < 3; c++) {
      const ang = (c / 3) * Math.PI + l * 0.55;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, ang, 0));
      const nVec = new THREE.Vector3(Math.cos(ang), 0.35, Math.sin(ang)).normalize();

      const corners = [
        new THREE.Vector3(-cardW * 0.5, -cardH * 0.5, 0),
        new THREE.Vector3(cardW * 0.5, -cardH * 0.5, 0),
        new THREE.Vector3(cardW * 0.5, cardH * 0.5, 0),
        new THREE.Vector3(-cardW * 0.5, cardH * 0.5, 0),
      ];
      corners.forEach((v) => {
        v.applyQuaternion(q).add(new THREE.Vector3(0, y, 0));
        sPos.push(v.x, v.y, v.z);
        sNorm.push(nVec.x, nVec.y, nVec.z);
      });
      sUv.push(0, 0, 1, 0, 1, 1, 0, 1);
      sIdx.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3);
      offset += 4;
    }
  }

  const foliage = new THREE.BufferGeometry();
  foliage.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  foliage.setAttribute('normal', new THREE.Float32BufferAttribute(sNorm, 3));
  foliage.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
  foliage.setIndex(sIdx);

  return { trunkGeo: trunk, foliageGeo: foliage };
}

/**
 * Region 3 Expansion: East Sunlit Lavender & Sunset Terraces (`center: [128, -16]`)
 * - Sweeping contoured rows of Provençal mountain lavender & golden wildflowers
 * - Slender Tuscan-alpine cypresses framing the terrace ridges
 * - Dry-stone retaining walls & limestone garden path from lakeside up to Pergola
 * - Limestone & cedar Sunset Pergola with warm hanging twilight lanterns
 */
export const LavenderTerraceRegion: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const setActiveRestingSpot = useSanctuaryStore((state) => state.setActiveRestingSpot);

  const lavenderRef = useRef<THREE.InstancedMesh>(null);
  const goldRef = useRef<THREE.InstancedMesh>(null);
  const cypressTrunkRef = useRef<THREE.InstancedMesh>(null);
  const cypressFoliageRef = useRef<THREE.InstancedMesh>(null);
  const terraceWallRef = useRef<THREE.InstancedMesh>(null);

  const cypressTex = useMemo(() => createCypressFoliageTexture(), []);
  const lavenderTex = useMemo(() => createLavenderSprayTexture(), []);
  const lavenderGeo = useMemo(() => createLavenderBushGeometry(), []);
  const { trunkGeo: cypressTrunkGeo, foliageGeo: cypressFoliageGeo } = useMemo(
    () => createCypressGeometry(),
    []
  );

  // Subtle wind sway uniform on alpha-tested botanical lavender material
  const lavenderTimeUniform = useMemo(() => ({ value: 0 }), []);
  const lavenderMat = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: lavenderTex,
      alphaTest: 0.35,
      roughness: 0.78,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = lavenderTimeUniform;
      shader.vertexShader = `
        uniform float uTime;
        ${shader.vertexShader}
      `.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          vec4 ip = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float sway = sin(ip.x * 0.24 + ip.z * 0.22 + uTime * 1.45) * 0.055;
          transformed.x += smoothstep(0.08, 0.55, position.y) * sway;
          transformed.z += smoothstep(0.08, 0.55, position.y) * sway * 0.45;
        #endif
        `
      );
    };
    return mat;
  }, [lavenderTex, lavenderTimeUniform]);

  // 1. Contoured Lavender Rows, Golden Meadow Accents, Cypresses & Terrace Walls
  const { lavenderData, goldMats, cypressMats, wallMats, trailStones } = useMemo(() => {
    const dummy = new THREE.Object3D();
    const lavList: { matrix: THREE.Matrix4; color: THREE.Color }[] = [];
    const gList: THREE.Matrix4[] = [];
    const cList: THREE.Matrix4[] = [];
    const wList: THREE.Matrix4[] = [];
    const stones: { pos: [number, number, number]; rot: number; scale: [number, number, number] }[] = [];

    const lavShades = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#f4eeff'),
      new THREE.Color('#eae0fa'),
      new THREE.Color('#f7f2fc'),
    ];

    let seed = 515;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    const isNearPathOrPergola = (x: number, z: number) => {
      if (Math.hypot(x - LAV_CX, z - LAV_CZ) < 6.0) return true;
      const ex = LAV_CX - 60;
      const ez = LAV_CZ - -16;
      const eLenSq = ex * ex + ez * ez;
      const t = Math.max(0, Math.min(1, ((x - 60) * ex + (z - -16) * ez) / eLenSq));
      const pathZ = -16 + t * ez + Math.sin(t * Math.PI) * 7.0;
      return Math.abs(z - pathZ) < 3.0;
    };

    // Contoured sweeping full lavender hedge rows climbing the expanded eastern hillside
    const numRows = 28;
    for (let r = 0; r < numRows; r++) {
      const rowX = LAV_CX - 64 + r * 3.6;
      for (let s = 0; s < 175; s++) {
        const z = LAV_CZ - 58 + (s / 175) * 116 + (rnd() - 0.5) * 0.35;
        const arcOffset = Math.sin((z - LAV_CZ) * 0.045) * 5.5;
        const x = rowX + arcOffset + (rnd() - 0.5) * 0.85;

        if (Math.hypot(x - LAV_CX, z - LAV_CZ) > 74) continue;
        if (isNearPathOrPergola(x, z)) continue;

        const y = getTerrainHeight(x, z);
        if (y < 2.2) continue;

        dummy.position.set(x, y - 0.03, z);
        dummy.rotation.y = rnd() * Math.PI * 2;
        const sc = 0.92 + rnd() * 0.42;
        dummy.scale.set(sc, sc * (0.88 + rnd() * 0.25), sc);
        dummy.updateMatrix();
        lavList.push({
          matrix: dummy.matrix.clone(),
          color: lavShades[Math.floor(rnd() * lavShades.length)],
        });
      }
    }

    // Golden calendula / chamomile accents scattered beside lavender row margins
    for (let g = 0; g < 380; g++) {
      const angle = rnd() * Math.PI * 2;
      const dist = 6 + rnd() * 68;
      const x = LAV_CX - 4 + Math.cos(angle) * dist;
      const z = LAV_CZ + Math.sin(angle) * dist;
      if (isNearPathOrPergola(x, z)) continue;
      const y = getTerrainHeight(x, z);
      if (y > 2.4) {
        dummy.position.set(x, y + 0.14, z);
        dummy.rotation.y = rnd() * Math.PI * 2;
        const sc = 0.65 + rnd() * 0.45;
        dummy.scale.set(sc, sc * 0.6, sc);
        dummy.updateMatrix();
        gList.push(dummy.matrix.clone());
      }
    }

    // Slender Mediterranean Cypresses flanking terraces & Sunset Pergola
    const cypressSpots: [number, number, number][] = [
      [LAV_CX - 46, LAV_CZ - 16, 1.05], [LAV_CX - 44, LAV_CZ + 18, 1.1],
      [LAV_CX - 34, LAV_CZ - 28, 0.95], [LAV_CX - 32, LAV_CZ + 28, 1.0],
      [LAV_CX - 18, LAV_CZ - 24, 1.15], [LAV_CX - 16, LAV_CZ + 24, 1.08],
      [LAV_CX - 4, LAV_CZ - 32, 1.2], [LAV_CX - 2, LAV_CZ + 32, 1.12],
      [LAV_CX + 10, LAV_CZ - 12, 1.18], [LAV_CX + 11, LAV_CZ + 12, 1.15],
      [LAV_CX + 18, LAV_CZ - 22, 1.05], [LAV_CX + 20, LAV_CZ + 20, 1.0],
      [LAV_CX + 24, LAV_CZ - 2, 1.22], [LAV_CX - 10, LAV_CZ - 8, 0.95],
      [LAV_CX - 12, LAV_CZ + 8, 0.98],
    ];
    cypressSpots.forEach(([cx, cz, cs]) => {
      const cy = getTerrainHeight(cx, cz);
      dummy.position.set(cx, cy - 0.1, cz);
      dummy.rotation.y = rnd() * Math.PI * 2;
      dummy.scale.set(cs, cs, cs);
      dummy.updateMatrix();
      cList.push(dummy.matrix.clone());
    });

    // 3 Rustic Dry-Stone Terrace Retaining Walls built from natural staggered fieldstones
    [LAV_CX - 45, LAV_CX - 27, LAV_CX - 9].forEach((wallBaseX) => {
      for (let i = -30; i <= 30; i++) {
        const z = LAV_CZ + i * 1.45;
        const x = wallBaseX + Math.sin((z - LAV_CZ) * 0.045) * 4.5 + (rnd() - 0.5) * 0.18;
        if (isNearPathOrPergola(x, z)) continue;
        if (Math.hypot(x - LAV_CX, z - LAV_CZ) > 72) continue;

        const y = getTerrainHeight(x, z);
        dummy.position.set(x, y + 0.12, z);
        dummy.rotation.set(
          (rnd() - 0.5) * 0.15,
          Math.cos((z - LAV_CZ) * 0.045) * 0.25 + (rnd() - 0.5) * 0.3,
          (rnd() - 0.5) * 0.12
        );
        dummy.scale.set(0.55 + rnd() * 0.2, 0.35 + rnd() * 0.18, 0.85 + rnd() * 0.45);
        dummy.updateMatrix();
        wList.push(dummy.matrix.clone());
      }
    });

    // Winding Limestone Stepping Trail from Lakeside Meadow (60, -16) to Sunset Pergola
    const steps = 68;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const x = 60 + (LAV_CX - 60) * t;
      const z = -16 + (LAV_CZ - -16) * t + Math.sin(t * Math.PI) * 7.0 + Math.sin(i * 2.1) * 0.25;
      const y = getTerrainHeight(x, z);
      stones.push({
        pos: [x, y + 0.04, z],
        rot: i * 0.65,
        scale: [0.72 + (i % 2) * 0.15, 0.12, 0.62 + (i % 3) * 0.1],
      });
    }

    return {
      lavenderData: lavList,
      goldMats: gList,
      cypressMats: cList,
      wallMats: wList,
      trailStones: stones,
    };
  }, []);

  useEffect(() => {
    if (lavenderRef.current) {
      lavenderData.forEach((d, i) => {
        lavenderRef.current!.setMatrixAt(i, d.matrix);
        lavenderRef.current!.setColorAt(i, d.color);
      });
      lavenderRef.current.instanceMatrix.needsUpdate = true;
      if (lavenderRef.current.instanceColor) lavenderRef.current.instanceColor.needsUpdate = true;
    }
    if (goldRef.current) {
      goldMats.forEach((m, i) => goldRef.current!.setMatrixAt(i, m));
      goldRef.current.instanceMatrix.needsUpdate = true;
    }
    if (cypressTrunkRef.current && cypressFoliageRef.current) {
      cypressMats.forEach((m, i) => {
        cypressTrunkRef.current!.setMatrixAt(i, m);
        cypressFoliageRef.current!.setMatrixAt(i, m);
      });
      cypressTrunkRef.current.instanceMatrix.needsUpdate = true;
      cypressFoliageRef.current.instanceMatrix.needsUpdate = true;
    }
    if (terraceWallRef.current) {
      wallMats.forEach((m, i) => terraceWallRef.current!.setMatrixAt(i, m));
      terraceWallRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [lavenderData, goldMats, cypressMats, wallMats]);

  useFrame((_state, delta) => {
    lavenderTimeUniform.value += delta;
  });

  const pergolaGroundY = useMemo(() => getTerrainHeight(PERGOLA_POS.x, PERGOLA_POS.z), []);

  return (
    <group>
      {/* 1. CONTOURED MOUNTAIN LAVENDER TERRACE ROWS */}
      {lavenderData.length > 0 && (
        <instancedMesh
          ref={lavenderRef}
          args={[lavenderGeo, lavenderMat, lavenderData.length]}
          castShadow
          receiveShadow
        />
      )}

      {/* 2. GOLDEN CHAMOMILE ACCENT BLOOMS */}
      {goldMats.length > 0 && (
        <instancedMesh ref={goldRef} args={[undefined, undefined, goldMats.length]}>
          <dodecahedronGeometry args={[0.12, 0]} />
          <meshStandardMaterial color="#f2cf66" roughness={0.65} />
        </instancedMesh>
      )}

      {/* 3. SLENDER MEDITERRANEAN CYPRESSES */}
      {cypressMats.length > 0 && (
        <>
          <instancedMesh
            ref={cypressTrunkRef}
            args={[cypressTrunkGeo, undefined, cypressMats.length]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial color="#3c2d23" roughness={0.92} />
          </instancedMesh>
          <instancedMesh
            ref={cypressFoliageRef}
            args={[cypressFoliageGeo, undefined, cypressMats.length]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial
              map={cypressTex}
              alphaTest={0.35}
              roughness={0.82}
              side={THREE.DoubleSide}
            />
          </instancedMesh>
        </>
      )}

      {/* 4. RUSTIC DRY-STONE TERRACE FIELDSTONE WALLS */}
      {wallMats.length > 0 && (
        <instancedMesh
          ref={terraceWallRef}
          args={[undefined, undefined, wallMats.length]}
          castShadow
          receiveShadow
        >
          <dodecahedronGeometry args={[0.75, 1]} />
          <meshStandardMaterial color="#877e70" roughness={0.93} />
        </instancedMesh>
      )}

      {/* 5. WINDING LIMESTONE STEPPING PATH */}
      {trailStones.map((st, idx) => (
        <mesh
          key={idx}
          position={st.pos}
          rotation={[0, st.rot, 0]}
          scale={st.scale}
          receiveShadow
        >
          <cylinderGeometry args={[0.5, 0.55, 0.14, 6]} />
          <meshStandardMaterial color="#878073" roughness={0.92} />
        </mesh>
      ))}

      {/* 6. SUNSET STONE & CEDAR PERGOLA OVERLOOK (132, -16) */}
      {/* Rotated -Math.PI/2 so seated bench (+Z local) faces West (-X) straight toward Sunset & Lake */}
      <group
        position={[PERGOLA_POS.x, pergolaGroundY, PERGOLA_POS.z]}
        rotation={[0, -Math.PI / 2, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setActiveRestingSpot(LAVENDER_TERRACE_SPOT);
        }}
      >
        {/* Warm limestone semicircular patio floor */}
        <mesh position={[0, 0.04, 0]} receiveShadow>
          <cylinderGeometry args={[2.8, 3.0, 0.09, 14]} />
          <meshStandardMaterial color="#8c8476" roughness={0.9} />
        </mesh>

        {/* Four Carved Limestone Pillars supporting Cedar Beams */}
        {[
          [-1.65, 1.38, -1.05],
          [1.65, 1.38, -1.05],
          [-1.65, 1.38, 1.05],
          [1.65, 1.38, 1.05],
        ].map(([px, py, pz], idx) => (
          <mesh key={idx} position={[px, py, pz]} castShadow receiveShadow>
            <boxGeometry args={[0.24, 2.75, 0.24]} />
            <meshStandardMaterial color="#968e80" roughness={0.88} />
          </mesh>
        ))}

        {/* Cedar Pergola Main Crossbeams & Trellis Rafters */}
        {[-1.05, 1.05].map((zBeam, idx) => (
          <mesh key={idx} position={[0, 2.78, zBeam]} castShadow>
            <boxGeometry args={[3.9, 0.15, 0.18]} />
            <meshStandardMaterial color="#593b29" roughness={0.86} />
          </mesh>
        ))}
        {[-1.4, -0.7, 0, 0.7, 1.4].map((xRafter, idx) => (
          <mesh key={idx} position={[xRafter, 2.92, 0]} castShadow>
            <boxGeometry args={[0.11, 0.11, 2.6]} />
            <meshStandardMaterial color="#664531" roughness={0.86} />
          </mesh>
        ))}

        {/* Warm Hanging Brass & Glass Lanterns under front pergola eaves */}
        {[-1.35, 1.35].map((xLantern, idx) => (
          <group key={idx} position={[xLantern, 2.34, 1.05]}>
            <mesh position={[0, 0.2, 0]}>
              <cylinderGeometry args={[0.015, 0.015, 0.4, 4]} />
              <meshStandardMaterial color="#2b1e16" />
            </mesh>
            <mesh position={[0, 0, 0]}>
              <cylinderGeometry args={[0.14, 0.11, 0.28, 6]} />
              <meshStandardMaterial
                color="#ffe6b5"
                emissive="#ffa940"
                emissiveIntensity={timeOfDay === 'night' ? 2.1 : 1.35}
                roughness={0.45}
              />
            </mesh>
          </group>
        ))}
        <pointLight position={[0, 2.2, 0.9]} color="#ffbd70" intensity={1.15} distance={11} decay={2} />

        {/* Cozy Cushion-Topped Terrace Bench */}
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.1, 0.09, 0.58]} />
          <meshStandardMaterial color="#664633" roughness={0.84} />
        </mesh>
        <mesh position={[0, 0.52, 0.02]} receiveShadow>
          <boxGeometry args={[1.9, 0.07, 0.46]} />
          <meshStandardMaterial color="#dcd3e8" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.86, -0.25]} rotation={[0.14, 0, 0]} castShadow>
          <boxGeometry args={[2.1, 0.46, 0.06]} />
          <meshStandardMaterial color="#664633" roughness={0.84} />
        </mesh>
        {[-0.88, 0.88].map((xLeg, idx) => (
          <group key={idx}>
            <mesh position={[xLeg, 0.22, 0.22]} castShadow>
              <boxGeometry args={[0.09, 0.44, 0.09]} />
              <meshStandardMaterial color="#422c1f" roughness={0.9} />
            </mesh>
            <mesh position={[xLeg, 0.42, -0.22]} castShadow>
              <boxGeometry args={[0.09, 0.84, 0.09]} />
              <meshStandardMaterial color="#422c1f" roughness={0.9} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};
