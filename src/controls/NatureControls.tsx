import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useKeyboardControls } from '../hooks/useKeyboardControls';
import { getTerrainHeight, WATER_LEVEL } from '../utils/terrainMath';
import { useSanctuaryStore, livePlayerState } from '../store/sanctuaryStore';

export const NatureControls: React.FC = () => {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const keys = useKeyboardControls();

  const cameraMode = useSanctuaryStore((state) => state.cameraMode);
  const setCameraMode = useSanctuaryStore((state) => state.setCameraMode);
  const activeRestingSpot = useSanctuaryStore((state) => state.activeRestingSpot);
  const setActiveRestingSpot = useSanctuaryStore((state) => state.setActiveRestingSpot);
  const setPlayerTransform = useSanctuaryStore((state) => state.setPlayerTransform);
  const teleportTarget = useSanctuaryStore((state) => state.teleportTarget);
  const clearTeleportTarget = useSanctuaryStore((state) => state.clearTeleportTarget);

  // Player position in the valley (clear riverside meadow facing across lake & sakura groves toward peak)
  const playerPos = useRef(new THREE.Vector3(0, 4.2, 18));
  const velocity = useRef(new THREE.Vector3());
  const cameraAngle = useRef(0);
  const lastForward = useRef(new THREE.Vector3(0, 0, -1));
  const initializedView = useRef(false);
  const wasResting = useRef(false);
  const lastRestingSpotId = useRef<string | null>(null);
  const restGlideSettled = useRef(false);
  const userInteracting = useRef(false);
  const lastSyncTime = useRef(0);

  // Set opening view once on mount so the user sees the river, blossom trees, lake & mountain peak
  useEffect(() => {
    if (!initializedView.current && controlsRef.current) {
      camera.position.set(-2, 6.4, 27);
      controlsRef.current.target.set(6, 5.2, -16);
      controlsRef.current.update();
      initializedView.current = true;
    }
  }, [camera]);

  // Toggle camera mode with 'C'
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyC') {
        const modes = ['third_person', 'first_person', 'panoramic'] as const;
        const currentIdx = modes.indexOf(cameraMode as any);
        const nextMode = modes[(currentIdx + 1) % modes.length];
        setCameraMode(nextMode);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cameraMode, setCameraMode]);

  // Teleport player & camera immediately when user clicks anywhere on the Sanctuary Map
  useEffect(() => {
    if (!teleportTarget || !controlsRef.current) return;

    const [tx, ty, tz] = teleportTarget;
    playerPos.current.set(tx, ty, tz);
    velocity.current.set(0, 0, 0);
    wasResting.current = false;
    lastRestingSpotId.current = null;
    restGlideSettled.current = false;

    const viewDir = lastForward.current.clone();
    viewDir.y = 0;
    if (viewDir.lengthSq() < 1e-4) {
      viewDir.set(0, 0, -1);
    } else {
      viewDir.normalize();
    }

    controlsRef.current.target.copy(playerPos.current);
    if (cameraMode === 'first_person') {
      camera.position.copy(playerPos.current).sub(viewDir.clone().multiplyScalar(0.35));
    } else {
      camera.position
        .copy(playerPos.current)
        .sub(viewDir.clone().multiplyScalar(4.4))
        .add(new THREE.Vector3(0, 1.45, 0));
      const camGround = getTerrainHeight(camera.position.x, camera.position.z);
      const minCamY = Math.max(camGround, WATER_LEVEL) + 0.95;
      if (camera.position.y < minCamY) {
        camera.position.y = minCamY;
      }
    }

    const prevDamping = controlsRef.current.enableDamping;
    controlsRef.current.enableDamping = false;
    controlsRef.current.update();
    controlsRef.current.enableDamping = prevDamping;

    const yaw = Math.atan2(viewDir.x, -viewDir.z);
    livePlayerState.x = tx;
    livePlayerState.y = ty;
    livePlayerState.z = tz;
    livePlayerState.yaw = Math.atan2(viewDir.x, viewDir.z);
    livePlayerState.speed = 0;
    livePlayerState.isResting = false;
    setPlayerTransform([tx, ty, tz], yaw);
    clearTeleportTarget();
  }, [teleportTarget, camera, cameraMode, setPlayerTransform, clearTeleportTarget]);

  useFrame((_state, delta) => {
    const clampedDelta = Math.min(delta, 0.1);
    const mobileMove = useSanctuaryStore.getState().mobileMoveInput;
    const isRunning = keys.run || mobileMove.run;
    const speed = isRunning ? 12.0 : 5.5;

    const moveDir = new THREE.Vector3();
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() > 1e-4) {
      forward.normalize();
      lastForward.current.copy(forward);
    } else {
      forward.copy(lastForward.current);
    }

    const right = new THREE.Vector3();
    right.crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

    if (keys.forward) moveDir.add(forward);
    if (keys.backward) moveDir.sub(forward);
    if (keys.right) moveDir.add(right);
    if (keys.left) moveDir.sub(right);

    // Analog mobile touch joystick input
    if (Math.abs(mobileMove.x) > 0.04 || Math.abs(mobileMove.y) > 0.04) {
      moveDir.addScaledVector(forward, mobileMove.y);
      moveDir.addScaledVector(right, mobileMove.x);
    }

    const inputMag = Math.min(1.0, moveDir.length());
    const isMoving = inputMag > 0.01;

    // If resting and user presses movement keys, stand up smoothly
    if (isMoving && activeRestingSpot) {
      setActiveRestingSpot(null);
    }

    if (activeRestingSpot) {
      // Smoothly transition into the intimate seated couple perspective without fighting user look-around once settled
      const spotPos = new THREE.Vector3(...activeRestingSpot.position);
      const lookAtPos = new THREE.Vector3(...activeRestingSpot.lookAt);

      if (!wasResting.current || lastRestingSpotId.current !== activeRestingSpot.id) {
        wasResting.current = true;
        lastRestingSpotId.current = activeRestingSpot.id;
        restGlideSettled.current = false;
      }

      playerPos.current.lerp(spotPos, clampedDelta * 5);

      const restDirX = lookAtPos.x - spotPos.x;
      const restDirZ = lookAtPos.z - spotPos.z;
      const restYaw = Math.atan2(restDirX, restDirZ);
      livePlayerState.x = playerPos.current.x;
      livePlayerState.y = playerPos.current.y;
      livePlayerState.z = playerPos.current.z;
      livePlayerState.yaw = restYaw;
      livePlayerState.restLookYaw = restYaw;
      livePlayerState.speed = 0;
      livePlayerState.isResting = true;

      if (controlsRef.current) {
        controlsRef.current.maxDistance = 65.0;
        controlsRef.current.maxPolarAngle = Math.PI * 0.56;

        const forwardDir = new THREE.Vector3().subVectors(lookAtPos, spotPos);
        forwardDir.y = 0;
        forwardDir.normalize();

        const camOffset = new THREE.Vector3()
          .copy(spotPos)
          .sub(forwardDir.clone().multiplyScalar(2.6))
          .add(new THREE.Vector3(0, 1.25, 0));

        if (!restGlideSettled.current && !userInteracting.current) {
          controlsRef.current.target.lerp(lookAtPos, clampedDelta * 3.5);
          camera.position.lerp(camOffset, clampedDelta * 3.5);

          if (
            camera.position.distanceTo(camOffset) < 0.05 &&
            controlsRef.current.target.distanceTo(lookAtPos) < 0.1
          ) {
            restGlideSettled.current = true;
          }
        }

        controlsRef.current.update();

        // Never let resting mouse-look/zoom push the camera underground through hills or decks
        const restCamGround = getTerrainHeight(camera.position.x, camera.position.z);
        const minRestCamY = Math.max(restCamGround, WATER_LEVEL) + 0.85;
        if (camera.position.y < minRestCamY) {
          camera.position.y = minRestCamY;
          controlsRef.current.update();
        }
      }
      return;
    }

    // Preserve forward facing direction smoothly when standing up (prevents OrbitControls maxDistance 180-deg snap)
    if (wasResting.current && controlsRef.current) {
      wasResting.current = false;
      lastRestingSpotId.current = null;
      restGlideSettled.current = false;

      const viewDir = new THREE.Vector3().subVectors(
        controlsRef.current.target,
        camera.position
      );
      viewDir.y = 0;
      if (viewDir.lengthSq() < 1e-4) {
        viewDir.set(0, 0, -1);
      } else {
        viewDir.normalize();
      }

      const groundAtSpot = getTerrainHeight(playerPos.current.x, playerPos.current.z);
      const standEyeY = Math.max(playerPos.current.y, Math.max(groundAtSpot, WATER_LEVEL - 0.2) + 1.7);
      playerPos.current.y = standEyeY;

      controlsRef.current.target.copy(playerPos.current);

      if (cameraMode === 'first_person') {
        camera.position
          .copy(playerPos.current)
          .sub(viewDir.clone().multiplyScalar(0.35));
      } else {
        camera.position
          .copy(playerPos.current)
          .sub(viewDir.clone().multiplyScalar(4.4))
          .add(new THREE.Vector3(0, 1.45, 0));
        const camGround = getTerrainHeight(camera.position.x, camera.position.z);
        if (camera.position.y < camGround + 1.2) {
          camera.position.y = camGround + 1.2;
        }
      }

      const prevDamping = controlsRef.current.enableDamping;
      controlsRef.current.enableDamping = false;
      controlsRef.current.update();
      controlsRef.current.enableDamping = prevDamping;
    }

    if (isMoving) {
      moveDir.normalize();
      velocity.current.lerp(moveDir.multiplyScalar(speed), clampedDelta * 7);
    } else {
      velocity.current.lerp(new THREE.Vector3(0, 0, 0), clampedDelta * 9);
    }

    const prevPlayerPos = playerPos.current.clone();

    playerPos.current.x += velocity.current.x * clampedDelta;
    playerPos.current.z += velocity.current.z * clampedDelta;

    // Ground elevation
    const groundHeight = getTerrainHeight(playerPos.current.x, playerPos.current.z);
    const effectiveHeight = Math.max(groundHeight, WATER_LEVEL - 0.2);
    const targetY = effectiveHeight + 1.7; // 1.7m eye level
    playerPos.current.y = THREE.MathUtils.lerp(playerPos.current.y, targetY, clampedDelta * 10);

    const deltaMove = new THREE.Vector3().subVectors(playerPos.current, prevPlayerPos);

    if (controlsRef.current) {
      if (cameraMode === 'panoramic') {
        // Slow cinematic orbit
        controlsRef.current.minDistance = 2.0;
        controlsRef.current.maxDistance = 45.0;
        controlsRef.current.maxPolarAngle = Math.PI / 2 - 0.02;
        cameraAngle.current += clampedDelta * 0.12;
        const radius = 32;
        const pX = playerPos.current.x + Math.cos(cameraAngle.current) * radius;
        const pZ = playerPos.current.z + Math.sin(cameraAngle.current) * radius;
        const pGround = getTerrainHeight(pX, pZ);
        const pY = Math.max(playerPos.current.y + 10, pGround + 3.0);

        camera.position.lerp(new THREE.Vector3(pX, pY, pZ), clampedDelta * 3);
        controlsRef.current.target.lerp(playerPos.current, clampedDelta * 5);
      } else if (cameraMode === 'first_person') {
        // Translate camera alongside player so backward/strafe walking never collides with camera
        camera.position.add(deltaMove);
        controlsRef.current.target.copy(playerPos.current);
        controlsRef.current.minDistance = 0.1;
        controlsRef.current.maxDistance = 0.8;
        controlsRef.current.maxPolarAngle = Math.PI * 0.88;
      } else {
        // Third person follow: move both camera & orbit target with player so 'S' walks backward smoothly
        camera.position.add(deltaMove);
        controlsRef.current.target.add(deltaMove);
        controlsRef.current.minDistance = 2.0;
        controlsRef.current.maxDistance = 22.0;
        controlsRef.current.maxPolarAngle = Math.PI / 2 - 0.02;
        controlsRef.current.target.lerp(playerPos.current, clampedDelta * 8);
      }

      controlsRef.current.update();

      // Universal ground clearance guard across all free-roam modes so camera never clips below terrain
      const camGround = getTerrainHeight(camera.position.x, camera.position.z);
      const minCamY = Math.max(camGround, WATER_LEVEL) + 0.85;
      if (camera.position.y < minCamY) {
        camera.position.y = minCamY;
        controlsRef.current.update();
      }
    }

    // Throttled live position & heading sync for the Sanctuary Map (~7 Hz)
    const horizSpeed = Math.hypot(velocity.current.x, velocity.current.z);
    livePlayerState.x = playerPos.current.x;
    livePlayerState.y = playerPos.current.y;
    livePlayerState.z = playerPos.current.z;
    livePlayerState.speed = horizSpeed;
    livePlayerState.isResting = false;
    if (horizSpeed > 0.25) {
      livePlayerState.yaw = Math.atan2(velocity.current.x, velocity.current.z);
    }

    lastSyncTime.current += clampedDelta;
    if (lastSyncTime.current >= 0.14) {
      lastSyncTime.current = 0;
      const yaw = Math.atan2(lastForward.current.x, -lastForward.current.z);
      setPlayerTransform(
        [playerPos.current.x, playerPos.current.y, playerPos.current.z],
        yaw
      );
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.06}
      minPolarAngle={0.18}
      maxPolarAngle={Math.PI * 0.88}
      minDistance={1.0}
      maxDistance={35.0}
      onStart={() => {
        userInteracting.current = true;
        if (wasResting.current) {
          restGlideSettled.current = true;
        }
      }}
      onEnd={() => {
        userInteracting.current = false;
      }}
    />
  );
};
