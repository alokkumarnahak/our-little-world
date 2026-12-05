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

// 3. Realistic Pine / Spruce Needle Cluster Cutout Texture (dense full-card bough fan)
export function createPineNeedlesTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 512);

  let seed = 419;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  // Multi-branch evergreen bough spray filling width so mipmaps preserve full foliage
  const branchAngles = [-0.62, -0.32, 0.0, 0.34, 0.64];
  branchAngles.forEach((bAng, bIdx) => {
    const startX = 256;
    const startY = 470;
    const bLen = 280 + (bIdx === 2 ? 120 : bIdx === 1 || bIdx === 3 ? 65 : 10);
    const endX = startX + Math.sin(bAng) * bLen;
    const endY = startY - Math.cos(bAng) * bLen;

    // Woody evergreen bough stem
    ctx.strokeStyle = '#2d2219';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Dense layered pine needle clusters along each bough
    const steps = 38;
    for (let s = 3; s <= steps; s++) {
      const t = s / steps;
      const bx = startX + (endX - startX) * t;
      const by = startY + (endY - startY) * t;
      const spread = (1.0 - t * 0.45) * 68;

      for (let n = 0; n < 7; n++) {
        const side = n % 2 === 0 ? -1 : 1;
        const nAng = bAng + side * (0.45 + rnd() * 0.55);
        const nLen = 26 + rnd() * spread * 0.65;
        const nx = bx + Math.sin(nAng) * nLen;
        const ny = by - Math.cos(nAng) * nLen;

        ctx.strokeStyle =
          t > 0.68
            ? rnd() > 0.4
              ? '#3b612e'
              : '#4a733a'
            : rnd() > 0.45
            ? '#244020'
            : '#2f5228';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(nx, ny);
        ctx.stroke();
      }
    }
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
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

// 7. Botanical Cherry Blossom (Sakura) Spray Cutout Texture (twig + 5-petal flower clusters)
export function createSakuraSprayTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Deterministic pseudo-random helper so texture stays crisp & consistent
  let seed = 412;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  // Delicate dark-cherry wooden twig skeleton radiating upward
  ctx.strokeStyle = '#3b2420';
  ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(256, 495);
  ctx.quadraticCurveTo(244, 340, 260, 145);
  ctx.stroke();

  const twigs = [
    [252, 390, 130, 265],
    [255, 345, 385, 225],
    [252, 270, 145, 145],
    [258, 240, 368, 128],
    [258, 175, 232, 72],
  ];
  ctx.lineWidth = 4.5;
  for (const [x1, y1, x2, y2] of twigs) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) * 0.5, (y1 + y2) * 0.55, x2, y2);
    ctx.stroke();
  }

  // Fresh young spring leaf buds tucked along twigs
  for (let i = 0; i < 14; i++) {
    const lx = 110 + rnd() * 290;
    const ly = 85 + rnd() * 280;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rnd() * Math.PI * 2);
    ctx.fillStyle = rnd() > 0.5 ? '#6e944b' : '#85ab5c';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Clustered 5-petal sakura blossoms
  const drawBlossom = (cx: number, cy: number, r: number, rot: number, tint: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    const outerCol = tint > 0.65 ? '#fef2f6' : tint > 0.3 ? '#fad2e0' : '#f4b4ca';
    const innerCol = '#eb84a6';

    for (let p = 0; p < 5; p++) {
      ctx.save();
      ctx.rotate((p / 5) * Math.PI * 2);
      const grad = ctx.createRadialGradient(0, -r * 0.35, 1, 0, -r * 0.55, r * 0.72);
      grad.addColorStop(0, innerCol);
      grad.addColorStop(0.45, outerCol);
      grad.addColorStop(1, outerCol);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-r * 0.42, -r * 0.45, -r * 0.35, -r * 1.05, 0, -r * 0.92);
      ctx.bezierCurveTo(r * 0.35, -r * 1.05, r * 0.42, -r * 0.45, 0, 0);
      ctx.fill();
      ctx.restore();
    }

    // Warm golden stamens in blossom heart
    ctx.fillStyle = '#fce08b';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  for (let i = 0; i < 42; i++) {
    const ang = rnd() * Math.PI * 2;
    const rad = Math.pow(rnd(), 0.65) * 190;
    const bx = 256 + Math.cos(ang) * rad;
    const by = 240 + Math.sin(ang) * rad * 0.88;
    const size = 20 + rnd() * 17;
    drawBlossom(bx, by, size, rnd() * Math.PI * 2, rnd());
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}

// 8. Feathered Mediterranean Cypress Foliage Cutout Texture
export function createCypressFoliageTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  let seed = 885;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  ctx.strokeStyle = '#30241c';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(256, 495);
  ctx.lineTo(256, 80);
  ctx.stroke();

  // Overlapping feathery cypress scale-leaf sprays pointing upward
  for (let i = 0; i < 65; i++) {
    const t = i / 65;
    const baseY = 470 - t * 390;
    const spread = (1.0 - t * 0.65) * 140;
    const bx = 256 + (rnd() - 0.5) * spread * 1.4;
    const by = baseY + (rnd() - 0.5) * 35;

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate((rnd() - 0.5) * 0.65);

    ctx.fillStyle = rnd() > 0.55 ? '#3b5c31' : rnd() > 0.25 ? '#2c4724' : '#4b6e3c';
    ctx.beginPath();
    ctx.ellipse(0, -18, 12 + rnd() * 10, 34 + rnd() * 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}

// 9. Botanical Mountain Lavender (Lavandula) Spray Cutout Texture
export function createLavenderSprayTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  let seed = 623;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  // Narrow linear silvery-sage leaves fanning around the base
  for (let i = 0; i < 28; i++) {
    const startX = 256 + (rnd() - 0.5) * 95;
    const startY = 505;
    const tilt = (startX - 256) * 0.011 + (rnd() - 0.5) * 0.45;
    const len = 140 + rnd() * 115;
    const endX = startX + Math.sin(tilt) * len;
    const endY = startY - Math.cos(tilt) * len;
    const cpX = (startX + endX) * 0.5 + (rnd() - 0.5) * 20;
    const cpY = (startY + endY) * 0.5;

    ctx.strokeStyle = i % 2 === 0 ? '#5c7852' : '#718e64';
    ctx.lineCap = 'round';
    ctx.lineWidth = 4.5 + rnd() * 2.5;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(cpX, cpY, endX, endY);
    ctx.stroke();
  }

  // 13 slender curving floral stems topped with beaded verticillasters (floret whorls)
  const stemCount = 13;
  for (let s = 0; s < stemCount; s++) {
    const frac = s / (stemCount - 1) - 0.5; // -0.5..+0.5
    const baseX = 256 + frac * 110 + (rnd() - 0.5) * 12;
    const baseY = 495;
    const topX = 256 + frac * 310 + (rnd() - 0.5) * 26;
    const topY = 58 + Math.abs(frac) * 105 + rnd() * 35;
    const cpX = (baseX + topX) * 0.52;
    const cpY = (baseY + topY) * 0.48;

    // Slender sage stem
    ctx.strokeStyle = '#627d56';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.quadraticCurveTo(cpX, cpY, topX, topY);
    ctx.stroke();

    // Sample points along upper 42% of quadratic curve to draw overlapping floret whorls
    const whorls = 8 + Math.floor(rnd() * 3);
    for (let w = 0; w < whorls; w++) {
      const t = 0.54 + (w / whorls) * 0.46;
      const omt = 1.0 - t;
      const wx = omt * omt * baseX + 2 * omt * t * cpX + t * t * topX;
      const wy = omt * omt * baseY + 2 * omt * t * cpY + t * t * topY;

      const tipTaper = 1.0 - Math.pow(w / whorls, 1.4) * 0.48;
      const floretsInWhorl = 4;
      for (let f = 0; f < floretsInWhorl; f++) {
        const ox = (rnd() - 0.5) * 18 * tipTaper;
        const oy = (rnd() - 0.5) * 11;
        const rx = (5.5 + rnd() * 3.5) * tipTaper;
        const ry = (7.2 + rnd() * 3.8) * tipTaper;

        const shade = rnd();
        ctx.fillStyle =
          shade > 0.72
            ? '#bba6e8' // sunlit soft lilac petal
            : shade > 0.35
            ? '#8b6ec4' // classic lavender violet
            : '#654c9e'; // deeper calyx bud

        ctx.save();
        ctx.translate(wx + ox, wy + oy);
        ctx.rotate((rnd() - 0.5) * 0.7);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}

// 10. Radial Veined Water Lily Pad Cutout Texture
export function createLilyPadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;
  const radius = 236;

  // Radial olive-emerald leaf gradient with warm russet shoreline rim
  const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, radius);
  grad.addColorStop(0, '#5a8c44');
  grad.addColorStop(0.55, '#3f7236');
  grad.addColorStop(0.88, '#325d2c');
  grad.addColorStop(1.0, '#5a5e32');

  // Circular notched lily pad silhouette with slightly wavy rim
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  const notchHalf = 0.22;
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const a = notchHalf + (i / steps) * (Math.PI * 2 - notchHalf * 2);
    const wave = 1.0 + Math.sin(a * 11) * 0.015 + Math.cos(a * 7) * 0.012;
    const x = cx + Math.cos(a) * radius * wave;
    const y = cy + Math.sin(a) * radius * wave;
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  // Radiating pale leaf veins branching organically toward the outer margin
  ctx.strokeStyle = 'rgba(155, 200, 110, 0.34)';
  ctx.lineCap = 'round';
  for (let v = 0; v < 18; v++) {
    const a = notchHalf + 0.14 + (v / 17) * (Math.PI * 2 - notchHalf * 2 - 0.28);
    const len = radius * (0.82 + (v % 3) * 0.04);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
    ctx.quadraticCurveTo(
      cx + Math.cos(a + 0.04) * len * 0.52,
      cy + Math.sin(a + 0.04) * len * 0.52,
      cx + Math.cos(a) * len,
      cy + Math.sin(a) * len
    );
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}

// 11. Single Soft Notched Cherry Blossom (Sakura) Falling Petal Texture
export function createSakuraPetalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  const grad = ctx.createRadialGradient(64, 72, 6, 64, 64, 52);
  grad.addColorStop(0.0, '#f29ab8');
  grad.addColorStop(0.5, '#ffd9e6');
  grad.addColorStop(1.0, 'rgba(255, 240, 246, 0.88)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(64, 108);
  ctx.bezierCurveTo(22, 82, 22, 34, 50, 24);
  ctx.lineTo(64, 36); // Characteristic notched cherry petal tip
  ctx.lineTo(78, 24);
  ctx.bezierCurveTo(106, 34, 106, 82, 64, 108);
  ctx.closePath();
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// 12. Botanical Autumn Japanese Maple (Momiji) Leaf Spray Cutout Texture
export function createMapleLeafSprayTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  let seed = 919;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  // Delicate dark maple twigs radiating across card
  ctx.strokeStyle = '#38241d';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2 + 0.3;
    ctx.beginPath();
    ctx.moveTo(256, 280);
    ctx.quadraticCurveTo(
      256 + Math.cos(a + 0.25) * 95,
      260 + Math.sin(a + 0.25) * 85,
      256 + Math.cos(a) * 185,
      250 + Math.sin(a) * 175
    );
    ctx.stroke();
  }

  const drawMapleLeaf = (cx: number, cy: number, r: number, rot: number, tone: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    const col =
      tone > 0.72
        ? '#f0a63a' // Warm amber-gold
        : tone > 0.42
        ? '#dc4f2a' // Burnt scarlet
        : tone > 0.16
        ? '#b82822' // Deep crimson
        : '#f2c45a'; // Sunlit gold tip

    ctx.fillStyle = col;
    ctx.beginPath();
    const lobes = 5;
    for (let i = 0; i < lobes; i++) {
      const baseAng = -Math.PI / 2 + (i - 2) * 0.54;
      const lobeLen = r * (i === 2 ? 1.05 : i === 1 || i === 3 ? 0.88 : 0.62);
      const tipX = Math.cos(baseAng) * lobeLen;
      const tipY = Math.sin(baseAng) * lobeLen;
      const leftX = Math.cos(baseAng - 0.19) * lobeLen * 0.46;
      const leftY = Math.sin(baseAng - 0.19) * lobeLen * 0.46;
      const rightX = Math.cos(baseAng + 0.19) * lobeLen * 0.46;
      const rightY = Math.sin(baseAng + 0.19) * lobeLen * 0.46;

      if (i === 0) ctx.moveTo(0, r * 0.2);
      ctx.lineTo(leftX, leftY);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(rightX, rightY);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  for (let i = 0; i < 48; i++) {
    const ang = rnd() * Math.PI * 2;
    const rad = Math.pow(rnd(), 0.62) * 195;
    const lx = 256 + Math.cos(ang) * rad;
    const ly = 248 + Math.sin(ang) * rad * 0.9;
    drawMapleLeaf(lx, ly, 24 + rnd() * 20, rnd() * Math.PI * 2, rnd());
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}

/**
 * Generates an alpha-tested 512x512 painted bamboo leaf spray texture:
 * slender arching twigs and layered lanceolate bamboo leaves in emerald, jade, and celadon.
 */
export function createBambooLeafSprayTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  let seed = 73319;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  ctx.lineCap = 'round';
  for (let b = 0; b < 9; b++) {
    const startX = 256 + (rnd() - 0.5) * 40;
    const startY = 390 + (rnd() - 0.5) * 30;
    const ang = -Math.PI * 0.5 + (rnd() - 0.5) * 1.9;
    const len = 135 + rnd() * 145;
    const endX = startX + Math.cos(ang) * len;
    const endY = startY + Math.sin(ang) * len;
    const cpX = (startX + endX) * 0.5 + (rnd() - 0.5) * 36;
    const cpY = (startY + endY) * 0.5 - 24;

    ctx.strokeStyle = 'rgba(72, 108, 48, 0.85)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(cpX, cpY, endX, endY);
    ctx.stroke();
  }

  const drawBambooLeaf = (
    cx: number,
    cy: number,
    length: number,
    width: number,
    angle: number,
    tone: number
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    let fill = '#4d8a3a';
    if (tone < 0.25) fill = '#33692a';
    else if (tone < 0.55) fill = '#4d8a3a';
    else if (tone < 0.82) fill = '#67a64b';
    else fill = '#87bf5f';

    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(length * 0.42, -width, length, 0);
    ctx.quadraticCurveTo(length * 0.42, width, 0, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(175, 220, 120, 0.35)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(length * 0.08, 0);
    ctx.lineTo(length * 0.85, 0);
    ctx.stroke();

    ctx.restore();
  };

  for (let c = 0; c < 46; c++) {
    const ang = rnd() * Math.PI * 2;
    const rad = Math.pow(rnd(), 0.65) * 185;
    const baseX = 256 + Math.cos(ang) * rad;
    const baseY = 235 + Math.sin(ang) * rad * 0.88;
    const baseDir = Math.PI * 0.35 + (rnd() - 0.5) * 1.7;
    const leafCount = 3 + Math.floor(rnd() * 3);

    for (let l = 0; l < leafCount; l++) {
      const spread = (l - (leafCount - 1) * 0.5) * 0.34 + (rnd() - 0.5) * 0.14;
      const len = 58 + rnd() * 44;
      const wid = 8.5 + rnd() * 4.5;
      drawBambooLeaf(baseX, baseY, len, wid, baseDir + spread, rnd());
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}
