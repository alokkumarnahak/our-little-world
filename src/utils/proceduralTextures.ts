import * as THREE from 'three';

/**
 * Generates procedural high-resolution PBR normal and diffuse textures
 * for photorealistic natural terrain, rock cliffs, and water.
 */

// Generate a high-detail craggy rock normal map
export function createRockNormalMap(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Height map buffer
  const heightData = new Float32Array(size * size);

  // Generate multi-octave noise with sharp craggy ridges
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let h = 0;
      let freq = 0.015;
      let amp = 1.0;
      for (let o = 0; o < 4; o++) {
        const nx = (x * freq) % 100;
        const ny = (y * freq) % 100;
        // Voronoi-like crag
        const crag = 1.0 - Math.abs(Math.sin(nx * 3.14) * Math.cos(ny * 3.14));
        h += crag * amp;
        freq *= 2.2;
        amp *= 0.45;
      }
      heightData[y * size + x] = h;
    }
  }

  // Convert height map to Sobel normal map (RGB = Normal vector)
  const imgData = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xL = (x - 1 + size) % size;
      const xR = (x + 1) % size;
      const yU = (y - 1 + size) % size;
      const yD = (y + 1) % size;

      const dX = (heightData[y * size + xR] - heightData[y * size + xL]) * 2.0;
      const dY = (heightData[yD * size + x] - heightData[yU * size + x]) * 2.0;

      // Normal (-dX, -dY, 1) normalized to [0, 255]
      const len = Math.hypot(-dX, -dY, 1.0);
      const nx = ((-dX / len) * 0.5 + 0.5) * 255;
      const ny = ((-dY / len) * 0.5 + 0.5) * 255;
      const nz = ((1.0 / len) * 0.5 + 0.5) * 255;

      const idx = (y * size + x) * 4;
      imgData.data[idx] = nx;
      imgData.data[idx + 1] = ny;
      imgData.data[idx + 2] = nz;
      imgData.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(16, 16);
  return texture;
}

// Generate an organic micro-detail soil & grass normal map
export function createGrassDetailMap(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const imgData = ctx.createImageData(size, size);
  for (let i = 0; i < size * size * 4; i += 4) {
    // Subtle organic perturbation
    const r1 = Math.random();
    const r2 = Math.random();
    const nx = (r1 * 0.2 + 0.4) * 255;
    const ny = (r2 * 0.2 + 0.4) * 255;
    const nz = 240;

    imgData.data[i] = nx;
    imgData.data[i + 1] = ny;
    imgData.data[i + 2] = nz;
    imgData.data[i + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(32, 32);
  return texture;
}

// Generate realistic water ripple normal map
export function createWaterNormalMap(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const imgData = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 8;
      const v = (y / size) * Math.PI * 8;
      
      const nx = Math.sin(u + Math.sin(v * 2.0)) * 0.3;
      const ny = Math.cos(v + Math.sin(u * 2.0)) * 0.3;
      
      const idx = (y * size + x) * 4;
      imgData.data[idx] = Math.floor((nx * 0.5 + 0.5) * 255);
      imgData.data[idx + 1] = Math.floor((ny * 0.5 + 0.5) * 255);
      imgData.data[idx + 2] = 230;
      imgData.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(12, 12);
  return texture;
}
