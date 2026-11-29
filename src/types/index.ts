export type TimeOfDay = 'dawn' | 'morning' | 'noon' | 'golden_hour' | 'sunset' | 'night';

export type WeatherType = 'clear' | 'misty' | 'overcast' | 'rain';

export type CameraMode = 'explore_walk' | 'cinematic_glide' | 'first_person' | 'aerial';

export interface WorldSettings {
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  sunIntensity: number;
  fogDensity: number;
  waterQuality: 'high' | 'medium';
  foliageDensity: number;
  cameraMode: CameraMode;
  audioEnabled: boolean;
  audioVolume: number;
}

export interface PlayerTransform {
  position: [number, number, number];
  rotation: [number, number, number];
  isMoving: boolean;
  isRunning: boolean;
}

export interface WorldState {
  settings: WorldSettings;
  localPlayer: PlayerTransform;
  remotePlayer: (PlayerTransform & { id: string; name: string }) | null;
  isInWorld: boolean;
  showControlsHelp: boolean;
  isSettingsOpen: boolean;
  setTimeOfDay: (time: TimeOfDay) => void;
  setWeather: (weather: WeatherType) => void;
  setCameraMode: (mode: CameraMode) => void;
  setAudioEnabled: (enabled: boolean) => void;
  toggleControlsHelp: () => void;
  toggleSettings: () => void;
  updateLocalPlayer: (transform: Partial<PlayerTransform>) => void;
}
