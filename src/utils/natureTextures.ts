import * as THREE from 'three';

/**
 * Generates photorealistic high-resolution PBR and Alpha-cutout textures
 * for realistic trees, foliage, grass tufts, rock fractures, and water.
 */

// 1. Organic Grass Blade & Wildflower Alpha-Cutout Texture
export function createGrassTuftTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 512);

  // Draw 24 distinct tapered grass blades with natural curves and color variations
  for (let i = 0; i < 24; i++) {
    const startX = 256 + (Math.random() - 0.5) * 160;
    const startY = 512;
    const height = 340 + Math.random() * 150;
    const endX = startX + (Math.random() - 0.5) * 140;
    const endY = 512 - height;
    const cpX = (startX + endX) / 2 + (Math.random() - 0.5) * 80;
    const cpY = 512 - height * 0.6;

    const baseWidth = 8 + Math.random() * 6;

    // Natural grass gradient: dark forest root -> olive body -> warm sunlit tip
    const grad = ctx.createLinearGradient(0, 512, 0, endY);
    grad.addColorStop(0, '#1c2815');
    grad.addColorStop(0.3, '#2f421e');
    grad.addColorStop(0.7, '#48622c');
    grad.addColorStop(1.0, '#6d853e');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(startX - baseWidth / 2, startY);
    ctx.quadraticCurveTo(cpX - baseWidth / 4, cpY, endX, endY);
    ctx.quadraticCurveTo(cpX + baseWidth / 4, cpY, startX + baseWidth / 2, startY);
    ctx.closePath();
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}

// 2. Deciduous Birch / Aspen Leaf Cluster Cutout Texture
export function createBirchLeavesTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 512);

  // Draw realistic cluster of birch leaves with stems and organic serrated silhouettes
  for (let i = 0; i < 28; i++) {
    const x = 256 + (Math.random() - 0.5) * 360;
    const y = 256 + (Math.random() - 0.5) * 360;
    const radius = 28 + Math.random() * 22;
    const angle = Math.random() * Math.PI * 2;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Leaf stem
    ctx.strokeStyle = '#3e3422';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, radius * 1.2);
    ctx.lineTo(0, -radius * 0.8);
    ctx.stroke();

    // Leaf body gradient (with sunlight translucency)
    const leafGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, radius);
    leafGrad.addColorStop(0, '#628038');
    leafGrad.addColorStop(0.6, '#465f29');
    leafGrad.addColorStop(1, '#2f441b');

    ctx.fillStyle = leafGrad;
    ctx.beginPath();
    // Heart/tear shaped birch leaf
    ctx.moveTo(0, -radius);
    ctx.bezierCurveTo(radius * 0.85, -radius * 0.4, radius * 0.75, radius * 0.7, 0, radius);
    ctx.bezierCurveTo(-radius * 0.75, radius * 0.7, -radius * 0.85, -radius * 0.4, 0, -radius);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}

// 3. Realistic Pine / Spruce Needle Cluster Cutout Texture
export function createPineNeedlesTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 512);

  // Central wooden twig
  ctx.strokeStyle = '#2b2118';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(256, 512);
  ctx.lineTo(256, 40);
  ctx.stroke();

  // Radiating spruce needles
  for (let y = 80; y < 480; y += 6) {
    const count = 6;
    for (let j = 0; j < count; j++) {
      const isLeft = j % 2 === 0;
      const angle = (isLeft ? -1 : 1) * (0.45 + Math.random() * 0.35);
      const len = 45 + Math.random() * 35;

      const endX = 256 + Math.sin(angle) * len;
      const endY = y - Math.cos(angle) * len * 0.4;

      ctx.strokeStyle = Math.random() > 0.5 ? '#1d2c1c' : '#293e27';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(256, y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}

// 4. Photorealistic Granite Rock Normal Map (1024x1024)
export function createGraniteNormalMap(size = 1024): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const heightData = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let h = 0;
      let freq = 0.012;
      let amp = 1.0;
      for (let o = 0; o < 5; o++) {
        const nx = (x * freq) % 100;
        const ny = (y * freq) % 100;
        // Fractured granite ridges with horizontal strata
        const strata = Math.sin(ny * 12.0) * 0.2;
        const fracture = 1.0 - Math.abs(Math.sin(nx * 3.14 + strata) * Math.cos(ny * 3.14));
        h += fracture * amp;
        freq *= 2.15;
        amp *= 0.46;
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

      const dX = (heightData[y * size + xR] - heightData[y * size + xL]) * 2.8;
      const dY = (heightData[yD * size + x] - heightData[yU * size + x]) * 2.8;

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
  texture.repeat.set(24, 24);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}

// 5. Water Ripple Normal Map (1024x1024)
export function createWaterRippleTexture(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const imgData = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 12;
      const v = (y / size) * Math.PI * 12;

      // Dual-frequency capillary wave ripples
      const w1 = Math.sin(u * 1.5 + Math.cos(v * 2.0));
      const w2 = Math.cos(v * 1.8 - Math.sin(u * 1.2));
      const nx = (w1 * 0.35 + 0.5) * 255;
      const ny = (w2 * 0.35 + 0.5) * 255;

      const idx = (y * size + x) * 4;
      imgData.data[idx] = Math.floor(nx);
      imgData.data[idx + 1] = Math.floor(ny);
      imgData.data[idx + 2] = 240;
      imgData.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(16, 16);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}

// 6. Soft Smooth Circular Glow Particle Texture (eliminates WebGL square point cubes)
export function createSoftGlowParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.25, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.2)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}
