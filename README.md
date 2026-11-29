# Our Little World — A Private Two-Person 3D Natural Sanctuary

> A peaceful, immersive, multiplayer 3D natural virtual world designed for two people to meet, explore, and spend meaningful time together. No missions, quests, enemies, scores, or survival mechanics.

---

## 🌿 Phase 1: Completed Architecture & Features

### 1. Valley Topography & Mathematical Procedural Terrain
- **Fractal Brownian Motion (FBM) & Ridge Noise**: Seamless deterministic elevation calculation (`getTerrainHeight(x, z)`) supporting continuous real-time collision detection on CPU and rendering on GPU.
- **Natural Valley Biome**:
  - Central rolling meadow valley floor.
  - Carved winding riverbed trench.
  - Widening natural lake basin at elevation $y = 1.0\text{m}$.
  - Grand mountain peaks reaching heights up to $65\text{m}$ cradling the valley.
- **Slope & Elevation Material Shader** (`TerrainShader`):
  - Wet sand & pebbles at riverbanks and lake shores ($y \sim 1.0\text{m}$).
  - Lush vibrant green meadow grass on flat ground and rolling hills.
  - Weathered slate/granite rock on steep mountain inclines ($\text{slope} > 0.28$).
  - Crisp alpine snow caps on high mountain peaks ($y > 35\text{m}$).

### 2. Flowing Animated Water Shader (`WaterShader`)
- Real-time animated Gerstner wave displacement.
- Dual-color depth gradient (crystal shallow turquoise `#2fa89b` to deep natural blue `#0d3b45`).
- Schlick Fresnel sky reflection and sun specular highlights.
- Soft foam wave crest highlights.

### 3. High-Performance Instanced Foliage System (`InstancedFoliage`)
- **12,000+ Instanced Grass Blades**: Dynamic swaying vertex wind shader (`FoliageShader`) with wave gusts and subsurface scattering.
- **Instanced Alpine Wildflowers**: Poppy red, violet lupine, buttercup yellow, and edelweiss white scattered naturally through meadows.
- **Instanced Mountain Pine Trees**: Conical evergreen trees populating the valley slopes and mountain borders.
- **Instanced River Stones & Boulders**: Scattered mossy rocks along riverbeds and terrain crevices.
- All drawn in single instanced draw calls for consistent 60 FPS performance on standard hardware.

### 4. Dynamic Atmospheric Lighting & Sky (`SkyAtmosphere`, `Lighting`)
- 6 atmospheric time-of-day presets: **Dawn, Morning, Noon, Golden Hour, Sunset, Night**.
- Dynamic sun and moon trajectory with realistic PCF soft shadows.
- Atmospheric Rayleigh and Mie scattering sky with horizon fog synchronization.
- Night sky starfield with 3,500 glowing stars.

### 5. Ground-Aware Exploration & Camera Locomotion (`ExplorationController`)
- **Controls**:
  - `W / A / S / D` or Arrow Keys: Walk across the rolling terrain.
  - `Shift`: Sprint / run smoothly.
  - `Mouse Drag / Scroll`: Orbit, look around, and zoom.
  - `C`: Switch perspective between **Ground Walk**, **First Person**, and **Cinematic Orbit**.
- Smooth terrain clamping ensures the player camera smoothly glides over hills, riverbanks, and paths at eye level.

### 6. Procedural Nature Audio Ambience (`natureAudio`)
- Built-in Web Audio API nature synthesizer requiring zero external downloads:
  - Gentle mountain wind with filtered pink noise and LFO wind gusts.
  - Liquid water stream babble with resonant bandpass filtering.
  - Periodic distant bird songs with frequency-modulated oscillators.

### 7. Minimal Nature-Inspired Glass Interface (`MinimalOverlay`)
- Clean, non-intrusive floating glassmorphic panels.
- Live coordinates ($X, Z$) and altitude ($Y$) telemetry.
- One-click atmosphere selector and camera perspective switcher.
- Collapsible navigation guide.

---

## 🚀 Running the Project

```bash
# Navigate to the project directory
cd C:\Users\alokk\.gemini\antigravity\scratch\our-little-world

# Start development server
npm run dev

# Or build and preview
npm run build
npm run preview
```

Open your browser at `http://localhost:3000` to step into the valley.
