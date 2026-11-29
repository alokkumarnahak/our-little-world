import * as THREE from 'three';

export const FoliageShader = {
  uniforms: {
    uTime: { value: 0 },
    uWindStrength: { value: 0.35 },
    uWindSpeed: { value: 1.4 },
    uBaseGrassColor: { value: new THREE.Color('#2e632b') },
    uTipGrassColor: { value: new THREE.Color('#78b347') },
    uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
    uSunColor: { value: new THREE.Color('#fff0d4') },
  },

  vertexShader: `
    uniform float uTime;
    uniform float uWindStrength;
    uniform float uWindSpeed;

    varying vec3 vWorldPosition;
    varying vec2 vUv;
    varying float vHeight;

    void main() {
      vUv = uv;
      vHeight = uv.y; // 0 at ground, 1 at blade tip

      vec4 instanceWorldPos = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      
      // Wind wave calculation based on world position and time
      float windWave = sin(instanceWorldPos.x * 0.15 + instanceWorldPos.z * 0.1 + uTime * uWindSpeed);
      float gust = cos(instanceWorldPos.x * 0.05 - instanceWorldPos.z * 0.05 + uTime * uWindSpeed * 0.6) * 0.5;
      
      float displacement = (windWave + gust) * uWindStrength * vHeight * vHeight;

      vec3 displacedPos = position;
      displacedPos.x += displacement * 0.8;
      displacedPos.z += displacement * 0.5;

      vec4 worldPos = modelMatrix * instanceMatrix * vec4(displacedPos, 1.0);
      vWorldPosition = worldPos.xyz;

      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `,

  fragmentShader: `
    uniform vec3 uBaseGrassColor;
    uniform vec3 uTipGrassColor;
    uniform vec3 uSunDirection;
    uniform vec3 uSunColor;

    varying vec3 vWorldPosition;
    varying vec2 vUv;
    varying float vHeight;

    void main() {
      // Color gradient from root to tip
      vec3 grassColor = mix(uBaseGrassColor, uTipGrassColor, pow(vHeight, 0.85));

      // Gentle lighting
      float fakeLighting = 0.7 + 0.3 * vHeight;
      vec3 finalColor = grassColor * fakeLighting;

      // Subsurface scattering effect when looking through grass toward sun
      finalColor += uSunColor * 0.15 * pow(vHeight, 2.0);

      gl_FragColor = vec4(finalColor, 1.0);
    }
  `
};
