import * as THREE from 'three';

export const FoliageShader = {
  uniforms: {
    uTime: { value: 0 },
    uWindStrength: { value: 0.28 },
    uWindSpeed: { value: 1.2 },
    uBaseGrassColor: { value: new THREE.Color('#24331d') },
    uTipGrassColor: { value: new THREE.Color('#58733a') },
    uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
    uSunColor: { value: new THREE.Color('#fff2df') },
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
      vHeight = uv.y;

      vec4 instanceWorldPos = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      
      // Wind wave based on spatial noise & time
      float wave1 = sin(instanceWorldPos.x * 0.12 + instanceWorldPos.z * 0.08 + uTime * uWindSpeed);
      float wave2 = cos(instanceWorldPos.x * 0.04 - instanceWorldPos.z * 0.05 + uTime * uWindSpeed * 0.5) * 0.5;
      float displacement = (wave1 + wave2) * uWindStrength * pow(vHeight, 1.8);

      vec3 displacedPos = position;
      displacedPos.x += displacement * 0.75;
      displacedPos.z += displacement * 0.45;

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
      // Natural organic gradient from dark root to sunlit blade tip
      vec3 grassColor = mix(uBaseGrassColor, uTipGrassColor, pow(vHeight, 0.75));

      // Shading based on height (ambient occlusion near ground)
      float groundOcclusion = smoothstep(0.0, 0.7, vHeight);
      vec3 finalColor = grassColor * (0.65 + 0.35 * groundOcclusion);

      // Backlight translucency when facing the sun
      float backlight = max(0.0, dot(vec3(0.0, 1.0, 0.0), uSunDirection));
      finalColor += uSunColor * (backlight * 0.12 * vHeight);

      gl_FragColor = vec4(finalColor, 1.0);
    }
  `
};
