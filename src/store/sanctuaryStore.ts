import { create } from 'zustand';
import { SanctuaryStore, TimeOfDay, WeatherType, CameraPerspective, QualityPreset, RestingSpot } from '../types';

export function resolveLowQuality(preset: QualityPreset): boolean {
  if (preset === 'low') return true;
  if (preset === 'high') return false;
  if (typeof window === 'undefined') return false;
  const isTouchOrNarrow = window.innerWidth < 768 || navigator.maxTouchPoints > 0;
  const lowCores = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4;
  return isTouchOrNarrow || lowCores;
}
import { getTerrainHeight, WATER_LEVEL } from '../utils/terrainMath';

/** High-frequency mutable transform shared between NatureControls and PlayerCharacter (60fps, zero React re-renders) */
export const livePlayerState = {
  x: 0,
  y: 4.2,
  z: 18,
  yaw: Math.PI,
  speed: 0,
  isResting: false,
  restLookYaw: Math.PI,
};

export const useSanctuaryStore = create<SanctuaryStore>((set) => ({
  timeOfDay: 'golden_hour',
  weather: 'clear',
  cameraMode: 'third_person',
  qualityPreset: 'auto',
  isAudioPlaying: false,
  activeRestingSpot: null,
  playerPosition: [0, 4.2, 18],
  playerYaw: 0,
  teleportTarget: null,
  mobileMoveInput: { x: 0, y: 0, run: false },
  inviteCode: 'SANCTUARY-7749',
  isInvitedGuestConnected: false,
  guest: null,

  setTimeOfDay: (timeOfDay: TimeOfDay) => set({ timeOfDay }),
  setWeather: (weather: WeatherType) => set({ weather }),
  setCameraMode: (cameraMode: CameraPerspective) => set({ cameraMode }),
  setQualityPreset: (qualityPreset: QualityPreset) => set({ qualityPreset }),
  setAudioPlaying: (isAudioPlaying: boolean) => set({ isAudioPlaying }),
  setActiveRestingSpot: (activeRestingSpot: RestingSpot | null) => set({ activeRestingSpot }),
  setPlayerTransform: (playerPosition: [number, number, number], playerYaw: number) =>
    set({ playerPosition, playerYaw }),
  requestTeleport: (x: number, z: number) => {
    const groundY = getTerrainHeight(x, z);
    const eyeY = Math.max(groundY, WATER_LEVEL - 0.15) + 1.7;
    const target: [number, number, number] = [x, eyeY, z];
    set({
      activeRestingSpot: null,
      teleportTarget: target,
      playerPosition: target,
    });
  },
  clearTeleportTarget: () => set({ teleportTarget: null }),
  setMobileMoveInput: (mobileMoveInput: { x: number; y: number; run: boolean }) =>
    set({ mobileMoveInput }),

  inviteGuest: (name = 'Companion') =>
    set((state) => {
      const gx = state.playerPosition[0] + 1.6;
      const gz = state.playerPosition[2] + 0.8;
      const gy = Math.max(getTerrainHeight(gx, gz), WATER_LEVEL - 0.15);
      return {
        isInvitedGuestConnected: true,
        guest: {
          id: 'invited-companion',
          name: name.trim() || 'Companion',
          position: [gx, gy, gz],
          rotationY: state.playerYaw,
          isResting: Boolean(state.activeRestingSpot),
        },
      };
    }),

  disconnectGuest: () => set({ isInvitedGuestConnected: false, guest: null }),

  generateInviteCode: () => {
    const code = 'WORLD-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    set({ inviteCode: code });
    return code;
  },
}));
