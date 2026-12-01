import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, WATER_LEVEL } from '../utils/terrainMath';
import { createLilyPadTexture } from '../utils/natureTextures';
import { useSanctuaryStore } from '../store/sanctuaryStore';

/**
 * Generates a softly cupped circular lily pad geometry so outer rims gently
 * rise 1.5cm above the water meniscus instead of reading as a rigid flat sticker.
 */
function createCuppedLilyPadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CircleGeometry(1.0, 20);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    pos.setY(i, Math.pow(r, 2.2) * 0.042);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an organic multi-layered open Lotus blossom (Nymphaea) with
 * outer sepal petals resting near water, cupped middle petal ring, inner crown,
 * and warm golden seed-pod stamens at the heart.
 */
function createLotusBlossomGeometry(isBlushPink: boolean): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];

  const sepalCol = new THREE.Color('#5a7a48');
  const outerBaseCol = new THREE.Color(isBlushPink ? '#f2b8cb' : '#f7efe8');
  const petalTipCol = new THREE.Color(isBlushPink ? '#fce8ef' : '#ffffff');
  const innerBaseCol = new THREE.Color(isBlushPink ? '#eb9bb6' : '#f5e4da');
  const centerGold = new THREE.Color('#f7c954');
  const tmpColor = new THREE.Color();

  // Build one curved concave pointed oval petal
  const appendCurvedPetal = (
    length: number,
    width: number,
    openAngle: number,
    rotY: number,
    cupDepth: number,
    baseTint: THREE.Color,
    tipTint: THREE.Color
  ) => {
    const startIdx = pos.length / 3;
    const rows = 4;
    const cols = 2; // left, center keel, right

    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0));

    for (let r = 0; r <= rows; r++) {
      const v = r / rows; // 0 = base, 1 = pointed tip
      // Natural lotus petal silhouette: narrow base -> rounded belly at v=0.45 -> pointed tip
      const halfW = width * Math.sin(Math.pow(v, 0.72) * Math.PI) * 0.55;
      // Smooth upward-to-outward arc curve
      const reach = v * length * Math.sin(openAngle) + Math.pow(v, 2.2) * length * 0.16;
      const elev = v * length * Math.cos(openAngle) - Math.pow(v, 2.4) * length * 0.08;

      for (let c = 0; c <= cols; c++) {
        const u = c / cols - 0.5; // -0.5, 0, +0.5
        const lx = u * 2.0 * halfW;
        // Concave spoon cupping along petal edges
        const spoonY = (u * u * 4.0) * cupDepth * Math.sin(v * Math.PI);

        const p = new THREE.Vector3(lx, elev + spoonY, reach).applyQuaternion(q);
        pos.push(p.x, p.y, p.z);

        const nVec = new THREE.Vector3(lx * 0.35, 0.85, reach * 0.25).normalize().applyQuaternion(q);
        norm.push(nVec.x, nVec.y, nVec.z);

        tmpColor.copy(baseTint).lerp(tipTint, Math.pow(v, 0.85));
        col.push(tmpColor.r, tmpColor.g, tmpColor.b);
      }
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = startIdx + r * (cols + 1) + c;
        const b = a + 1;
        const d = a + (cols + 1);
        const e = d + 1;
        idx.push(a, d, b, b, d, e);
      }
    }
  };

  // Ring 1: 5 outer green-rose sepals cradling the blossom base
  for (let i = 0; i < 5; i++) {
    appendCurvedPetal(0.16, 0.085, 1.24, (i / 5) * Math.PI * 2, 0.015, sepalCol, outerBaseCol);
  }

  // Ring 2: 8 wide gracefully cupped outer lotus petals
  for (let i = 0; i < 8; i++) {
    appendCurvedPetal(0.18, 0.105, 0.92, (i / 8) * Math.PI * 2 + 0.2, 0.028, outerBaseCol, petalTipCol);
  }

  // Ring 3: 7 upright inner crown petals curving gently inward over stamens
  for (let i = 0; i < 7; i++) {
    appendCurvedPetal(0.145, 0.082, 0.50, (i / 7) * Math.PI * 2 + 0.45, 0.024, innerBaseCol, petalTipCol);
  }

  // Golden seed-pod & stamen heart inside the flower cup
  const pod = new THREE.SphereGeometry(0.036, 8, 6);
  pod.scale(1.0, 0.72, 1.0);
  pod.translate(0, 0.048, 0);
  const startPod = pos.length / 3;
  const pp = pod.attributes.position;
  const pn = pod.attributes.normal;
  for (let i = 0; i < pp.count; i++) {
    pos.push(pp.getX(i), pp.getY(i), pp.getZ(i));
    norm.push(pn.getX(i), Math.max(0.4, pn.getY(i)), pn.getZ(i));
    col.push(centerGold.r, centerGold.g, centerGold.b);
  }
  if (pod.index) {
    for (let i = 0; i < pod.index.count; i++) {
      idx.push(startPod + pod.index.getX(i));
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/**
 * Heart Sanctuary Waterfront Scenery:
 * - Serene Weeping Willows curving softly along the calm eastern lake coves
 * - Clustered veined water lily pads & sculpted multi-petal open lotus blossoms
 * - Warm paper sky lanterns ascending over the distant lake horizon at dusk & night
 */
export const RomanticScenery: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const liliesGroupRef = useRef<THREE.Group>(null);
  const lanternsGroupRef = useRef<THREE.Group>(null);

  const lilyPadTex = useMemo(() => createLilyPadTexture(), []);
  const cuppedPadGeo = useMemo(() => createCuppedLilyPadGeometry(), []);
  const creamLotusGeo = useMemo(() => createLotusBlossomGeometry(false), []);
  const blushLotusGeo = useMemo(() => createLotusBlossomGeometry(true), []);

  // 1. Calm Lakeside Weeping Willows along eastern lake coves
  const willowTrees = useMemo(() => {
    const spots: [number, number, number][] = [
      [33.0, -34.0, 1.05],
      [41.5, -22.0, 1.15],
      [43.0, -7.5, 1.0],
      [35.5, 6.5, 1.08],
      [4.5, -34.5, 0.95],
    ];

    return spots.map(([x, z, s], idx) => ({
      pos: [x, getTerrainHeight(x, z) - 0.1, z] as [number, number, number],
      scale: s,
      rotY: idx * 1.45,
    }));
  }, []);

  const { willowTrunkGeo, willowCanopyGeo } = useMemo(() => {
    const trunk = new THREE.CylinderGeometry(0.18, 0.38, 3.8, 8);
    trunk.translate(0, 1.9, 0);

    const drape = new THREE.ConeGeometry(1.45, 2.9, 10, 4, true);
    const pos = drape.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const sway = Math.sin(x * 3.1 + z * 2.7) * 0.14;
      pos.setXYZ(i, x * (1.0 + sway), y, z * (1.0 + sway));
    }
    drape.computeVertexNormals();

    return { willowTrunkGeo: trunk, willowCanopyGeo: drape };
  }, []);

  // 2. Organic Colonies of Lily Pads & Sculpted Open Lotus Flowers across Lake
  const waterLilies = useMemo(() => {
    const list: {
      x: number;
      z: number;
      padRadius: number;
      rotY: number;
      hasLotus: boolean;
      isBlush: boolean;
      lotusScale: number;
      phase: number;
    }[] = [];

    let seed = 918;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    // 11 natural lily colonies (mostly visible around Stargazing Dock & shoreline coves)
    const colonyCenters: [number, number, number][] = [
      [14.2, -26.5, 6],
      [21.8, -25.2, 6],
      [17.5, -20.5, 5],
      [25.5, -18.0, 5],
      [11.0, -21.0, 4],
      [14.5, -31.0, 4],
      [22.2, -30.5, 4],
      [29.0, -24.5, 5],
      [8.0, -14.0, 4],
      [23.0, -11.5, 5],
      [16.0, -8.5, 4],
    ];

    for (const [colX, colZ, padCount] of colonyCenters) {
      for (let i = 0; i < padCount; i++) {
        const ang = (i / padCount) * Math.PI * 2 + rnd() * 0.9;
        const dist = i === 0 ? rnd() * 0.35 : 0.55 + rnd() * 1.45;
        const cx = colX + Math.cos(ang) * dist;
        const cz = colZ + Math.sin(ang) * dist;

        // Keep strictly clear of wooden dock deck (x: 15.6..20.4, z: -40.5..-26.5)
        if (Math.abs(cx - 18) < 2.5 && cz > -40.5 && cz < -26.2) continue;

        const bedY = getTerrainHeight(cx, cz);
        if (bedY < WATER_LEVEL - 0.2) {
          list.push({
            x: cx,
            z: cz,
            padRadius: 0.32 + rnd() * 0.22,
            rotY: rnd() * Math.PI * 2,
            hasLotus: i < 2 ? rnd() > 0.25 : rnd() > 0.72,
            isBlush: rnd() > 0.45,
            lotusScale: 0.85 + rnd() * 0.42,
            phase: rnd() * Math.PI * 2,
          });
        }
      }
    }
    return list;
  }, []);

  // 3. Distant Warm Paper Sky Lanterns over Lake Horizon
  const skyLanterns = useMemo(() => {
    const items: { baseX: number; baseY: number; baseZ: number; speed: number; phase: number }[] = [];
    for (let i = 0; i < 16; i++) {
      items.push({
        baseX: 2 + (i - 8) * 7.5 + Math.sin(i * 2.1) * 5.0,
        baseY: 6 + (i % 5) * 6.0,
        baseZ: -74 - (i % 4) * 22,
        speed: 0.35 + (i % 3) * 0.12,
        phase: i * 1.4,
      });
    }
    return items;
  }, []);

  const showLanterns =
    timeOfDay === 'golden_hour' || timeOfDay === 'sunset' || timeOfDay === 'night' || timeOfDay === 'dawn';

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();

    if (liliesGroupRef.current) {
      liliesGroupRef.current.children.forEach((child, idx) => {
        const lily = waterLilies[idx];
        if (lily) {
          child.position.y = WATER_LEVEL + 0.015 + Math.sin(t * 1.25 + lily.phase) * 0.018;
          child.rotation.x = Math.sin(t * 0.85 + lily.phase) * 0.035;
          child.rotation.z = Math.cos(t * 1.05 + lily.phase) * 0.035;
        }
      });
    }

    if (lanternsGroupRef.current && showLanterns) {
      lanternsGroupRef.current.children.forEach((child, idx) => {
        const l = skyLanterns[idx];
        if (!l) return;
        const cycle = (t * l.speed + l.phase) % 42;
        child.position.x = l.baseX + Math.sin(t * 0.35 + l.phase) * 2.2;
        child.position.y = l.baseY + cycle;
        child.position.z = l.baseZ + Math.cos(t * 0.28 + l.phase) * 1.8;
        child.rotation.y += delta * 0.18;
      });
    }
  });

  return (
    <group>
      {/* 1. LAKESIDE WEEPING WILLOWS */}
      {willowTrees.map((tree, idx) => (
        <group key={idx} position={tree.pos} rotation={[0, tree.rotY, 0]} scale={tree.scale}>
          <mesh geometry={willowTrunkGeo} castShadow receiveShadow>
            <meshStandardMaterial color="#46382b" roughness={0.92} />
          </mesh>
          {[
            [0, 3.8, 0, 1.35],
            [-1.1, 3.3, 0.6, 1.05],
            [1.1, 3.4, -0.5, 1.1],
            [0.2, 3.2, 1.05, 0.98],
          ].map(([cx, cy, cz, sc], cIdx) => (
            <mesh
              key={cIdx}
              geometry={willowCanopyGeo}
              position={[cx, cy, cz]}
              scale={[sc, sc, sc]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial
                color={cIdx % 2 === 0 ? '#4e7334' : '#5e8540'}
                roughness={0.82}
                side={THREE.DoubleSide}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* 2. COLONIES OF VEINED LILY PADS & MULTI-PETAL OPEN LOTUS BLOSSOMS */}
      <group ref={liliesGroupRef}>
        {waterLilies.map((lily, idx) => (
          <group key={idx} position={[lily.x, WATER_LEVEL + 0.015, lily.z]} rotation={[0, lily.rotY, 0]}>
            {/* Cupped veined lily pad */}
            <mesh
              geometry={cuppedPadGeo}
              scale={[lily.padRadius, 1.0, lily.padRadius]}
              receiveShadow
            >
              <meshStandardMaterial
                map={lilyPadTex}
                alphaTest={0.35}
                roughness={0.55}
                side={THREE.DoubleSide}
              />
            </mesh>

            {/* Open multi-petal sculpted lotus flower offset gently toward the pad center/notch */}
            {lily.hasLotus && (
              <mesh
                geometry={lily.isBlush ? blushLotusGeo : creamLotusGeo}
                position={[lily.padRadius * 0.14, 0.01, lily.padRadius * 0.08]}
                rotation={[0, lily.rotY * 0.7, 0]}
                scale={[lily.lotusScale, lily.lotusScale, lily.lotusScale]}
                castShadow
              >
                <meshStandardMaterial
                  vertexColors
                  roughness={0.48}
                  emissive={lily.isBlush ? '#f5c4d6' : '#f7eee6'}
                  emissiveIntensity={timeOfDay === 'night' ? 0.06 : 0.1}
                  side={THREE.DoubleSide}
                />
              </mesh>
            )}
          </group>
        ))}
      </group>

      {/* 3. DISTANT WARM SKY LANTERNS */}
      {showLanterns && (
        <group ref={lanternsGroupRef}>
          {skyLanterns.map((l, idx) => (
            <group key={idx} position={[l.baseX, l.baseY, l.baseZ]}>
              <mesh>
                <cylinderGeometry args={[0.32, 0.22, 0.56, 8]} />
                <meshStandardMaterial
                  color="#ffcb77"
                  emissive="#ff9234"
                  emissiveIntensity={timeOfDay === 'night' ? 2.4 : 1.35}
                  roughness={0.6}
                />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  );
};
