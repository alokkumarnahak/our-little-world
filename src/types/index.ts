export type TimeOfDay = 'dawn' | 'morning' | 'noon' | 'golden_hour' | 'sunset' | 'night';

export type WeatherType = 'clear' | 'misty' | 'gentle_rain';

export type CameraPerspective = 'first_person' | 'third_person' | 'panoramic';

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
  isAudioPlaying: boolean;
  activeRestingSpot: RestingSpot | null;
  inviteCode: string;
  isInvitedGuestConnected: boolean;
  guest: GuestState | null;
  setTimeOfDay: (time: TimeOfDay) => void;
  setWeather: (weather: WeatherType) => void;
  setCameraMode: (mode: CameraPerspective) => void;
  setAudioPlaying: (playing: boolean) => void;
  setActiveRestingSpot: (spot: RestingSpot | null) => void;
  generateInviteCode: () => string;
}
