import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useWorldStore } from '../../store/worldStore';
import { getTerrainHeight, WATER_LEVEL } from '../../utils/terrainMath';

export const LivingFauna: React.FC = () => {
  const timeOfDay = useWorldStore((state) => state.settings.timeOfDay);

  const butterflyWingsLeftRef = useRef<THREE.InstancedMesh>(null);
  const butterflyWingsRightRef = useRef<THREE.InstancedMesh>(null);
  const birdsRef = useRef<THREE.InstancedMesh>(null);
  const firefliesRef = useRef<THREE.Points>(null);

  // 1. BUTTERFLIES: 18 delicate butterflies fluttering in pairs over meadows
  const butterflyCount = 18;
  const butterflyData = useMemo(() => {
    const list: {
      basePos: [number, number, number];
      color: THREE.Color;
      speed: number;
      offset: number;
      radius: number;
    }[] = [];

    const colors = [
      new THREE.Color('#ff8c42'), // Monarch orange
      new THREE.Color('#4ea8de'), // Morpho blue
      new THREE.Color('#ffd166'), // Meadow yellow
      new THREE.Color('#f4a261'), // Peach
    ];

    for (let i = 0; i < butterflyCount; i++) {
      // Clustered in pairs near flowers around the meadow
      const pairGroup = Math.floor(i / 2);
      const angle = (pairGroup / (butterflyCount / 2)) * Math.PI * 2;
      const dist = 12 + (pairGroup % 3) * 14;
      const baseX = Math.cos(angle) * dist + ((i % 2) * 2.5 - 1.25);
      const baseZ = Math.sin(angle) * dist + ((i % 2) * 2.5 - 1.25);
      const baseY = getTerrainHeight(baseX, baseZ);

      list.push({
        basePos: [baseX, Math.max(baseY, WATER_LEVEL) + 0.8, baseZ],
        color: colors[i % colors.length],
        speed: 1.2 + Math.random() * 0.8,
        offset: Math.random() * 100,
        radius: 3.5 + Math.random() * 4.0,
      });
    }
    return list;
  }, []);

  // Butterfly wing geometry: delicate rounded wing
  const wingGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    // Triangular wing with origin at hinge
    const vertices = new Float32Array([
      0, 0, 0,
      0.15, 0.08, -0.06,
      0.18, 0.02, 0.08,
    ]);
    geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  // 2. SOARING BIRDS: A flock of 14 birds circling high above the valley
  const birdCount = 14;
  const birdData = useMemo(() => {
    const list: {
      center: [number, number, number];
      radius: number;
      speed: number;
      height: number;
      phase: number;
      bankFactor: number;
    }[] = [];

    for (let i = 0; i < birdCount; i++) {
      list.push({
        center: [0, 52, -20],
        radius: 45 + (i * 3.5) + (Math.sin(i) * 12),
        speed: 0.35 + (i % 3) * 0.05,
        height: 48 + (i % 4) * 6,
        phase: (i / birdCount) * Math.PI * 2,
        bankFactor: 0.15 + (i % 2) * 0.1,
      });
    }
    return list;
  }, []);

  // Bird geometry: sleek soaring silhouette
  const birdGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const vertices = new Float32Array([
      // Left wing
      -1.4, 0.1, 0.4,
      0, 0, -0.8,
      0, 0, 0.6,
      // Right wing
      1.4, 0.1, 0.4,
      0, 0, 0.6,
      0, 0, -0.8,
    ]);
    geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  // 3. FIREFLIES: 70 glowing points floating at night/sunset
  const fireflyCount = 70;
  const { fireflyPositions, fireflyPhases } = useMemo(() => {
    const pos = new Float32Array(fireflyCount * 3);
    const phases = new Float32Array(fireflyCount);

    for (let i = 0; i < fireflyCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 6 + Math.random() * 45;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const ground = getTerrainHeight(x, z);
      const y = Math.max(ground, WATER_LEVEL) + 0.4 + Math.random() * 2.2;

      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      phases[i] = Math.random() * Math.PI * 2;
    }

    return { fireflyPositions: pos, fireflyPhases: phases };
  }, []);

  const dummyL = useMemo(() => new THREE.Object3D(), []);
  const dummyR = useMemo(() => new THREE.Object3D(), []);
  const dummyBird = useMemo(() => new THREE.Object3D(), []);

  // Apply colors to butterfly instances once
  React.useEffect(() => {
    if (butterflyWingsLeftRef.current && butterflyWingsRightRef.current) {
      butterflyData.forEach((b, idx) => {
        butterflyWingsLeftRef.current!.setColorAt(idx, b.color);
        butterflyWingsRightRef.current!.setColorAt(idx, b.color);
      });
      butterflyWingsLeftRef.current.instanceColor!.needsUpdate = true;
      butterflyWingsRightRef.current.instanceColor!.needsUpdate = true;
    }
  }, [butterflyData]);

  // Frame animation loop
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    // 1. Animate Butterflies
    if (butterflyWingsLeftRef.current && butterflyWingsRightRef.current) {
      butterflyData.forEach((b, idx) => {
        // Erratic flight path
        const time = t * b.speed + b.offset;
        const x = b.basePos[0] + Math.sin(time * 0.8) * b.radius + Math.cos(time * 2.1) * 0.8;
        const z = b.basePos[2] + Math.cos(time * 0.7) * b.radius + Math.sin(time * 1.7) * 0.8;
        
        // Bob up and down over terrain
        const ground = getTerrainHeight(x, z);
        const y = Math.max(ground, WATER_LEVEL) + 0.6 + Math.sin(time * 3.5) * 0.4;

        // Tangent heading angle
        const heading = Math.atan2(Math.cos(time * 0.7), -Math.sin(time * 0.8));

        // Rapid wing flapping (~9 flaps per second)
        const flapAngle = Math.sin(time * 24.0) * 0.9;

        // Left Wing
        dummyL.position.set(x, y, z);
        dummyL.rotation.set(0, heading, 0);
        dummyL.rotateZ(flapAngle);
        dummyL.updateMatrix();
        butterflyWingsLeftRef.current!.setMatrixAt(idx, dummyL.matrix);

        // Right Wing (mirrored)
        dummyR.position.set(x, y, z);
        dummyR.rotation.set(0, heading, 0);
        dummyR.rotateZ(-flapAngle);
        dummyR.scale.set(-1, 1, 1);
        dummyR.updateMatrix();
        butterflyWingsRightRef.current!.setMatrixAt(idx, dummyR.matrix);
      });

      butterflyWingsLeftRef.current.instanceMatrix.needsUpdate = true;
      butterflyWingsRightRef.current.instanceMatrix.needsUpdate = true;
    }

    // 2. Animate Soaring Birds
    if (birdsRef.current) {
      birdData.forEach((bird, idx) => {
        const theta = t * bird.speed * 0.4 + bird.phase;
        const x = bird.center[0] + Math.cos(theta) * bird.radius;
        const z = bird.center[2] + Math.sin(theta) * bird.radius;
        const y = bird.height + Math.sin(theta * 2.0) * 3.5;

        // Forward flight vector tangent to circular flight
        const heading = theta + Math.PI / 2;
        
        // Gentle wing glide with banking
        const bank = -bird.bankFactor;

        dummyBird.position.set(x, y, z);
        dummyBird.rotation.set(0, -heading, bank);
        dummyBird.scale.set(0.8, 0.8, 0.8);
        dummyBird.updateMatrix();
        birdsRef.current!.setMatrixAt(idx, dummyBird.matrix);
      });

      birdsRef.current.instanceMatrix.needsUpdate = true;
    }

    // 3. Animate Fireflies (hovering and glowing)
    if (firefliesRef.current) {
      const isNightOrSunset = timeOfDay === 'night' || timeOfDay === 'sunset' || timeOfDay === 'golden_hour';
      firefliesRef.current.visible = isNightOrSunset;

      if (isNightOrSunset) {
        const positions = firefliesRef.current.geometry.attributes.position.array as Float32Array;
        for (let i = 0; i < fireflyCount; i++) {
          const idx = i * 3;
          const phase = fireflyPhases[i];
          // Gentle drifting
          positions[idx] += Math.sin(t * 0.8 + phase) * 0.015;
          positions[idx + 1] += Math.cos(t * 1.2 + phase) * 0.01;
          positions[idx + 2] += Math.cos(t * 0.7 + phase) * 0.015;
        }
        firefliesRef.current.geometry.attributes.position.needsUpdate = true;
      }
    }
  });

  return (
    <group>
      {/* 1. Animated Butterflies */}
      <instancedMesh
        ref={butterflyWingsLeftRef}
        args={[wingGeo, undefined, butterflyCount]}
      >
        <meshStandardMaterial
          roughness={0.5}
          side={THREE.DoubleSide}
        />
      </instancedMesh>
      <instancedMesh
        ref={butterflyWingsRightRef}
        args={[wingGeo, undefined, butterflyCount]}
      >
        <meshStandardMaterial
          roughness={0.5}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* 2. Soaring Birds */}
      <instancedMesh
        ref={birdsRef}
        args={[birdGeo, undefined, birdCount]}
        castShadow
      >
        <meshBasicMaterial
          color="#1e2429"
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* 3. Night Fireflies */}
      <points ref={firefliesRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[fireflyPositions, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          size={0.28}
          color="#c8ff6b"
          transparent
          opacity={0.85}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>
    </group>
  );
};
