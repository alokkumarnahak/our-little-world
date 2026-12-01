import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight } from '../../utils/terrainMath';
import { createCypressFoliageTexture } from '../../utils/natureTextures';
import { useSanctuaryStore } from '../../store/sanctuaryStore';
import { RestingSpot } from '../../types';

const PERGOLA_POS = { x: 132, z: -16 };

export const LAVENDER_TERRACE_SPOT: RestingSpot = {
  id: 'lavender_terrace_pergola',
  name: 'Sunset Lavender Terrace Pergola',
  position: [129.2, getTerrainHeight(129.2, -16) + 0.65, -16],
  lookAt: [92, getTerrainHeight(92, -16) + 1.4, -16],
  description: 'A sunlit stone-and-cedar pergola atop the eastern lavender terraces looking west over the lake toward the sunset peaks.',
};

/**
 * Generates an organic multi-spike lavender bush geometry (bushy sage-silver base +
 * 7 slender upright flower spikes) with vertex colors for sunlit purple bloom tips.
 */
function createLavenderBushGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];

  const sageLeaf = new THREE.Color('#698c58');
  const spikeMid = new THREE.Color('#8065b5');
  const spikeTip = new THREE.Color('#ae95de');
  const tmpCol = new THREE.Color();

  const appendPart = (g: THREE.BufferGeometry, yTintMode: 'foliage' | 'flower') => {
    const start = pos.length / 3;
    const p = g.attributes.position;
    const n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      pos.push(p.getX(i), y, p.getZ(i));
      // Soft upward sky-lit normals so lower foliage never looks pitch black
      norm.push(n.getX(i) * 0.5, Math.max(0.45, n.getY(i)), n.getZ(i) * 0.5);
      if (yTintMode === 'foliage') {
        tmpCol.copy(sageLeaf);
      } else {
        const f = Math.min(1, Math.max(0, (y - 0.12) / 0.32));
        tmpCol.copy(spikeMid).lerp(spikeTip, f);
      }
      col.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }
    const gIdx = g.index;
    if (gIdx) {
      for (let i = 0; i < gIdx.count; i++) {
        idx.push(start + gIdx.getX(i));
      }
    }
  };

  // Soft fanning sage-green leaves instead of a dark opaque sphere mound
  for (let l = 0; l < 6; l++) {
    const ang = (l / 6) * Math.PI * 2;
    const leaf = new THREE.ConeGeometry(0.055, 0.22, 4);
    leaf.translate(0, 0.11, 0);
    leaf.rotateZ(Math.cos(ang) * 0.55);
    leaf.rotateX(Math.sin(ang) * 0.55);
    appendPart(leaf, 'foliage');
  }

  // 8 slender outward lavender flower spikes
  for (let s = 0; s < 8; s++) {
    const ang = (s / 8) * Math.PI * 2 + s * 0.3;
    const rad = s === 0 ? 0.0 : 0.09;
    const h = 0.26 + (s % 3) * 0.05;
    const spike = new THREE.ConeGeometry(0.026, h, 5);
    spike.translate(0, 0.14 + h * 0.5, 0);
    if (s > 0) {
      spike.rotateZ(Math.cos(ang) * 0.24);
      spike.rotateX(Math.sin(ang) * 0.24);
      spike.translate(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
    }
    appendPart(spike, 'flower');
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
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
  const lavenderGeo = useMemo(() => createLavenderBushGeometry(), []);
  const { trunkGeo: cypressTrunkGeo, foliageGeo: cypressFoliageGeo } = useMemo(
    () => createCypressGeometry(),
    []
  );

  // Subtle wind sway uniform on lavender shader material
  const lavenderTimeUniform = useMemo(() => ({ value: 0 }), []);
  const lavenderMat = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.75,
      metalness: 0.02,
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
          float sway = sin(ip.x * 0.25 + ip.z * 0.2 + uTime * 1.4) * 0.045;
          transformed.x += smoothstep(0.12, 0.45, position.y) * sway;
        #endif
        `
      );
    };
    return mat;
  }, [lavenderTimeUniform]);

  // 1. Contoured Lavender Rows, Golden Meadow Accents, Cypresses & Terrace Walls
  const { lavenderData, goldMats, cypressMats, wallMats, trailStones } = useMemo(() => {
    const dummy = new THREE.Object3D();
    const lavList: { matrix: THREE.Matrix4; color: THREE.Color }[] = [];
    const gList: THREE.Matrix4[] = [];
    const cList: THREE.Matrix4[] = [];
    const wList: THREE.Matrix4[] = [];
    const stones: { pos: [number, number, number]; rot: number; scale: [number, number, number] }[] = [];

    const lavShades = [
      new THREE.Color('#7f5cc9'),
      new THREE.Color('#9776de'),
      new THREE.Color('#6f4eb8'),
      new THREE.Color('#ad8ee8'),
    ];

    let seed = 515;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    const isNearPathOrPergola = (x: number, z: number) => {
      if (Math.hypot(x - 132, z + 16) < 6.0) return true;
      const t = Math.max(0, Math.min(1, (x - 60) / (132 - 60)));
      const pathZ = -16 + Math.sin(t * Math.PI) * 4.5;
      return Math.abs(z - pathZ) < 3.0;
    };

    // Contoured sweeping lavender rows climbing the eastern hillside (x: 74..156, z: -56..+24)
    const numRows = 20;
    for (let r = 0; r < numRows; r++) {
      const rowX = 76 + r * 4.0;
      for (let s = 0; s < 105; s++) {
        const z = -56 + (s / 105) * 80 + (rnd() - 0.5) * 0.4;
        const arcOffset = Math.sin((z + 16) * 0.045) * 5.0;
        const x = rowX + arcOffset + (rnd() - 0.5) * 0.55;

        if (Math.hypot(x - 128, z + 16) > 54) continue;
        if (isNearPathOrPergola(x, z)) continue;

        const y = getTerrainHeight(x, z);
        if (y < 2.2) continue;

        dummy.position.set(x, y - 0.02, z);
        dummy.rotation.y = rnd() * Math.PI * 2;
        const sc = 0.95 + rnd() * 0.45;
        dummy.scale.set(sc, sc * (0.9 + rnd() * 0.25), sc);
        dummy.updateMatrix();
        lavList.push({
          matrix: dummy.matrix.clone(),
          color: lavShades[Math.floor(rnd() * lavShades.length)],
        });
      }
    }

    // Golden calendula / chamomile accents scattered beside lavender row margins
    for (let g = 0; g < 260; g++) {
      const angle = rnd() * Math.PI * 2;
      const dist = 6 + rnd() * 48;
      const x = 124 + Math.cos(angle) * dist;
      const z = -16 + Math.sin(angle) * dist;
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
      [82, -32, 1.05], [84, 2, 1.1], [94, -44, 0.95], [96, 12, 1.0],
      [110, -40, 1.15], [112, 8, 1.08], [124, -48, 1.2], [126, 16, 1.12],
      [138, -28, 1.18], [139, -4, 1.15], [146, -38, 1.05], [148, 4, 1.0],
      [152, -18, 1.22], [118, -24, 0.95], [116, -8, 0.98],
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
    [83, 101, 119].forEach((wallBaseX) => {
      for (let i = -24; i <= 24; i++) {
        const z = -16 + i * 1.45;
        const x = wallBaseX + Math.sin((z + 16) * 0.045) * 4.5 + (rnd() - 0.5) * 0.18;
        if (isNearPathOrPergola(x, z)) continue;
        if (Math.hypot(x - 128, z + 16) > 52) continue;

        const y = getTerrainHeight(x, z);
        dummy.position.set(x, y + 0.12, z);
        dummy.rotation.set(
          (rnd() - 0.5) * 0.15,
          Math.cos((z + 16) * 0.045) * 0.25 + (rnd() - 0.5) * 0.3,
          (rnd() - 0.5) * 0.12
        );
        dummy.scale.set(0.55 + rnd() * 0.2, 0.35 + rnd() * 0.18, 0.85 + rnd() * 0.45);
        dummy.updateMatrix();
        wList.push(dummy.matrix.clone());
      }
    });

    // Winding Limestone Stepping Trail from Lakeside Meadow (60, -16) to Sunset Pergola (132, -16)
    const steps = 30;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const x = 60 + (132 - 60) * t;
      const z = -16 + Math.sin(t * Math.PI) * 4.5 + Math.sin(i * 2.1) * 0.25;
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
