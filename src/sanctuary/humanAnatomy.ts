import * as THREE from 'three';

export interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  zOff?: number;
}

/**
 * Builds a continuous smooth lofted BufferGeometry from anatomical cross-section rings.
 */
export function createLoftedGeometry(
  rings: LoftRing[],
  radialSegs = 18,
  capEnds = true
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const minY = rings[0].y;
  const maxY = rings[rings.length - 1].y;
  const spanY = Math.max(0.001, maxY - minY);

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const v = (ring.y - minY) / spanY;
    const zOff = ring.zOff ?? 0;

    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const theta = u * Math.PI * 2;
      const x = Math.sin(theta) * ring.rx;
      const z = Math.cos(theta) * ring.rz + zOff;
      positions.push(x, ring.y, z);
      uvs.push(u, v);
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
    const botCenterIdx = positions.length / 3;
    positions.push(0, rings[0].y, rings[0].zOff ?? 0);
    uvs.push(0.5, 0);
    for (let s = 0; s < radialSegs; s++) {
      indices.push(botCenterIdx, s + 1, s);
    }
    const topRingStart = (rings.length - 1) * stride;
    const topCenterIdx = positions.length / 3;
    positions.push(0, rings[rings.length - 1].y, rings[rings.length - 1].zOff ?? 0);
    uvs.push(0.5, 1);
    for (let s = 0; s < radialSegs; s++) {
      indices.push(topCenterIdx, topRingStart + s, topRingStart + s + 1);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Single continuous sculpted human head (cranium, temples, cheekbones, tapered jawline & chin).
 */
export function createSculptedHeadGeometry(slimJaw = false): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.105, 28, 24);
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
      if (z > 0) {
        z *= 1.0 - jawT * 0.14;
      } else {
        z *= 1.0 - jawT * 0.32;
      }
      if (z > 0.04 && y < -0.05) {
        z += 0.008 * jawT;
      }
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

export function createDenimTexture(baseHex = '#1e2736'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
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

export function createHumanAnatomyGeometries(slim = false) {
  const torsoGeo = createLoftedGeometry([
    { y: -0.02, rx: slim ? 0.135 : 0.145, rz: slim ? 0.096 : 0.102, zOff: -0.004 },
    { y: 0.05, rx: slim ? 0.115 : 0.132, rz: slim ? 0.084 : 0.094, zOff: 0.0 },
    { y: 0.16, rx: slim ? 0.128 : 0.144, rz: slim ? 0.094 : 0.104, zOff: 0.006 },
    { y: 0.28, rx: slim ? 0.146 : 0.166, rz: slim ? 0.106 : 0.114, zOff: 0.01 },
    { y: 0.37, rx: slim ? 0.158 : 0.184, rz: slim ? 0.098 : 0.108, zOff: 0.004 },
    { y: 0.43, rx: slim ? 0.112 : 0.125, rz: 0.084, zOff: -0.002 },
    { y: 0.47, rx: 0.058, rz: 0.056, zOff: 0.0 },
  ], 22);

  const pelvisGeo = createLoftedGeometry([
    { y: -0.08, rx: slim ? 0.136 : 0.142, rz: 0.102, zOff: -0.004 },
    { y: 0.0, rx: slim ? 0.144 : 0.148, rz: 0.106, zOff: -0.002 },
    { y: 0.07, rx: slim ? 0.128 : 0.138, rz: 0.094, zOff: 0.0 },
  ], 20);

  const upperArmGeo = createLoftedGeometry([
    { y: -0.25, rx: slim ? 0.034 : 0.038, rz: slim ? 0.032 : 0.036 },
    { y: -0.18, rx: slim ? 0.038 : 0.044, rz: slim ? 0.037 : 0.042 },
    { y: -0.08, rx: slim ? 0.042 : 0.049, rz: slim ? 0.041 : 0.048 },
    { y: 0.0, rx: slim ? 0.046 : 0.054, rz: slim ? 0.044 : 0.052 },
  ], 14);

  const forearmGeo = createLoftedGeometry([
    { y: -0.22, rx: slim ? 0.022 : 0.025, rz: slim ? 0.019 : 0.021 },
    { y: -0.14, rx: slim ? 0.027 : 0.031, rz: slim ? 0.025 : 0.028 },
    { y: -0.05, rx: slim ? 0.033 : 0.038, rz: slim ? 0.031 : 0.036 },
    { y: 0.0, rx: slim ? 0.033 : 0.037, rz: slim ? 0.031 : 0.035 },
  ], 14);

  const thighGeo = createLoftedGeometry([
    { y: -0.39, rx: slim ? 0.048 : 0.052, rz: slim ? 0.048 : 0.052 },
    { y: -0.25, rx: slim ? 0.059 : 0.064, rz: slim ? 0.061 : 0.066, zOff: 0.004 },
    { y: -0.1, rx: slim ? 0.069 : 0.074, rz: slim ? 0.071 : 0.076, zOff: 0.002 },
    { y: 0.0, rx: slim ? 0.071 : 0.076, rz: slim ? 0.069 : 0.074 },
  ], 16);

  const calfGeo = createLoftedGeometry([
    { y: -0.37, rx: slim ? 0.033 : 0.036, rz: slim ? 0.035 : 0.038 },
    { y: -0.26, rx: slim ? 0.039 : 0.043, rz: slim ? 0.043 : 0.047, zOff: -0.004 },
    { y: -0.13, rx: slim ? 0.049 : 0.054, rz: slim ? 0.054 : 0.06, zOff: -0.008 },
    { y: 0.0, rx: slim ? 0.047 : 0.051, rz: slim ? 0.048 : 0.052 },
  ], 16);

  const shoeGeo = createLoftedGeometry([
    { y: -0.02, rx: 0.045, rz: 0.098, zOff: 0.008 },
    { y: 0.018, rx: 0.044, rz: 0.094, zOff: 0.006 },
    { y: 0.048, rx: 0.038, rz: 0.072, zOff: -0.01 },
  ], 16);

  return {
    torsoGeo,
    pelvisGeo,
    headGeo: createSculptedHeadGeometry(slim),
    upperArmGeo,
    forearmGeo,
    thighGeo,
    calfGeo,
    shoeGeo,
  };
}
