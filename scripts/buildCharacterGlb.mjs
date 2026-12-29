import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Polyfill FileReader for Three.js GLTFExporter binary export in Node.js
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReader {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buf) => {
        this.result = buf;
        if (this.onloadend) this.onloadend({ target: this });
        if (this.onload) this.onload({ target: this });
      });
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buf) => {
        const b64 = Buffer.from(buf).toString('base64');
        this.result = `data:${blob.type || 'application/octet-stream'};base64,${b64}`;
        if (this.onloadend) this.onloadend({ target: this });
        if (this.onload) this.onload({ target: this });
      });
    }
  };
}

/**
 * Builds a smooth lofted BufferGeometry with per-ring bone weights for seamless SkinnedMesh deformation.
 */
function createSkinnedLoft(rings, radialSegs = 18, capEnds = true) {
  const geo = new THREE.BufferGeometry();
  const positions = [];
  const uvs = [];
  const skinIndices = [];
  const skinWeights = [];
  const indices = [];

  const minY = rings[0].y;
  const maxY = rings[rings.length - 1].y;
  const spanY = Math.max(0.001, maxY - minY);

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const v = (ring.y - minY) / spanY;
    const zOff = ring.zOff ?? 0;
    const xOff = ring.xOff ?? 0;
    const b0 = ring.b0 ?? 0;
    const b1 = ring.b1 ?? b0;
    const w0 = ring.w0 ?? 1;
    const w1 = ring.w1 ?? 0;

    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const theta = u * Math.PI * 2;
      const x = Math.sin(theta) * ring.rx + xOff;
      const z = Math.cos(theta) * ring.rz + zOff;
      positions.push(x, ring.y, z);
      uvs.push(u, v);
      skinIndices.push(b0, b1, 0, 0);
      skinWeights.push(w0, w1, 0, 0);
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  if (capEnds) {
    const r0 = rings[0];
    const botIdx = positions.length / 3;
    positions.push(r0.xOff ?? 0, r0.y, r0.zOff ?? 0);
    uvs.push(0.5, 0);
    skinIndices.push(r0.b0 ?? 0, r0.b1 ?? 0, 0, 0);
    skinWeights.push(r0.w0 ?? 1, r0.w1 ?? 0, 0, 0);
    for (let s = 0; s < radialSegs; s++) {
      indices.push(botIdx, s + 1, s);
    }

    const rTop = rings[rings.length - 1];
    const topRingStart = (rings.length - 1) * stride;
    const topIdx = positions.length / 3;
    positions.push(rTop.xOff ?? 0, rTop.y, rTop.zOff ?? 0);
    uvs.push(0.5, 1);
    skinIndices.push(rTop.b0 ?? 0, rTop.b1 ?? 0, 0, 0);
    skinWeights.push(rTop.w0 ?? 1, rTop.w1 ?? 0, 0, 0);
    for (let s = 0; s < radialSegs; s++) {
      indices.push(topIdx, topRingStart + s, topRingStart + s + 1);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Adds constant bone weights to a rigid BufferGeometry so it can be merged into a SkinnedMesh.
 */
function attachRigidSkin(geo, boneIdx) {
  const nonIndexed = geo.index ? geo : geo;
  const count = nonIndexed.attributes.position.count;
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    skinIndices[i * 4] = boneIdx;
    skinWeights[i * 4] = 1;
  }
  nonIndexed.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  nonIndexed.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  return nonIndexed;
}

function createSculptedHeadGeometry(slimJaw = false) {
  const geo = new THREE.SphereGeometry(0.104, 24, 20);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    y *= 1.13;
    x *= slimJaw ? 0.83 : 0.86;
    if (y < -0.015) {
      const jawT = Math.min(1, (-y - 0.015) / 0.1);
      x *= 1.0 - jawT * (slimJaw ? 0.44 : 0.38);
      if (z > 0) z *= 1.0 - jawT * 0.14;
      else z *= 1.0 - jawT * 0.32;
      if (z > 0.04 && y < -0.05) z += 0.008 * jawT;
    }
    if (y > -0.025 && y < 0.025 && z > 0.03) {
      x *= 1.05;
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function quatTrack(boneName, times, eulerTriples) {
  const values = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (const [rx, ry, rz] of eulerTriples) {
    e.set(rx, ry, rz, 'XYZ');
    q.setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, values);
}

function posTrack(boneName, times, vecTriples) {
  const values = [];
  for (const [x, y, z] of vecTriples) {
    values.push(x, y, z);
  }
  return new THREE.VectorKeyframeTrack(`${boneName}.position`, times, values);
}

function buildAnimations(hipsY = 0.86) {
  // 1. Idle (2.4s smooth breathing & subtle weight shift)
  const idleTimes = [0, 0.6, 1.2, 1.8, 2.4];
  const idleClip = new THREE.AnimationClip('Idle', 2.4, [
    posTrack('Hips', idleTimes, [
      [0, hipsY, 0],
      [0, hipsY + 0.005, 0],
      [0, hipsY, 0],
      [0, hipsY + 0.005, 0],
      [0, hipsY, 0],
    ]),
    quatTrack('Hips', idleTimes, [
      [0, 0, 0],
      [0, 0, 0.012],
      [0, 0, 0],
      [0, 0, -0.012],
      [0, 0, 0],
    ]),
    quatTrack('Chest', idleTimes, [
      [0, 0, 0],
      [0.015, 0, 0],
      [0, 0, 0],
      [0.015, 0, 0],
      [0, 0, 0],
    ]),
    quatTrack('Head', idleTimes, [
      [0, 0, 0],
      [0.015, 0.04, 0],
      [0, 0, 0],
      [0.01, -0.04, 0],
      [0, 0, 0],
    ]),
    quatTrack('LeftArm', idleTimes, [
      [0.04, 0, -0.08],
      [0.06, 0, -0.09],
      [0.04, 0, -0.08],
      [0.06, 0, -0.09],
      [0.04, 0, -0.08],
    ]),
    quatTrack('RightArm', idleTimes, [
      [0.04, 0, 0.08],
      [0.06, 0, 0.09],
      [0.04, 0, 0.08],
      [0.06, 0, 0.09],
      [0.04, 0, 0.08],
    ]),
    quatTrack('LeftForearm', idleTimes, [
      [-0.18, 0, 0],
      [-0.2, 0, 0],
      [-0.18, 0, 0],
      [-0.2, 0, 0],
      [-0.18, 0, 0],
    ]),
    quatTrack('RightForearm', idleTimes, [
      [-0.18, 0, 0],
      [-0.2, 0, 0],
      [-0.18, 0, 0],
      [-0.2, 0, 0],
      [-0.18, 0, 0],
    ]),
    quatTrack('LeftUpLeg', idleTimes, [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]),
    quatTrack('RightUpLeg', idleTimes, [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]),
    quatTrack('LeftLeg', idleTimes, [[0.03, 0, 0], [0.03, 0, 0], [0.03, 0, 0], [0.03, 0, 0], [0.03, 0, 0]]),
    quatTrack('RightLeg', idleTimes, [[0.03, 0, 0], [0.03, 0, 0], [0.03, 0, 0], [0.03, 0, 0], [0.03, 0, 0]]),
  ]);

  // 2. Walk (1.0s natural game stride cycle)
  const wTimes = [0, 0.25, 0.5, 0.75, 1.0];
  const walkClip = new THREE.AnimationClip('Walk', 1.0, [
    posTrack('Hips', wTimes, [
      [0, hipsY - 0.015, 0],
      [0, hipsY + 0.025, 0],
      [0, hipsY - 0.015, 0],
      [0, hipsY + 0.025, 0],
      [0, hipsY - 0.015, 0],
    ]),
    quatTrack('Hips', wTimes, [
      [0, 0.05, 0.02],
      [0, 0, 0],
      [0, -0.05, -0.02],
      [0, 0, 0],
      [0, 0.05, 0.02],
    ]),
    quatTrack('Spine', wTimes, [
      [0.05, -0.04, 0],
      [0.05, 0, 0],
      [0.05, 0.04, 0],
      [0.05, 0, 0],
      [0.05, -0.04, 0],
    ]),
    quatTrack('Chest', wTimes, [
      [0.02, -0.06, 0],
      [0.02, 0, 0],
      [0.02, 0.06, 0],
      [0.02, 0, 0],
      [0.02, -0.06, 0],
    ]),
    quatTrack('LeftUpLeg', wTimes, [
      [-0.44, 0, 0],
      [0.02, 0, 0],
      [0.42, 0, 0],
      [-0.08, 0, 0],
      [-0.44, 0, 0],
    ]),
    quatTrack('RightUpLeg', wTimes, [
      [0.42, 0, 0],
      [-0.08, 0, 0],
      [-0.44, 0, 0],
      [0.02, 0, 0],
      [0.42, 0, 0],
    ]),
    quatTrack('LeftLeg', wTimes, [
      [0.12, 0, 0],
      [0.08, 0, 0],
      [0.24, 0, 0],
      [0.58, 0, 0],
      [0.12, 0, 0],
    ]),
    quatTrack('RightLeg', wTimes, [
      [0.24, 0, 0],
      [0.58, 0, 0],
      [0.12, 0, 0],
      [0.08, 0, 0],
      [0.24, 0, 0],
    ]),
    quatTrack('LeftArm', wTimes, [
      [0.36, 0, -0.08],
      [0.0, 0, -0.08],
      [-0.38, 0, -0.08],
      [0.0, 0, -0.08],
      [0.36, 0, -0.08],
    ]),
    quatTrack('RightArm', wTimes, [
      [-0.38, 0, 0.08],
      [0.0, 0, 0.08],
      [0.36, 0, 0.08],
      [0.0, 0, 0.08],
      [-0.38, 0, 0.08],
    ]),
    quatTrack('LeftForearm', wTimes, [
      [-0.22, 0, 0],
      [-0.32, 0, 0],
      [-0.44, 0, 0],
      [-0.28, 0, 0],
      [-0.22, 0, 0],
    ]),
    quatTrack('RightForearm', wTimes, [
      [-0.44, 0, 0],
      [-0.28, 0, 0],
      [-0.22, 0, 0],
      [-0.32, 0, 0],
      [-0.44, 0, 0],
    ]),
  ]);

  // 3. Run (0.58s energetic sprint cycle)
  const rTimes = [0, 0.145, 0.29, 0.435, 0.58];
  const runClip = new THREE.AnimationClip('Run', 0.58, [
    posTrack('Hips', rTimes, [
      [0, hipsY - 0.03, 0],
      [0, hipsY + 0.045, 0],
      [0, hipsY - 0.03, 0],
      [0, hipsY + 0.045, 0],
      [0, hipsY - 0.03, 0],
    ]),
    quatTrack('Spine', rTimes, [
      [0.14, -0.08, 0],
      [0.14, 0, 0],
      [0.14, 0.08, 0],
      [0.14, 0, 0],
      [0.14, -0.08, 0],
    ]),
    quatTrack('LeftUpLeg', rTimes, [
      [-0.72, 0, 0],
      [-0.1, 0, 0],
      [0.64, 0, 0],
      [-0.2, 0, 0],
      [-0.72, 0, 0],
    ]),
    quatTrack('RightUpLeg', rTimes, [
      [0.64, 0, 0],
      [-0.2, 0, 0],
      [-0.72, 0, 0],
      [-0.1, 0, 0],
      [0.64, 0, 0],
    ]),
    quatTrack('LeftLeg', rTimes, [
      [0.25, 0, 0],
      [0.15, 0, 0],
      [0.48, 0, 0],
      [1.05, 0, 0],
      [0.25, 0, 0],
    ]),
    quatTrack('RightLeg', rTimes, [
      [0.48, 0, 0],
      [1.05, 0, 0],
      [0.25, 0, 0],
      [0.15, 0, 0],
      [0.48, 0, 0],
    ]),
    quatTrack('LeftArm', rTimes, [
      [0.62, 0, -0.1],
      [0.0, 0, -0.1],
      [-0.68, 0, -0.1],
      [0.0, 0, -0.1],
      [0.62, 0, -0.1],
    ]),
    quatTrack('RightArm', rTimes, [
      [-0.68, 0, 0.1],
      [0.0, 0, 0.1],
      [0.62, 0, 0.1],
      [0.0, 0, 0.1],
      [-0.68, 0, 0.1],
    ]),
    quatTrack('LeftForearm', rTimes, [
      [-0.95, 0, 0],
      [-0.95, 0, 0],
      [-0.95, 0, 0],
      [-0.95, 0, 0],
      [-0.95, 0, 0],
    ]),
    quatTrack('RightForearm', rTimes, [
      [-0.95, 0, 0],
      [-0.95, 0, 0],
      [-0.95, 0, 0],
      [-0.95, 0, 0],
      [-0.95, 0, 0],
    ]),
  ]);

  // 4. Sit (2.0s relaxed seated pose)
  const sTimes = [0, 1.0, 2.0];
  const sitHipsY = hipsY - 0.34;
  const sitClip = new THREE.AnimationClip('Sit', 2.0, [
    posTrack('Hips', sTimes, [
      [0, sitHipsY, 0],
      [0, sitHipsY + 0.005, 0],
      [0, sitHipsY, 0],
    ]),
    quatTrack('Spine', sTimes, [[0.04, 0, 0], [0.06, 0, 0], [0.04, 0, 0]]),
    quatTrack('Head', sTimes, [[0, -0.05, 0], [0, 0.06, 0], [0, -0.05, 0]]),
    quatTrack('LeftUpLeg', sTimes, [[-1.42, 0, 0], [-1.42, 0, 0], [-1.42, 0, 0]]),
    quatTrack('RightUpLeg', sTimes, [[-1.42, 0, 0], [-1.42, 0, 0], [-1.42, 0, 0]]),
    quatTrack('LeftLeg', sTimes, [[1.38, 0, 0], [1.38, 0, 0], [1.38, 0, 0]]),
    quatTrack('RightLeg', sTimes, [[1.38, 0, 0], [1.38, 0, 0], [1.38, 0, 0]]),
    quatTrack('LeftArm', sTimes, [[-0.28, 0, -0.07], [-0.26, 0, -0.07], [-0.28, 0, -0.07]]),
    quatTrack('RightArm', sTimes, [[-0.28, 0, 0.07], [-0.26, 0, 0.07], [-0.28, 0, 0.07]]),
    quatTrack('LeftForearm', sTimes, [[-0.45, 0, 0], [-0.45, 0, 0], [-0.45, 0, 0]]),
    quatTrack('RightForearm', sTimes, [[-0.45, 0, 0], [-0.45, 0, 0], [-0.45, 0, 0]]),
  ]);

  return [idleClip, walkClip, runClip, sitClip];
}

function buildCharacterScene(isCompanion) {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  root.name = isCompanion ? 'CompanionRoot' : 'PlayerRoot';
  scene.add(root);

  // 15-Bone Humanoid Skeleton
  const Hips = new THREE.Bone(); Hips.name = 'Hips'; Hips.position.set(0, 0.86, 0);
  const Spine = new THREE.Bone(); Spine.name = 'Spine'; Spine.position.set(0, 0.08, 0);
  const Chest = new THREE.Bone(); Chest.name = 'Chest'; Chest.position.set(0, 0.22, 0);
  const Neck = new THREE.Bone(); Neck.name = 'Neck'; Neck.position.set(0, 0.2, 0);
  const Head = new THREE.Bone(); Head.name = 'Head'; Head.position.set(0, 0.12, 0.01);

  const LeftArm = new THREE.Bone(); LeftArm.name = 'LeftArm'; LeftArm.position.set(isCompanion ? -0.17 : -0.19, 0.14, 0);
  const LeftForearm = new THREE.Bone(); LeftForearm.name = 'LeftForearm'; LeftForearm.position.set(0, -0.25, 0);
  const LeftHand = new THREE.Bone(); LeftHand.name = 'LeftHand'; LeftHand.position.set(0, -0.22, 0);

  const RightArm = new THREE.Bone(); RightArm.name = 'RightArm'; RightArm.position.set(isCompanion ? 0.17 : 0.19, 0.14, 0);
  const RightForearm = new THREE.Bone(); RightForearm.name = 'RightForearm'; RightForearm.position.set(0, -0.25, 0);
  const RightHand = new THREE.Bone(); RightHand.name = 'RightHand'; RightHand.position.set(0, -0.22, 0);

  const hipX = isCompanion ? 0.082 : 0.088;
  const LeftUpLeg = new THREE.Bone(); LeftUpLeg.name = 'LeftUpLeg'; LeftUpLeg.position.set(-hipX, -0.05, 0);
  const LeftLeg = new THREE.Bone(); LeftLeg.name = 'LeftLeg'; LeftLeg.position.set(0, -0.39, 0);
  const LeftFoot = new THREE.Bone(); LeftFoot.name = 'LeftFoot'; LeftFoot.position.set(0, -0.37, 0);

  const RightUpLeg = new THREE.Bone(); RightUpLeg.name = 'RightUpLeg'; RightUpLeg.position.set(hipX, -0.05, 0);
  const RightLeg = new THREE.Bone(); RightLeg.name = 'RightLeg'; RightLeg.position.set(0, -0.39, 0);
  const RightFoot = new THREE.Bone(); RightFoot.name = 'RightFoot'; RightFoot.position.set(0, -0.37, 0);

  Hips.add(Spine, LeftUpLeg, RightUpLeg);
  Spine.add(Chest);
  Chest.add(Neck, LeftArm, RightArm);
  Neck.add(Head);
  LeftArm.add(LeftForearm);
  LeftForearm.add(LeftHand);
  RightArm.add(RightForearm);
  RightForearm.add(RightHand);
  LeftUpLeg.add(LeftLeg);
  LeftLeg.add(LeftFoot);
  RightUpLeg.add(RightLeg);
  RightLeg.add(RightFoot);

  root.add(Hips);
  scene.updateMatrixWorld(true);

  const bones = [
    Hips,        // 0
    Spine,       // 1
    Chest,       // 2
    Neck,        // 3
    Head,        // 4
    LeftArm,     // 5
    LeftForearm, // 6
    LeftHand,    // 7
    RightArm,    // 8
    RightForearm,// 9
    RightHand,   // 10
    LeftUpLeg,   // 11
    LeftLeg,     // 12
    LeftFoot,    // 13
    RightUpLeg,  // 14
    RightLeg,    // 15
    RightFoot,   // 16
  ];
  const skeleton = new THREE.Skeleton(bones);
  skeleton.calculateInverses();

  const skinColor = isCompanion ? '#d6a582' : '#c8926d';
  const skinMat = new THREE.MeshStandardMaterial({ name: 'Skin', color: skinColor, roughness: 0.72 });
  const topMat = new THREE.MeshStandardMaterial({
    name: isCompanion ? 'CompanionSweater' : 'PlaidShirt',
    color: isCompanion ? '#c97b6d' : '#ffffff',
    roughness: 0.86,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    name: 'DenimJeans',
    color: '#ffffff',
    roughness: 0.88,
  });
  const shoeMat = new THREE.MeshStandardMaterial({ name: 'SneakerWhite', color: '#f2f0ec', roughness: 0.76 });
  const shoeGreyMat = new THREE.MeshStandardMaterial({ name: 'SneakerGrey', color: '#a6a8ad', roughness: 0.82 });
  const hairMat = new THREE.MeshStandardMaterial({ name: 'Hair', color: isCompanion ? '#2b1e1a' : '#1e1918', roughness: 0.9 });

  // 1. Continuous Skinned Torso (Spine + Chest + Neck base)
  const slim = isCompanion;
  const torsoGeo = createSkinnedLoft([
    { y: 0.9, rx: slim ? 0.135 : 0.145, rz: slim ? 0.096 : 0.102, zOff: -0.004, b0: 0, b1: 1, w0: 0.65, w1: 0.35 },
    { y: 0.96, rx: slim ? 0.115 : 0.132, rz: slim ? 0.084 : 0.094, zOff: 0.0, b0: 1, b1: 0, w0: 0.8, w1: 0.2 },
    { y: 1.07, rx: slim ? 0.128 : 0.144, rz: slim ? 0.094 : 0.104, zOff: 0.006, b0: 1, b1: 2, w0: 0.45, w1: 0.55 },
    { y: 1.19, rx: slim ? 0.146 : 0.166, rz: slim ? 0.106 : 0.114, zOff: 0.01, b0: 2, b1: 1, w0: 0.85, w1: 0.15 },
    { y: 1.28, rx: slim ? 0.158 : 0.184, rz: slim ? 0.098 : 0.108, zOff: 0.004, b0: 2, b1: 3, w0: 0.9, w1: 0.1 },
    { y: 1.34, rx: slim ? 0.112 : 0.125, rz: 0.084, zOff: -0.002, b0: 2, b1: 3, w0: 0.65, w1: 0.35 },
    { y: 1.38, rx: 0.058, rz: 0.056, zOff: 0.0, b0: 3, b1: 2, w0: 0.8, w1: 0.2 },
  ], 22);
  const torsoMesh = new THREE.SkinnedMesh(torsoGeo, topMat);
  torsoMesh.name = 'TorsoMesh';
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoMesh.bind(skeleton);
  root.add(torsoMesh);

  // 2. Continuous Skinned Denim Pelvis + Legs (left & right seamless through knee!)
  const pelvisGeo = createSkinnedLoft([
    { y: 0.78, rx: slim ? 0.136 : 0.142, rz: 0.102, zOff: -0.004, b0: 0 },
    { y: 0.86, rx: slim ? 0.144 : 0.148, rz: 0.106, zOff: -0.002, b0: 0 },
    { y: 0.93, rx: slim ? 0.128 : 0.138, rz: 0.094, zOff: 0.0, b0: 0, b1: 1, w0: 0.8, w1: 0.2 },
  ], 20);

  const buildLegGeo = (hx, upB, lowB, footB) =>
    createSkinnedLoft([
      { y: 0.05, xOff: hx, rx: slim ? 0.033 : 0.036, rz: slim ? 0.035 : 0.038, b0: lowB, b1: footB, w0: 0.85, w1: 0.15 },
      { y: 0.16, xOff: hx, rx: slim ? 0.039 : 0.043, rz: slim ? 0.043 : 0.047, zOff: -0.004, b0: lowB },
      { y: 0.29, xOff: hx, rx: slim ? 0.049 : 0.054, rz: slim ? 0.054 : 0.06, zOff: -0.008, b0: lowB },
      { y: 0.42, xOff: hx, rx: slim ? 0.048 : 0.052, rz: slim ? 0.049 : 0.053, b0: upB, b1: lowB, w0: 0.5, w1: 0.5 },
      { y: 0.56, xOff: hx, rx: slim ? 0.059 : 0.064, rz: slim ? 0.061 : 0.066, zOff: 0.004, b0: upB },
      { y: 0.71, xOff: hx, rx: slim ? 0.069 : 0.074, rz: slim ? 0.071 : 0.076, zOff: 0.002, b0: upB },
      { y: 0.81, xOff: hx, rx: slim ? 0.071 : 0.076, rz: slim ? 0.069 : 0.074, b0: upB, b1: 0, w0: 0.75, w1: 0.25 },
    ], 16);

  const pantsMerged = mergeGeometries([
    pelvisGeo,
    buildLegGeo(-hipX, 11, 12, 13),
    buildLegGeo(hipX, 14, 15, 16),
  ]);
  const pantsMesh = new THREE.SkinnedMesh(pantsMerged, pantsMat);
  pantsMesh.name = 'PantsMesh';
  pantsMesh.castShadow = true;
  pantsMesh.receiveShadow = true;
  pantsMesh.bind(skeleton);
  root.add(pantsMesh);

  // 3. Skinned Arms (Plaid upper sleeve on Player; full sweater sleeve on Companion + bare forearm)
  const armX = isCompanion ? 0.17 : 0.19;
  const buildUpperSleeve = (ax, shB, elB) =>
    createSkinnedLoft([
      { y: 1.03, xOff: ax, rx: slim ? 0.036 : 0.04, rz: slim ? 0.034 : 0.038, b0: shB, b1: elB, w0: 0.6, w1: 0.4 },
      { y: 1.12, xOff: ax, rx: slim ? 0.039 : 0.045, rz: slim ? 0.038 : 0.043, b0: shB },
      { y: 1.22, xOff: ax, rx: slim ? 0.043 : 0.05, rz: slim ? 0.042 : 0.049, b0: shB },
      { y: 1.3, xOff: ax, rx: slim ? 0.046 : 0.054, rz: slim ? 0.044 : 0.052, b0: shB, b1: 2, w0: 0.85, w1: 0.15 },
    ], 14);

  const buildForearm = (ax, elB, haB) =>
    createSkinnedLoft([
      { y: 0.83, xOff: ax, rx: slim ? 0.022 : 0.025, rz: slim ? 0.019 : 0.021, b0: elB, b1: haB, w0: 0.65, w1: 0.35 },
      { y: 0.91, xOff: ax, rx: slim ? 0.027 : 0.031, rz: slim ? 0.025 : 0.028, b0: elB },
      { y: 1.0, xOff: ax, rx: slim ? 0.033 : 0.038, rz: slim ? 0.031 : 0.036, b0: elB },
      { y: 1.05, xOff: ax, rx: slim ? 0.033 : 0.037, rz: slim ? 0.031 : 0.035, b0: elB },
    ], 14);

  const sleevesToMerge = [buildUpperSleeve(-armX, 5, 6), buildUpperSleeve(armX, 8, 9)];
  if (isCompanion) {
    sleevesToMerge.push(buildForearm(-armX, 6, 7), buildForearm(armX, 9, 10));
  }
  const sleevesMesh = new THREE.SkinnedMesh(mergeGeometries(sleevesToMerge), topMat);
  sleevesMesh.name = 'SleevesMesh';
  sleevesMesh.castShadow = true;
  sleevesMesh.bind(skeleton);
  root.add(sleevesMesh);

  // Skin mesh: Neck + bare forearms (for player) + hands
  const neckGeo = createSkinnedLoft([
    { y: 1.36, rx: 0.052, rz: 0.05, b0: 3, b1: 2, w0: 0.6, w1: 0.4 },
    { y: 1.48, rx: 0.042, rz: 0.042, b0: 3, b1: 4, w0: 0.5, w1: 0.5 },
  ], 14);
  const lHand = new THREE.SphereGeometry(0.028, 10, 10);
  lHand.scale(0.72, 1.35, 0.48);
  lHand.translate(-armX, 0.805, 0.006);
  const rHand = new THREE.SphereGeometry(0.028, 10, 10);
  rHand.scale(0.72, 1.35, 0.48);
  rHand.translate(armX, 0.805, 0.006);

  const skinParts = [neckGeo, attachRigidSkin(lHand, 7), attachRigidSkin(rHand, 10)];
  if (!isCompanion) {
    skinParts.push(buildForearm(-armX, 6, 7), buildForearm(armX, 9, 10));
  }
  const skinBodyMesh = new THREE.SkinnedMesh(mergeGeometries(skinParts), skinMat);
  skinBodyMesh.name = 'SkinBodyMesh';
  skinBodyMesh.castShadow = true;
  skinBodyMesh.bind(skeleton);
  root.add(skinBodyMesh);

  // 4. Sculpted Sneakers bound to LeftFoot (13) & RightFoot (16)
  const buildShoe = (sx, footB) => {
    const shoe = createSkinnedLoft([
      { y: 0.0, xOff: sx, rx: 0.046, rz: 0.1, zOff: 0.028, b0: footB },
      { y: 0.036, xOff: sx, rx: 0.045, rz: 0.095, zOff: 0.026, b0: footB },
      { y: 0.064, xOff: sx, rx: 0.039, rz: 0.072, zOff: 0.01, b0: footB },
    ], 16);
    return shoe;
  };
  const shoesMesh = new THREE.SkinnedMesh(mergeGeometries([buildShoe(-hipX, 13), buildShoe(hipX, 16)]), shoeMat);
  shoesMesh.name = 'ShoesMesh';
  shoesMesh.castShadow = true;
  shoesMesh.bind(skeleton);
  root.add(shoesMesh);

  if (!isCompanion) {
    const buildHeel = (sx, footB) => {
      const g = new THREE.SphereGeometry(0.046, 10, 8);
      g.scale(1.03, 0.82, 0.45);
      g.translate(sx, 0.03, -0.025);
      return attachRigidSkin(g, footB);
    };
    const heelMesh = new THREE.SkinnedMesh(mergeGeometries([buildHeel(-hipX, 13), buildHeel(hipX, 16)]), shoeGreyMat);
    heelMesh.name = 'ShoeHeelMesh';
    heelMesh.castShadow = true;
    heelMesh.bind(skeleton);
    root.add(heelMesh);

    // Black wristwatch on left wrist (LeftHand = 7)
    const watchGeo = new THREE.CylinderGeometry(0.027, 0.027, 0.02, 12);
    watchGeo.translate(-armX, 0.85, 0);
    const watchMesh = new THREE.SkinnedMesh(
      attachRigidSkin(watchGeo, 7),
      new THREE.MeshStandardMaterial({ name: 'Watch', color: '#18191c', roughness: 0.45 })
    );
    watchMesh.name = 'WatchMesh';
    watchMesh.bind(skeleton);
    root.add(watchMesh);
  }

  // 5. Rigid Head Details attached directly to the Head bone
  const headGeo = createSculptedHeadGeometry(isCompanion);
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.position.set(0, 0.075, 0.005);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  Head.add(headMesh);

  // Ears, Nose, Eyes, Brows, Hair, Glasses (attached to Head bone)
  const addHeadPart = (geo, mat, pos, rot = [0, 0, 0], scale = [1, 1, 1]) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1] + 0.075, pos[2] + 0.005);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.scale.set(scale[0], scale[1], scale[2]);
    m.castShadow = true;
    Head.add(m);
  };

  addHeadPart(new THREE.BoxGeometry(0.016, 0.032, 0.02), skinMat, [0, -0.01, 0.1], [0.2, 0, 0]);
  addHeadPart(new THREE.SphereGeometry(0.023, 8, 8), skinMat, [-0.09, -0.005, -0.005], [0, 0, 0], [0.42, 0.85, 0.65]);
  addHeadPart(new THREE.SphereGeometry(0.023, 8, 8), skinMat, [0.09, -0.005, -0.005], [0, 0, 0], [0.42, 0.85, 0.65]);

  const scleraMat = new THREE.MeshStandardMaterial({ color: '#f5f4f0', roughness: 0.3 });
  const irisMat = new THREE.MeshStandardMaterial({ color: '#1f1814', roughness: 0.25 });
  for (const [ex, bRot] of [[-0.032, 0.06], [0.032, -0.06]]) {
    addHeadPart(new THREE.SphereGeometry(0.013, 8, 8), scleraMat, [ex, 0.012, 0.09], [0, 0, 0], [1.15, 0.75, 0.5]);
    addHeadPart(new THREE.SphereGeometry(0.008, 8, 8), irisMat, [ex, 0.012, 0.095]);
    addHeadPart(new THREE.BoxGeometry(0.025, 0.006, 0.008), hairMat, [ex, 0.032, 0.093], [0, 0, bRot]);
  }

  // Hair Crown
  addHeadPart(
    new THREE.SphereGeometry(0.109, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat,
    [0, 0.028, -0.01],
    [0, 0, 0],
    [0.89, 0.99, 0.97]
  );

  if (!isCompanion) {
    // Curly top hair puffs
    const puffs = [
      [0, 0.092, 0.008, 0.05], [-0.04, 0.086, 0.032, 0.043], [0.04, 0.086, 0.032, 0.043],
      [-0.06, 0.066, 0.004, 0.04], [0.06, 0.066, 0.004, 0.04], [-0.03, 0.08, 0.062, 0.038],
      [0.03, 0.08, 0.062, 0.038], [0, 0.086, 0.065, 0.04], [-0.042, 0.075, -0.04, 0.042],
      [0.042, 0.075, -0.04, 0.042], [0, 0.08, -0.048, 0.044],
    ];
    for (const [cx, cy, cz, cr] of puffs) {
      addHeadPart(new THREE.DodecahedronGeometry(cr, 1), hairMat, [cx, cy, cz], [0, 0, 0], [1.08, 0.85, 1.05]);
    }
    // Mustache & trim beard
    addHeadPart(new THREE.BoxGeometry(0.042, 0.01, 0.012), hairMat, [0, -0.038, 0.095], [0.1, 0, 0]);
    addHeadPart(
      new THREE.SphereGeometry(0.09, 14, 10, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52),
      hairMat,
      [0, -0.052, 0.016],
      [0, 0, 0],
      [0.74, 0.66, 0.84]
    );
    // Rectangular Glasses
    const frameMat = new THREE.MeshStandardMaterial({ color: '#2a2420', roughness: 0.35, metalness: 0.55 });
    for (const gx of [-0.033, 0.033]) {
      addHeadPart(new THREE.BoxGeometry(0.048, 0.004, 0.004), frameMat, [gx, 0.026, 0.107]);
      addHeadPart(new THREE.BoxGeometry(0.048, 0.004, 0.004), frameMat, [gx, -0.002, 0.107]);
      addHeadPart(new THREE.BoxGeometry(0.004, 0.03, 0.004), frameMat, [gx - 0.022, 0.012, 0.107]);
      addHeadPart(new THREE.BoxGeometry(0.004, 0.03, 0.004), frameMat, [gx + 0.022, 0.012, 0.107]);
    }
    addHeadPart(new THREE.BoxGeometry(0.018, 0.004, 0.004), frameMat, [0, 0.016, 0.107]);
    addHeadPart(new THREE.BoxGeometry(0.004, 0.004, 0.104), frameMat, [-0.057, 0.014, 0.055]);
    addHeadPart(new THREE.BoxGeometry(0.004, 0.004, 0.104), frameMat, [0.057, 0.014, 0.055]);
  } else {
    // Flowing dark wavy hair drape for companion
    addHeadPart(new THREE.SphereGeometry(0.104, 14, 12), hairMat, [0, -0.075, -0.078], [0, 0, 0], [0.92, 1.45, 0.48]);
    addHeadPart(new THREE.SphereGeometry(0.068, 10, 10), hairMat, [-0.082, -0.045, 0.015], [0, 0, 0], [0.42, 1.25, 0.55]);
    addHeadPart(new THREE.SphereGeometry(0.068, 10, 10), hairMat, [0.082, -0.045, 0.015], [0, 0, 0], [0.42, 1.25, 0.55]);
  }

  const animations = buildAnimations(0.86);
  return { scene, animations };
}

async function exportModel(outPath, isCompanion) {
  const { scene, animations } = buildCharacterScene(isCompanion);
  const exporter = new GLTFExporter();
  const glbBuffer = await new Promise((resolve, reject) => {
    exporter.parse(
      scene,
      (res) => resolve(Buffer.from(res)),
      (err) => reject(err),
      { binary: true, animations }
    );
  });
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, glbBuffer);
  console.log(`Exported ${outPath} (${(glbBuffer.byteLength / 1024).toFixed(1)} KB)`);
}

await exportModel('public/models/player.glb', false);
await exportModel('public/models/companion.glb', true);
