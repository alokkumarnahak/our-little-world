import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGLTF, useAnimations } from '@react-three/drei';
import { SkeletonUtils } from 'three-stdlib';

export type CharacterAnimState = 'Idle' | 'Walk' | 'Run' | 'Sit';

function createPlaidTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ece9e2';
  ctx.fillRect(0, 0, 512, 512);

  const cell = 128;
  for (let y = 0; y < 512; y += cell) {
    ctx.fillStyle = 'rgba(34, 34, 38, 0.78)';
    ctx.fillRect(0, y + 18, 512, 42);
    ctx.fillStyle = 'rgba(95, 96, 102, 0.45)';
    ctx.fillRect(0, y + 72, 512, 22);
    ctx.fillStyle = 'rgba(28, 28, 32, 0.85)';
    ctx.fillRect(0, y + 106, 512, 8);
  }

  for (let x = 0; x < 512; x += cell) {
    ctx.fillStyle = 'rgba(34, 34, 38, 0.72)';
    ctx.fillRect(x + 18, 0, 42, 512);
    ctx.fillStyle = 'rgba(95, 96, 102, 0.42)';
    ctx.fillRect(x + 72, 0, 22, 512);
    ctx.fillStyle = 'rgba(28, 28, 32, 0.82)';
    ctx.fillRect(x + 106, 0, 8, 512);
  }

  ctx.fillStyle = 'rgba(0,0,0,0.03)';
  for (let i = 0; i < 512; i += 4) {
    ctx.fillRect(0, i, 512, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.2, 2.2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDenimTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1e2736';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 256; i += 2) {
    ctx.fillStyle = i % 4 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(10,14,22,0.06)';
    ctx.fillRect(0, i, 256, 1);
    ctx.fillRect(i, 0, 1, 256);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface GlbCharacterProps {
  url: string;
  animState: CharacterAnimState;
}

/**
 * Loads a rigged `.glb` game character with `useGLTF` + `useAnimations`,
 * clones the skeleton cleanly per instance, applies procedural fabric maps if untextured,
 * and cross-fades smoothly between `Idle`, `Walk`, `Run`, and `Sit` clips.
 */
export const GlbCharacter: React.FC<GlbCharacterProps> = ({ url, animState }) => {
  const groupRef = useRef<THREE.Group>(null);
  const gltf = useGLTF(url);

  const plaidTex = useMemo(() => createPlaidTexture(), []);
  const denimTex = useMemo(() => createDenimTexture(), []);

  const clonedScene = useMemo(() => {
    const clone = SkeletonUtils.clone(gltf.scene);
    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;

      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (!mat) return;
      if (mat.name === 'PlaidShirt' && !mat.map) {
        const clonedMat = mat.clone();
        clonedMat.map = plaidTex;
        clonedMat.needsUpdate = true;
        mesh.material = clonedMat;
      } else if (mat.name === 'DenimJeans' && !mat.map) {
        const clonedMat = mat.clone();
        clonedMat.map = denimTex;
        clonedMat.needsUpdate = true;
        mesh.material = clonedMat;
      }
    });
    return clone;
  }, [gltf.scene, plaidTex, denimTex]);

  useEffect(() => {
    return () => {
      plaidTex.dispose();
      denimTex.dispose();
    };
  }, [plaidTex, denimTex]);

  const { actions } = useAnimations(gltf.animations, groupRef);
  const activeClipRef = useRef<string | null>(null);

  useEffect(() => {
    const targetName =
      actions[animState]
        ? animState
        : Object.keys(actions).find((k) => k.toLowerCase().includes(animState.toLowerCase())) ||
          Object.keys(actions)[0];

    if (!targetName || activeClipRef.current === targetName) return;

    const prev = activeClipRef.current ? actions[activeClipRef.current] : null;
    const next = actions[targetName];
    if (!next) return;

    if (prev) {
      prev.fadeOut(0.18);
    }
    next.reset().fadeIn(0.18).play();
    activeClipRef.current = targetName;
  }, [actions, animState]);

  return (
    <group ref={groupRef}>
      <primitive object={clonedScene} />
    </group>
  );
};

useGLTF.preload('./models/player.glb');
useGLTF.preload('./models/companion.glb');
