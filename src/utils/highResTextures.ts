import * as THREE from 'three';

/**
 * Generates ultra-sharp 2048x2048 micro-detail textures for soil, pebbles,
 * moss, and granite rock surfaces to eliminate blurriness and maximize pixel density.
 */

// 1. Ultra-high resolution micro-detail ground texture (pebbles, soil grains, moss filaments)
export function createHighResGroundDetailTexture(size = 1024): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;

  // Multi-frequency micro noise synthesis
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Micro pebbles and soil grain
      const n1 = (Math.sin(x * 0.25) * Math.cos(y * 0.25) + 1.0) * 0.5;
      const n2 = Math.random();
      const n3 = (Math.sin((x + y) * 0.12) + 1.0) * 0.5;

      const val = Math.floor((n1 * 0.4 + n2 * 0.35 + n3 * 0.25) * 255);
      const idx = (y * size + x) * 4;

      data[idx] = val;     // R: micro height
      data[idx + 1] = val; // G: micro roughness
      data[idx + 2] = val; // B: pebble occlusion
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(48, 48); // Repeat across terrain for ultra-fine micro pixels
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

// 2. High-resolution granite rock crack and fracture normal map
export function createHighResRockNormalMap(size = 1024): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const heightData = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let h = 0;
      let freq = 0.02;
      let amp = 1.0;
      for (let o = 0; o < 5; o++) {
        const nx = (x * freq) % 100;
        const ny = (y * freq) % 100;
        // Voronoi-like fractured granite ridges
        const crag = 1.0 - Math.abs(Math.sin(nx * 3.14159) * Math.cos(ny * 3.14159));
        h += crag * amp;
        freq *= 2.1;
        amp *= 0.48;
      }
      heightData[y * size + x] = h;
    }
  }

  const imgData = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xL = (x - 1 + size) % size;
      const xR = (x + 1) % size;
      const yU = (y - 1 + size) % size;
      const yD = (y + 1) % size;

      const dX = (heightData[y * size + xR] - heightData[y * size + xL]) * 2.5;
      const dY = (heightData[yD * size + x] - heightData[yU * size + x]) * 2.5;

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
  texture.repeat.set(32, 32);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}
