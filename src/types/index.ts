export type TimeOfDay = 'dawn' | 'morning' | 'noon' | 'golden_hour' | 'sunset' | 'night';

export type WeatherType = 'clear' | 'misty' | 'gentle_rain';

export type CameraPerspective = 'first_person' | 'third_person' | 'panoramic';

export type QualityPreset = 'auto' | 'high' | 'low';

export interface RestingSpot {
  id: string;
  name: string;
  position: [number, number, number];
  lookAt: [number, number, number];
  description: string;
}

export interface GuestState {
  id: string;
  name: string;
  position: [number, number, number];
  rotationY: number;
  isResting: boolean;
}

export interface SanctuaryStore {
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  cameraMode: CameraPerspective;
  qualityPreset: QualityPreset;
  isAudioPlaying: boolean;
  activeRestingSpot: RestingSpot | null;
  playerPosition: [number, number, number];
  playerYaw: number;
  teleportTarget: [number, number, number] | null;
  mobileMoveInput: { x: number; y: number; run: boolean };
  inviteCode: string;
  isInvitedGuestConnected: boolean;
  guest: GuestState | null;
  setTimeOfDay: (time: TimeOfDay) => void;
  setWeather: (weather: WeatherType) => void;
  setCameraMode: (mode: CameraPerspective) => void;
  setQualityPreset: (preset: QualityPreset) => void;
  setAudioPlaying: (playing: boolean) => void;
  setActiveRestingSpot: (spot: RestingSpot | null) => void;
  setPlayerTransform: (pos: [number, number, number], yaw: number) => void;
  requestTeleport: (x: number, z: number) => void;
  clearTeleportTarget: () => void;
  setMobileMoveInput: (input: { x: number; y: number; run: boolean }) => void;
  inviteGuest: (name?: string) => void;
  disconnectGuest: () => void;
  generateInviteCode: () => string;
}
